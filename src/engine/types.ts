// ── CS336 Lab 统一模拟引擎 · 类型契约 ──
// 所有实验（BPE / RoPE / Training Dynamics / ...）共用同一套事件与时间轴协议。
// 设计参照 Engine Playground 交付物 16（统一事件接口）的思路。

export type SimMode = 'sim' | 'real';

/** 时间轴上某一步产生的事件（用于 runlog 与解释面板） */
export interface SimEvent {
  kind: string;
  label: string;
  payload?: Record<string, unknown>;
}

/** 一个可回放快照：完整状态 + 产生它的事件 */
export interface Snapshot<S> {
  step: number;
  state: S;
  event: SimEvent | null;
}

/** 一次完整运行的 trace：快照序列（step 0 = 初始状态） */
export interface Trace<S> {
  snapshots: Snapshot<S>[];
}

/** 实验源码映射（Phase 4：Experiment → Assignment → Source File → Function → GitHub） */
export interface SourceRef {
  experiment: string;
  assignment: string;
  file: string;
  symbol: string;
  lines?: string;
  github: string;
  mode: SimMode;
  note?: string;
}

export interface ExperimentMeta {
  id: string;
  lab: string;
  title: string;
  concept: string;
  /** 实验类型：预计算 trace 回放 / 交互式（玩家推进时间轴） */
  kind: 'trace' | 'interactive';
}
