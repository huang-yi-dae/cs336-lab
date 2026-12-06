import { useEffect, useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import { Vcr } from '../components/Vcr';
import { DEFAULT_GRPO, challengeVerdict, runGrpo, type GrpoParams, type IterSnapshot } from '../experiments/grpo';

/** 策略分布条形图 + 真实奖励均值标记 */
function PolicyBars({ snap, params }: { snap: IterSnapshot; params: GrpoParams }) {
  const maxMean = Math.max(...params.rewardMeans);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 170, padding: '10px 4px 0' }}>
      {snap.policy.map((p, i) => {
        const mean = params.rewardMeans[i];
        const isBest = mean === maxMean;
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span className="mono" style={{ fontSize: 10, color: 'var(--faint)' }}>{p.toFixed(2)}</span>
            <div style={{ width: '100%', height: 110, display: 'flex', alignItems: 'flex-end', position: 'relative' }}>
              {/* 真实奖励均值标记线 */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: `${(mean / 1) * 100}%`,
                  height: 1,
                  background: isBest ? 'var(--amb)' : 'var(--line2)',
                }}
                title={`真实期望奖励 ${mean}`}
              />
              <div
                style={{
                  width: '100%',
                  height: `${p * 100}%`,
                  background: p > 0.2 ? 'var(--grn)' : p > 0.05 ? 'var(--amb)' : 'var(--line2)',
                  minHeight: 2,
                }}
              />
            </div>
            <span className="mono" style={{ fontSize: 10, color: isBest ? 'var(--amb)' : 'var(--faint)' }}>a{i}</span>
          </div>
        );
      })}
    </div>
  );
}

/** 奖励曲线（每轮组均值） */
function RewardCurve({ snaps, step, optimal }: { snaps: IterSnapshot[]; step: number; optimal: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.parentElement!.getBoundingClientRect().width;
    const H = 140;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const padL = 36, padR = 10, padT = 10, padB = 18;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const lo = 0;
    const hi = 1;
    const X = (i: number) => padL + (i / Math.max(1, snaps.length - 1)) * iw;
    const Y = (r: number) => padT + ((hi - r) / (hi - lo)) * ih;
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
      ctx.fillText((hi - ((hi - lo) * i) / 4).toFixed(1), padL - 6, y + 3);
    }
    // 最优奖励参考线
    ctx.strokeStyle = 'rgba(245,166,35,.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, Y(optimal));
    ctx.lineTo(W - padR, Y(optimal));
    ctx.stroke();
    ctx.setLineDash([]);
    // 曲线
    ctx.beginPath();
    snaps.forEach((s, i) => (i === 0 ? ctx.moveTo(X(i), Y(s.meanReward)) : ctx.lineTo(X(i), Y(s.meanReward))));
    ctx.strokeStyle = 'rgba(53,208,165,.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= step; i++) {
      const s = snaps[i];
      i === 0 ? ctx.moveTo(X(i), Y(s.meanReward)) : ctx.lineTo(X(i), Y(s.meanReward));
    }
    ctx.strokeStyle = '#35d0a5';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    const cx = X(step);
    const cy = Y(snaps[step].meanReward);
    ctx.fillStyle = '#f5a623';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }, [snaps, step, optimal]);
  return (
    <div className="panel" style={{ marginTop: 14 }}>
      <div className="panel-head"><span>GROUP REWARD · 每轮组均值</span><span className="t">step {step}</span></div>
      <div style={{ padding: 12 }}>
        <canvas ref={ref} style={{ display: 'block', width: '100%' }} />
      </div>
    </div>
  );
}

export function GrpoLab() {
  const [params, setParams] = useState<GrpoParams>(DEFAULT_GRPO);

  const snaps = useMemo(() => runGrpo(params), [params]);
  const verdict = useMemo(() => challengeVerdict(snaps, params), [snaps, params]);
  const optimal = useMemo(() => Math.max(...params.rewardMeans), [params]);

  const tlRef = useRef(
    new Timeline<number>({
      snapshots: snaps.map((s, i) => ({
        step: i,
        state: i,
        event: { kind: 'iter', label: `第 ${s.iter} 轮：组均值奖励 ${s.meanReward.toFixed(3)} · 熵 ${s.entropy.toFixed(3)} · KL ${s.kl.toFixed(3)}` },
      })),
    }, 120),
  );
  const tl = useTimeline(tlRef.current);
  const snap = snaps[Math.min(tl.step, snaps.length - 1)];

  return (
    <div className="lab-grid">
      {/* ── 左 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            GRPO 不需要价值网络：对同一个 prompt 采样<b>一组</b>回答，用<b>组内相对优势</b>
            <span className="mono"> A=(r−mean)/std </span>
            代替绝对优势做策略梯度，再用 <span className="mono">β·KL</span> 把策略拉住别偏离参考策略太远。
            β 太小→熵坍缩只会一种答法；β 太大→什么也没学到。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          <div className="ctl">
            <label>组大小 G</label>
            <input type="range" min={4} max={32} step={4} value={params.groupSize} onChange={(e) => setParams({ ...params, groupSize: Number(e.target.value) })} />
            <span className="val">{params.groupSize}</span>
          </div>
          <div className="ctl">
            <label>学习率 η</label>
            <input type="range" min={5} max={100} value={params.lr * 100} onChange={(e) => setParams({ ...params, lr: Number(e.target.value) / 100 })} />
            <span className="val">{params.lr.toFixed(2)}</span>
          </div>
          <div className="ctl">
            <label>KL 系数 β</label>
            <input type="range" min={0} max={300} value={params.klCoef * 100} onChange={(e) => setParams({ ...params, klCoef: Number(e.target.value) / 100 })} />
            <span className="val">{params.klCoef.toFixed(2)}</span>
          </div>
          <div className="ctl">
            <label>奖励噪声</label>
            <input type="range" min={5} max={80} value={params.rewardStd * 100} onChange={(e) => setParams({ ...params, rewardStd: Number(e.target.value) / 100 })} />
            <span className="val">{params.rewardStd.toFixed(2)}</span>
          </div>
          <div className="ctl">
            <label>轮数</label>
            <input type="range" min={20} max={120} step={10} value={params.iterations} onChange={(e) => setParams({ ...params, iterations: Number(e.target.value) })} />
            <span className="val">{params.iterations}</span>
          </div>
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>三线全过：</b>组均值奖励 &gt; 0.75（会利用）· KL &lt; 1.0（不漂移）· 熵 &gt; 1.0（保持探索）。
            <div className="mono" style={{ marginTop: 8, fontSize: 11.5, lineHeight: 2 }}>
              <div>奖励 <b style={{ color: verdict.rewardOk ? 'var(--grn)' : 'var(--red)' }}>{verdict.finalReward.toFixed(3)} {verdict.rewardOk ? '✓' : '✗'}</b></div>
              <div>KL <b style={{ color: verdict.klOk ? 'var(--grn)' : 'var(--red)' }}>{verdict.finalKl.toFixed(3)} {verdict.klOk ? '✓' : '✗'}</b></div>
              <div>熵 <b style={{ color: verdict.entropyOk ? 'var(--grn)' : 'var(--red)' }}>{verdict.finalEntropy.toFixed(3)} {verdict.entropyOk ? '✓' : '✗'}</b></div>
            </div>
            <div style={{ marginTop: 6, fontSize: 12 }}>
              默认参数奖励够但 KL/熵超限——试着加大 β、放慢 η、或增大组大小降噪。
            </div>
          </div>
        </div>
      </div>

      {/* ── 中 ── */}
      <div className="lab-main">
        <div className="panel">
          <div className="panel-head">
            <span>POLICY DISTRIBUTION · 第 {snap.iter} 轮后</span>
            <span className="mode-badge sim">SIMULATION · 复刻 GRPO 更新</span>
            <span className="t">{verdict.rewardOk && verdict.klOk && verdict.entropyOk ? 'ALL PASS' : 'TUNING'}</span>
          </div>
          <div style={{ padding: '4px 16px 12px' }}>
            <PolicyBars snap={snap} params={params} />
            <div className="faint mono" style={{ fontSize: 10.5, textAlign: 'center' }}>横线 = 各动作真实期望奖励（环境隐藏属性，这里为了教学显示出来）</div>
          </div>
          <div className="readouts" style={{ borderTop: '1px solid var(--line)' }}>
            <div className="ro"><div className="k">ITER</div><div className="v mono">{snap.iter}/{params.iterations}</div></div>
            <div className="ro"><div className="k">组均值奖励</div><div className="v mono amb" style={{ fontSize: 15 }}>{snap.meanReward.toFixed(3)}</div></div>
            <div className="ro"><div className="k">熵 H(π)</div><div className="v mono" style={{ fontSize: 15 }}>{snap.entropy.toFixed(3)}</div></div>
            <div className="ro"><div className="k">KL(π‖ref)</div><div className="v mono blu" style={{ fontSize: 15 }}>{snap.kl.toFixed(3)}</div></div>
          </div>
        </div>
        <Vcr timeline={tl} />
        <RewardCurve snaps={snaps} step={Math.min(tl.step, snaps.length - 1)} optimal={optimal} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>GROUP SAMPLES · 第 {snap.iter} 轮采样与组内优势</span><span className="t">A=(r−mean)/std</span></div>
          <div style={{ padding: '10px 14px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {snap.samples.map((s, i) => (
              <div
                key={i}
                className="mono"
                style={{
                  fontSize: 10.5,
                  padding: '4px 8px',
                  border: `1px solid ${s.advantage > 0 ? 'var(--grn)' : s.advantage < 0 ? 'var(--red)' : 'var(--line2)'}`,
                  color: s.advantage > 0 ? 'var(--grn)' : s.advantage < 0 ? 'var(--red)' : 'var(--dim)',
                  background: 'var(--panel2)',
                }}
                title={`动作 ${s.action} · 奖励 ${s.reward.toFixed(3)} · 优势 ${s.advantage.toFixed(3)}`}
              >
                a{s.action} r={s.reward.toFixed(2)} A={s.advantage > 0 ? '+' : ''}{s.advantage.toFixed(2)}
              </div>
            ))}
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR</span><span className="t">snapshot #{tl.step}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            <div className="row"><span>策略（概率）</span><span className="v">{snap.policy.map((p) => p.toFixed(2)).join(' ')}</span></div>
            <div className="row"><span>组内优势 std</span><span className="v">{snap.advantageStd.toFixed(3)}（归一化后 ≈1）</span></div>
            <div className="row"><span>参考策略</span><span className="v">均匀（每动作 {(1 / params.numActions).toFixed(3)}）</span></div>
            <div className="explain">
              <b>[iter {snap.iter}]</b> {tl.current().event?.label}
            </div>
          </div>
        </div>
      </div>

      {/* ── 右 ── */}
      <div className="lab-right">
        <div className="blk">
          <h4>SOURCE MAPPING</h4>
          <p style={{ fontSize: 12.5, lineHeight: 1.7 }}>
            A5 本地核心方法未实现（adapters 全部 NotImplementedError）→ <b>算法模拟</b>。
            更新数学为真实实现：组内均值目标 + REINFORCE 梯度 + KL 惩罚，优势归一化与熵/KL 计算有测试保证。
          </p>
        </div>
        <div className="src-row"><span className="k">ASSIGNMENT</span><span className="v">A5 · Alignment（未实现）</span></div>
        <div className="src-row"><span className="k">PROBLEM</span><span className="v"><code>GRPO</code> / <code>DPO</code> / metrics（tests/test_grpo.py 等官方桩）</span></div>
        <div className="src-row"><span className="k">LOCAL</span><span className="v"><span className="mode-badge sim">SIMULATION</span><div style={{ marginTop: 4, fontSize: 11.5 }}>adapters 12 项 NotImplementedError；本站不冒充作者的实现</div></span></div>
        <div className="src-row"><span className="k">REAL CODE</span><span className="v"><span className="mode-badge real">作业内置</span><div style={{ marginTop: 4, fontSize: 11.5 }}>cs336_alignment/drgrpo_grader.py — 第三方 math grader（sail-sg/understand-r1-zero，Apache-2.0），奖励函数设计的参照</div></span></div>
        <div className="src-row"><span className="k">VERIFIED</span><span className="v"><div style={{ fontSize: 11.5 }}>vitest：优势均值 0/std 1；采样频率≈概率；收敛/β 三路径/确定性</div></span></div>
        <div className="src-row"><span className="k">ASSIGNMENT PATH</span><span className="v mono" style={{ fontSize: 10.5 }}>assignment5-alignment/cs336_alignment/</span></div>
        <div className="src-row"><span className="k">GITHUB</span><span className="v"><a href="https://github.com/stanford-cs336/assignment5-alignment" target="_blank" rel="noreferrer" style={{ color: 'var(--blu)' }}>stanford-cs336/assignment5-alignment</a></span></div>
      </div>
    </div>
  );
}
