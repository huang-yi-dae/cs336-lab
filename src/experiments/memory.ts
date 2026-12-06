// ── EXP-A2-01 · GPU Memory Accounting ──
// 参数量公式已对照真实实现验证（tools/gen_memory_fixture.py → assignment4-data/cs336_basics/model.py，
// 每层参数 = 4·d² + 3·d·d_ff + 2·d，与 BasicsTransformerLM 实际计数逐位一致）。
// 显存分解为**教学简化模型**（SIMULATION）：A2 本地未实现，所有系数在 UI 中逐项列出、可核对。
// ZeRO 分片规则对应 assignment2-systems 的 DDP/FSDP/sharded optimizer 问题。

export interface MemConfig {
  vocabSize: number;
  dModel: number;
  layers: number;
  dFf: number;
  batchSize: number; // 全局 batch（tokens 数 = batch × seq）
  seqLen: number;
  gradAccum: number; // 梯度累积步数（不影响峰值，影响激活的瞬时值）
  paramBf16: boolean; // 参数 bf16(2B) / fp32(4B)
  gradBf16: boolean; // 梯度 bf16(2B) / fp32(4B)
  masterWeights: boolean; // fp32 主权重
  flashAttention: boolean; // O(S) vs O(S²) 注意力矩阵显存
  activationCheckpointing: boolean; // 只存层输入
  zeroStage: 0 | 1 | 2 | 3;
  worldSize: number; // 数据并行 GPU 数
  gpuGiB: number; // 单卡容量
}

export const DEFAULT_MEM_CONFIG: MemConfig = {
  vocabSize: 10000,
  dModel: 512,
  layers: 8,
  dFf: 2048,
  batchSize: 32,
  seqLen: 128,
  gradAccum: 1,
  paramBf16: true,
  gradBf16: true,
  masterWeights: true,
  flashAttention: true,
  activationCheckpointing: false,
  zeroStage: 1,
  worldSize: 4,
  gpuGiB: 80,
};

export interface MemComponent {
  name: string;
  bytes: number;
  kind: 'static' | 'activation' | 'transient';
}

export interface MemBreakdown {
  params: number;
  grads: number;
  optimizer: number;
  master: number;
  activations: number;
  attnMatrix: number;
  recompute: number;
  perGpuStatic: number;
  perGpuPeak: number;
  perGpuTotal: number;
  paramCount: number;
  microBatch: number;
  components: MemComponent[];
  fits: boolean;
}

const GIB = 1024 ** 3;

export function formatGiB(bytes: number): string {
  if (bytes >= 100 * GIB) return (bytes / GIB).toFixed(1);
  return (bytes / GIB).toFixed(2);
}

/** 参数量（公式已对照真实 BasicsTransformerLM 验证） */
export function paramCount(cfg: MemConfig): number {
  const embed = cfg.vocabSize * cfg.dModel;
  const perLayer = 4 * cfg.dModel * cfg.dModel + 3 * cfg.dModel * cfg.dFf + 2 * cfg.dModel;
  const head = cfg.vocabSize * cfg.dModel;
  const finalNorm = cfg.dModel;
  return embed + cfg.layers * perLayer + head + finalNorm;
}

/** 每层每 token 存储的激活（bf16，逐项可核对） */
export function activationPerTokenPerLayer(cfg: MemConfig): { items: MemComponent[]; total: number } {
  const b = 2; // bf16
  const d = cfg.dModel;
  const items: MemComponent[] = [
    { name: 'ln1 输出', bytes: d * b, kind: 'activation' },
    { name: 'QKV 投影', bytes: 3 * d * b, kind: 'activation' },
    { name: 'attn 输出', bytes: d * b, kind: 'activation' },
    { name: 'ln2 输出', bytes: d * b, kind: 'activation' },
    { name: 'SwiGLU 中间 (silu(w1x), w3x)', bytes: 2 * cfg.dFf * b, kind: 'activation' },
    { name: 'FFN 输出', bytes: d * b, kind: 'activation' },
    { name: '残差流', bytes: d * b, kind: 'activation' },
  ];
  const total = items.reduce((s, i) => s + i.bytes, 0);
  return { items, total };
}

/** 注意力矩阵显存（非 flash 时）：microBatch × heads × S² × 2B × layers */
export function attentionMatrixBytes(cfg: MemConfig, microBatch: number): number {
  if (cfg.flashAttention) return 0;
  const heads = cfg.dModel / 64; // 教学假设 head_dim=64
  return microBatch * heads * cfg.seqLen * cfg.seqLen * 2 * cfg.layers;
}

export function computeMemory(cfg: MemConfig): MemBreakdown {
  const psi = paramCount(cfg);
  const N = Math.max(1, cfg.worldSize);
  const microBatch = Math.max(1, Math.round(cfg.batchSize / N / Math.max(1, cfg.gradAccum)));

  // ── 静态显存（ZeRO 分片） ──
  const paramBytes = (cfg.paramBf16 ? 2 : 4) * psi;
  const gradBytes = (cfg.gradBf16 ? 2 : 4) * psi;
  const optBytes = 8 * psi; // AdamW m+v 均 fp32
  const masterBytes = cfg.masterWeights ? 4 * psi : 0;

  const shard = (stage: number) => (cfg.zeroStage >= stage ? N : 1);
  const params = paramBytes / shard(3);
  const grads = gradBytes / shard(2);
  const optimizer = optBytes / shard(1);
  const master = masterBytes / shard(1);

  // ── 激活显存（每卡只存自己 micro-batch 的） ──
  const perTokPerLayer = activationPerTokenPerLayer(cfg);
  let activations: number;
  let recompute = 0;
  if (cfg.activationCheckpointing) {
    // 只存每层输入：layers × microBatch × S × d × 2B
    activations = cfg.layers * microBatch * cfg.seqLen * cfg.dModel * 2;
    // 重计算的瞬时工作区 ≈ 一层的完整激活
    recompute = perTokPerLayer.total * microBatch * cfg.seqLen;
  } else {
    activations = perTokPerLayer.total * microBatch * cfg.seqLen * cfg.layers;
  }
  const attnMatrix = attentionMatrixBytes(cfg, microBatch);

  const perGpuStatic = params + grads + optimizer + master;
  const perGpuPeak = activations + attnMatrix + recompute;
  const perGpuTotal = perGpuStatic + perGpuPeak;
  const capacity = cfg.gpuGiB * GIB;

  const components: MemComponent[] = [
    { name: cfg.paramBf16 ? '参数 (bf16)' : '参数 (fp32)', bytes: params, kind: 'static' },
    { name: cfg.gradBf16 ? '梯度 (bf16)' : '梯度 (fp32)', bytes: grads, kind: 'static' },
    { name: 'AdamW m+v (fp32)', bytes: optimizer, kind: 'static' },
    ...(cfg.masterWeights ? [{ name: '主权重 (fp32)', bytes: master, kind: 'static' as const }] : []),
    { name: '激活 (存储)', bytes: activations, kind: 'activation' },
    ...(attnMatrix > 0 ? [{ name: '注意力矩阵 (S²)', bytes: attnMatrix, kind: 'activation' as const }] : []),
    ...(recompute > 0 ? [{ name: '重计算工作区 (瞬时)', bytes: recompute, kind: 'transient' as const }] : []),
  ];

  return {
    params,
    grads,
    optimizer,
    master,
    activations,
    attnMatrix,
    recompute,
    perGpuStatic,
    perGpuPeak,
    perGpuTotal,
    paramCount: psi,
    microBatch,
    components,
    fits: perGpuTotal <= capacity,
  };
}

// ── 时间轴：一个训练 step 的显存生命周期 ──

export type StepPhase = 'init' | 'forward' | 'backward' | 'optimizer' | 'next';

export interface StepSnapshot {
  phase: StepPhase;
  layer: number; // forward/backward 时进行到第几层
  label: string;
}

export function buildStepTimeline(cfg: MemConfig): StepSnapshot[] {
  const snaps: StepSnapshot[] = [
    { phase: 'init', layer: -1, label: '初始化完成：只有静态显存（参数/梯度/优化器态/主权重）' },
  ];
  const perTok = activationPerTokenPerLayer(cfg).total;
  for (let l = 0; l < cfg.layers; l++) {
    snaps.push({
      phase: 'forward',
      layer: l,
      label: `前向第 ${l + 1}/${cfg.layers} 层：+${formatGiB(perTok * Math.max(1, Math.round(cfg.batchSize / cfg.worldSize)) * cfg.seqLen)} 激活`,
    });
  }
  snaps.push({ phase: 'forward', layer: cfg.layers, label: '前向结束：激活到达峰值（就是 OOM 发生的地方）' });
  for (let l = cfg.layers - 1; l >= 0; l--) {
    snaps.push({ phase: 'backward', layer: l, label: `反向第 ${l + 1}/${cfg.layers} 层：该层激活释放` });
  }
  snaps.push({ phase: 'optimizer', layer: -1, label: '优化器步：AdamW 原地更新 m/v 与参数（显存不变）' });
  snaps.push({ phase: 'next', layer: -1, label: '下一个 step：激活重新分配——峰值由「最深一层的栈」决定' });
  return snaps;
}

/** 某个时间轴相位下的显存分解（静态 + 当前相位激活） */
export function memoryAtPhase(cfg: MemConfig, snap: StepSnapshot): MemBreakdown {
  const base = computeMemory(cfg);
  const N = Math.max(1, cfg.worldSize);
  const micro = Math.max(1, Math.round(cfg.batchSize / N));
  const perTok = activationPerTokenPerLayer(cfg).total;

  let actFrac = 0;
  if (snap.phase === 'forward') actFrac = Math.min(1, snap.layer / cfg.layers);
  else if (snap.phase === 'backward') actFrac = Math.min(1, Math.max(0, snap.layer) / cfg.layers);
  else if (snap.phase === 'optimizer' || snap.phase === 'next') actFrac = 0;

  if (snap.phase === 'init') {
    return { ...base, activations: 0, attnMatrix: 0, recompute: 0, perGpuPeak: 0, perGpuTotal: base.perGpuStatic, fits: base.perGpuStatic <= cfg.gpuGiB * GIB };
  }
  const act = base.activations * actFrac;
  const attn = base.attnMatrix * actFrac;
  const rec = snap.phase === 'forward' && snap.layer > 0 ? base.recompute : 0;
  const peak = act + attn + rec;
  return {
    ...base,
    activations: act,
    attnMatrix: attn,
    recompute: rec,
    perGpuPeak: peak,
    perGpuTotal: base.perGpuStatic + peak,
    fits: base.perGpuStatic + peak <= cfg.gpuGiB * GIB,
  };
}

/** 挑战校验：在给定容量下是否放得下 */
export function fitsCheck(cfg: MemConfig): { fits: boolean; overGiB: number } {
  const m = computeMemory(cfg);
  const over = m.perGpuTotal - cfg.gpuGiB * GIB;
  return { fits: over <= 0, overGiB: over / GIB };
}
