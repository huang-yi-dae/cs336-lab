# CS336 Lab · Language Modeling from Scratch, Visualized

> **课程来源与声明**：本仓库是学生 **huang-yi-dae** 为 Stanford CS336《Language Modeling from
> Scratch》（Spring 2026）课程作业所做的**可视化实现**，基于**学生自己完成的作业代码**构建。
> 它是**非官方**的学生学习项目，与 Stanford University 无任何隶属关系；课程内容与作业题目
> 版权归 Stanford CS336 团队所有。本仓库不提供作业答案，也不代写作业实现。
> 课程官网：<https://cs336.stanford.edu/> · 官方作业仓库：<https://github.com/stanford-cs336>

**一句话定位**：把 CS336 的理论、作业与作者自己的真实实现，做成可操作、可回放、可游戏化的
交互式实验台。

**From Scratch. Visualized.**

---

## English Summary

An unofficial, student-built visualization of
[Stanford CS336: Language Modeling from Scratch](https://cs336.stanford.edu/), built by
**huang-yi-dae** on top of **their own assignment implementations**. A pure front-end lab
(Vite + React 18 + TypeScript, no backend) with **7 interactive experiments** across the five
course assignments.

Every experiment carries an honest **REAL / SIMULATION** badge:

- **REAL** — the numbers come from the author's own Python implementation (e.g. `bpe.py`,
  `rope.py`, `optimizer.py`, `model.py`) or from the author's real training runs
  (72 IsoFLOPs records). Consistency between the TypeScript simulator and the real Python
  code is locked in by **77 Vitest benchmark tests**.
- **SIMULATION** — the mechanism is re-implemented in TypeScript with the same rules, but the
  corresponding assignment part is *not* implemented locally. These are never presented as
  real runs.

**Stack**: Vite 5 · React 18 · TypeScript 5 · Vitest 2 · zero runtime dependencies beyond React.

---

## 七个实验 · Seven Experiments

| # | Lab | Experiment | Grading | What it does |
|---|---|---|---|---|
| 01 | A1 Basics | **BPE Tokenizer Game** | **REAL** | 交互式合并：你手动选择 pair，TS 模拟器复刻 `bpe.py` 的预分词 → pair 计数 → 最高频合并（同频按字典序），合并序列由 vitest 对照真实 `train_bpe` 输出逐位验证 |
| 02 | A1 Basics | **RoPE Visualizer** | **REAL** | 旋转位置编码可视化：位置 × 频率 → 旋转矩阵表，角度公式 `pos × θ^(-(2k-2)/d_k)`，数值对照真实 `RotaryPositionalEmbedding.forward()`（容差 1e-4） |
| 03 | A1 Basics | **Training Dynamics Playground** | **REAL + SIMULATION** | LR 调度条逐行对应真实 `get_cosine_lr`（warmup + cosine decay）；loss 曲线为小 LM 动力学**仿真**，不冒充真实训练 |
| 04 | A2 Systems | **GPU Memory Accounting** | **REAL + SIMULATION** | 参数量公式（每层 `4d² + 3·d·d_ff + 2d`）对照真实 `BasicsTransformerLM` 逐位一致；显存分解（ZeRO 分片 / 激活项 / 注意力矩阵）为**教学简化模型**，系数逐项列出可核对 |
| 05 | A3 Scaling | **IsoFLOPs & Scaling Laws** | **REAL** | 作者真实训练记录 9 个算力预算 × 8 个模型规模 = 72 条数据，浏览器内最小二乘拟合 `L(C) = E + A·C^(-α)`（R² > 0.99），可反解达到目标 loss 所需算力 |
| 06 | A4 Data | **MinHash 去重** | **SIMULATION** | k-shingle → MinHash 签名 → LSH banding 五阶段时间轴，语料内埋 4 组近似重复；算法本身是真实实现且有精度测试，但作者本地 `cs336_data` 仍是脚手架，故整体标为 SIMULATION |
| 07 | A5 Alignment | **GRPO 策略优化** | **SIMULATION** | 组内相对优势 `A_i = (r_i − mean)/std` + KL 惩罚的真实更新数学，可调 β / η / G 在「利用 / 漂移 / 探索」三线间找平衡；作者本地 GRPO adapters 未实现，故标为 SIMULATION |

此外每个实验室页面下方还有「更多规划实验」路线图，同样带 REAL / SIM 标注。

### REAL / SIMULATION 分级是什么意思

| 徽章 | 含义 | 判定标准 |
|---|---|---|
| **REAL** | 数据/数值来自作者**自己的真实实现或真实运行** | 能在作者的 Python 作业代码里找到对应函数与行号；数值一致性由 `tools/` 下的基准生成脚本 + vitest 断言保证 |
| **SIMULATION** | TypeScript 用**同一套规则**复刻该机制，用于教学与交互 | 作者本地对应的作业部分**尚未实现**（仍是 `NotImplementedError` 或脚手架）。模拟结果**永远不会被描述为真实运行结果** |

分级原则写在 `AGENTS.md` 里：找不到真实实现就标 SIMULATION 并写明原因，**不得虚构源码位置**。

---

## 目录结构 · Repository Layout

```
src/
  engine/          统一模拟引擎：Timeline（播放/暂停/单步/后退/跳转/重置/倍速）+ trace 类型
    timeline.ts    所有实验共用的时间轴引擎
  experiments/     实验模块（纯 TS 逻辑，可单测）+ React 视图组件
    bpe.ts / rope.ts / training.ts     A1：BPE / RoPE / 训练动力学
    memory.ts / scaling.ts             A2/A3：显存账本 / 缩放定律
    dedup.ts / grpo.ts                 A4/A5：MinHash 去重 / GRPO
    sources.ts       源码映射表（实验 → 作业 → 文件 → 函数 → GitHub 链接）
    __fixtures__/    由 tools/ 脚本生成的真实实现基准数据
  components/      Vcr（时间轴控件）/ SourcePanel（源码面板）
  pages/           HomePage / LabPage / SourceMapPage
tools/             基准生成脚本（只读调用作者的 CS336 作业实现）
design-demos/      三个设计方向原型（已选定方向 1「训练舱」）
AGENTS.md          项目约定（含 REAL/SIM 分级硬规则）
product-facts.md   课程资料与本地实现状态的事实核查
TASKS.md           开发任务与已知问题
```

---

## 安装与运行 · Getting Started

要求 Node.js ≥ 18（开发时使用 Node 22）。

```bash
npm install       # 安装依赖
npm run dev       # 开发服务器，默认 http://localhost:5173
npm run build     # 类型检查 + 生产构建 → dist/
npm run preview   # 预览生产构建
npm test          # Vitest：77 个测试（含真实实现基准对照）
npm run typecheck # 仅做 TypeScript 检查
```

生产构建是纯静态站点（`dist/`），可直接部署到任意静态托管。

### 重新生成真实实现基准（可选）

基准脚本**只读**调用作者本地的 CS336 作业代码，不修改任何作业文件。默认从同级目录
`../CS336` 查找，可用环境变量覆盖：

```bash
# Windows PowerShell
$env:CS336_HOME = 'C:\path\to\CS336'
# macOS / Linux
export CS336_HOME=/path/to/CS336

python tools/gen_bpe_fixture.py       # 调用 assignment1-basics/cs336_basics/bpe.py
python tools/gen_rope_lr_fixture.py   # 调用 rope.py + assignment4-data/cs336_basics/optimizer.py
python tools/gen_memory_fixture.py    # 实例化 assignment4-data/cs336_basics/model.py 数参数
python tools/copy_isoflops_fixture.py # 复制 assignment3-scaling/data/isoflops_curves.json
```

需要 Python 环境装有 `regex`、`torch`、`numpy`；`einx` / `jaxtyping` 仅 `model.py` 实例化需要。
仓库已包含生成好的 `src/experiments/__fixtures__/*.json`，**不运行这些脚本也能直接 `npm test`**。

---

## 已知限制 · Known Limitations

- **A3 / A4 / A5 的浏览器实测未完成**：单测与生产构建通过，但这三个实验室的交互只在
  DOM / Console 级别验证过，未做截图级与真机尺寸实测。
- **响应式断点未做真机验证**：已写 1100px / 900px 断点，未在 375px 真机上核对。
- **无 GIF / 截图导出**：规划中。
- **部分实验本质是教学简化模型**：显存分解、GRPO 更新、MinHash 语料都经过简化，以便在浏览器里
  可交互地讲清机制；它们不等价于完整训练或生产级实现。
- **截图缺失**：仓库暂未包含实验截图，`README` 未附图；补图后可直接在下方实验表格中引用。
- **第三方对照**：README 与页面中的 C++ 推理侧链接指向第三方公开仓库
  `datawhalechina/cpp-llm-engine`，仅作训练视角 ↔ 推理视角的概念对照，不是本站代码。

---

## Honor Code 与课程政策

- 本站是**概念可视化与学习辅助**，遵循课程 AI 政策：**不提供作业答案、不代写实现**。
- 源码映射仅引用作者本地已有代码或官方明确提供的测试桩；未实现部分一律标注「算法模拟」。
- 课程材料、作业题目与官方测试桩的版权归 Stanford CS336 团队所有。
- 本仓库为非官方学生学习项目，与 Stanford 无隶属关系。

## License

[MIT](LICENSE) © 2026 huang-yi-dae
