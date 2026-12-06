import { describe, expect, it } from 'vitest';
import { Timeline, makeTrace } from './timeline';

interface S {
  n: number;
}

function build(n: number): Timeline<S> {
  const trace = makeTrace<S>({ n: 0 });
  for (let i = 1; i <= n; i++) trace.snapshots.push({ step: i, state: { n: i }, event: { kind: 'k', label: `s${i}` } });
  return new Timeline<S>(trace, 10);
}

describe('Timeline（统一 VCR 引擎）', () => {
  it('初始停在 step 0', () => {
    const t = build(5);
    expect(t.step).toBe(0);
    expect(t.total).toBe(5);
    expect(t.playing).toBe(false);
    expect(t.current().state.n).toBe(0);
  });

  it('单步前进 / 后退 / 边界钳制', () => {
    const t = build(3);
    t.stepForward();
    expect(t.step).toBe(1);
    t.stepForward();
    t.stepForward();
    t.stepForward();
    expect(t.step).toBe(3); // 不越界
    t.stepBack();
    expect(t.step).toBe(2);
    t.reset();
    expect(t.step).toBe(0);
    t.stepBack();
    expect(t.step).toBe(0); // 不越界
  });

  it('jumpTo 钳制到合法范围', () => {
    const t = build(4);
    t.jumpTo(99);
    expect(t.step).toBe(4);
    t.jumpTo(-5);
    expect(t.step).toBe(0);
    t.jumpTo(2);
    expect(t.step).toBe(2);
  });

  it('订阅者在状态变化时被通知', () => {
    const t = build(2);
    let calls = 0;
    const un = t.subscribe(() => calls++);
    t.stepForward();
    t.stepBack();
    expect(calls).toBe(2);
    un();
    t.stepForward();
    expect(calls).toBe(2);
  });

  it('播放推进到末尾自动暂停', async () => {
    const t = build(3);
    t.setSpeed(100);
    t.play();
    expect(t.playing).toBe(true);
    await new Promise((r) => setTimeout(r, 200));
    expect(t.step).toBe(3);
    expect(t.playing).toBe(false);
  });

  it('appendSnapshot 增长时间轴（交互式实验）', () => {
    const t = build(2);
    t.appendSnapshot({ n: 3 }, { kind: 'merge', label: 'h+e' });
    expect(t.total).toBe(3);
    expect(t.step).toBe(3);
    expect(t.current().event?.label).toBe('h+e');
  });

  it('replaceTrace 重置整个运行（重开一局）', () => {
    const t = build(5);
    t.jumpTo(4);
    const fresh = makeTrace<S>({ n: 0 });
    t.replaceTrace(fresh);
    expect(t.step).toBe(0);
    expect(t.total).toBe(0);
  });
});
