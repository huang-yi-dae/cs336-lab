import { useMemo, useRef, useState } from 'react';
import { makeTrace, Timeline } from '../engine/timeline';
import { useTimeline } from '../engine/useTimeline';
import { Vcr } from '../components/Vcr';
import {
  DEFAULT_MEM_CONFIG,
  activationPerTokenPerLayer,
  buildStepTimeline,
  computeMemory,
  fitsCheck,
  formatGiB,
  memoryAtPhase,
  type MemConfig,
  type StepSnapshot,
} from '../experiments/memory';

const GIB = 1024 ** 3;

/** 显存构成堆叠条 + 容量线 */
function MemoryBar({ mem, capacityGiB }: { mem: ReturnType<typeof computeMemory>; capacityGiB: number }) {
  const cap = capacityGiB * GIB;
  const max = Math.max(cap, mem.perGpuTotal) * 1.08;
  const colors: Record<string, string> = {
    参数: 'var(--blu)',
    梯度: 'var(--pur)',
    AdamW: 'var(--amb)',
    主权重: '#c98a2b',
    激活: 'var(--grn)',
    注意力矩阵: 'var(--red)',
    重计算: '#3f8f5f',
  };
  const colorOf = (name: string) => {
    for (const k of Object.keys(colors)) if (name.startsWith(k)) return colors[k];
    return 'var(--dim)';
  };
  return (
    <div style={{ position: 'relative', padding: '18px 0 6px' }}>
      <div style={{ display: 'flex', height: 44, border: '1px solid var(--line2)', background: 'var(--panel2)' }}>
        {mem.components
          .filter((c) => c.bytes > 0)
          .map((c, i) => (
            <div
              key={i}
              title={`${c.name}: ${formatGiB(c.bytes)} GiB`}
              style={{
                width: `${(c.bytes / max) * 100}%`,
                background: colorOf(c.name),
                opacity: 0.9,
                borderRight: '1px solid var(--bg)',
              }}
            />
          ))}
        {/* 容量线 */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            bottom: 0,
            left: `${(cap / max) * 100}%`,
            width: 2,
            background: mem.fits ? 'var(--grn)' : 'var(--red)',
          }}
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 10.5, color: 'var(--faint)', marginTop: 4 }}>
        <span>0</span>
        <span style={{ color: mem.fits ? 'var(--grn)' : 'var(--red)' }}>
          {mem.fits ? '▼' : '✗'} {capacityGiB} GiB 容量线
        </span>
        <span>{formatGiB(max)} GiB</span>
      </div>
    </div>
  );
}

function toTrace(cfg: MemConfig) {
  return {
    snapshots: buildStepTimeline(cfg).map((s, i) => ({
      step: i,
      state: s,
      event: { kind: s.phase, label: s.label },
    })),
  };
}

export function MemoryAccounting() {
  const [cfg, setCfg] = useState<MemConfig>(DEFAULT_MEM_CONFIG);
  const tlRef = useRef(new Timeline<StepSnapshot>(toTrace(DEFAULT_MEM_CONFIG), 380));
  const tl = useTimeline(tlRef.current);

  const full = useMemo(() => computeMemory(cfg), [cfg]);
  const shown = useMemo(() => memoryAtPhase(cfg, tl.current().state), [cfg, tl.current().state]);
  const chk = useMemo(() => fitsCheck(cfg), [cfg]);
  const actItems = useMemo(() => activationPerTokenPerLayer(cfg).items, [cfg]);

  function set(patch: Partial<MemConfig>) {
    const next = { ...cfg, ...patch };
    setCfg(next);
    tlRef.current.replaceTrace(toTrace(next));
  }

  const ctl = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    key: keyof MemConfig,
    fmt?: (v: number) => string,
  ) => (
    <div className="ctl" key={label}>
      <label>{label}</label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value as number}
        onChange={(e) => set({ [key]: Number(e.target.value) } as Partial<MemConfig>)}
      />
      <span className="val">{fmt ? fmt(value as number) : value}</span>
    </div>
  );

  return (
    <div className="lab-grid">
      {/* ── 左：概念 + 控制 + 挑战 ── */}
      <div className="lab-side">
        <div className="blk">
          <h4>CONCEPT</h4>
          <p>
            训练一个 Transformer LM，单卡要装下四样东西：<b>参数、梯度、AdamW 状态（m+v）、主权重</b>，
            再加<b>激活</b>——激活在深层网络里按层数线性堆积，是 OOM 的常发地。
            ZeRO 按 stage 把参数/梯度/优化器态切到 N 张卡上；激活重算用计算换显存。
          </p>
        </div>
        <div className="blk">
          <h4>CONTROLS</h4>
          {ctl('d_model', cfg.dModel, 128, 1024, 64, 'dModel')}
          {ctl('层数', cfg.layers, 2, 24, 1, 'layers')}
          {ctl('d_ff', cfg.dFf, 512, 8192, 256, 'dFf')}
          {ctl('全局 batch', cfg.batchSize, 4, 256, 4, 'batchSize')}
          {ctl('seq_len', cfg.seqLen, 32, 1024, 32, 'seqLen')}
          {ctl('GPU 数', cfg.worldSize, 1, 8, 1, 'worldSize')}
          <div className="ctl">
            <label>ZeRO stage</label>
            {([0, 1, 2, 3] as const).map((s) => (
              <button
                key={s}
                className="btn"
                style={{ minHeight: 30, padding: '2px 10px', fontSize: 11, borderColor: cfg.zeroStage === s ? 'var(--grn)' : undefined, color: cfg.zeroStage === s ? 'var(--grn)' : undefined }}
                onClick={() => set({ zeroStage: s })}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="ctl">
            <label>容量</label>
            {([80, 40] as const).map((g) => (
              <button
                key={g}
                className="btn"
                style={{ minHeight: 30, padding: '2px 10px', fontSize: 11, borderColor: cfg.gpuGiB === g ? 'var(--grn)' : undefined, color: cfg.gpuGiB === g ? 'var(--grn)' : undefined }}
                onClick={() => set({ gpuGiB: g })}
              >
                {g}G{g === 80 ? ' B200' : ' A100'}
              </button>
            ))}
          </div>
          {(
            [
              ['FlashAttention', 'flashAttention', 'O(S) 注意力显存'],
              ['激活重算', 'activationCheckpointing', '只存层输入'],
              ['fp32 主权重', 'masterWeights', '混合精度'],
              ['bf16 参数', 'paramBf16', '否则 fp32'],
              ['bf16 梯度', 'gradBf16', '否则 fp32'],
            ] as const
          ).map(([label, key, note]) => (
            <div className="ctl" key={key}>
              <label>{label}</label>
              <button
                className="btn"
                style={{ minHeight: 30, padding: '2px 12px', fontSize: 11, borderColor: cfg[key] ? 'var(--grn)' : 'var(--line2)', color: cfg[key] ? 'var(--grn)' : 'var(--faint)' }}
                onClick={() => set({ [key]: !cfg[key] } as Partial<MemConfig>)}
                title={note}
              >
                {cfg[key] ? 'ON' : 'OFF'}
              </button>
              <span className="faint" style={{ fontSize: 10.5 }}>{note}</span>
            </div>
          ))}
        </div>
        <div className="blk">
          <h4>CHALLENGE</h4>
          <div className="challenge">
            <b>挑战：把模型塞进 {cfg.gpuGiB} GiB。</b>
            当前每卡峰值 <b style={{ color: chk.fits ? 'var(--grn)' : 'var(--red)' }}>{formatGiB(full.perGpuTotal)} GiB</b>
            {chk.fits ? ' ✓ 放得下' : ` ✗ 超出 ${chk.overGiB.toFixed(2)} GiB`}。
            试试：关掉主权重、开激活重算、加卡、或 ZeRO-3。
            <div className="mono" style={{ marginTop: 6, fontSize: 11 }}>
              参数量 {full.paramCount.toLocaleString()}（公式已对照真实 BasicsTransformerLM 验证）
            </div>
          </div>
        </div>
      </div>

      {/* ── 中：堆叠条 + VCR + 检查器 ── */}
      <div className="lab-main">
        <div className="panel">
          <div className="panel-head">
            <span>PER-GPU MEMORY · {cfg.worldSize} × {cfg.gpuGiB}GiB · ZeRO-{cfg.zeroStage}</span>
            <span className="mode-badge sim">SIMULATION · 教学模型</span>
            <span className="t" style={{ color: chk.fits ? 'var(--grn)' : 'var(--red)' }}>{chk.fits ? 'FITS' : 'OOM'}</span>
          </div>
          <div style={{ padding: '14px 16px 0' }}>
            <MemoryBar mem={shown} capacityGiB={cfg.gpuGiB} />
          </div>
          <div className="readouts" style={{ borderTop: '1px solid var(--line)' }}>
            <div className="ro"><div className="k">静态 / 卡</div><div className="v mono blu" style={{ fontSize: 15 }}>{formatGiB(full.perGpuStatic)}</div></div>
            <div className="ro"><div className="k">峰值激活 / 卡</div><div className="v mono amb" style={{ fontSize: 15 }}>{formatGiB(full.perGpuPeak)}</div></div>
            <div className="ro"><div className="k">合计 / 卡</div><div className="v mono" style={{ fontSize: 15, color: chk.fits ? 'var(--grn)' : 'var(--red)' }}>{formatGiB(full.perGpuTotal)}</div></div>
            <div className="ro"><div className="k">利用率</div><div className="v mono" style={{ fontSize: 15 }}>{((full.perGpuTotal / (cfg.gpuGiB * GIB)) * 100).toFixed(0)}%</div></div>
          </div>
        </div>
        <Vcr timeline={tl} />
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STEP TIMELINE · 一个训练 step 的显存生命周期</span><span className="t">{tl.current().state.phase}</span></div>
          <div style={{ padding: '12px 14px' }}>
            <div className="explain" style={{ marginTop: 0, borderTop: 'none', paddingTop: 0 }}>
              <b>[{tl.current().state.phase}{tl.current().state.layer >= 0 ? ` L${tl.current().state.layer + 1}` : ''}]</b> {tl.current().state.label}
            </div>
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>STATE INSPECTOR · 逐项账本（当前相位）</span><span className="t">snapshot #{tl.step}</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            {shown.components
              .filter((c) => c.bytes > 0)
              .map((c, i) => (
                <div className="row" key={i}>
                  <span>{c.name}</span>
                  <span className="v">{formatGiB(c.bytes)} GiB</span>
                </div>
              ))}
            <div className="row" style={{ borderTop: '1px solid var(--line)', marginTop: 6, paddingTop: 6 }}>
              <span>每卡合计（当前相位）</span>
              <span className="v">{formatGiB(shown.perGpuTotal)} GiB / {cfg.gpuGiB} GiB</span>
            </div>
            <div className="row">
              <span>micro-batch / 卡</span>
              <span className="v">{full.microBatch} × {cfg.seqLen} tokens</span>
            </div>
          </div>
        </div>
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><span>ACTIVATION ITEMIZATION · 每层每 token（bf16）</span><span className="t">可逐项核对</span></div>
          <div className="inspector" style={{ padding: '12px 14px' }}>
            {actItems.map((it, i) => (
              <div className="row" key={i}>
                <span>{it.name}</span>
                <span className="v">{it.bytes} B</span>
              </div>
            ))}
            <div className="row" style={{ borderTop: '1px solid var(--line)', marginTop: 6, paddingTop: 6 }}>
              <span>合计 / 层 / token</span>
              <span className="v">{actItems.reduce((s, i) => s + i.bytes, 0)} B</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 右：源码面板 ── */}
      <div className="lab-right">
        <div className="blk">
          <h4>SOURCE MAPPING</h4>
          <p style={{ fontSize: 12.5, lineHeight: 1.7 }}>
            A2 本地未实现（adapters 全部 NotImplementedError）。<b>参数量公式</b>已用 vitest 对照真实
            <span className="mono"> BasicsTransformerLM</span>（A4 model.py）逐位验证；
            <b>显存分解</b>为教学简化模型（SIMULATION），所有系数在左栏逐项列出、可核对。
          </p>
        </div>
        <div className="src-row"><span className="k">ASSIGNMENT</span><span className="v">A2 · Systems（未实现）+ A4 · model.py（参数量基准）</span></div>
        <div className="src-row"><span className="k">FILE</span><span className="v"><code>cs336_basics/model.py</code> · BasicsTransformerLM.__init__</span></div>
        <div className="src-row"><span className="k">VERIFIED</span><span className="v"><span className="mode-badge real">REAL · 参数量</span><div style={{ marginTop: 4, fontSize: 11.5 }}>每层 = 4d² + 3·d·d_ff + 2d，与真实模型计数一致</div></span></div>
        <div className="src-row"><span className="k">SIMULATED</span><span className="v"><span className="mode-badge sim">SIMULATION · 显存模型</span><div style={{ marginTop: 4, fontSize: 11.5 }}>ZeRO 分片/激活项/注意力矩阵均为教学简化，不冒充实测</div></span></div>
        <div className="src-row"><span className="k">ASSIGNMENT PATH</span><span className="v mono" style={{ fontSize: 10.5 }}>assignment4-data/cs336_basics/model.py</span></div>
        <div className="src-row"><span className="k">GITHUB</span><span className="v"><a href="https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/model.py" target="_blank" rel="noreferrer" style={{ color: 'var(--blu)' }}>stanford-cs336/assignment4-data/.../model.py</a></span></div>
        <div className="src-row"><span className="k">A2 作业</span><span className="v"><a href="https://github.com/stanford-cs336/assignment2-systems" target="_blank" rel="noreferrer" style={{ color: 'var(--blu)' }}>stanford-cs336/assignment2-systems</a><div style={{ marginTop: 4, fontSize: 11.5 }}>memory accounting / DDP / FSDP / sharded optimizer 问题（作者的实现落地后切换 REAL）</div></span></div>
        <div className="blk" style={{ marginTop: 16 }}>
          <h4>CROSS-LINK</h4>
          <p style={{ fontSize: 12 }}>推理侧显存（KV cache 公式）见 cpp-llm-engine <span className="mono">code/chapter07_kv_cache/</span>；本实验是训练侧账本，两者互补。</p>
        </div>
      </div>
    </div>
  );
}
