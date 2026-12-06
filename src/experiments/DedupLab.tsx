import { useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import { Vcr } from '../components/Vcr';
import {
  DOCS,
  NUM_HASHES,
  buildCorpus,
  dedup,
  exactJaccard,
  shingles,
  signatureSimilarity,
} from '../experiments/dedup';

/** 4 组埋入的重复（d01/d02/d10 因传递性成一簇） */
const GROUPS: number[][] = [
  [0, 1, 9],
  [2, 11],
  [3, 4],
  [5, 6],
];

const STAGES = [
  { id: 'shingle', label: '① 词级 k-shingle：每篇文档变成 shingle 集合' },
  { id: 'signature', label: `② MinHash 签名：${NUM_HASHES} 个哈希函数各取最小值 → 128 维签名` },
  { id: 'banding', label: '③ LSH banding：签名分段进桶，同段全等的成为候选对' },
  { id: 'score', label: '④ 候选对打分：签名一致比例 = Jaccard 估计（对照精确值）' },
  { id: 'dedup', label: '⑤ 阈值聚类：≥ 阈值的候选对合并，每簇保留 1 篇' },
];

export function DedupLab() {
  const [k, setK] = useState(3);
  const [bands, setBands] = useState(64);
  const [threshold, setThreshold] = useState(0.3);

  const corpus = useMemo(() => buildCorpus(k, bands), [k, bands]);
  const result = useMemo(() => dedup(corpus.pairs, threshold), [corpus, threshold]);

  // 4 组埋入重复的召回情况
  const recall = useMemo(() => {
    const clusterOf = new Map<number, number>();
    result.clusters.forEach((g, ci) => g.forEach((d) => clusterOf.set(d, ci)));
    return GROUPS.map((g) => {
      const cs = new Set(g.map((d) => clusterOf.get(d)).filter((v) => v !== undefined));
      return { group: g, clustered: cs.size === 1 };
    });
  }, [result]);
  const recallCount = recall.filter((r) => r.clustered).length;

  // 误伤：被删掉的文档中有不属于任何埋入组的
  const falseRemovals = useMemo(() => {
    const planted = new Set(GROUPS.flat());
    return result.removed.filter((d) => !planted.has(d));
  }, [result]);

  const tlRef = useRef(
    new Timeline<string>({
      snapshots: STAGES.map((s, i) => ({ step: i, state: s.id, event: { kind: s.id, label: s.label } })),
    }, 900),
  );
  const tl = useTimeline(tlRef.current);
  const stage = tl.current().state;

  const docCluster = useMemo(() => {
    const m = new Map<number, number>();
    result.clusters.forEach((g, ci) => g.forEach((d) => m.set(d, ci)));
    return m;
  }, [result]);
  const removedSet = useMemo(() => new Set(result.removed), [result]);
  const clusterColors = ['var(--grn)', 'var(--amb)', 'var(--blu)', 'var(--pur)', 'var(--red)'];

  return (
    <div className="lab-grid">
      {/* ── 左 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            完全重复用哈希精确去重；<b>近似重复</b>要先估计相似度。
            MinHash 把每篇文档压成 128 维签名，签名一致比例 ≈ Jaccard；
            LSH banding 把签名分段分桶，快速找出<b>候选对</b>，再按阈值聚类。
            段数越少，recall 越高、要检查的候选越多——这就是权衡。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          <div className="ctl">
            <label>k（词数）</label>
            <input type="range" min={2} max={5} value={k} onChange={(e) => setK(Number(e.target.value))} />
            <span className="val">{k}</span>
          </div>
          <div className="ctl">
            <label>banding 段数</label>
            <input type="range" min={8} max={64} step={8} value={bands} onChange={(e) => setBands(Number(e.target.value))} />
            <span className="val">{bands} 段</span>
          </div>
          <div className="ctl">
            <label>相似度阈值</label>
            <input type="range" min={10} max={95} value={threshold * 100} onChange={(e) => setThreshold(Number(e.target.value) / 100)} />
            <span className="val">{threshold.toFixed(2)}</span>
          </div>
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>挑战：抓住全部 4 组埋入的近似重复，且不误伤无关文档。</b>
            <div className="mono" style={{ marginTop: 6, fontSize: 11.5 }}>
              召回 <b style={{ color: recallCount === 4 ? 'var(--grn)' : 'var(--amb)' }}>{recallCount}/4</b> 组 ·
              误删 <b style={{ color: falseRemovals.length === 0 ? 'var(--grn)' : 'var(--red)' }}>{falseRemovals.length}</b> 篇
            </div>
            <div style={{ marginTop: 6, fontSize: 12 }}>
              提示：最难的 d06~d07 只有 0.31 相似度——段数太少（每段行数多）会漏掉它；阈值要压到 0.3 才能收它。
            </div>
          </div>
        </div>
      </div>

      {/* ── 中 ── */}
      <div className="lab-main">
        <div className="panel">
          <div className="panel-head">
            <span>DEDUP PIPELINE · {DOCS.length} 篇文档</span>
            <span className="mode-badge sim">SIMULATION · 复刻 A4 去重管线</span>
            <span className="t">{stage}</span>
          </div>
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {DOCS.map((d, i) => {
              const ci = docCluster.get(i);
              const removed = removedSet.has(i);
              const planted = GROUPS.some((g) => g.includes(i));
              return (
                <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: removed ? 0.45 : 1 }}>
                  <span className="mono" style={{ fontSize: 10.5, color: 'var(--faint)', width: 28 }}>{d.id}</span>
                  {planted && (
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        background: ci !== undefined ? clusterColors[ci % clusterColors.length] : 'var(--faint)',
                        border: '1px solid var(--ink)',
                        flexShrink: 0,
                      }}
                      title={ci !== undefined ? `簇 ${ci + 1}` : '未聚类'}
                    />
                  )}
                  <span
                    className="mono"
                    style={{
                      fontSize: 11.5,
                      color: removed ? 'var(--red)' : 'var(--dim)',
                      textDecoration: removed ? 'line-through' : 'none',
                      flex: 1,
                    }}
                  >
                    {d.text}
                  </span>
                  {removed && <span className="mode-badge sim" style={{ color: 'var(--red)', borderColor: 'var(--red)' }}>REMOVED</span>}
                </div>
              );
            })}
          </div>
        </div>
        <Vcr timeline={tl} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>CANDIDATE PAIRS · LSH 候选对（估计 vs 精确 Jaccard）</span><span className="t">{corpus.pairs.length} 对</span></div>
          <div style={{ padding: '12px 14px' }}>
            {corpus.pairs.slice(0, 10).map((p, idx) => {
              const dup = p.similarity >= threshold;
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--dim)', minWidth: 92 }}>
                    {DOCS[p.i].id}~{DOCS[p.j].id}
                  </span>
                  <div style={{ flex: 1, height: 10, background: 'var(--panel2)', border: '1px solid var(--line)', position: 'relative' }}>
                    <div style={{ width: `${p.similarity * 100}%`, height: '100%', background: dup ? 'var(--grn)' : 'var(--amb)', opacity: 0.85 }} />
                    <div style={{ position: 'absolute', left: `${threshold * 100}%`, top: -2, bottom: -2, width: 2, background: 'var(--red)' }} title={`阈值 ${threshold}`} />
                  </div>
                  <span className="mono" style={{ fontSize: 10.5, color: 'var(--faint)', minWidth: 96, textAlign: 'right' }}>
                    估 {p.similarity.toFixed(2)} / 精 {p.exact.toFixed(2)}
                  </span>
                </div>
              );
            })}
            {corpus.pairs.length === 0 && <span className="mono dim">没有候选对——banding 太严格或语料无重复</span>}
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR</span><span className="t">snapshot #{tl.step}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            <div className="row"><span>k / banding</span><span className="v">{k} / {bands} 段（{Math.floor(NUM_HASHES / bands)} 行每段）</span></div>
            <div className="row"><span>候选对数量</span><span className="v">{corpus.pairs.length}（全量对比需 {DOCS.length * (DOCS.length - 1) / 2} 对）</span></div>
            <div className="row"><span>重复簇</span><span className="v">{result.clusters.length} 组 · 保留 {DOCS.length - result.removed.length} / {DOCS.length} 篇</span></div>
            <div className="row"><span>埋入重复召回</span><span className="v" style={{ color: recallCount === 4 ? 'var(--grn)' : 'var(--amb)' }}>{recallCount}/4</span></div>
            {recall.map((r, i) => (
              <div className="row" key={i}>
                <span style={{ paddingLeft: 12 }}>{r.group.map((d) => DOCS[d].id).join(' ~ ')}</span>
                <span className="v" style={{ color: r.clustered ? 'var(--grn)' : 'var(--red)' }}>{r.clustered ? '✓ 同簇' : '✗ 漏掉'}</span>
              </div>
            ))}
            <div className="explain">
              <b>[{tl.current().event?.kind}]</b> {tl.current().event?.label}
            </div>
          </div>
        </div>
      </div>

      {/* ── 右 ── */}
      <div className="lab-right">
        <div className="blk">
          <h4>SOURCE MAPPING</h4>
          <p style={{ fontSize: 12.5, lineHeight: 1.7 }}>
            A4 的 <span className="mono">cs336_data</span> 是脚手架（<span className="mono">is_english</span> 仍为 TODO），
            去重管线在本站为<b>算法模拟</b>：MinHash/LSH 为真实实现（估计精度有测试保证），
            埋入的重复对是教学语料，不是 Common Crawl 真实统计。
          </p>
        </div>
        <div className="src-row"><span className="k">ASSIGNMENT</span><span className="v">A4 · Data</span></div>
        <div className="src-row"><span className="k">PROBLEM</span><span className="v"><code>deduplication</code>（tests/test_deduplication.py 官方测试桩）</span></div>
        <div className="src-row"><span className="k">LOCAL</span><span className="v"><span className="mode-badge sim">SIMULATION</span><div style={{ marginTop: 4, fontSize: 11.5 }}>cs336_data/ 脚手架：wet_files.py 的 is_english = TODO</div></span></div>
        <div className="src-row"><span className="k">TESTS</span><span className="v"><span className="mode-badge real">官方桩可对照</span><div style={{ marginTop: 4, fontSize: 11.5 }}>作者的实现落地后，用 tests/test_deduplication.py 验证本站参数下的行为</div></span></div>
        <div className="src-row"><span className="k">VERIFIED</span><span className="v"><div style={{ fontSize: 11.5 }}>vitest：MinHash 估计 vs 精确 Jaccard 误差 &lt; 0.1；64 段 banding 召回全部 5 个真实重复对</div></span></div>
        <div className="src-row"><span className="k">ASSIGNMENT PATH</span><span className="v mono" style={{ fontSize: 10.5 }}>assignment4-data/cs336_data/</span></div>
        <div className="src-row"><span className="k">GITHUB</span><span className="v"><a href="https://github.com/stanford-cs336/assignment4-data" target="_blank" rel="noreferrer" style={{ color: 'var(--blu)' }}>stanford-cs336/assignment4-data</a></span></div>
        <div className="blk" style={{ marginTop: 16 }}>
          <h4>ALGORITHM CHECK</h4>
          <p style={{ fontSize: 12 }}>
            签名相似度（估计）与精确 Jaccard 的对照列在候选对表里——差得越远，说明哈希数不够或文档太短。
          </p>
        </div>
      </div>
    </div>
  );
}
