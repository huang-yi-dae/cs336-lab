import { useEffect, useRef, useState } from 'react';
import { lossAt, DEFAULT_TRAIN_PARAMS, fmtTokens } from '../experiments/training';

/** 首页 hero 仪表：自动播放的 loss 曲线（产品本身可见） */
function HeroMonitor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let raf = 0;
    let s = 0;
    const loop = () => {
      s += 1;
      if (s > DEFAULT_TRAIN_PARAMS.totalSteps) s = 0;
      setStep(s);
      raf = setTimeout(loop, 60);
    };
    loop();
    return () => clearTimeout(raf);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.parentElement!.getBoundingClientRect().width;
    const H = 300;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const padL = 40, padR = 12, padT = 16, padB = 24;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const lo = 2.0, hi = 7.5;
    ctx.strokeStyle = '#16212b';
    ctx.fillStyle = '#5b6b76';
    ctx.font = '10px ui-monospace,monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ih * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText((hi - ((hi - lo) * i) / 4).toFixed(1), padL - 6, y + 3);
    }
    if (step >= 1) {
      ctx.beginPath();
      for (let t = 1; t <= step; t++) {
        const px = padL + (iw * t) / DEFAULT_TRAIN_PARAMS.totalSteps;
        const py = padT + (ih * (hi - Math.min(hi, lossAt(t, DEFAULT_TRAIN_PARAMS)))) / (hi - lo);
        t === 1 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#35d0a5';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const cx = padL + (iw * step) / DEFAULT_TRAIN_PARAMS.totalSteps;
      const cy = padT + (ih * (hi - Math.min(hi, lossAt(step, DEFAULT_TRAIN_PARAMS)))) / (hi - lo);
      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [step]);

  return (
    <div className="scope panel" style={{ minWidth: 0 }}>
      <div className="panel-head">
        <span style={{ color: 'var(--red)' }}>● REC</span>
        <span>TRAINING MONITOR · minimal-lm-run</span>
        <span className="mode-badge sim">SIMULATION</span>
        <span className="t">{step >= DEFAULT_TRAIN_PARAMS.totalSteps ? 'COMPLETE' : 'RUNNING'}</span>
      </div>
      <div className="readouts">
        <div className="ro"><div className="k">STEP</div><div className="v mono">{step} / {DEFAULT_TRAIN_PARAMS.totalSteps}</div></div>
        <div className="ro"><div className="k">LOSS</div><div className="v mono amb">{step ? lossAt(step, DEFAULT_TRAIN_PARAMS).toFixed(3) : '—'}</div></div>
        <div className="ro"><div className="k">TOKENS</div><div className="v mono">{fmtTokens(step * DEFAULT_TRAIN_PARAMS.tokPerStep)}</div></div>
      </div>
      <div style={{ padding: 12, background: '#0a0f14' }}>
        <canvas ref={canvasRef} style={{ display: 'block', width: '100%' }} />
      </div>
      <div className="runlog">
        <div className="ev">[init] BasicsTransformerLM(vocab=10000, d=128, L=2, H=4) · TinyStories</div>
        <div className="ev">[init] AdamW(lr=3e-4, β=(0.9,0.95)) · batch=32×128</div>
        <div className="ev">[run] 这是仿真曲线——进入 A1 实验室可用 VCR 单步/回放</div>
      </div>
    </div>
  );
}

export function HomePage({ navigate }: { navigate: (p: string) => void }) {
  return (
    <div className="wrap">
      {/* ═══ HERO ═══ */}
      <section className="hero">
        <div>
          <div className="eyebrow">STANFORD CS336 · LANGUAGE MODELING FROM SCRATCH</div>
          <h1>从零开始造 LM，<br /><span className="hl">每一步都看得见。</span></h1>
          <div className="tagline">From Scratch. Visualized.</div>
          <p className="lede">
            把 CS336 的理论、作业与真实代码变成可操作、可回放、可游戏化的实验。
            A1 实验室已上线三个可玩实验：BPE 合并游戏、RoPE 旋转可视化、训练动力学监控台。
          </p>
          <div className="cta">
            <button className="btn primary" onClick={() => navigate('/lab/a1')}>▶ 进入 A1 实验室</button>
            <a className="btn" href="#labs">五个实验室</a>
          </div>
          <div className="specs">
            <div><b>课程</b> CS336 · Spring 2026</div>
            <div><b>实验标准</b> Concept→Viz→Interaction→Source→Real</div>
            <div><b>回放</b> 播放 / 暂停 / 单步 / 重置</div>
            <div><b>源码映射</b> 优先作者本人的实现</div>
          </div>
        </div>
        <HeroMonitor />
      </section>

      {/* ═══ LABS ═══ */}
      <section className="section" id="labs">
        <div className="sec-h"><span className="no">01</span><h2>五个实验室</h2><span className="dim">对应 CS336 五个作业</span></div>
        <p className="sec-sub">
          每个实验室是一组可交互实验，不是章节介绍。徽章标明代码来源：
          <span className="chip real">真实代码</span> 映射作者本人已完成的实现；
          <span className="chip hot">算法模拟</span> 表示该机制尚未落地实现，用同规则模拟器复现，绝不伪装成真实运行。
        </p>

        <div className="bay">
          <div className="mno"><b>A1</b>BASICS LAB<br />基础实验室</div>
          <div>
            <h3>从字节到 LM：Tokenizer 与训练动力学</h3>
            <div className="topics">BPE · Transformer · RMSNorm · RoPE · Attention · SwiGLU · Cross Entropy · AdamW · Training Loop</div>
            <div className="chips">
              <span className="chip real">BPE / Tokenizer / RoPE — 作者的实现</span>
              <span className="chip real">LR 调度 — 作者的实现（A4）</span>
              <span className="chip hot">loss 曲线 — 算法模拟</span>
              <span className="chip real">3 个实验已上线</span>
            </div>
          </div>
          <button className="go" onClick={() => navigate('/lab/a1')}>进入 A1 →</button>
        </div>

        <div className="bay">
          <div className="mno"><b>A2</b>SYSTEMS LAB<br />系统实验室</div>
          <div>
            <h3>GPU 上的注意力：显存、剖析与内核</h3>
            <div className="topics">GPU Memory · Profiling · Triton · FlashAttention · Distributed Training</div>
            <div className="chips">
              <span className="chip real">显存账本已上线 — 参数量对照真实模型验证</span>
              <span className="chip hot">Triton / 分布式 — 算法模拟（规划中）</span>
            </div>
          </div>
          <button className="go" onClick={() => navigate('/lab/a2')}>进入 A2 →</button>
        </div>

        <div className="bay">
          <div className="mno"><b>A3</b>SCALING LAB<br />缩放实验室</div>
          <div>
            <h3>Scaling Laws：算力、数据与损失预测</h3>
            <div className="topics">Compute Budget · Scaling Laws · Model/Data Scaling · Loss Prediction</div>
            <div className="chips">
              <span className="chip real">IsoFLOPs 已上线 — 72 条真实实验数据</span>
              <span className="chip real">幂律拟合 — 浏览器内真实最小二乘</span>
            </div>
          </div>
          <button className="go" onClick={() => navigate('/lab/a3')}>进入 A3 →</button>
        </div>

        <div className="bay">
          <div className="mno"><b>A4</b>DATA LAB<br />数据实验室</div>
          <div>
            <h3>Common Crawl → 预训练数据：清洗与去重</h3>
            <div className="topics">Cleaning · Filtering · Deduplication · Dataset Construction</div>
            <div className="chips">
              <span className="chip real">MinHash 去重已上线 — 埋入 4 组近似重复</span>
              <span className="chip real">cs336_basics 全家桶 — 作者的实现</span>
              <span className="chip hot">数据管线 — 脚手架（is_english TODO）</span>
            </div>
          </div>
          <button className="go" onClick={() => navigate('/lab/a4')}>进入 A4 →</button>
        </div>

        <div className="bay">
          <div className="mno"><b>A5</b>ALIGNMENT LAB<br />对齐实验室</div>
          <div>
            <h3>后训练：SFT、奖励与策略优化</h3>
            <div className="topics">SFT · Reward · Policy Optimization · GRPO · DPO</div>
            <div className="chips">
              <span className="chip real">GRPO 实验已上线 — 三线调参挑战</span>
              <span className="chip real">drgrpo_grader.py — 作业内置（Apache-2.0）</span>
              <span className="chip hot">核心方法未实现 — 算法模拟</span>
            </div>
          </div>
          <button className="go" onClick={() => navigate('/lab/a5')}>进入 A5 →</button>
        </div>
      </section>

      {/* ═══ HOW ═══ */}
      <section className="section" id="how">
        <div className="sec-h"><span className="no">02</span><h2>每个实验的五步标准</h2><span className="dim">Concept → Visualization → Interaction → Source Code → Real Execution</span></div>
        <p className="sec-sub">不是章节介绍，是实验。每篇都从一句概念解释开始，以可执行的真实代码结束。</p>
        <div className="pipe">
          <div className="st"><div className="n">STEP 1</div><h4>Concept</h4><p>一两句话讲清机制，配课程讲义位置链接。</p></div>
          <div className="st"><div className="n">STEP 2</div><h4>Visualization</h4><p>状态可视化：张量、曲线、内存、注意力矩阵。</p></div>
          <div className="st"><div className="n">STEP 3</div><h4>Interaction</h4><p>参数可调、可播放、可单步、可回放的时间轴。</p></div>
          <div className="st"><div className="n">STEP 4</div><h4>Source Code</h4><p>映射到真实文件与函数，标明归属与行号。</p></div>
          <div className="st"><div className="n">STEP 5</div><h4>Real Execution</h4><p>条件允许时调用真实 Python/PyTorch 实现跑一遍。</p></div>
        </div>
      </section>

      {/* ═══ PROVENANCE ═══ */}
      <section className="section" id="prov">
        <div className="sec-h"><span className="no">03</span><h2>诚实分级：模拟 ≠ 真实</h2><span className="dim">SIMULATION vs REAL</span></div>
        <p className="sec-sub">两种模式严格区分，徽章常驻。真实训练指标、GPU 性能与模拟数据永远不会被混为一谈。</p>
        <div className="prov">
          <div className="col simc">
            <span className="mode-badge sim">SIMULATION MODE</span>
            <h4>算法模拟</h4>
            <p>TypeScript 复刻同一套规则，快速展示机制，适合学习与游戏化。</p>
            <ul>
              <li>训练 loss 曲线（小 LM 动力学）</li>
              <li>RMSNorm / SwiGLU / Cross-Entropy 零件（规划中）</li>
              <li>FlashAttention / DDP / FSDP（规划中）</li>
              <li>GRPO / DPO 策略更新（规划中）</li>
            </ul>
          </div>
          <div className="col">
            <span className="mode-badge real">REAL EXECUTION MODE</span>
            <h4>真实执行</h4>
            <p>映射作者本地的真实实现；TS 模拟器与真实代码的数值一致性由 vitest 基准测试保证。</p>
            <ul>
              <li>cs336_basics/bpe.py · tokenizer.py · rope.py（A1，作者的代码）</li>
              <li>cs336_basics/optimizer.py::get_cosine_lr（A4，作者的代码）</li>
              <li>cs336_basics/model.py 全家桶（A4，作者的代码）</li>
              <li>isoflops_curves.json（A3，真实实验数据）</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ═══ CROSSLINK ═══ */}
      <section className="section" id="xl">
        <div className="sec-h"><span className="no">04</span><h2>跨实验链接：训练视角 ↔ 推理视角</h2><span className="dim">CS336 × 第三方 C++ 推理教程仓库</span></div>
        <p className="sec-sub">同一算法，在模型训练与推理实现里长什么样。左侧是 CS336 训练侧，右侧是第三方仓库 datawhalechina/cpp-llm-engine 的推理侧示例（仅作对照，非本站代码）。</p>
        <div className="xl">
          <div className="xl-row"><div className="a"><b>RoPE</b> · A1 位置编码：旋转查询与键</div><div className="mid">↔</div><div className="b"><code>code/core/.../rope_contract.h</code> · RotaryEmbeddingRequest</div></div>
          <div className="xl-row"><div className="a"><b>Attention</b> · A1 缩放点积 + 因果掩码</div><div className="mid">↔</div><div className="b"><code>code/chapter04_attention/attention.h</code> · MultiHeadAttention</div></div>
          <div className="xl-row"><div className="a"><b>Transformer</b> · A1 pre-norm 解码器块</div><div className="mid">↔</div><div className="b"><code>code/chapter04_attention/decoder_layer.h</code> · DecoderLayer</div></div>
          <div className="xl-row"><div className="a"><b>GPU 优化</b> · A2 显存账与内核融合</div><div className="mid">↔</div><div className="b"><code>code/cuda/</code> · CUDA backend / kernel</div></div>
        </div>
      </section>

      <footer>
        <div className="foot">
          <div>
            <div className="brand" style={{ marginBottom: 10 }}><span className="dot" />CS336 LAB</div>
            <div className="mono">From Scratch. Visualized.</div>
          </div>
          <div className="refs">
            <div>课程官网 <a href="https://cs336.stanford.edu/">cs336.stanford.edu</a> · 官方作业 <a href="https://github.com/stanford-cs336">github.com/stanford-cs336</a></div>
            <div className="honor"><b>Honor code：</b>本站是概念可视化与学习辅助，遵循课程 AI 政策——不提供作业答案、不代写实现。源码映射仅引用作者本地已有代码或官方测试桩；未实现部分一律标注「算法模拟」。</div>
            <div className="honor" style={{ marginTop: 8 }}>本站为非官方学生学习项目，与 Stanford 无隶属关系。v0.1 · 2026-11-19</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
