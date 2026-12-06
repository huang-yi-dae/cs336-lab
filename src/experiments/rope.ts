// ── EXP-A1-02 · RoPE Visualizer ──
// TS 移植，对应 assignment1-basics/cs336_basics/rope.py（作者的真实实现）。
// 正确性由 src/experiments/rope.test.ts 对照真实实现生成的基准。
//
// rope.py 语义：
//   thetas[pos][k] = pos / theta ** ((2k - 2) / d_k)，k = 1..d_k/2
//   每个 (pos, k) 是一个 2D 旋转矩阵 [[cos, -sin], [sin, cos]]
//   forward: x 视为 (..., d_k/2, 2)，每个二维对乘以其位置的旋转矩阵

export interface RopeConfig {
  theta: number;
  dK: number;
}

/** 第 k 个二维对的角频率（k 从 0 计数）：theta^(-2k/dK) */
export function invFreq(k: number, cfg: RopeConfig): number {
  return Math.pow(cfg.theta, (-2 * k) / cfg.dK);
}

/** 位置 pos 上第 k 个对的旋转角 */
export function ropeAngle(pos: number, k: number, cfg: RopeConfig): number {
  return pos * invFreq(k, cfg);
}

/** 旋转一个二维对（对应 rope.py 中 rotation_matrix @ x） */
export function rotatePair(x1: number, x2: number, angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * x1 - s * x2, s * x1 + c * x2];
}

/** 对向量应用 RoPE（dK 必须为偶数） */
export function applyRope(vec: number[], pos: number, cfg: RopeConfig): number[] {
  if (vec.length !== cfg.dK) throw new Error(`applyRope: vec length ${vec.length} != dK ${cfg.dK}`);
  if (cfg.dK % 2 !== 0) throw new Error('applyRope: dK must be even');
  const out: number[] = [];
  for (let k = 0; k < cfg.dK / 2; k++) {
    const [a, b] = rotatePair(vec[2 * k], vec[2 * k + 1], ropeAngle(pos, k, cfg));
    out.push(a, b);
  }
  return out;
}

/** 旋转后 q·k（可传是否应用 RoPE，用于对照实验） */
export function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function attentionScore(
  q: number[],
  k: number[],
  qPos: number,
  kPos: number,
  cfg: RopeConfig,
  useRope: boolean,
): number {
  const qq = useRope ? applyRope(q, qPos, cfg) : q;
  const kk = useRope ? applyRope(k, kPos, cfg) : k;
  return dot(qq, kk) / Math.sqrt(cfg.dK);
}

/**
 * RoPE 的相对位置性质：<R(q,m), R(k,n)> 只依赖 (m-n)。
 * 可视化用来展示「为什么 RoPE 编码相对位置」。
 */
export function relativePositionScores(
  q: number[],
  k: number[],
  basePos: number,
  cfg: RopeConfig,
): { delta: number; score: number }[] {
  const out: { delta: number; score: number }[] = [];
  for (let delta = -4; delta <= 4; delta++) {
    const m = basePos + Math.max(0, delta);
    const n = basePos + Math.max(0, -delta);
    out.push({ delta, score: attentionScore(q, k, m, n, cfg, true) });
  }
  return out;
}

export const DEFAULT_ROPE: RopeConfig = { theta: 10000, dK: 8 };
