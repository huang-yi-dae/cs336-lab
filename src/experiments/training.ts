// ── EXP-A1-03 · Training Dynamics Playground ──
// LR 调度移植自 assignment4-data/cs336_basics/optimizer.py（作者的真实实现，
// get_cosine_lr：warmup + cosine decay）；loss 曲线为小 LM 动力学仿真（SIMULATION，诚实标注）。
// 正确性由 src/experiments/training.test.ts 对照真实实现生成的基准。

import type { Trace } from '../engine/types';
import { makeTrace } from '../engine/timeline';

export interface TrainParams {
  maxLr: number;
  minLr: number;
  warmupIters: number;
  cosineCycleIters: number;
  totalSteps: number;
  lInf: number;
  a0: number;
  tau: number;
  noiseAmp: number;
  tokPerStep: number;
}

export const DEFAULT_TRAIN_PARAMS: TrainParams = {
  maxLr: 3e-4,
  minLr: 3e-5,
  warmupIters: 20,
  cosineCycleIters: 240,
  totalSteps: 240,
  lInf: 3.35,
  a0: 3.6,
  tau: 55,
  noiseAmp: 0.22,
  tokPerStep: 4096,
};

/**
 * 余弦学习率（warmup + decay）。
 * 逐行对应 assignment4-data/cs336_basics/optimizer.py::get_cosine_lr。
 */
export function lrAt(it: number, p: TrainParams): number {
  if (it < p.warmupIters) return (p.maxLr * it) / p.warmupIters;
  if (it > p.cosineCycleIters) return p.minLr;
  const decayRatio = (it - p.warmupIters) / (p.cosineCycleIters - p.warmupIters);
  const coeff = 0.5 * (1.0 + Math.cos(Math.PI * decayRatio));
  return p.minLr + coeff * (p.maxLr - p.minLr);
}

/** 确定性伪噪声（保证回放可复现） */
export function seededNoise(t: number): number {
  const x = Math.sin(t * 12.9898) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** 仿真 loss：从 lInf+a0 指数衰减到 lInf + 衰减噪声（SIMULATION） */
export function lossAt(step: number, p: TrainParams): number {
  if (step <= 0) return p.lInf + p.a0;
  const base = p.lInf + p.a0 * Math.exp(-step / p.tau);
  const noise = p.noiseAmp * Math.exp(-step / 220) * seededNoise(step);
  return Math.max(2.2, base + noise);
}

export interface TrainState {
  step: number;
  loss: number;
  lr: number;
  tokens: number;
}

export function trainStateAt(step: number, p: TrainParams): TrainState {
  return { step, loss: lossAt(step, p), lr: lrAt(step, p), tokens: step * p.tokPerStep };
}

/** 构建完整训练 trace（时间轴回放） */
export function buildTrainingTrace(p: TrainParams): Trace<TrainState> {
  const trace = makeTrace<TrainState>(trainStateAt(0, p));
  for (let s = 1; s <= p.totalSteps; s++) {
    const st = trainStateAt(s, p);
    let kind = 'step';
    let label = `step ${s} · loss ${st.loss.toFixed(3)}`;
    if (s === p.warmupIters) {
      kind = 'warmup-done';
      label = `warmup 结束 → 余弦衰减启动`;
    } else if (s === p.totalSteps) {
      kind = 'done';
      label = `run complete · final loss ${st.loss.toFixed(3)}`;
    }
    trace.snapshots.push({ step: s, state: st, event: { kind, label } });
  }
  return trace;
}

export function fmtTokens(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}
