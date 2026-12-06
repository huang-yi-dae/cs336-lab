import { CROSS_LINKS, SOURCES } from '../experiments/sources';

/** 源码映射总表：Experiment → Assignment → Source File → Function → GitHub Link */
export function SourceMapPage({ navigate }: { navigate: (p: string) => void }) {
  const rows = [
    {
      exp: 'BPE Tokenizer Game',
      lab: 'A1 Basics',
      file: 'cs336_basics/bpe.py',
      symbol: 'train_bpe / select_most_frequent_pair / merge_pair_in_pretoken',
      github: 'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/bpe.py',
      mode: 'real' as const,
      verified: 'vitest 对照真实 train_bpe 输出（12 步合并逐位一致）',
      link: '/lab/a1',
    },
    {
      exp: 'RoPE Visualizer',
      lab: 'A1 Basics',
      file: 'cs336_basics/rope.py',
      symbol: 'RotaryPositionalEmbedding.compute_table / forward',
      github: 'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/rope.py',
      mode: 'real' as const,
      verified: 'vitest 对照真实 forward 输出（容差 1e-4）',
      link: '/lab/a1',
    },
    {
      exp: 'Training Dynamics（LR 曲线）',
      lab: 'A4 Data',
      file: 'cs336_basics/optimizer.py',
      symbol: 'get_cosine_lr',
      github: 'https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/optimizer.py',
      mode: 'real' as const,
      verified: 'vitest 对照真实实现（17 个采样点一致）',
      link: '/lab/a1',
    },
    {
      exp: 'Training Dynamics（模型架构参考）',
      lab: 'A4 Data',
      file: 'cs336_basics/model.py',
      symbol: 'BasicsTransformerLM / RotaryEmbedding / TransformerBlock',
      github: 'https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/model.py',
      mode: 'real' as const,
      verified: '本地已实现（PyTorch 内置件优化版）',
      link: '/lab/a1',
    },
    {
      exp: 'IsoFLOPs & Scaling Laws',
      lab: 'A3 Scaling',
      file: 'data/isoflops_curves.json',
      symbol: '9 预算 × 8 规模 = 72 条真实训练记录',
      github: 'https://github.com/stanford-cs336/assignment3-scaling',
      mode: 'real' as const,
      verified: 'REAL：作者本人的实验数据逐行复制；L(C)=E+A·C^(−α) 浏览器内最小二乘拟合（R²>0.99，vitest 验证）',
      link: '/lab/a3',
    },
    {
      exp: 'GPU Memory Accounting',
      lab: 'A2 Systems',
      file: 'cs336_basics/model.py（A4）',
      symbol: 'BasicsTransformerLM（参数量公式基准）',
      github: 'https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/model.py',
      mode: 'real' as const,
      verified: 'REAL：每层 4d²+3·d·d_ff+2d 与真实模型逐位一致；显存分解为 SIMULATION（系数可核对）',
      link: '/lab/a2',
    },
    {
      exp: 'Training Dynamics（loss 曲线）',
      lab: 'A1 Basics',
      file: '（无对应实现）',
      symbol: '小 LM 动力学仿真',
      github: '',
      mode: 'sim' as const,
      verified: 'SIMULATION：A1 训练循环未落地，曲线为仿真，不冒充真实运行',
      link: '/lab/a1',
    },
  ];

  return (
    <div className="wrap">
      <div className="lab-head">
        <div className="eyebrow">PHASE 4 · SOURCE MAPPING</div>
        <h1>源码映射总表</h1>
        <p className="lede">
          Experiment → Assignment → Source File → Function → Explanation → GitHub Link。
          真实代码逐字引用作者本地的实现；模拟器与真实实现的数值一致性由 vitest 基准测试保证
          （基准由 tools/ 下的脚本调用作者的 Python 实现生成）。
        </p>
      </div>

      <div className="panel" style={{ marginBottom: 32 }}>
        <div className="panel-head"><span>EXPERIMENT → SOURCE</span><span className="t">{rows.length} 条映射</span></div>
        <div style={{ padding: '6px 18px' }}>
          {rows.map((r, i) => (
            <div key={i} className="src-row" style={{ gridTemplateColumns: '150px 1fr' }}>
              <span className="k">
                {r.lab}
                <br />
                <span className={`mode-badge ${r.mode}`} style={{ marginTop: 4 }}>{r.mode === 'real' ? 'REAL' : 'SIM'}</span>
              </span>
              <span className="v">
                <div style={{ color: 'var(--txt)', fontSize: 13.5, marginBottom: 2 }}>
                  <a href={`#${r.link}`} style={{ color: 'var(--grn)' }}>{r.exp}</a>
                </div>
                <div className="mono" style={{ fontSize: 11.5 }}>
                  {r.file}
                  {r.symbol && <> · <span style={{ color: 'var(--blu)' }}>{r.symbol}</span></>}
                </div>
                <div style={{ fontSize: 11.5, marginTop: 2 }}>{r.verified}</div>
                {r.github && (
                  <a href={r.github} target="_blank" rel="noreferrer" style={{ color: 'var(--blu)', fontSize: 11 }} className="mono">
                    {r.github.replace('https://github.com/', '')}
                  </a>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 32 }}>
        <div className="panel-head"><span>CROSS-LINKS · 训练视角 ↔ 推理视角</span><span className="t">CS336 × 第三方仓库 datawhalechina/cpp-llm-engine（对照参考，非本站代码）</span></div>
        <div style={{ padding: '6px 18px' }}>
          {CROSS_LINKS.map((c, i) => (
            <div key={i} className="src-row" style={{ gridTemplateColumns: '150px 1fr' }}>
              <span className="k">CS336 × C++（第三方）</span>
              <span className="v">
                <div style={{ color: 'var(--txt)', fontSize: 13 }}>{c.cs336}</div>
                <div className="mono" style={{ fontSize: 11.5, marginTop: 2 }}>{c.cs336File}</div>
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--amb)' }}>↔ {c.cpp} · {c.cppSymbol}</div>
                <div style={{ fontSize: 11.5, marginTop: 2 }}>{c.note}</div>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><span>HOW TO ADD A MAPPING</span><span className="t">开发约定</span></div>
        <div style={{ padding: 18, fontSize: 13, color: 'var(--dim)', lineHeight: 1.9 }}>
          <p>1. 在 <code className="mono">src/experiments/sources.ts</code> 的 <code className="mono">SOURCES</code> 中按实验 id 登记片段（file / lines / github / mode / code）。</p>
          <p>2. 代码片段逐字取自本地实现，标注行号；找不到真实实现时 mode 标 <code className="mono">sim</code> 并写清原因。</p>
          <p>3. 模拟器与真实实现的一致性：在 <code className="mono">tools/</code> 写基准生成脚本（调用作者的 Python 实现），输出到 <code className="mono">__fixtures__/</code>，vitest 对照。</p>
          <p style={{ marginTop: 10 }}>当前已登记 {Object.keys(SOURCES).length} 个实验的源码映射。</p>
        </div>
      </div>

      <div style={{ margin: '24px 0 48px' }}>
        <button className="btn" onClick={() => navigate('/')}>← 返回首页</button>
      </div>
    </div>
  );
}
