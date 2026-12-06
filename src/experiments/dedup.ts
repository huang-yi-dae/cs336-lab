// ── EXP-A4-01 · MinHash 去重 ──
// 复刻 Common Crawl 预训练数据去重的经典管线（对应 assignment4-data 的 deduplication 问题）。
// 本地 cs336_data 是脚手架 → 全部标注 SIMULATION；算法为真实实现（Jaccard 估计有精度保证，见测试）。

export interface Doc {
  id: string;
  text: string;
}

/** 教学语料：12 篇文档，其中埋入 3 组近似重复（小编辑）与 1 组完全重复 */
export const DOCS: Doc[] = [
  { id: 'd01', text: 'the quick brown fox jumps over the lazy dog and runs away into the forest' },
  { id: 'd02', text: 'the quick brown fox jumps over the lazy dog and runs away into the woods' },
  { id: 'd03', text: 'a tiny cat sat on the warm mat while the rain fell softly outside' },
  { id: 'd04', text: 'once upon a time there was a small girl who lived in a big house' },
  { id: 'd05', text: 'once upon a time there was a small girl who lived in a large house' },
  { id: 'd06', text: 'the engineer profiled the transformer model on a single gpu all night' },
  { id: 'd07', text: 'the engineer profiled the transformer model on one gpu for the whole night' },
  { id: 'd08', text: 'she looked at the big red bird and smiled because it was beautiful' },
  { id: 'd09', text: 'data cleaning removes duplicates and low quality documents from the corpus' },
  { id: 'd10', text: 'the quick brown fox jumps over the lazy dog and runs away into the forest' },
  { id: 'd11', text: 'scaling laws predict the loss of a model given compute and data budget' },
  { id: 'd12', text: 'a tiny cat sat on the warm mat while the rain fell gently outside' },
];

/** k-shingle（词级 k-gram，k 可调） */
export function shingles(text: string, k: number): string[] {
  const words = text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  if (words.length < k) return [words.join(' ')];
  const out: string[] = [];
  for (let i = 0; i <= words.length - k; i++) out.push(words.slice(i, i + k).join(' '));
  return out;
}

export function exactJaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/** 确定性 32 位哈希（cyrb128 简化版），保证可复现 */
export function hash32(s: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

/** MinHash 签名：每个哈希函数取所有 shingle 的最小值 */
export function minhashSignature(shingleSet: Set<string>, numHashes: number): number[] {
  const sig: number[] = [];
  for (let i = 0; i < numHashes; i++) {
    let m = Infinity;
    for (const s of shingleSet) m = Math.min(m, hash32(s, i * 2654435761 + 1));
    sig.push(m);
  }
  return sig;
}

/** 签名相似度（Jaccard 的 MinHash 估计） */
export function signatureSimilarity(a: number[], b: number[]): number {
  let eq = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) eq++;
  return eq / a.length;
}

export interface CandidatePair {
  i: number;
  j: number;
  similarity: number;
  exact: number;
}

/** LSH banding：把签名分成 b 段，任一段全等的候选对（sets 用于精确对照） */
export function lshCandidates(sigs: number[][], sets: Set<string>[], numBands: number): CandidatePair[] {
  const rows = Math.max(1, Math.floor(sigs[0].length / numBands));
  const buckets = new Map<string, number[]>();
  for (let d = 0; d < sigs.length; d++) {
    for (let b = 0; b < numBands; b++) {
      const key = b + ':' + sigs[d].slice(b * rows, (b + 1) * rows).join(',');
      const arr = buckets.get(key);
      if (arr) arr.push(d);
      else buckets.set(key, [d]);
    }
  }
  const seen = new Set<string>();
  const pairs: CandidatePair[] = [];
  for (const arr of buckets.values()) {
    for (let x = 0; x < arr.length; x++) {
      for (let y = x + 1; y < arr.length; y++) {
        const key = arr[x] + '-' + arr[y];
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push({
          i: arr[x],
          j: arr[y],
          similarity: signatureSimilarity(sigs[arr[x]], sigs[arr[y]]),
          exact: exactJaccard(sets[arr[x]], sets[arr[y]]),
        });
      }
    }
  }
  return pairs.sort((a, b) => b.similarity - a.similarity);
}

export const NUM_HASHES = 128;

export function buildCorpus(k: number, numBands = 32): { sets: Set<string>[]; sigs: number[][]; pairs: CandidatePair[] } {
  const sets = DOCS.map((d) => new Set(shingles(d.text, k)));
  const sigs = sets.map((s) => minhashSignature(s, NUM_HASHES));
  return { sets, sigs, pairs: lshCandidates(sigs, sets, numBands) };
}

export interface DedupResult {
  clusters: number[][]; // 每组重复文档的下标
  removed: number[]; // 被判重删掉的下标
}

/** 按相似度阈值聚类（等价于保留每簇代表） */
export function dedup(pairs: CandidatePair[], threshold: number): DedupResult {
  const parent = DOCS.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const p of pairs) {
    if (p.similarity >= threshold) {
      const a = find(p.i);
      const b = find(p.j);
      if (a !== b) parent[a] = b;
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < DOCS.length; i++) {
    const r = find(i);
    const arr = groups.get(r);
    if (arr) arr.push(i);
    else groups.set(r, [i]);
  }
  const clusters = [...groups.values()].filter((g) => g.length > 1);
  const removed = clusters.flatMap((g) => g.slice(1));
  return { clusters, removed };
}

/** 真实答案：完全重复 (d01,d10) + 三组近似重复 */
export const GROUND_TRUTH_DUPES: [number, number][] = [
  [0, 9], // d01 = d10（完全重复）
  [0, 1], // d01 ≈ d02（forest→woods）
  [2, 11], // d03 ≈ d12（softly→gently）
  [3, 4], // d04 ≈ d05（big→large）
  [5, 6], // d06 ≈ d07（a single→one, all night→the whole night）
];
