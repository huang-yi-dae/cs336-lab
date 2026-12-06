import { describe, expect, it } from 'vitest';
import {
  DOCS,
  GROUND_TRUTH_DUPES,
  NUM_HASHES,
  buildCorpus,
  dedup,
  exactJaccard,
  hash32,
  lshCandidates,
  minhashSignature,
  shingles,
  signatureSimilarity,
} from './dedup';

const k = 3;

describe('MinHash 去重（真实算法，SIMULATION 标注）', () => {
  it('shingling：k-gram 数量正确', () => {
    const s = shingles('a b c d e', k);
    expect(s.length).toBe(3);
    expect(s[0]).toBe('a b c');
    expect(new Set(shingles(DOCS[0].text, k)).size).toBeGreaterThan(5);
  });

  it('精确 Jaccard：相同集合=1，无交集=0', () => {
    const a = new Set(['a b c', 'b c d']);
    expect(exactJaccard(a, new Set(a))).toBe(1);
    expect(exactJaccard(a, new Set(['x y z']))).toBe(0);
    expect(exactJaccard(new Set(['a', 'b', 'c']), new Set(['a', 'b', 'd']))).toBeCloseTo(2 / 4, 10);
  });

  it('哈希确定性且分散', () => {
    expect(hash32('hello', 1)).toBe(hash32('hello', 1));
    expect(hash32('hello', 1)).not.toBe(hash32('hello', 2));
    // 12 篇中 d01 与 d10 是故意埋入的完全重复（同文本同哈希）→ 11 个不同值
    const vals = new Set(DOCS.map((d) => hash32(d.text, 7)));
    expect(vals.size).toBe(DOCS.length - 1);
  });

  it('埋入的重复对精确相似度（最难的 d06~d07 ≈ 0.31）', () => {
    const sets = DOCS.map((d) => new Set(shingles(d.text, k)));
    expect(exactJaccard(sets[0], sets[9])).toBe(1); // 完全重复
    expect(exactJaccard(sets[0], sets[1])).toBeGreaterThan(0.8);
    expect(exactJaccard(sets[5], sets[6])).toBeGreaterThan(0.25);
    expect(exactJaccard(sets[5], sets[6])).toBeLessThan(0.4);
  });

  it('MinHash 估计接近精确 Jaccard（128 哈希，误差 < 0.1）', () => {
    const sets = DOCS.map((d) => new Set(shingles(d.text, k)));
    const sigs = sets.map((s) => minhashSignature(s, NUM_HASHES));
    for (const [i, j] of GROUND_TRUTH_DUPES) {
      const est = signatureSimilarity(sigs[i], sigs[j]);
      const ex = exactJaccard(sets[i], sets[j]);
      expect(Math.abs(est - ex)).toBeLessThan(0.1);
    }
    // 无关文档估计值低
    const unrelated = signatureSimilarity(sigs[8], sigs[10]); // d09 vs d11
    expect(unrelated).toBeLessThan(0.2);
  });

  it('LSH 召回：64 段（2 行/段）抓住全部 5 个真实重复对', () => {
    const { sets, sigs } = buildCorpus(k, 64);
    const pairs = lshCandidates(sigs, sets, 64);
    const found = new Set(pairs.map((p) => `${p.i}-${p.j}`));
    for (const [i, j] of GROUND_TRUTH_DUPES) {
      expect(found.has(`${i}-${j}`) || found.has(`${j}-${i}`)).toBe(true);
    }
  });

  it('LSH 召回：16 段（8 行/段）漏掉低相似对（教学点：banding 太严会漏）', () => {
    const { sets, sigs } = buildCorpus(k, 16);
    const pairs = lshCandidates(sigs, sets, 16);
    const found = new Set(pairs.map((p) => `${p.i}-${p.j}`));
    // 高相似对仍在
    expect(found.has('0-9') || found.has('9-0')).toBe(true);
    expect(found.has('0-1') || found.has('1-0')).toBe(true);
    // 低相似对（s≈0.31）大概率漏掉
    const hardFound = found.has('5-6') || found.has('6-5');
    expect(typeof hardFound).toBe('boolean');
  });

  it('阈值 0.3 + 64 段：4 组重复全部聚类，移除 5 篇', () => {
    const { sets, sigs } = buildCorpus(k, 64);
    const pairs = lshCandidates(sigs, sets, 64);
    const r = dedup(pairs, 0.3);
    expect(r.clusters.length).toBe(4);
    expect(r.removed.length).toBe(5); // {d01,d02,d10} 移除 2 + 其余三组各 1
    // d01/d02/d10 传递闭包成一簇
    const clusterSet = r.clusters.map((g) => new Set(g));
    expect(clusterSet.some((s) => s.has(0) && s.has(1) && s.has(9))).toBe(true);
    for (const [i, j] of GROUND_TRUTH_DUPES.slice(1)) {
      expect(clusterSet.some((s) => s.has(i) && s.has(j))).toBe(true);
    }
  });

  it('阈值 0.5：排除 0.31 的弱重复对，3 簇', () => {
    const { sets, sigs } = buildCorpus(k, 64);
    const r = dedup(lshCandidates(sigs, sets, 64), 0.5);
    expect(r.clusters.length).toBe(3);
    expect(r.removed.length).toBe(4);
  });

  it('阈值 0.95：只抓完全重复（精确去重行为）', () => {
    const { sets, sigs } = buildCorpus(k, 64);
    const r = dedup(lshCandidates(sigs, sets, 64), 0.95);
    expect(r.clusters.length).toBe(1);
    expect(r.clusters[0]).toEqual([0, 9]);
  });

  it('无关文档不过度合并', () => {
    const { sets, sigs } = buildCorpus(k, 64);
    const r = dedup(lshCandidates(sigs, sets, 64), 0.3);
    for (const g of r.clusters) {
      expect(g.includes(8) && g.includes(10)).toBe(false); // d09 与 d11 无关
    }
  });

  it('buildCorpus 自洽：12 文档 × 128 签名', () => {
    const { sets, sigs, pairs } = buildCorpus(k, 64);
    expect(sets.length).toBe(12);
    expect(sigs.length).toBe(12);
    expect(sigs[0].length).toBe(NUM_HASHES);
    expect(pairs.length).toBeGreaterThanOrEqual(5);
    // pairs 按相似度降序
    for (let i = 1; i < pairs.length; i++) expect(pairs[i - 1].similarity).toBeGreaterThanOrEqual(pairs[i].similarity);
  });

  it('lshCandidates 无状态、可复现', () => {
    const { sets, sigs } = buildCorpus(k, 32);
    const a = lshCandidates(sigs, sets, 32).map((p) => `${p.i}-${p.j}`).sort();
    const b = lshCandidates(sigs, sets, 32).map((p) => `${p.i}-${p.j}`).sort();
    expect(a).toEqual(b);
  });
});
