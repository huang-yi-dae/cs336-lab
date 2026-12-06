import type { Timeline } from '../engine/timeline';

interface Props<S> {
  timeline: Timeline<S>;
  total?: number;
}

/** VCR 播放条：重置 / 后退 / 播放暂停 / 前进 / 倍速 + 步数 */
export function Vcr<S>({ timeline }: Props<S>) {
  const step = timeline.step;
  const total = timeline.total;
  return (
    <div className="vcr">
      <button onClick={() => timeline.reset()} title="重置" disabled={step === 0 && !timeline.playing}>
        ⏮
      </button>
      <button onClick={() => timeline.stepBack()} title="后退一步" disabled={step === 0}>
        ⤺
      </button>
      <button className="play" onClick={() => timeline.toggle()} title="播放/暂停" disabled={step >= total && !timeline.playing}>
        {timeline.playing ? '⏸' : '▶'}
      </button>
      <button onClick={() => timeline.stepForward()} title="单步前进" disabled={step >= total}>
        ⤦
      </button>
      <span className="step">
        STEP {step}/{total}
      </span>
      <span className="spd">
        速度
        <input
          type="range"
          min={1}
          max={8}
          value={timeline.speed}
          onChange={(e) => timeline.setSpeed(Number(e.target.value))}
        />
        <span className="mono">{timeline.speed}×</span>
      </span>
    </div>
  );
}
