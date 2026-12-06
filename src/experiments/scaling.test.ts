import { describe, expect, it } from 'vitest';
import {
  BUDGETS,
  ISO_ROWS,
  ISO_PROVENANCE,
  chinchillaN,
  computeForLoss,
  fitPowerLaw,
  optimalPoints,
  predictLoss,
  rowsAtBudget,
  tokensFor,
} from './scaling';

describe('真实 IsoFLOPs 数据（用户实验结果）', () => {
  it('fixture 带 provenance，72 行、9 个预算', () => {
    expect(ISO_PROVENANCE).toContain('isoflops_curves.json');
    expect(ISO_ROWS.length).toBe(72);
    expect(BUDGETS.length).toBe(9);
    expect(BUDGETS[0]).toBe(6e18);
    expect(BUDGETS[BUDGETS.length - 1]).toBe(3e21);
  });

  it('每个预算 8 个模型规模', () => {
    for (const c of BUDGETS) expect(rowsAtBudget(c).length).toBe(8);
  });

  it('最优 loss 随预算单调下降（真实趋势）', () => {
    const opts = optimalPoints();
    for (let i = 1; i < opts.length; i++) {
      expect(opts[i].bestLoss).toBeLessThan(opts[i - 1].bestLoss);
    }
    expect(opts[0].bestLoss).toBeCloseTo(5.9, 1);
    expect(opts[opts.length - 1].bestLoss).toBeCloseTo(3.77, 1);
  });

  it('最优参数量随预算增长（0.76B → 12.15B）', () => {
    const opts = optimalPoints();
    expect(opts[0].bestParams / 1e9).toBeCloseTo(0.76, 1);
    expect(opts[opts.length - 1].bestParams / 1e9).toBeCloseTo(12.15, 1);
  });

  it('D_opt = C/(6N) 与数据自洽', () => {
    const opts = optimalPoints();
    for (const o of opts) {
      expect(o.dOpt).toBeGreaterThan(0);
      // C ≈ 6ND 反推自洽
      expect(6 * o.bestParams * o.dOpt).toBeCloseTo(o.budget, -6);
    }
  });
});

describe('幂律拟合（真实数据 + 真实最小二乘）', () => {
  const opts = optimalPoints();
  const fit = fitPowerLaw(opts.map((o) => ({ x: o.budget, y: o.bestLoss })));

  it('R² 接近 1（真实包络线高度符合幂律）', () => {
    expect(fit.r2).toBeGreaterThan(0.99);
    expect(fit.alpha).toBeGreaterThan(0.05);
    expect(fit.alpha).toBeLessThan(0.5);
    expect(fit.E).toBeGreaterThan(0);
    expect(fit.E).toBeLessThan(Math.min(...opts.map((o) => o.bestLoss)));
  });

  it('预测值贴近真实最优 loss（平均误差 < 0.05）', () => {
    const errs = opts.map((o) => Math.abs(predictLoss(o.budget, fit) - o.bestLoss));
    expect(errs.reduce((s, v) => s + v, 0) / errs.length).toBeLessThan(0.05);
  });

  it('反解算力：目标 loss 介于 E 与最大 loss 之间', () => {
    const c = computeForLoss(4.5, fit);
    expect(c).toBeGreaterThan(BUDGETS[0]);
    expect(c).toBeLessThan(BUDGETS[BUDGETS.length - 1]);
    // 往返一致
    expect(predictLoss(c, fit)).toBeCloseTo(4.5, 6);
    // 低于不可达的 E → Infinity
    expect(computeForLoss(fit.E - 0.01, fit)).toBe(Infinity);
  });

  it('C ≈ 6ND 与 Chinchilla 估计', () => {
    const c = 6e20;
    const n = chinchillaN(c);
    expect(tokensFor(n, c) / n).toBeCloseTo(20, 6);
    // 与真实最优规模同数量级（真实数据 ratio 有噪声，1.4–3.5）
    const real = optimalPoints().find((o) => o.budget === c)!;
    expect(n / real.bestParams).toBeGreaterThan(0.3);
    expect(n / real.bestParams).toBeLessThan(3);
  });
});
