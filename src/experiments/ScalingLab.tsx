import { useEffect, useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import { Vcr } from '../components/Vcr';
import {
  BUDGETS,
  chinchillaN,
  computeForLoss,
  fitPowerLaw,
  fmtC,
  fmtN,
  optimalPoints,
  predictLoss,
  rowsAtBudget,
  tokensFor,
} from '../experiments/scaling';

/** IsoFLOPs 图：某预算下 loss vs 参数量（对数轴），真实数据点 + 最优点 */
function IsoflopsChart({ budget }: { budget: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rows = useMemo(() => rowsAtBudget(budget), [budget]);
  const best = useMemo(() => rows.reduce((m, r) => (r.loss < m.loss ? r : m), rows[0]), [rows]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.parentElement!.getBoundingClientRect().width;
    const H = 280;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const padL = 48, padR = 16, padT = 16, padB = 30;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const xs = rows.map((r) => r.params);
    const xMin = Math.log10(Math.min(...xs)) - 0.05;
    const xMax = Math.log10(Math.max(...xs)) + 0.05;
    const yMin = Math.min(...rows.map((r) => r.loss)) - 0.15;
    const yMax = Math.max(...rows.map((r) => r.loss)) + 0.15;
    const X = (n: number) => padL + ((Math.log10(n) - xMin) / (xMax - xMin)) * iw;
    const Y = (l: number) => padT + ((yMax - l) / (yMax - yMin)) * ih;

    // 网格
    ctx.strokeStyle = '#16212b';
    ctx.fillStyle = '#5b6b76';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ih * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText((yMax - ((yMax - yMin) * i) / 4).toFixed(1), padL - 6, y + 3);
    }
    ctx.textAlign = 'center';
    for (let i = 0; i <= 4; i++) {
      const x = padL + (iw * i) / 4;
      const n = Math.pow(10, xMin + ((xMax - xMin) * i) / 4);
      ctx.fillText(fmtN(n), x, H - 10);
    }

    // 曲线（连接真实点）
    ctx.beginPath();
    rows.forEach((r, i) => (i === 0 ? ctx.moveTo(X(r.params), Y(r.loss)) : ctx.lineTo(X(r.params), Y(r.loss))));
    ctx.strokeStyle = 'rgba(53,208,165,.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 真实数据点
    rows.forEach((r) => {
      ctx.fillStyle = '#35d0a5';
      ctx.beginPath();
      ctx.arc(X(r.params), Y(r.loss), 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // 最优点
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(X(best.params), Y(best.loss), 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f5a623';
    ctx.font = '11px ui-monospace,monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`最优 N=${fmtN(best.params)} · L=${best.loss.toFixed(3)}`, Math.min(X(best.params) + 14, W - 190), Y(best.loss) - 10);

    // 轴标签
    ctx.fillStyle = '#5b6b76';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'center';
    ctx.fillText('参数量 N（log）', padL + iw / 2, H - 22 + 12);
  }, [rows, best]);

  return (
    <div className="panel">
      <div className="panel-head">
        <span>ISOFLOPs · C = {fmtC(budget)}</span>
        <span className="mode-badge real">REAL · 作者的实验数据</span>
        <span className="t">8 个真实训练点</span>
      </div>
      <div style={{ padding: 14 }}>
        <canvas ref={ref} style={{ display: 'block', width: '100%' }} />
      </div>
    </div>
  );
}

/** 缩放定律图：包络点 + 拟合曲线 */
function ScalingChart({ budget }: { budget: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const opts = useMemo(() => optimalPoints(), []);
  const fit = useMemo(() => fitPowerLaw(opts.map((o) => ({ x: o.budget, y: o.bestLoss }))), [opts]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.parentElement!.getBoundingClientRect().width;
    const H = 260;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const padL = 48, padR = 16, padT = 16, padB = 30;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const cMin = Math.log10(BUDGETS[0]) - 0.1;
    const cMax = Math.log10(BUDGETS[BUDGETS.length - 1]) + 0.1;
    const yMin = 3.5;
    const yMax = 6.1;
    const X = (c: number) => padL + ((Math.log10(c) - cMin) / (cMax - cMin)) * iw;
    const Y = (l: number) => padT + ((yMax - l) / (yMax - yMin)) * ih;

    ctx.strokeStyle = '#16212b';
    ctx.fillStyle = '#5b6b76';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ih * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText((yMax - ((yMax - yMin) * i) / 4).toFixed(1), padL - 6, y + 3);
    }
    ctx.textAlign = 'center';
    for (let i = 0; i <= 4; i++) {
      const x = padL + (iw * i) / 4;
      const c = Math.pow(10, cMin + ((cMax - cMin) * i) / 4);
      ctx.fillText(fmtC(c), x, H - 10);
    }

    // 拟合曲线（真实最小二乘）
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const c = Math.pow(10, cMin + ((cMax - cMin) * i) / 100);
      const l = predictLoss(c, fit);
      const x = X(c);
      const y = Y(Math.min(yMax, Math.max(yMin, l)));
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#4cc3ff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // E 渐近线
    ctx.strokeStyle = 'rgba(156,123,255,.6)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, Y(fit.E));
    ctx.lineTo(W - padR, Y(fit.E));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#9b7bff';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`E ≈ ${fit.E.toFixed(2)}（不可达损失）`, padL + 4, Y(fit.E) - 5);

    // 包络真实点
    opts.forEach((o) => {
      ctx.fillStyle = '#35d0a5';
      ctx.beginPath();
      ctx.arc(X(o.budget), Y(o.bestLoss), 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 当前预算标记
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(budget), padT);
    ctx.lineTo(X(budget), padT + ih);
    ctx.stroke();
    ctx.fillStyle = '#f5a623';
    ctx.textAlign = 'center';
    ctx.fillText(`C=${fmtC(budget)}`, X(budget), padT - 4);

    ctx.fillStyle = '#5b6b76';
    ctx.textAlign = 'center';
    ctx.fillText('训练算力 C（FLOPs，log）', padL + iw / 2, H - 18);
  }, [fit, opts, budget]);

  return (
    <div className="panel" style={{ marginTop: 14 }}>
      <div className="panel-head">
        <span>SCALING LAW · L(C) = E + A·C^(−α)（浏览器内最小二乘拟合）</span>
        <span className="mode-badge real">REAL 拟合</span>
        <span className="t">R² = {fit.r2.toFixed(4)}</span>
      </div>
      <div style={{ padding: 14 }}>
        <canvas ref={ref} style={{ display: 'block', width: '100%' }} />
      </div>
      <div className="readouts" style={{ borderTop: '1px solid var(--line)' }}>
        <div className="ro"><div className="k">E（不可达损失）</div><div className="v mono" style={{ fontSize: 15 }}>{fit.E.toFixed(3)}</div></div>
        <div className="ro"><div className="k">A</div><div className="v mono blu" style={{ fontSize: 15 }}>{fit.A.toExponential(2)}</div></div>
        <div className="ro"><div className="k">α</div><div className="v mono amb" style={{ fontSize: 15 }}>{fit.alpha.toFixed(4)}</div></div>
        <div className="ro"><div className="k">R²</div><div className="v mono" style={{ fontSize: 15 }}>{fit.r2.toFixed(4)}</div></div>
      </div>
    </div>
  );
}

export function ScalingLab() {
  const [ratio, setRatio] = useState(20);
  const [guessC, setGuessC] = useState('');
  const [revealed, setRevealed] = useState<{ target: number; actual: number } | null>(null);

  const opts = useMemo(() => optimalPoints(), []);
  const fit = useMemo(() => fitPowerLaw(opts.map((o) => ({ x: o.budget, y: o.bestLoss }))), [opts]);
  const tlRef = useRef(
    new Timeline<number>({
      snapshots: BUDGETS.map((c, i) => ({ step: i, state: c, event: { kind: 'budget', label: `算力 ${fmtC(c)}：最优 N=${fmtN(opts[i].bestParams)}，loss=${opts[i].bestLoss.toFixed(3)}` } })),
    }, 600),
  );
  const tl = useTimeline(tlRef.current);
  const budget = tl.current().state;
  const cur = opts[BUDGETS.indexOf(budget)];

  return (
    <div className="lab-grid">
      {/* ── 左 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            同样的算力，大模型少训几步、小模型多训几步——<b>每个预算存在一个计算最优的模型规模</b>。
            把每个预算的最优 loss 连起来，就得到 scaling law：<span className="mono">L(C) = E + A·C^(−α)</span>。
            本页所有点都是你 A3 作业的真实实验结果，拟合在浏览器里真实计算。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          <div className="ctl">
            <label>算力预算 C</label>
            <input type="range" min={0} max={BUDGETS.length - 1} value={BUDGETS.indexOf(budget)} onChange={(e) => tl.jumpTo(Number(e.target.value))} />
            <span className="val">{fmtC(budget)}</span>
          </div>
          <div className="ctl">
            <label>D/N 比</label>
            <input type="range" min={5} max={40} value={ratio} onChange={(e) => setRatio(Number(e.target.value))} />
            <span className="val">{ratio}</span>
          </div>
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>反解挑战：</b>要把 loss 压到 <b>4.50</b>，大约需要多少算力？先猜一个（FLOPs，科学计数法如 2e20），
            <button className="btn" style={{ minHeight: 30, padding: '2px 12px', fontSize: 11, margin: '6px 0' }} onClick={() => setRevealed({ target: 4.5, actual: computeForLoss(4.5, fit) })}>揭示答案</button>
            {revealed && (
              <div className="mono" style={{ marginTop: 6, fontSize: 11.5 }}>
                拟合律反解：C ≈ <b style={{ color: 'var(--grn)' }}>{revealed.actual.toExponential(2)}</b> FLOPs
                （≈ {fmtN(Math.sqrt(revealed.actual / (6 * ratio)))} 参数 + {fmtN(tokensFor(Math.sqrt(revealed.actual / (6 * ratio)), revealed.actual))} tokens，D/N={ratio}）
                {guessC && Number.isFinite(Number(guessC)) && (
                  <> · 你的猜测 {Number(guessC).toExponential(2)}，误差 {Math.abs(Math.log10(Number(guessC)) - Math.log10(revealed.actual)).toFixed(2)} 个数量级</>
                )}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input
                value={guessC}
                onChange={(e) => setGuessC(e.target.value)}
                placeholder="如 2e20"
                style={{ flex: 1, background: 'var(--panel2)', border: '1px solid var(--line2)', color: 'var(--txt)', padding: '8px 10px', fontFamily: 'var(--mono)', fontSize: 12 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── 中 ── */}
      <div className="lab-main">
        <IsoflopsChart budget={budget} />
        <Vcr timeline={tl} />
        <ScalingChart budget={budget} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR</span><span className="t">snapshot #{tl.step}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            <div className="row"><span>当前预算 C</span><span className="v">{budget.toExponential(2)} FLOPs</span></div>
            <div className="row"><span>真实最优 N</span><span className="v">{fmtN(cur.bestParams)}</span></div>
            <div className="row"><span>真实最优 loss</span><span className="v">{cur.bestLoss.toFixed(4)}</span></div>
            <div className="row"><span>D_opt = C/(6N)</span><span className="v">{fmtN(cur.dOpt)} tokens</span></div>
            <div className="row"><span>Chinchilla 估计 N*（D/N={ratio}）</span><span className="v">{fmtN(chinchillaN(budget, ratio))}</span></div>
            <div className="row"><span>拟合预测 loss(C)</span><span className="v">{predictLoss(budget, fit).toFixed(4)}</span></div>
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
            图表里的每个点都是<b>真实实验数据</b>：你 A3 作业跑出的 72 条等算力记录（9 个预算 × 8 个规模）。
            幂律拟合是浏览器内对真实包络线做最小二乘（非模拟曲线）。
          </p>
        </div>
        <div className="src-row"><span className="k">ASSIGNMENT</span><span className="v">A3 · Scaling</span></div>
        <div className="src-row"><span className="k">DATA</span><span className="v"><code>data/isoflops_curves.json</code><div style={{ marginTop: 4, fontSize: 11.5 }}>72 行：parameters × compute_budget → final_loss</div></span></div>
        <div className="src-row"><span className="k">SOURCE</span><span className="v"><span className="mode-badge real">REAL · 实验数据</span><div style={{ marginTop: 4, fontSize: 11.5 }}>assignment3-scaling/data/isoflops_curves.json（作者本地作业副本，只读引用）</div></span></div>
        <div className="src-row"><span className="k">FIT</span><span className="v"><span className="mode-badge real">REAL 计算</span><div style={{ marginTop: 4, fontSize: 11.5 }}>L(C)=E+A·C^(−α) 最小二乘，R²={fit.r2.toFixed(4)}；C≈6ND 为课程算力公式</div></span></div>
        <div className="src-row"><span className="k">ASSIGNMENT PATH</span><span className="v mono" style={{ fontSize: 10.5 }}>assignment3-scaling/data/isoflops_curves.json</span></div>
        <div className="src-row"><span className="k">GITHUB</span><span className="v"><a href="https://github.com/stanford-cs336/assignment3-scaling" target="_blank" rel="noreferrer" style={{ color: 'var(--blu)' }}>stanford-cs336/assignment3-scaling</a><div style={{ marginTop: 4, fontSize: 11.5 }}>作业 harness（app/client/budget）；scaling-law 拟合问题对应 lecture 09/11</div></span></div>
      </div>
    </div>
  );
}
