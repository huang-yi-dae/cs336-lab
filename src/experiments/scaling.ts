// ── EXP-A3-01 · IsoFLOPs & Scaling Laws ──
// 数据：用户本地真实实验结果（assignment3-scaling/data/isoflops_curves.json，逐行复制， provenance 见 fixture）。
// 拟合：在浏览器内对真实包络线做最小二乘幂律拟合 L(C) = E + A·C^(−α)（真实数学计算，非模拟曲线）。
// 公式 C ≈ 6ND 对应课程的算力估算（params × tokens × 6 FLOPs）。

import raw from './__fixtures__/isoflops.json';

export interface IsoRow {
  params: number;
  compute: number;
  loss: number;
}

export const ISO_ROWS: IsoRow[] = (raw as { rows: IsoRow[] }).rows;
export const ISO_PROVENANCE: string = (raw as { provenance: string }).provenance;

export const BUDGETS: number[] = [...new Set(ISO_ROWS.map((r) => r.compute))].sort((a, b) => a - b);

/** 某个预算下的全部 (N, loss) 点 */
export function rowsAtBudget(c: number): IsoRow[] {
  return ISO_ROWS.filter((r) => r.compute === c).sort((a, b) => a.params - b.params);
}

export interface OptimalPoint {
  budget: number;
  bestParams: number;
  bestLoss: number;
  dOpt: number; // C ≈ 6ND → D = C / (6N)
}

/** 每个预算的计算最优模型规模（真实数据 argmin） */
export function optimalPoints(): OptimalPoint[] {
  return BUDGETS.map((c) => {
    const rows = rowsAtBudget(c);
    const best = rows.reduce((m, r) => (r.loss < m.loss ? r : m), rows[0]);
    return { budget: c, bestParams: best.params, bestLoss: best.loss, dOpt: c / (6 * best.params) };
  });
}

export interface PowerFit {
  E: number;
  A: number;
  alpha: number;
  r2: number;
}

/**
 * 对 (x, y) 拟合 y = E + A·x^(−α)。
 * 网格搜索 E ∈ (0, min y)，对每个 E 做 log(y−E) ~ log x 的最小二乘线性拟合，取 R² 最大者。
 */
export function fitPowerLaw(points: { x: number; y: number }[]): PowerFit {
  const minY = Math.min(...points.map((p) => p.y));
  let best: PowerFit = { E: 0, A: 1, alpha: 0, r2: -Infinity };
  const steps = 400;
  for (let i = 1; i < steps; i++) {
    const E = (minY * i) / steps;
    const lx: number[] = [];
    const ly: number[] = [];
    let ok = true;
    for (const p of points) {
      const d = p.y - E;
      if (d <= 0) {
        ok = false;
        break;
      }
      lx.push(Math.log(p.x));
      ly.push(Math.log(d));
    }
    if (!ok) continue;
    const n = lx.length;
    const mx = lx.reduce((s, v) => s + v, 0) / n;
    const my = ly.reduce((s, v) => s + v, 0) / n;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let k = 0; k < n; k++) {
      sxy += (lx[k] - mx) * (ly[k] - my);
      sxx += (lx[k] - mx) ** 2;
      syy += (ly[k] - my) ** 2;
    }
    if (sxx === 0) continue;
    const slope = sxy / sxx; // = −α
    const intercept = my - slope * mx; // = ln A
    const r2 = syy === 0 ? 0 : (sxy * sxy) / (sxx * syy);
    if (r2 > best.r2) {
      best = { E, A: Math.exp(intercept), alpha: -slope, r2 };
    }
  }
  return best;
}

/** 用拟合律预测给定算力下的最优 loss */
export function predictLoss(c: number, fit: PowerFit): number {
  return fit.E + fit.A * Math.pow(c, -fit.alpha);
}

/** 反解：给定目标 loss，求所需算力 */
export function computeForLoss(loss: number, fit: PowerFit): number {
  const d = loss - fit.E;
  if (d <= 0) return Infinity;
  return Math.pow(fit.A / d, 1 / fit.alpha);
}

/** C ≈ 6ND：给定 N 与 C 求 D（tokens） */
export function tokensFor(n: number, c: number): number {
  return c / (6 * n);
}

/** 给定算力预算，用 D/N≈20 的 Chinchilla 式估计计算最优 N：N* ≈ sqrt(C/(6·20)) */
export function chinchillaN(c: number, ratio = 20): number {
  return Math.sqrt(c / (6 * ratio));
}

export function fmtC(c: number): string {
  if (c >= 1e21) return (c / 1e21).toFixed(1) + 'e21';
  return c.toExponential(0).replace('e+', 'e');
}

export function fmtN(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  return (n / 1e6).toFixed(0) + 'M';
}
