import { describe, expect, it } from 'vitest';
import { DEFAULT_ROPE, applyRope, attentionScore, dot, invFreq, relativePositionScores } from './rope';
import truth from './__fixtures__/rope_lr_truth.json';

// 基准由 tools/gen_rope_lr_fixture.py 调用作者的真实实现
// assignment1-basics/cs336_basics/rope.py::RotaryPositionalEmbedding 生成。
const { theta, d_k, rows } = truth.rope;
const cfg = { theta, dK: d_k };

describe('RoPE TS 移植 ↔ 真实实现 (cs336_basics/rope.py)', () => {
  it('各位置旋转输出与真实实现一致（容差 1e-4）', () => {
    for (const row of rows) {
      const out = applyRope(row.in, row.pos, cfg);
      expect(out.length).toBe(row.out.length);
      out.forEach((v, i) => expect(Math.abs(v - row.out[i])).toBeLessThan(1e-4));
    }
  });

  it('默认配置与 fixture 一致', () => {
    expect(DEFAULT_ROPE.theta).toBe(theta);
    expect(DEFAULT_ROPE.dK).toBe(d_k);
  });

  it('角频率公式 theta^(-2k/dK)（k 从 0 计数）', () => {
    expect(invFreq(0, cfg)).toBe(1);
    expect(invFreq(1, cfg)).toBeCloseTo(Math.pow(10000, -2 / 8), 12);
    expect(invFreq(2, cfg)).toBeLessThan(invFreq(1, cfg));
  });

  it('位置 0 是恒等变换', () => {
    const v = [0.31, -1.27, 0.65, 2.14, -0.88, 1.02, -1.55, 0.47];
    applyRope(v, 0, cfg).forEach((x, i) => expect(x).toBeCloseTo(v[i], 12));
  });

  it('旋转保持范数', () => {
    const v = [0.31, -1.27, 0.65, 2.14, -0.88, 1.02, -1.55, 0.47];
    const r = applyRope(v, 7, cfg);
    expect(Math.sqrt(dot(r, r))).toBeCloseTo(Math.sqrt(dot(v, v)), 10);
  });

  it('相对位置性质：<R(q,m),R(k,n)> 只依赖 m-n', () => {
    const q = [0.5, -0.2, 0.9, 0.1, -0.4, 0.3, 0.7, -0.8];
    const k = [0.2, 0.6, -0.5, 0.4, 0.1, -0.9, 0.3, 0.2];
    const base = relativePositionScores(q, k, 10, cfg);
    const shifted = relativePositionScores(q, k, 50, cfg);
    base.forEach((b, i) => expect(b.score).toBeCloseTo(shifted[i].score, 10));
  });

  it('无 RoPE 时分数不随距离衰减（对照：RoPE 引入位置依赖）', () => {
    const q = [0.5, -0.2, 0.9, 0.1, -0.4, 0.3, 0.7, -0.8];
    const k = [0.2, 0.6, -0.5, 0.4, 0.1, -0.9, 0.3, 0.2];
    const near = attentionScore(q, k, 10, 10, cfg, false);
    const far = attentionScore(q, k, 10, 200, cfg, false);
    expect(near).toBeCloseTo(far, 12); // 无位置编码：与距离无关
    const ropeNear = attentionScore(q, k, 10, 10, cfg, true);
    const ropeFar = attentionScore(q, k, 10, 200, cfg, true);
    expect(Math.abs(ropeNear - ropeFar)).toBeGreaterThan(1e-3); // 有 RoPE：不同
  });
});
