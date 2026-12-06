import { useEffect, useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import { SourcePanel } from '../components/SourcePanel';
import { Vcr } from '../components/Vcr';
import {
  DEFAULT_ROPE,
  applyRope,
  attentionScore,
  invFreq,
  relativePositionScores,
  ropeAngle,
  type RopeConfig,
} from '../experiments/rope';

const POS_STEPS = 16;
const Q_VEC = [0.9, -0.4, 0.6, 0.8, -0.7, 0.3, 0.5, -0.9, 0.2, 0.6, -0.5, 0.4, 0.8, -0.2, 0.7, 0.1];
const K_VEC = [0.3, 0.7, -0.6, 0.2, 0.5, -0.8, 0.4, 0.6, -0.3, 0.5, 0.7, -0.4, 0.2, 0.9, -0.6, 0.3];

export function RopeVisualizer() {
  const [cfg, setCfg] = useState<RopeConfig>(DEFAULT_ROPE);
  const [useRope, setUseRope] = useState(true);
  const [pos, setPos] = useState(4);

  // 位置时间轴：0..POS_STEPS-1 每步一个快照（VCR 可播放/单步/回放）
  const tlRef = useRef(
    new Timeline<number>(
      {
        snapshots: Array.from({ length: POS_STEPS }, (_, i) => ({
          step: i,
          state: i,
          event: i === 0 ? null : { kind: 'pos', label: `位置 ${i}：第 0 对旋转 ${((i * invFreq(0, DEFAULT_ROPE)) % (Math.PI * 2)).toFixed(2)} rad` },
        })),
      },
      500,
    ),
  );
  const tl = useTimeline(tlRef.current);
  const shownPos = tl.current().state;

  useEffect(() => {
    setPos(shownPos);
  }, [shownPos]);

  const qRot = useMemo(() => applyRope(Q_VEC.slice(0, cfg.dK), pos, cfg), [cfg, pos]);
  const kRot = useMemo(() => applyRope(K_VEC.slice(0, cfg.dK), pos, cfg), [cfg, pos]);
  const score = attentionScore(Q_VEC.slice(0, cfg.dK), K_VEC.slice(0, cfg.dK), pos, pos, cfg, useRope);
  const rel = useMemo(() => relativePositionScores(Q_VEC.slice(0, cfg.dK), K_VEC.slice(0, cfg.dK), 8, cfg), [cfg]);

  const vecCanvas = useRef<HTMLCanvasElement>(null);
  const dialCanvas = useRef<HTMLCanvasElement>(null);

  // 矢量图：旋转前（暗虚线）→ 旋转后（绿实线）
  useEffect(() => {
    const cv = vecCanvas.current;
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

    const cx = W / 2;
    const cy = H / 2;
    const scale = Math.min(W, H) / 2 - 46;

    // 网格与坐标轴
    ctx.strokeStyle = '#16212b';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * (scale / 2), 16);
      ctx.lineTo(cx + i * (scale / 2), H - 16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, cy + i * (scale / 2));
      ctx.lineTo(W - 16, cy + i * (scale / 2));
      ctx.stroke();
    }
    ctx.strokeStyle = '#273845';
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(W - 16, cy);
    ctx.moveTo(cx, 16);
    ctx.lineTo(cx, H - 16);
    ctx.stroke();

    // 用前两个分量画 2D 投影
    const draw = (v: number[], color: string, dash: boolean, label: string) => {
      const x = cx + v[0] * scale;
      const y = cy - v[1] * scale;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '11px ui-monospace,monospace';
      ctx.fillText(label, x + 8, y - 6);
    };

    const before = Q_VEC.slice(0, cfg.dK);
    draw(before, '#5b6b76', true, 'q (旋转前)');
    draw(qRot, '#35d0a5', false, `R(q, ${pos})`);

    // 旋转弧（第 0 对）
    const ang = ropeAngle(pos, 0, cfg);
    ctx.strokeStyle = 'rgba(245,166,35,.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, -ang, 0, ang > 0);
    ctx.stroke();
    ctx.fillStyle = '#f5a623';
    ctx.font = '11px ui-monospace,monospace';
    ctx.fillText(`pair0 旋转 ${ang.toFixed(2)} rad`, cx + 32, cy - 30);
  }, [cfg, pos, qRot]);

  // 每个二维对的旋转表盘
  useEffect(() => {
    const cv = dialCanvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.parentElement!.getBoundingClientRect().width;
    const n = cfg.dK / 2;
    const cell = Math.min(96, (W - 20) / n);
    const H = cell + 30;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (let k = 0; k < n; k++) {
      const ox = 10 + k * cell + cell / 2;
      const oy = 20 + cell / 2 - 12;
      const r = cell / 2 - 16;
      // 表盘
      ctx.strokeStyle = '#273845';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.stroke();
      // 刻度（频率越高刻度越密）
      const freq = invFreq(k, cfg);
      const ticks = Math.min(24, Math.max(4, Math.round(freq * 12)));
      for (let t = 0; t < ticks; t++) {
        const a = (t / ticks) * Math.PI * 2;
        ctx.strokeStyle = '#1e2a33';
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r);
        ctx.lineTo(ox + Math.cos(a) * (r - 4), oy + Math.sin(a) * (r - 4));
        ctx.stroke();
      }
      // 指针（当前位置角度）
      const ang = ropeAngle(pos, k, cfg);
      ctx.strokeStyle = '#35d0a5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(-ang) * r, oy + Math.sin(-ang) * r);
      ctx.stroke();
      ctx.fillStyle = '#35d0a5';
      ctx.beginPath();
      ctx.arc(ox, oy, 3, 0, Math.PI * 2);
      ctx.fill();
      // 标签
      ctx.fillStyle = '#5b6b76';
      ctx.font = '10px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`pair ${k}`, ox, oy + r + 14);
      ctx.fillStyle = '#8a9aa6';
      ctx.fillText(`θ=${freq.toExponential(1)}`, ox, oy + r + 26);
    }
    ctx.textAlign = 'left';
  }, [cfg, pos]);

  return (
    <div className="lab-grid">
      {/* ── 左：概念 + 控制 + 挑战 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            RoPE 不把位置加进 embedding，而是<b>按位置旋转</b>查询/键向量的每一对二维分量。
            第 k 对的角速度 θ^(−2k/d_k) 随 k 增大而变慢——低频对编码长程，高频对编码局部。
            关键性质：<b>旋转后的点积只依赖相对距离 (m−n)</b>。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          <div className="ctl">
            <label>位置 pos</label>
            <input type="range" min={0} max={POS_STEPS - 1} value={pos} onChange={(e) => { setPos(Number(e.target.value)); tl.jumpTo(Number(e.target.value)); }} />
            <span className="val">{pos}</span>
          </div>
          <div className="ctl">
            <label>θ (theta)</label>
            <input
              type="range"
              min={2}
              max={5}
              step={0.01}
              value={Math.log10(cfg.theta)}
              onChange={(e) => setCfg({ ...cfg, theta: Math.pow(10, Number(e.target.value)) })}
            />
            <span className="val">{cfg.theta >= 1000 ? (cfg.theta / 1000).toFixed(1) + 'K' : cfg.theta.toFixed(0)}</span>
          </div>
          <div className="ctl">
            <label>d_k</label>
            <input type="range" min={2} max={4} value={cfg.dK / 4} onChange={(e) => setCfg({ ...cfg, dK: Number(e.target.value) * 4 })} />
            <span className="val">{cfg.dK}</span>
          </div>
          <div className="ctl">
            <label>RoPE</label>
            <button className="btn" style={{ minHeight: 34, padding: '4px 14px' }} onClick={() => setUseRope(!useRope)}>
              {useRope ? 'ON（旋转）' : 'OFF（对照）'}
            </button>
          </div>
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>试一试：</b>把 θ 从 10K 调到 100，观察 pair 3 的指针——频率变高，同样 pos 下旋转更快。
            再关掉 RoPE 看下方分数表：<b>没有 RoPE 时分数与距离无关</b>；打开后随距离振荡。
          </div>
        </div>
      </div>

      {/* ── 中：可视化 + VCR + 检查器 ── */}
      <div className="lab-main">
        <div className="panel">
          <div className="panel-head">
            <span>ROTATION VIEW · q 向量在位置 {pos}（前两维投影）</span>
            <span className="mode-badge real">REAL · 复刻 rope.py</span>
            <span className="t">{useRope ? 'ROPE ON' : 'ROPE OFF'}</span>
          </div>
          <div style={{ padding: 14 }}>
            <canvas ref={vecCanvas} style={{ display: 'block', width: '100%' }} />
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>PAIR DIALS · 每对二维分量的旋转表盘</span><span className="t">θ^(−2k/d_k)</span></div>
          <div style={{ padding: 14 }}>
            <canvas ref={dialCanvas} style={{ display: 'block', width: '100%' }} />
          </div>
        </div>
        <Vcr timeline={tl} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>RELATIVE POSITION · 注意力分数 vs 相对距离</span><span className="t">⟨R(q,m),R(k,n)⟩</span></div>
          <div style={{ padding: '12px 14px' }}>
            {rel.map((r) => {
              const maxAbs = Math.max(...rel.map((x) => Math.abs(x.score)), 1e-6);
              const w = (Math.abs(r.score) / maxAbs) * 50;
              return (
                <div key={r.delta} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--faint)', minWidth: 44 }}>m−n={r.delta > 0 ? '+' : ''}{r.delta}</span>
                  <div style={{ flex: 1, height: 10, background: 'var(--panel2)', border: '1px solid var(--line)', position: 'relative' }}>
                    <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'var(--line2)' }} />
                    <div style={{ position: 'absolute', left: r.score >= 0 ? '50%' : `${50 - w}%`, width: `${w}%`, top: 0, bottom: 0, background: r.score >= 0 ? 'var(--grn)' : 'var(--amb)', opacity: 0.85 }} />
                  </div>
                  <span className="mono" style={{ fontSize: 10.5, color: 'var(--dim)', minWidth: 52, textAlign: 'right' }}>{r.score.toFixed(3)}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR</span><span className="t">pos {pos} · d_k {cfg.dK} · θ {cfg.theta.toExponential(1)}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            <div className="row"><span>q·k / √d_k（当前）</span><span className="v">{score.toFixed(4)}</span></div>
            <div className="row"><span>pair 0 角度</span><span className="v">{ropeAngle(pos, 0, cfg).toFixed(3)} rad</span></div>
            <div className="row"><span>pair {cfg.dK / 2 - 1} 角度（最慢）</span><span className="v">{ropeAngle(pos, cfg.dK / 2 - 1, cfg).toFixed(3)} rad</span></div>
            <div className="row"><span>R(q) 前两个分量</span><span className="v">[{qRot[0].toFixed(3)}, {qRot[1].toFixed(3)}]</span></div>
            <div className="explain">
              <b>[pos {tl.current().state}]</b> {tl.current().event?.label ?? '位置 0：旋转角为 0，向量原样输出'}
            </div>
          </div>
        </div>
      </div>

      {/* ── 右：源码面板 ── */}
      <div className="lab-right">
        <SourcePanel experimentId="rope-visualizer" />
      </div>
    </div>
  );
}
