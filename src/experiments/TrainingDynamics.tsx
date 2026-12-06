import { useEffect, useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import { SourcePanel } from '../components/SourcePanel';
import { Vcr } from '../components/Vcr';
import {
  DEFAULT_TRAIN_PARAMS,
  buildTrainingTrace,
  fmtTokens,
  lrAt,
  lossAt,
  type TrainParams,
  type TrainState,
} from '../experiments/training';

export function TrainingDynamics() {
  const [params, setParams] = useState<TrainParams>(DEFAULT_TRAIN_PARAMS);
  const [prediction, setPrediction] = useState('');
  const [predicted, setPredicted] = useState<number | null>(null);

  const trace = useMemo(() => buildTrainingTrace(params), [params]);
  const tlRef = useRef(new Timeline<TrainState>(trace, 420));
  const tl = useTimeline(tlRef.current);

  // 参数变化 → 重建 trace 并重置时间轴
  useEffect(() => {
    tlRef.current.replaceTrace(buildTrainingTrace(params));
  }, [params, trace]);

  const cur = tl.current().state;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // loss 曲线
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.parentElement!.getBoundingClientRect().width;
    const H = 300;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const padL = 46, padR = 14, padT = 18, padB = 26;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const lo = 2.0, hi = 7.5;

    // 网格
    ctx.strokeStyle = '#16212b';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#5b6b76';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const y = padT + (ih * i) / 5;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText((hi - ((hi - lo) * i) / 5).toFixed(1), padL - 8, y + 3);
    }
    ctx.textAlign = 'center';
    for (let s = 0; s <= 4; s++) {
      const x = padL + (iw * s) / 4;
      ctx.fillText(String(Math.round((params.totalSteps * s) / 4)), x, H - 8);
    }

    // warmup 区间标注
    const wx = padL + (iw * params.warmupIters) / params.totalSteps;
    ctx.fillStyle = 'rgba(245,166,35,.06)';
    ctx.fillRect(padL, padT, wx - padL, ih);
    ctx.fillStyle = '#4a3a1c';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'left';
    ctx.fillText('WARMUP', padL + 4, padT + 12);

    const step = tl.step;
    if (step >= 1) {
      // 完整曲线（暗）
      ctx.beginPath();
      for (let t = 1; t <= params.totalSteps; t++) {
        const px = padL + (iw * t) / params.totalSteps;
        const py = padT + (ih * (hi - Math.min(hi, lossAt(t, params)))) / (hi - lo);
        t === 1 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#1e3a30';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // 已播放曲线（亮）
      ctx.beginPath();
      for (let t = 1; t <= step; t++) {
        const px = padL + (iw * t) / params.totalSteps;
        const py = padT + (ih * (hi - Math.min(hi, lossAt(t, params)))) / (hi - lo);
        t === 1 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#35d0a5';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // 当前点
      const cx = padL + (iw * step) / params.totalSteps;
      const cy = padT + (ih * (hi - Math.min(hi, cur.loss))) / (hi - lo);
      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,166,35,.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, padT + ih);
      ctx.stroke();
      ctx.fillStyle = '#f5a623';
      ctx.font = '11px ui-monospace,monospace';
      ctx.textAlign = 'left';
      ctx.fillText(cur.loss.toFixed(3), Math.min(cx + 8, W - 60), cy - 6);
    } else {
      ctx.fillStyle = '#5b6b76';
      ctx.font = '12px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.fillText('按 ▶ 开始跑（或单步）', W / 2, H / 2);
    }
  }, [params, tl.step, cur.loss]);

  const finished = tl.step >= tl.total;
  const finalLoss = params.totalSteps >= 1 ? lossAt(params.totalSteps, params) : 0;

  function submitPrediction() {
    const v = Number(prediction);
    if (!Number.isFinite(v) || v <= 0) return;
    setPredicted(v);
  }

  return (
    <div className="lab-grid">
      {/* ── 左：概念 + 控制 + 挑战 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            训练循环每步做四件事：<b>取 batch → 前向 → 反向 → AdamW 更新</b>。
            学习率先线性 warmup 再余弦衰减（右侧曲线即真实
            <span className="mono"> get_cosine_lr</span>）。loss 下降来自优化动态，不是魔法。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          <div className="ctl">
            <label>max LR</label>
            <input
              type="range"
              min={-4.5}
              max={-2.5}
              step={0.05}
              value={Math.log10(params.maxLr)}
              onChange={(e) => setParams({ ...params, maxLr: Math.pow(10, Number(e.target.value)) })}
            />
            <span className="val">{params.maxLr.toExponential(1)}</span>
          </div>
          <div className="ctl">
            <label>warmup</label>
            <input type="range" min={0} max={60} value={params.warmupIters} onChange={(e) => setParams({ ...params, warmupIters: Number(e.target.value) })} />
            <span className="val">{params.warmupIters} 步</span>
          </div>
          <div className="ctl">
            <label>总步数</label>
            <input type="range" min={60} max={480} step={20} value={params.totalSteps} onChange={(e) => setParams({ ...params, totalSteps: Number(e.target.value), cosineCycleIters: Number(e.target.value) })} />
            <span className="val">{params.totalSteps}</span>
          </div>
          <div className="ctl">
            <label>噪声</label>
            <input type="range" min={0} max={60} value={params.noiseAmp * 100} onChange={(e) => setParams({ ...params, noiseAmp: Number(e.target.value) / 100 })} />
            <span className="val">{params.noiseAmp.toFixed(2)}</span>
          </div>
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>预测终局 loss：</b>先填一个预测值，再把时间轴拖到终点，看谁更准。
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input
                value={prediction}
                onChange={(e) => setPrediction(e.target.value)}
                placeholder="如 3.60"
                style={{ flex: 1, background: 'var(--panel2)', border: '1px solid var(--line2)', color: 'var(--txt)', padding: '8px 10px', fontFamily: 'var(--mono)', fontSize: 12 }}
              />
              <button className="btn" style={{ minHeight: 36, padding: '4px 12px' }} onClick={submitPrediction}>锁定</button>
            </div>
            {predicted !== null && (
              <div style={{ marginTop: 8 }} className="mono">
                预测 {predicted.toFixed(3)} · 实际 <b style={{ color: 'var(--grn)' }}>{finalLoss.toFixed(3)}</b> · 误差 {Math.abs(predicted - finalLoss).toFixed(3)}
                {finished ? '' : '（跑到终点后为最终值）'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── 中：训练监控台 ── */}
      <div className="lab-main">
        <div className="panel">
          <div className="panel-head">
            <span className="rec" style={{ color: 'var(--red)' }}>● REC</span>
            <span>TRAINING MONITOR · minimal-lm-run</span>
            <span className="mode-badge sim">SIMULATION · 动力学仿真</span>
            <span className="mode-badge real">LR = 真实 get_cosine_lr</span>
            <span className="t">{finished ? 'COMPLETE' : tl.playing ? 'RUNNING' : tl.step ? 'PAUSED' : 'IDLE'}</span>
          </div>
          <div className="readouts">
            <div className="ro"><div className="k">STEP</div><div className="v mono">{tl.step} / {tl.total}</div></div>
            <div className="ro"><div className="k">LOSS</div><div className="v mono amb">{tl.step ? cur.loss.toFixed(3) : '—'}</div></div>
            <div className="ro"><div className="k">LR (COSINE)</div><div className="v mono blu">{tl.step ? cur.lr.toExponential(1) : '—'}</div></div>
            <div className="ro"><div className="k">TOKENS</div><div className="v mono">{fmtTokens(cur.tokens)}</div></div>
          </div>
          <div style={{ padding: 14, background: '#0a0f14' }}>
            <canvas ref={canvasRef} style={{ display: 'block', width: '100%' }} />
          </div>
        </div>
        <Vcr timeline={tl} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>LR SCHEDULE · 当前参数下的学习率曲线</span><span className="t">get_cosine_lr(it)</span></div>
          <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'flex-end', gap: 2, height: 90 }}>
            {Array.from({ length: Math.min(60, params.totalSteps) }, (_, i) => {
              const it = Math.round((i / Math.min(60, params.totalSteps)) * params.totalSteps);
              const lr = lrAt(it, params);
              const h = (lr / params.maxLr) * 100;
              const active = it <= tl.step;
              return (
                <div
                  key={i}
                  title={`it=${it} lr=${lr.toExponential(2)}`}
                  style={{ flex: 1, height: `${Math.max(2, h)}%`, background: active ? 'var(--blu)' : 'var(--line2)', opacity: active ? 0.9 : 0.5 }}
                />
              );
            })}
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR</span><span className="t">snapshot #{tl.step}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            <div className="row"><span>当前 step</span><span className="v">{tl.step}</span></div>
            <div className="row"><span>loss（仿真）</span><span className="v">{tl.step ? cur.loss.toFixed(4) : '—'}</span></div>
            <div className="row"><span>lr（真实公式）</span><span className="v">{tl.step ? cur.lr.toExponential(3) : '—'}</span></div>
            <div className="row"><span>已跑 tokens</span><span className="v">{fmtTokens(cur.tokens)}（{params.tokPerStep}/step）</span></div>
            <div className="row"><span>终局 loss（仿真）</span><span className="v">{finalLoss.toFixed(4)}</span></div>
            <div className="explain">
              {tl.current().event ? <b>[{tl.current().event!.kind}]</b> : <b>[init]</b>} {tl.current().event?.label ?? '初始状态：模型已初始化，尚未取 batch'}
            </div>
          </div>
        </div>
      </div>

      {/* ── 右：源码面板 ── */}
      <div className="lab-right">
        <SourcePanel experimentId="training-dynamics" />
      </div>
    </div>
  );
}
