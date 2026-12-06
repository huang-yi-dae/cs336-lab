import { describe, expect, it } from 'vitest';
import { DEFAULT_TRAIN_PARAMS, buildTrainingTrace, lrAt, lossAt } from './training';
import truth from './__fixtures__/rope_lr_truth.json';

// 基准由 tools/gen_rope_lr_fixture.py 调用作者的真实实现
// assignment4-data/cs336_basics/optimizer.py::get_cosine_lr 生成。
const p = DEFAULT_TRAIN_PARAMS;

describe('LR 调度 TS 移植 ↔ 真实实现 (assignment4-data/cs336_basics/optimizer.py)', () => {
  it('warmup / 余弦 / 封顶各区间与真实实现一致', () => {
    for (const row of truth.lr.rows) {
      expect(lrAt(row.it, p)).toBeCloseTo(row.lr, 15);
    }
  });

  it('warmup 线性上升到 maxLr', () => {
    expect(lrAt(0, p)).toBe(0);
    expect(lrAt(10, p)).toBeCloseTo(p.maxLr / 2, 12);
    expect(lrAt(p.warmupIters, p)).toBeCloseTo(p.maxLr, 12);
  });

  it('余弦末端收敛到 minLr，之后封顶', () => {
    expect(lrAt(p.cosineCycleIters, p)).toBeCloseTo(p.minLr, 12);
    expect(lrAt(p.cosineCycleIters + 100, p)).toBe(p.minLr);
  });
});

describe('Training Dynamics 仿真（SIMULATION，诚实标注）', () => {
  it('loss 随 step 单调趋势下降', () => {
    const early = lossAt(30, p);
    const mid = lossAt(120, p);
    const late = lossAt(240, p);
    expect(mid).toBeLessThan(early);
    expect(late).toBeLessThan(mid);
    expect(late).toBeGreaterThan(2.2);
  });

  it('loss 确定性可复现（回放一致）', () => {
    expect(lossAt(77, p)).toBe(lossAt(77, p));
  });

  it('trace 快照数 = totalSteps + 1，末帧标记 done', () => {
    const trace = buildTrainingTrace(p);
    expect(trace.snapshots.length).toBe(p.totalSteps + 1);
    expect(trace.snapshots[0].state.step).toBe(0);
    expect(trace.snapshots[p.totalSteps].event?.kind).toBe('done');
    expect(trace.snapshots[p.warmupIters].event?.kind).toBe('warmup-done');
  });
});
