import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GRPO,
  challengeVerdict,
  entropy,
  groupAdvantages,
  klDivergence,
  makeRng,
  runGrpo,
  sampleAction,
  softmax,
} from './grpo';

describe('GRPO 核心数学（真实实现，SIMULATION 标注）', () => {
  it('组内优势：均值 0、标准差 ≈1（eps 保护）', () => {
    const advs = groupAdvantages([1.2, 0.8, 1.5, 0.9]);
    const mean = advs.reduce((s, v) => s + v, 0) / advs.length;
    expect(Math.abs(mean)).toBeLessThan(1e-8);
    const std = Math.sqrt(advs.reduce((s, v) => s + v * v, 0) / advs.length);
    expect(std).toBeCloseTo(1, 6);
    // 高奖励 → 正优势
    expect(advs[2]).toBeGreaterThan(0);
    expect(advs[1]).toBeLessThan(0);
  });

  it('softmax 与熵/散度基本性质', () => {
    const p = softmax([1, 2, 3]);
    expect(p.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(Math.max(...p)).toBe(p[2]);
    const uniform = softmax([0, 0, 0, 0]);
    expect(entropy(uniform)).toBeCloseTo(Math.log(4), 10);
    expect(klDivergence(uniform, uniform)).toBeCloseTo(0, 12);
    expect(klDivergence(softmax([5, 0]), uniform)).toBeGreaterThan(0);
  });

  it('RNG 确定性（回放可复现）', () => {
    const a = makeRng(7);
    const b = makeRng(7);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('采样服从策略（大样本频率≈概率）', () => {
    const rng = makeRng(3);
    const policy = [0.1, 0.6, 0.3];
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[sampleAction(policy, rng)]++;
    expect(counts[1] / 3000).toBeGreaterThan(0.55);
    expect(counts[1] / 3000).toBeLessThan(0.65);
    expect(counts[2] / 3000).toBeGreaterThan(0.25);
  });

  it('GRPO 收敛：策略向高奖励动作集中', () => {
    const snaps = runGrpo(DEFAULT_GRPO);
    expect(snaps.length).toBe(DEFAULT_GRPO.iterations);
    const last = snaps[snaps.length - 1];
    // 最优动作（0.9 与 0.85）获得最高概率
    const best = DEFAULT_GRPO.rewardMeans.indexOf(Math.max(...DEFAULT_GRPO.rewardMeans));
    const worst = DEFAULT_GRPO.rewardMeans.indexOf(Math.min(...DEFAULT_GRPO.rewardMeans));
    expect(last.policy[best]).toBeGreaterThan(last.policy[worst] * 5);
    expect(last.policy[best]).toBeGreaterThan(0.4);
    // 熵下降（策略变尖锐）
    expect(last.entropy).toBeLessThan(snaps[0].entropy);
    // KL 增长但受 β 约束有限
    expect(last.kl).toBeGreaterThan(0.1);
    expect(last.kl).toBeLessThan(2.0);
  });

  it('奖励改善：末轮组均值 > 首轮组均值', () => {
    const snaps = runGrpo(DEFAULT_GRPO);
    expect(snaps[snaps.length - 1].meanReward).toBeGreaterThan(snaps[0].meanReward);
  });

  it('β 越大 KL 越小（强约束≈不动）', () => {
    const loose = runGrpo({ ...DEFAULT_GRPO, klCoef: 0.0 });
    const tight = runGrpo({ ...DEFAULT_GRPO, klCoef: 0.5 });
    expect(tight[59].kl).toBeLessThan(loose[59].kl);
  });

  it('lr 越大熵下降越快', () => {
    const slow = runGrpo({ ...DEFAULT_GRPO, lr: 0.1, iterations: 30 });
    const fast = runGrpo({ ...DEFAULT_GRPO, lr: 1.0, iterations: 30 });
    expect(fast[29].entropy).toBeLessThan(slow[29].entropy);
  });

  it('确定性：同参数同结果', () => {
    const a = runGrpo({ ...DEFAULT_GRPO, iterations: 10 });
    const b = runGrpo({ ...DEFAULT_GRPO, iterations: 10 });
    expect(a[9].policy).toEqual(b[9].policy);
    expect(a[9].meanReward).toBe(b[9].meanReward);
  });

  it('挑战判定：默认参数不过（KL 超限），甜点参数三线全过', () => {
    const defVerdict = challengeVerdict(runGrpo(DEFAULT_GRPO), DEFAULT_GRPO);
    expect(defVerdict.rewardOk).toBe(true);
    expect(defVerdict.klOk).toBe(false); // 默认 β 太小 → 漂移
    expect(defVerdict.entropyOk).toBe(false); // 熵坍缩

    const sweet = { ...DEFAULT_GRPO, groupSize: 16, lr: 0.2, klCoef: 0.8, iterations: 80 };
    const v = challengeVerdict(runGrpo(sweet), sweet);
    expect(v.rewardOk).toBe(true);
    expect(v.klOk).toBe(true);
    expect(v.entropyOk).toBe(true);
  });

  it('β 三条路径：坍缩 / 欠拟合 / 甜点', () => {
    const base = { ...DEFAULT_GRPO, groupSize: 16, iterations: 60 };
    const collapse = runGrpo({ ...base, klCoef: 0.02 })[59];
    expect(collapse.meanReward).toBeGreaterThan(0.8); // 奖励高
    expect(collapse.entropy).toBeLessThan(0.5); // 但熵坍缩
    const underfit = runGrpo({ ...base, klCoef: 3.0 })[59];
    expect(underfit.meanReward).toBeLessThan(0.6); // 奖励上不去
    expect(underfit.kl).toBeLessThan(0.1); // 但紧贴参考策略
  });

  it('组大小 1 时优势恒 0（std=0 被 eps 保护）', () => {
    const advs = groupAdvantages([0.7]);
    expect(advs[0]).toBe(0);
  });
});
