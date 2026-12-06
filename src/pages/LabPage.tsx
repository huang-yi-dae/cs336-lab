import { useState } from 'react';
import { BpeGame } from '../experiments/BpeGame';
import { RopeVisualizer } from '../experiments/RopeVisualizer';
import { TrainingDynamics } from '../experiments/TrainingDynamics';
import { MemoryAccounting } from '../experiments/MemoryAccounting';
import { ScalingLab } from '../experiments/ScalingLab';
import { DedupLab } from '../experiments/DedupLab';
import { GrpoLab } from '../experiments/GrpoLab';

const EXPERIMENT_COMPONENTS: Record<string, () => JSX.Element> = {
  'bpe-game': BpeGame,
  'rope-visualizer': RopeVisualizer,
  'training-dynamics': TrainingDynamics,
  'memory-accounting': MemoryAccounting,
  'scaling-laws': ScalingLab,
  'minhash-dedup': DedupLab,
  'grpo': GrpoLab,
};

interface LabInfo {
  id: string;
  code: string;
  name: string;
  eyebrow: string;
  title: string;
  lede: string;
  experiments?: { id: string; no: string; title: string }[];
  roadmap?: { title: string; detail: string; mode: 'sim' | 'real' }[];
}

const LABS: Record<string, LabInfo> = {
  a1: {
    id: 'a1',
    code: 'A1',
    name: 'BASICS LAB',
    eyebrow: 'ASSIGNMENT 1 · BASICS — 实现 tokenizer、模型架构、optimizer，训练一个最小 LM',
    title: '基础实验室',
    lede: '三个可玩实验：BPE 合并游戏（交互）、RoPE 旋转可视化（交互）、训练动力学监控台（回放）。右侧源码面板逐函数映射到作者本地的真实实现。',
    experiments: [
      { id: 'bpe-game', no: '01', title: 'BPE Tokenizer Game' },
      { id: 'rope-visualizer', no: '02', title: 'RoPE Visualizer' },
      { id: 'training-dynamics', no: '03', title: 'Training Dynamics Playground' },
    ],
  },
  a2: {
    id: 'a2',
    code: 'A2',
    name: 'SYSTEMS LAB',
    eyebrow: 'ASSIGNMENT 2 · SYSTEMS — profiling、Triton FlashAttention2、分布式训练',
    title: '系统实验室',
    lede: '首个实验「GPU 显存账本」已上线：参数量公式对照真实 BasicsTransformerLM 验证，显存分解为标注系数的教学模型。Triton/分布式实验待本地实现落地。',
    experiments: [
      { id: 'memory-accounting', no: '01', title: 'GPU Memory Accounting' },
    ],
    roadmap: [
      { title: 'Profiling & Benchmark', detail: '分段计时（forward/backward/optimizer）、算术强度；官方测试桩作为正确性基准。', mode: 'sim' },
      { title: 'Triton FlashAttention-2', detail: 'online softmax 分块计算动画；作者的 Triton 实现落地后切换 REAL 模式。', mode: 'sim' },
      { title: 'DDP / FSDP 通信时序', detail: 'all-reduce 与梯度分桶时间轴；sharded optimizer 显存对比。', mode: 'sim' },
    ],
  },
  a3: {
    id: 'a3',
    code: 'A3',
    name: 'SCALING LAB',
    eyebrow: 'ASSIGNMENT 3 · SCALING — 理解 Transformer 组件、拟合 scaling law',
    title: '缩放实验室',
    lede: '首个实验「IsoFLOPs 与 Scaling Laws」已上线：72 条真实等算力实验数据 + 浏览器内最小二乘拟合，可反解算力需求。',
    experiments: [
      { id: 'scaling-laws', no: '01', title: 'IsoFLOPs & Scaling Laws' },
    ],
    roadmap: [
      { title: 'Compute Budget 计算器', detail: 'C ≈ 6ND 训练算力估算；给定预算求最优 N 与 D（已在实验面板中可用）。', mode: 'sim' },
      { title: 'Model/Data Scaling 对照', detail: '固定算力下 N 与 D 的权衡曲面；数据受限 vs 算力受限区间。', mode: 'sim' },
      { title: '组件消融', detail: 'RoPE/SwiGLU/RMSNorm 消融的实验设计沙盒（对应作业问题）。', mode: 'sim' },
    ],
  },
  a4: {
    id: 'a4',
    code: 'A4',
    name: 'DATA LAB',
    eyebrow: 'ASSIGNMENT 4 · DATA — Common Crawl → 预训练数据，过滤与去重',
    title: '数据实验室',
    lede: '首个实验「MinHash 去重」已上线：真实 MinHash/LSH 算法（估计精度有测试保证），语料埋入 4 组近似重复，可调参抓全。模型全家桶（cs336_basics/model.py）是你本地已实现的真实代码。',
    experiments: [
      { id: 'minhash-dedup', no: '01', title: 'MinHash 去重' },
    ],
    roadmap: [
      { title: 'WET 抽取与语言过滤', detail: 'warcio 解析 → fasttext 语言识别（阈值 0.7）→ 英文过滤；作者的 is_english 落地后切换 REAL。', mode: 'sim' },
      { title: '质量过滤', detail: '启发式规则（长度、符号比、停用词）可视化成管道过滤器。', mode: 'sim' },
      { title: '数据集构建与训练', detail: '过滤/去重后的数据 → 作者的 train.py 训练循环（REAL，需本地环境）。', mode: 'real' },
    ],
  },
  a5: {
    id: 'a5',
    code: 'A5',
    name: 'ALIGNMENT LAB',
    eyebrow: 'ASSIGNMENT 5 · ALIGNMENT — SFT + RL 训练数学推理；可选 DPO 安全对齐',
    title: '对齐实验室',
    lede: '首个实验「GRPO 策略优化」已上线：真实更新数学（组内相对优势 + KL 惩罚），可调 β/η/G 在「利用/漂移/探索」三线间找甜点。本地核心方法未实现 → 全部标注 SIMULATION。',
    experiments: [
      { id: 'grpo', no: '01', title: 'GRPO 策略优化' },
    ],
    roadmap: [
      { title: 'SFT 数据与损失', detail: 'prompt-response 掩码下的交叉熵；只对 response token 计损失。', mode: 'sim' },
      { title: 'DrGRPO Grader', detail: '作业内置 math grading（cs336_alignment/drgrpo_grader.py，第三方代码，归属明示）。', mode: 'real' },
      { title: 'DPO 偏好优化', detail: 'chosen/rejected 的 logprob 差 → β 加权的隐式奖励；安全对齐可选部分。', mode: 'sim' },
    ],
  },
};

export function LabPage({ labId, navigate }: { labId: string; navigate: (p: string) => void }) {
  const lab = LABS[labId];
  const [exp, setExp] = useState(lab?.experiments?.[0]?.id ?? '');

  if (!lab) {
    return (
      <div className="wrap" style={{ padding: '80px 40px' }}>
        <h1 style={{ fontSize: 28 }}>未知实验室：{labId}</h1>
        <p className="dim" style={{ marginTop: 12 }}>
          <a href="#/" style={{ color: 'var(--grn)' }}>返回首页</a>
        </p>
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="lab-head">
        <div className="eyebrow">{lab.eyebrow}</div>
        <h1>
          {lab.code} · {lab.title}
        </h1>
        <p className="lede">{lab.lede}</p>
      </div>

      {lab.experiments ? (
        <>
          <div className="exp-tabs">
            {lab.experiments.map((e) => (
              <button key={e.id} className={exp === e.id ? 'active' : ''} onClick={() => setExp(e.id)}>
                <span className="no">{e.no}</span>
                {e.title}
              </button>
            ))}
          </div>
          <div style={{ paddingBottom: lab.roadmap ? 0 : 48 }}>
            {(() => {
              const C = EXPERIMENT_COMPONENTS[exp];
              return C ? <C /> : <div className="dim mono">实验组件缺失：{exp}</div>;
            })()}
          </div>
          {lab.roadmap && (
            <div style={{ padding: '32px 0 48px' }}>
              <div className="sec-h"><span className="no">ROADMAP</span><h2>更多规划实验</h2><span className="dim">{lab.code} · 未实现部分诚实标注</span></div>
              <div className="panel">
                <div className="panel-head">
                  <span>PLANNED · {lab.code} {lab.name}</span>
                  <span className="mode-badge sim">规划中</span>
                  <span className="t">实现落地后逐个转为可玩实验</span>
                </div>
                <div style={{ padding: 20 }}>
                  {lab.roadmap.map((r, i) => (
                    <div key={i} className="xl-row" style={{ gridTemplateColumns: '40px 1fr auto' }}>
                      <span className="mono" style={{ color: 'var(--faint)', fontSize: 11, padding: '14px 0' }}>{String(i + 1).padStart(2, '0')}</span>
                      <div style={{ padding: '14px 18px 14px 0' }}>
                        <div style={{ fontSize: 14.5, marginBottom: 4 }}>{r.title}</div>
                        <div className="dim" style={{ fontSize: 12.5 }}>{r.detail}</div>
                      </div>
                      <span className={`mode-badge ${r.mode}`} style={{ alignSelf: 'center' }}>{r.mode === 'real' ? 'REAL' : 'SIM'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div style={{ paddingBottom: 48 }}>
          <div className="panel">
            <div className="panel-head">
              <span>ROADMAP · {lab.code} {lab.name}</span>
              <span className="mode-badge sim">规划中 · 未实现</span>
              <span className="t">诚实状态：不提供假装可用的实验</span>
            </div>
            <div style={{ padding: 20 }}>
              {lab.roadmap!.map((r, i) => (
                <div key={i} className="xl-row" style={{ gridTemplateColumns: '40px 1fr auto' }}>
                  <span className="mono" style={{ color: 'var(--faint)', fontSize: 11, padding: '14px 0' }}>{String(i + 1).padStart(2, '0')}</span>
                  <div style={{ padding: '14px 18px 14px 0' }}>
                    <div style={{ fontSize: 14.5, marginBottom: 4 }}>{r.title}</div>
                    <div className="dim" style={{ fontSize: 12.5 }}>{r.detail}</div>
                  </div>
                  <span className={`mode-badge ${r.mode}`} style={{ alignSelf: 'center' }}>{r.mode === 'real' ? 'REAL' : 'SIM'}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="challenge" style={{ marginTop: 16 }}>
            <b>为什么是路线图而不是实验：</b>{lab.code} 的核心方法在本地作业中尚未实现（或只是脚手架）。
            按项目原则「无法找到真实实现时，标记为算法模拟，不得虚构源码」——这里连可标注的模拟都还没到交付标准，
            因此先公开路线与计划中的真实/模拟分级，实现落地后逐个转为可玩实验。
          </div>
          <div style={{ marginTop: 20 }}>
            <button className="btn" onClick={() => navigate('/')}>← 返回首页</button>
          </div>
        </div>
      )}
    </div>
  );
}
