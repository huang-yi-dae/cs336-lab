import { useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import type { Snapshot } from '../engine/types';
import {
  DEFAULT_CORPUS,
  applyMerge,
  countPairs,
  pretokenize,
  selectMostFrequentPair,
  symLabel,
  trainBpe,
  type Sym,
  type Word,
} from '../experiments/bpe';
import { Vcr } from '../components/Vcr';

const TARGET_MERGES = 12;
const MAX_MISS = 3;

interface GameState {
  words: Word[];
  merges: { a: Sym; b: Sym; count: number }[];
  score: number;
  streak: number;
  misses: number;
  status: 'playing' | 'won' | 'lost';
}

function initialState(corpus: string[]): GameState {
  return { words: pretokenize(corpus), merges: [], score: 0, streak: 0, misses: 0, status: 'playing' };
}

function totalSymbols(words: Word[]): number {
  return words.reduce((s, w) => s + w.syms.length * w.freq, 0);
}

export function BpeGame() {
  const [corpus, setCorpus] = useState<string[]>(DEFAULT_CORPUS);
  const [sel, setSel] = useState<{ w: number; s: number } | null>(null);
  const [hint, setHint] = useState<{ text: string; ok: boolean } | null>(null);
  const [auto, setAuto] = useState(false);

  const tlRef = useRef(new Timeline<GameState>(makeTrace(initialState(DEFAULT_CORPUS)), 350));
  const tl = useTimeline(tlRef.current);
  const g = tl.current().state;
  const initial = useMemo(() => initialState(corpus), [corpus]);

  const best = useMemo(() => selectMostFrequentPair(g.words), [g.words]);
  const topPairs = useMemo(() => {
    const pc = countPairs(g.words);
    return [...pc.values()].sort((x, y) => y.count - x.count || 0).slice(0, 5);
  }, [g.words]);

  function flash(text: string, ok: boolean) {
    setHint({ text, ok });
  }

  function restart() {
    setAuto(false);
    setSel(null);
    setHint(null);
    tlRef.current.replaceTrace(makeTrace(initialState(corpus)));
  }

  function switchCorpus(next: string[]) {
    setCorpus(next);
    setAuto(false);
    setSel(null);
    setHint(null);
    tlRef.current.replaceTrace(makeTrace(initialState(next)));
  }

  function onTile(w: number, s: number) {
    if (g.status !== 'playing' || auto) return;
    if (!sel) {
      setSel({ w, s });
      return;
    }
    if (sel.w === w && sel.s === s) {
      setSel(null);
      return;
    }
    if (sel.w !== w || s !== sel.s + 1) {
      flash('只能合并同一个词内相邻的两个瓷砖', false);
      setSel({ w, s });
      return;
    }
    const word = g.words[w];
    const a = word.syms[sel.s];
    const b = word.syms[s];
    if (best && a.every((x, i) => x === best.a[i]) && b.every((x, i) => x === best.b[i]) && a.length === best.a.length && b.length === best.b.length) {
      // 正确合并
      const gain = Math.round(10 * (1 + Math.min(g.streak, 5) * 0.5));
      const r = applyMerge(g.words, best);
      const next: GameState = {
        words: r.words,
        merges: [...g.merges, { a: best.a, b: best.b, count: best.count }],
        score: g.score + gain,
        streak: g.streak + 1,
        misses: g.misses,
        status: g.merges.length + 1 >= TARGET_MERGES ? 'won' : 'playing',
      };
      tlRef.current.appendSnapshot(next, {
        kind: 'merge',
        label: `合并 ${symLabel(best.a)}+${symLabel(best.b)} → ${symLabel([...best.a, ...best.b])}（出现 ${best.count} 次） +${gain}`,
      });
      setSel(null);
      flash(`正确！${symLabel(best.a)}+${symLabel(best.b)} 出现 ${best.count} 次，+${gain} 分`, true);
    } else {
      const next: GameState = { ...g, streak: 0, misses: g.misses + 1, status: g.misses + 1 >= MAX_MISS ? 'lost' : 'playing' };
      tlRef.current.appendSnapshot(next, {
        kind: 'miss',
        label: `错误合并 ${symLabel(a)}+${symLabel(b)}（该回合最高频是 ${best ? symLabel(best.a) + '+' + symLabel(best.b) : '—'}）`,
      });
      setSel(null);
      flash(best ? `不对。该回合最高频是 ${symLabel(best.a)}+${symLabel(best.b)}（×${best.count}）` : '没有可合并的对了', false);
    }
  }

  function useHint() {
    if (g.status !== 'playing' || auto) return;
    const next = { ...g, score: Math.max(0, g.score - 5) };
    tlRef.current.appendSnapshot(next, { kind: 'hint', label: '使用提示（-5 分）' });
    if (best) flash(`提示：最高频 pair 是 ${symLabel(best.a)} + ${symLabel(best.b)}（×${best.count}）`, true);
  }

  function autoTrain() {
    const run = trainBpe(corpus, TARGET_MERGES);
    const trace = makeTrace<GameState>({ ...initialState(corpus) });
    let cur = initialState(corpus);
    run.merges.forEach((m) => {
      const r = applyMerge(cur.words, m.pair);
      cur = {
        words: r.words,
        merges: [...cur.merges, { a: m.pair.a, b: m.pair.b, count: m.pair.count }],
        score: cur.score,
        streak: cur.streak,
        misses: cur.misses,
        status: 'playing',
      };
      trace.snapshots.push({
        step: trace.snapshots.length,
        state: { ...cur, words: cur.words.map((w) => ({ ...w, syms: w.syms.map((s) => [...s]) })) },
        event: { kind: 'merge', label: `合并 ${symLabel(m.pair.a)}+${symLabel(m.pair.b)} → ${symLabel([...m.pair.a, ...m.pair.b])}（×${m.pair.count}）` },
      });
    });
    setAuto(true);
    setSel(null);
    tlRef.current.replaceTrace(trace);
    flash('已切换为自动训练回放：这就是 train_bpe 的真实执行顺序（时间轴可拖动）', true);
  }

  const sym0 = totalSymbols(initial.words);
  const symN = totalSymbols(g.words);

  return (
    <div className="lab-grid">
      {/* ── 左：概念 + 控制 + 挑战 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            BPE 训练是一个循环：<b>统计相邻 pair 频次 → 合并最高频的一对 → 更新词表</b>。
            同频时取字典序更大的 pair（<span className="mono">max((freq, pair))</span>）。
            每合并一次，词汇表 +1，序列中的符号数下降——这就是「压缩」。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button className="btn" onClick={autoTrain} style={{ justifyContent: 'center' }}>
              ▶ 自动训练回放（train_bpe 真实顺序）
            </button>
            <button className="btn" onClick={useHint} disabled={g.status !== 'playing' || auto} style={{ justifyContent: 'center' }}>
              提示（-5 分）
            </button>
            <button className="btn" onClick={restart} style={{ justifyContent: 'center' }}>
              ↺ 重开一局
            </button>
          </div>
          <div className="ctl" style={{ marginTop: 12 }}>
            <label>语料</label>
            <select
              value={corpus === DEFAULT_CORPUS ? 'default' : 'custom'}
              onChange={(e) => switchCorpus(e.target.value === 'default' ? DEFAULT_CORPUS : DEFAULT_CORPUS.slice(0, 3))}
              style={{ flex: 1, background: 'var(--panel2)', color: 'var(--txt)', border: '1px solid var(--line2)', padding: '6px 8px', fontFamily: 'var(--mono)', fontSize: 11.5 }}
            >
              <option value="default">6 句（默认）</option>
              <option value="custom">3 句（短）</option>
            </select>
          </div>
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>目标：</b>完成 {TARGET_MERGES} 次正确合并，失误不超过 {MAX_MISS} 次。
            每次点中该回合真正的最高频 pair 得分；连续正确有连击加成。
            当前状态：<b>{g.status === 'won' ? '🎉 已通关' : g.status === 'lost' ? '💥 失误用尽' : '进行中'}</b>
          </div>
        </div>
      </div>

      {/* ── 中：可视化 + VCR + 检查器 ── */}
      <div className="lab-main">
        <div className="panel">
          <div className="panel-head">
            <span>BPE MERGE MACHINE · tiny-stories-corpus</span>
            <span className={`mode-badge ${auto ? 'real' : 'sim'}`}>{auto ? 'REPLAY · 真实算法顺序' : 'INTERACTIVE'}</span>
            <span className="t">{g.status === 'won' ? 'CLEAR' : g.status === 'lost' ? 'GAME OVER' : 'PLAYING'}</span>
          </div>
          <div className="readouts">
            <div className="ro"><div className="k">SCORE</div><div className="v mono">{g.score}</div></div>
            <div className="ro"><div className="k">STREAK</div><div className="v mono amb">×{(1 + Math.min(g.streak, 5) * 0.5).toFixed(1)}</div></div>
            <div className="ro"><div className="k">MERGES</div><div className="v mono">{g.merges.length}/{TARGET_MERGES}</div></div>
            <div className="ro"><div className="k">MISSES</div><div className="v mono amb">{g.misses}/{MAX_MISS}</div></div>
          </div>
          <div className="bpe-board">
            {g.words.map((w, wi) => (
              <div className="bpe-word" key={wi}>
                <span className="freq">×{w.freq}</span>
                <span className="tiles">
                  {w.syms.map((s, si) => (
                    <button
                      key={si}
                      className={`tile${sel && sel.w === wi && sel.s === si ? ' sel' : ''}`}
                      onClick={() => onTile(wi, si)}
                      title={`字节 ${s.join(' ')}`}
                    >
                      {symLabel(s) === '␣' ? <span className="sp">␣</span> : symLabel(s)}
                    </button>
                  ))}
                </span>
              </div>
            ))}
          </div>
          <div className="bpe-vocab">
            <span>VOCAB {256 + g.merges.length}:</span>
            {g.merges.map((m, i) => (
              <span key={i} className="vt new">{symLabel([...m.a, ...m.b])}</span>
            ))}
          </div>
          <div className="bpe-hint">
            {hint ? (
              <span className={hint.ok ? '' : 'warn'}><b>{hint.text}</b></span>
            ) : (
              <span>点击两个相邻瓷砖提交合并 · <b>选中该回合最高频 pair 才算对</b></span>
            )}
          </div>
        </div>
        <Vcr timeline={tl} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>PAIR FREQUENCY · TOP 5（实时统计）</span><span className="t">countPairs(words)</span></div>
          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {topPairs.map((p, i) => {
              const max = topPairs[0]?.count || 1;
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="mono" style={{ fontSize: 11.5, color: best && symLabel(p.a) === symLabel(best.a) && symLabel(p.b) === symLabel(best.b) ? 'var(--grn)' : 'var(--dim)', minWidth: 74 }}>
                    {symLabel(p.a)}+{symLabel(p.b)}
                  </span>
                  <div style={{ flex: 1, height: 10, background: 'var(--panel2)', border: '1px solid var(--line)' }}>
                    <div style={{ width: `${(p.count / max) * 100}%`, height: '100%', background: best && symLabel(p.a) === symLabel(best.a) && symLabel(p.b) === symLabel(best.b) ? 'var(--grn)' : 'var(--amb)', opacity: 0.85 }} />
                  </div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--faint)', minWidth: 28, textAlign: 'right' }}>×{p.count}</span>
                </div>
              );
            })}
            {topPairs.length === 0 && <span className="mono dim">没有可合并的 pair 了</span>}
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR</span><span className="t">snapshot #{tl.step}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            <div className="row"><span>符号总数（加权）</span><span className="v">{sym0} → {symN}（-{sym0 > 0 ? Math.round((1 - symN / sym0) * 100) : 0}%）</span></div>
            <div className="row"><span>词汇表大小</span><span className="v">{256 + g.merges.length} = 256 + {g.merges.length} merges</span></div>
            <div className="row"><span>唯一 pretoken 数</span><span className="v">{g.words.length}</span></div>
            <div className="row"><span>该回合最高频 pair</span><span className="v">{best ? `${symLabel(best.a)}+${symLabel(best.b)} ×${best.count}` : '—'}</span></div>
            <div className="explain">
              {tl.current().event ? <b>[{tl.current().event!.kind}]</b> : <b>[init]</b>} {tl.current().event?.label ?? '初始状态：GPT-2 正则预分词后的字节瓷砖'}
            </div>
          </div>
        </div>
      </div>

      {/* ── 右：源码面板 ── */}
      <div className="lab-right">
        <SourcePanelLazy experimentId="bpe-game" />
      </div>
    </div>
  );
}

// 延迟导入避免循环依赖问题（SourcePanel 引 sources.ts，体积小，直接引用即可）
import { SourcePanel } from '../components/SourcePanel';
function SourcePanelLazy({ experimentId }: { experimentId: string }) {
  return <SourcePanel experimentId={experimentId} />;
}
