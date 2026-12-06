// ── EXP-A5-01 · GRPO 策略优化 ──
// 复刻 Group Relative Policy Optimization 的核心机制（assignment5-alignment 主任务）。
// 本地 adapters 全部 NotImplementedError → SIMULATION；数学为真实实现（优势归一化/KL/熵有测试保证）。
// 内置 drgrpo_grader.py 为作业提供的第三方评分器（sail-sg，Apache-2.0），仅作奖励函数参照。

export interface GrpoParams {
  numActions: number;
  rewardMeans: number[]; // 每个动作的真实期望奖励（环境隐藏属性）
  rewardStd: number; // 奖励噪声
  groupSize: number; // G：每组采样数
  lr: number; // η：策略学习率
  klCoef: number; // β：KL 惩罚系数
  iterations: number;
  seed: number;
}

export interface Sample {
  action: number;
  reward: number;
  advantage: number;
}

export interface IterSnapshot {
  iter: number;
  samples: Sample[];
  meanReward: number;
  advantageStd: number;
  policy: number[]; // 更新后的策略
  logits: number[];
  entropy: number;
  kl: number; // KL(π || π_ref)
}

export const DEFAULT_GRPO: GrpoParams = {
  numActions: 8,
  rewardMeans: [0.1, 0.2, 0.9, 0.3, 0.1, 0.85, 0.2, 0.1],
  rewardStd: 0.3,
  groupSize: 8,
  lr: 0.5,
  klCoef: 0.05,
  iterations: 60,
  seed: 42,
};

/** 确定性 RNG（mulberry32），保证回放可复现 */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box–Muller 正态噪声 */
function gauss(rng: () => number): number {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function softmax(logits: number[]): number[] {
  const m = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - m));
  const s = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / s);
}

/** 按策略采样一个动作 */
export function sampleAction(policy: number[], rng: () => number): number {
  const r = rng();
  let acc = 0;
  for (let i = 0; i < policy.length; i++) {
    acc += policy[i];
    if (r <= acc) return i;
  }
  return policy.length - 1;
}

export function entropy(policy: number[]): number {
  let h = 0;
  for (const p of policy) if (p > 0) h -= p * Math.log(p);
  return h;
}

export function klDivergence(p: number[], q: number[]): number {
  let kl = 0;
  for (let i = 0; i < p.length; i++) if (p[i] > 0) kl += p[i] * Math.log(p[i] / q[i]);
  return kl;
}

/**
 * 组内相对优势：A_i = (r_i − mean(r)) / (std(r) + eps)。
 * 归一化后一组内优势和恒为 0、方差恒为 1（有测试保证）。
 */
export function groupAdvantages(rewards: number[]): number[] {
  const n = rewards.length;
  const mean = rewards.reduce((s, v) => s + v, 0) / n;
  const varr = rewards.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
  const std = Math.sqrt(varr);
  const eps = 1e-8;
  return rewards.map((r) => (r - mean) / (std + eps));
}

/**
 * 跑一次完整 GRPO 训练，返回每轮快照（时间轴回放）。
 * 目标函数（组内均值，对应 GRPO 论文）：
 *   J = (1/G)·Σ_i A_i·log π(a_i) − β·KL(π || π_ref)
 * 更新规则（每轮）：
 *   θ ← θ + η·[(1/G)·Σ_i A_i·(e_{a_i} − π) − β·(π − π_ref)]
 *   π ← softmax(θ)
 * 前者是 REINFORCE（组内基线=组均值，组内 std 归一化）；后者把策略拉回参考策略。
 */
export function runGrpo(p: GrpoParams): IterSnapshot[] {
  const rng = makeRng(p.seed);
  const ref = softmax(new Array(p.numActions).fill(0)); // 参考策略 = 均匀
  let logits = new Array(p.numActions).fill(0);
  const snaps: IterSnapshot[] = [];

  for (let it = 1; it <= p.iterations; it++) {
    const policy = softmax(logits);
    const samples: Sample[] = [];
    const rewards: number[] = [];
    for (let g = 0; g < p.groupSize; g++) {
      const a = sampleAction(policy, rng);
      const r = p.rewardMeans[a] + gauss(rng) * p.rewardStd;
      rewards.push(r);
      samples.push({ action: a, reward: r, advantage: 0 });
    }
    const advs = groupAdvantages(rewards);
    samples.forEach((s, i) => (s.advantage = advs[i]));

    // 策略梯度（组内均值）+ KL 惩罚
    const grad = new Array(p.numActions).fill(0);
    samples.forEach((s) => {
      grad[s.action] += s.advantage / p.groupSize;
      for (let i = 0; i < p.numActions; i++) grad[i] -= (s.advantage / p.groupSize) * policy[i];
    });
    for (let i = 0; i < p.numActions; i++) {
      grad[i] -= p.klCoef * (policy[i] - ref[i]);
      logits[i] += p.lr * grad[i];
    }

    const newPolicy = softmax(logits);
    snaps.push({
      iter: it,
      samples,
      meanReward: rewards.reduce((s, v) => s + v, 0) / rewards.length,
      advantageStd: Math.sqrt(advs.reduce((s, v) => s + v * v, 0) / advs.length),
      policy: newPolicy,
      logits: [...logits],
      entropy: entropy(newPolicy),
      kl: klDivergence(newPolicy, ref),
    });
  }
  return snaps;
}

/**
 * 挑战评分：高奖励（利用）+ 低 KL（不漂移）+ 高熵（保持探索）。
 * 三条线相互制衡——β 太小熵坍缩/KL 爆炸，β 太大欠拟合。
 */
export function challengeVerdict(
  snaps: IterSnapshot[],
  p: GrpoParams,
): { rewardOk: boolean; klOk: boolean; entropyOk: boolean; finalReward: number; finalKl: number; finalEntropy: number } {
  const last = snaps[snaps.length - 1];
  const maxMean = Math.max(...p.rewardMeans);
  return {
    rewardOk: last.meanReward > maxMean - 0.15, // R > 0.75
    klOk: last.kl < 1.0,
    entropyOk: last.entropy > 1.0,
    finalReward: last.meanReward,
    finalKl: last.kl,
    finalEntropy: last.entropy,
  };
}
