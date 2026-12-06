# CS336 Lab · 三方向设计 spec 与方向卡

> 2026-11-19 · huashu-design 三方向门 · Phase 1
> 复用 Engine Playground 设计语言（深色仪器/等宽数值/VCR/SIM-REAL 双模徽章），CS336 需有自己的视觉特色——三个方向即三种「特色」的诠释。

## Spec（三版共同输入）

- **项目**：CS336 Lab — Stanford CS336《Language Modeling from Scratch》可视化实验室
- **受众**：CS 学生、自学转型者、AI Infra 工程师；正在/即将做 CS336 作业的人
- **核心信息**：① 概念→可视化→交互→源码→真实执行 五步闭环 ② 每个实验可播放/单步/回放 ③ 诚实分级：优先映射你自己的实现，没有就标「算法模拟」④ 模拟 ≠ 真实运行
- **情感基调**：可信、好奇、"想上手玩"、对「从零造 LM」的工程敬意
- **输出格式**：桌面优先单页 HTML 原型（1440×900 基准），三版同内容只换设计
- **首页真实内容**（三版共用，均已核实，见 product-facts.md）：
  - 品牌 CS336 Lab；口号 From Scratch. Visualized.
  - 五个实验室：A1 Basics（BPE/Transformer/RMSNorm/RoPE/Attention/SwiGLU/CE/AdamW/训练循环）；A2 Systems（GPU 显存/Profiling/Triton/FlashAttention/分布式）；A3 Scaling（算力预算/Scaling Laws/损失预测）；A4 Data（清洗/过滤/去重/数据集构建）；A5 Alignment（SFT/Reward/GRPO/DPO）
  - 本地实现诚实状态：A1 的 BPE/Tokenizer/RoPE/Embedding 与 A4 的完整 Transformer（PyTorch 内置件）为真实代码；A2/A5 核心方法未实现 → 算法模拟；A3 有真实等算力曲线数据
  - 工作原理五步：Concept → Visualization → Interaction → Source Code → Real Execution
  - 跨实验链接：CS336 RoPE↔C++ rope_contract.h；Attention↔ch04 attention.h；Transformer↔decoder_layer.h；GPU 优化↔CUDA backend
  - 官方链接：cs336.stanford.edu / github.com/stanford-cs336；Honor code 提示
- **每版必须有一个真正可玩的核心交互**（不是装饰动画）

## 方向卡

### 方向 1 · 训练舱 Training Bay（Dev Lab 血统）

| 栏 | 内容 |
|---|---|
| 逻辑与来源 | 最佳设计师逻辑：Engine Playground 方向 A 的直系延续——把「仪器工坊」传统带进训练现场。CS336 的世界里最有特点的机器不是示波器，是**训练监控台**：loss 曲线、token 计数、LR 读数 |
| 借的是什么 | Playground 同套 token（#0a0e12 底/荧光绿/琥珀/等宽数值/细线/非对称分栏/机架位模块条/VCR），CS336 特色在 hero：一台真的在跑的训练监控台 |
| 主角素材 | **真玩意**：训练监控台——canvas 上真实绘制的 loss 曲线（小 LM 动力学模拟），VCR 播放/暂停/单步/重置/倍速，step 计数器、LR 读数、吞吐读数随播放推进；可切「真实模式」占位说明 |
| 骨架 | 左文右仪非对称 hero（文案 5 栏/监控台 7 栏）；五实验室以机架位横条排列（带 SIM/REAL 徽章）；五步管道条； provenance 双模说明；CS336↔C++ 跨链接条 |
| 胆量花在哪 | 首屏右侧就是一台真的能单步的训练监控台——打开网站即在「跑实验」 |
| form 来自内容 | 训练 LM 的课程，首屏应该像训练现场的控制台：曲线在跑，你可以随时暂停看一步 |

### 方向 2 · 蓝图实验室 Blueprint Lab

| 栏 | 内容 |
|---|---|
| 逻辑与来源 | 现实参照逻辑：工程图纸/氰版蓝图传统——把每个实验当成一张「图纸」来画。CS336 是从零造 LM 的工程课，图纸隐喻贴合「按图施工」 |
| 借的是什么 | 深蓝底 + 白/青线条 + 淡网格 + 引线注解 + 图纸标题栏（图号/比例/日期）；等宽标注；圆角召号圈 |
| 主角素材 | **真玩意**：损失地形图——canvas 绘制真实等高线（椭圆碗+扰动），可拖动起点小球，播放梯度下降（调学习率看发散/振荡/收敛），轨迹实时描线； LR 滑块是真数学 |
| 骨架 | 居中图纸式 hero（大标题 + 图纸框住的损失地形图 + 引线注解）；五实验室为「图纸条目」（图号 A1-01…A5-01 + 标题栏）；五步管道为流程图； provenance 为图例区；跨链接为「对照图」 |
| 胆量花在哪 | 首屏主角是一张会算的损失地形图——拖着球看它滚向谷底，学习率大了真的飞出去 |
| form 来自内容 | 按图施工造 LM 的课，首页应该像一张摊开的图纸：主角是地形图，一切都是标注与引线 |

### 方向 3 · 梯度街机 Gradient Arcade

| 栏 | 内容 |
|---|---|
| 逻辑与来源 | 最佳设计师逻辑：街机/现代独立游戏 HUD——课程是 Learn by Playing，BPE 合并本身就是游戏机制（找最高频相邻对合并）。暖亮高饱和但受控 |
| 借的是什么 | 暖米底 + 电紫/橘橙强调 + 硬阴影粗控件 + 徽章星级 + 关卡语言；大圆角；得分弹层 |
| 主角素材 | **真玩意**：BPE 合并游戏——真实 BPE 规则（词内相邻 pair 按频次合并、同频字典序 tie-break，复刻 bpe.py），把字节瓷砖合成词汇，计分、限步、通关进度；重开真重置 |
| 骨架 | 居中街机 hero（巨型标题 + 播放钮 + 游戏框）；五实验室为关卡选择地图条目（难度星 + SIM/REAL 徽章）；五步管道为「游戏循环」；provenance 为记分板 honesty 条 |
| 胆量花在哪 | 首屏中央就是一台能玩的 BPE 合并机，30 秒内合出第一个词 |
| form 来自内容 | 产品是 Learn by Playing——首屏就必须能玩，而且玩的是真 BPE 规则 |

## 避撞检查

- 外观账本当时最近交付（2026-11-02 课程结题 deck）：白底巨字 + Noto Serif SC + 珊瑚红 → 三版均避开「白底巨字衬线大标题」与珊瑚红；方向 3 用暖米底 + 几何粗体，不走衬线报头路线
- 三版骨架互不相同：非对称仪器分栏 / 图纸式居中构图 / 街机 HUD 居中；温度各异（冷暗中性 / 冷蓝 / 暖亮高饱和）
- 三版 hero 交互互不相同：训练监控台 / 损失地形图 / BPE 游戏
