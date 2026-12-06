import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEM_CONFIG,
  activationPerTokenPerLayer,
  buildStepTimeline,
  computeMemory,
  fitsCheck,
  formatGiB,
  memoryAtPhase,
  paramCount,
  type MemConfig,
} from './memory';
import truth from './__fixtures__/memory_truth.json';

// 基准由 tools/gen_memory_fixture.py 实例化作者的真实模型生成：
// assignment4-data/cs336_basics/model.py::BasicsTransformerLM
const cfg = truth.config;
const asMem: MemConfig = {
  ...DEFAULT_MEM_CONFIG,
  vocabSize: cfg.vocab_size,
  dModel: cfg.d_model,
  layers: cfg.num_layers,
  dFf: cfg.d_ff,
};

describe('参数量公式 ↔ 真实 BasicsTransformerLM', () => {
  it('总参数量与真实模型一致', () => {
    expect(paramCount(asMem)).toBe(truth.total_params);
  });

  it('分解一致：embedding / lm_head / 每层 / final norm', () => {
    expect(cfg.vocab_size * cfg.d_model).toBe(truth.token_embeddings);
    expect(cfg.vocab_size * cfg.d_model).toBe(truth.lm_head);
    expect(4 * cfg.d_model ** 2 + 3 * cfg.d_model * cfg.d_ff + 2 * cfg.d_model).toBe(truth.layers_per_layer);
    expect(paramCount(asMem) - truth.token_embeddings - truth.lm_head).toBe(truth.non_embedding_params);
  });

  it('每层分解：qkvo = 4d²，swiglu = 3·d·d_ff，norms = 2d', () => {
    expect(truth.layer_breakdown.qkvo).toBe(4 * cfg.d_model ** 2);
    expect(truth.layer_breakdown.swiglu).toBe(3 * cfg.d_model * cfg.d_ff);
    expect(truth.layer_breakdown.norms).toBe(2 * cfg.d_model);
  });
});

describe('显存账本（教学简化模型，SIMULATION）', () => {
  it('静态显存 = 参数+梯度+优化器+主权重，按 ZeRO 分片', () => {
    const m = computeMemory({ ...asMem, zeroStage: 0, worldSize: 1, masterWeights: true, paramBf16: true, gradBf16: true });
    // bf16: 2 + 2 + 8 + 4 = 16 B/param
    expect(m.params).toBe(2 * m.paramCount);
    expect(m.grads).toBe(2 * m.paramCount);
    expect(m.optimizer).toBe(8 * m.paramCount);
    expect(m.master).toBe(4 * m.paramCount);
    expect(m.perGpuStatic).toBe(16 * m.paramCount);
  });

  it('ZeRO-2 在 4 卡上分片梯度与优化器态', () => {
    const m = computeMemory({ ...asMem, zeroStage: 2, worldSize: 4 });
    expect(m.params).toBe(2 * m.paramCount); // 参数不分片
    expect(m.grads).toBe((2 * m.paramCount) / 4);
    expect(m.optimizer).toBe((8 * m.paramCount) / 4);
    expect(m.master).toBe((4 * m.paramCount) / 4);
  });

  it('ZeRO-3 连参数也分片', () => {
    const m = computeMemory({ ...asMem, zeroStage: 3, worldSize: 4 });
    expect(m.params).toBe((2 * m.paramCount) / 4);
    expect(m.grads).toBe((2 * m.paramCount) / 4);
  });

  it('fp32 参数/梯度字节数翻倍', () => {
    const a = computeMemory({ ...asMem, zeroStage: 0, worldSize: 1, paramBf16: true, gradBf16: true, masterWeights: false });
    const b = computeMemory({ ...asMem, zeroStage: 0, worldSize: 1, paramBf16: false, gradBf16: false, masterWeights: false });
    expect(b.params).toBe(a.params * 2);
    expect(b.grads).toBe(a.grads * 2);
  });

  it('激活逐项透明：每层每 token = 2×(8d + 2·d_ff) 字节', () => {
    const { items, total } = activationPerTokenPerLayer(asMem);
    expect(items.length).toBe(7);
    // d 系数：ln1(1) + QKV(3) + attn(1) + ln2(1) + FFN(1) + 残差(1) = 8
    expect(total).toBe(2 * (8 * cfg.d_model + 2 * cfg.d_ff));
  });

  it('flash 关闭时出现 S² 注意力矩阵项', () => {
    const on = computeMemory({ ...asMem, flashAttention: true });
    const off = computeMemory({ ...asMem, flashAttention: false });
    expect(on.attnMatrix).toBe(0);
    expect(off.attnMatrix).toBeGreaterThan(0);
    expect(off.perGpuTotal).toBeGreaterThan(on.perGpuTotal);
  });

  it('激活重算：存储大降，出现瞬时重计算工作区', () => {
    const off = computeMemory({ ...asMem, activationCheckpointing: false });
    const on = computeMemory({ ...asMem, activationCheckpointing: true });
    expect(on.activations).toBeLessThan(off.activations);
    expect(on.recompute).toBeGreaterThan(0);
    expect(off.recompute).toBe(0);
  });
});

describe('时间轴：一个训练 step 的显存生命周期', () => {
  const c = asMem;

  it('init 相位只有静态显存', () => {
    const snaps = buildStepTimeline(c);
    const init = memoryAtPhase(c, snaps[0]);
    expect(init.activations).toBe(0);
    expect(init.perGpuTotal).toBe(init.perGpuStatic);
  });

  it('前向逐层增长，前向结束时到达峰值', () => {
    const snaps = buildStepTimeline(c);
    const mid = memoryAtPhase(c, snaps[1 + Math.floor(c.layers / 2)]);
    const peak = memoryAtPhase(c, snaps[1 + c.layers]);
    expect(mid.perGpuPeak).toBeGreaterThan(0);
    expect(peak.perGpuPeak).toBeGreaterThan(mid.perGpuPeak);
    const full = computeMemory(c);
    expect(peak.perGpuTotal).toBeCloseTo(full.perGpuTotal, 5);
  });

  it('反向释放激活，优化器相位归零后稳定', () => {
    const snaps = buildStepTimeline(c);
    const lastBack = snaps.filter((s) => s.phase === 'backward').pop()!;
    expect(memoryAtPhase(c, lastBack).activations).toBe(0);
    const opt = snaps.find((s) => s.phase === 'optimizer')!;
    expect(memoryAtPhase(c, opt).perGpuTotal).toBe(computeMemory(c).perGpuStatic);
  });

  it('快照数 = 1(init) + layers+1(forward) + layers(backward) + 2', () => {
    expect(buildStepTimeline(c).length).toBe(1 + (c.layers + 1) + c.layers + 2);
  });
});

describe('挑战校验与格式化', () => {
  it('fitsCheck 与 computeMemory.fits 一致', () => {
    const m = computeMemory(asMem);
    const chk = fitsCheck(asMem);
    expect(chk.fits).toBe(m.fits);
  });

  it('formatGiB 输出 GiB 字符串', () => {
    expect(formatGiB(1024 ** 3)).toBe('1.00');
    expect(formatGiB(80 * 1024 ** 3)).toBe('80.00');
    expect(formatGiB(150 * 1024 ** 3)).toBe('150.0');
  });
});
