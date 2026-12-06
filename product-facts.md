# CS336 Lab · 事实核查（product-facts.md）

> 2026-11-19 · Phase 1 Research · 所有事实均经一手核实，标注来源。

## 1. 课程事实（来源：https://cs336.stanford.edu/ ）

- **课程**：CS336: Language Modeling from Scratch，Stanford，Spring 2026
- **授课**：Tatsunori Hashimoto、Percy Liang；CA：Herman Brunborg、Marcel Rød、Steven Cao
- **形式**：5 学分，实现密集型（minimal scaffolding，代码量比其他 AI 课高一个数量级）
- **5 个作业**（官方仓库 github.com/stanford-cs336）：
  1. **Assignment 1 Basics**：实现 tokenizer、模型架构、optimizer 训练标准 Transformer LM；训练一个最小 LM
  2. **Assignment 2 Systems**：profiling/benchmark；用自己的 Triton 实现 FlashAttention2；构建省显存的分布式训练（DDP/FSDP）
  3. **Assignment 3 Scaling**：理解 Transformer 每个组件的作用；查询训练 API 拟合 scaling law 预测模型缩放
  4. **Assignment 4 Data**：把原始 Common Crawl 转成可用预训练数据；过滤与去重提升模型表现
  5. **Assignment 5 Alignment**：SFT + RL 训练 LM 做数学推理；可选 Part 2：DPO 安全对齐
- **Honor code / AI 政策**（课程官网原文）：允许 LLM 用于 low-level 编程问题或 high-level 概念问题，**禁止直接用来解题**；建议做作业时关闭 AI autocomplete。课程材料自包含，不要求学生查第三方实现。
- **GPU 赞助**：Modal（官网 2026-03-28 报价 B200 $6.25/h）

## 2. 本地作业实现状态（2026-11-19 逐文件核实）

### A1 Basics（<CS336_HOME>\assignment1-basics）
| 文件 | 状态 | 内容 |
|---|---|---|
| `cs336_basics/bpe.py` | ✅ 真实实现 | `train_bpe`：预分词(GPT-2 正则)、特殊 token 分割、pair 计数、最高频合并（字典序 tie-break）、增量更新 |
| `cs336_basics/tokenizer.py` | ✅ 真实实现 | `Tokenizer`：encode/decode/encode_iterable，merge_ranks 优先级合并，特殊 token 处理 |
| `cs336_basics/rope.py` | ✅ 真实实现 | `RotaryPositionalEmbedding`：compute_table + forward，逐位置 2D 旋转矩阵 |
| `cs336_basics/Embedding.py` | ✅ 真实实现 | `Embedding` nn.Module |
| `cs336_basics/pretokenization_example.py` | ✅ 真实实现 | `find_chunk_boundaries`（官方提供示例，含用法） |
| adapters 其余 17 项 | ❌ NotImplementedError | linear/swiglu/attention/rmsnorm/silu/softmax/cross_entropy/gradient_clipping/adamw/lr schedule/transformer/checkpoint/get_batch 均未实现 |

### A2 Systems（assignment2-systems）
- `cs336_systems/` 仅 `__init__.py`；adapters 8 项全部 NotImplementedError（FlashAttention-PyTorch/Triton、DDP、FSDP、sharded optimizer）
- tests 为官方测试桩（test_attention/test_ddp/test_fsdp/test_sharded_optimizer）

### A3 Scaling（assignment3-scaling）
- `cs336_scaling/`：官方 harness（app/client/budget/experiment_state 等）
- `data/isoflops_curves.json`：✅ 真实实验数据（parameters × compute_budget → final_loss，多个预算点）

### A4 Data（assignment4-data）
- `cs336_basics/model.py`：✅ 真实完整实现（"Optimized version of 2025 CS336 Basics model code"）：Linear/Embedding/RotaryEmbedding/TransformerBlock/SwiGLU/CausalMultiHeadSelfAttention/BasicsTransformerLM，RMSNorm 用 `nn.RMSNorm`，attention 用 `F.scaled_dot_product_attention`
- `cs336_basics/optimizer.py`：✅ `get_cosine_lr`（warmup + cosine decay）
- `cs336_basics/data.py`：✅ `get_batch`
- `scripts/train.py`：✅ 完整训练循环 `train_from_config`
- `cs336_data/wet_files.py`：脚手架（`is_english` 为 TODO，fasttext lid.176.bin）
- tests：dedup/langid/pii/quality/toxicity（官方测试桩）

### A5 Alignment（assignment5-alignment）
- `cs336_alignment/drgrpo_grader.py`：第三方代码（sail-sg/understand-r1-zero，Apache-2.0，math grading）
- `cs336_alignment/checkpoint.py`、`vllm_utils.py`、`modal_utils*.py`、`scripts/evaluate_safety.py`
- adapters 12 项全部 NotImplementedError（GRPO/DPO/metrics 等未实现）
- tests：test_grpo/test_dpo/test_metrics（官方测试桩）

## 3. C++ 推理侧跨链接点（第三方仓库 datawhalechina/cpp-llm-engine，仅作对照）

- `code/core/include/cpp_llm_engine/core/rope_contract.h`：`RotaryEmbeddingRequest`/`RotaryPairing`/`RotaryEmbeddingBatchRequest`
- `code/chapter04_attention/`：`attention.h`（MultiHeadAttention）、`attention_kernel.h`、`layer_norm.h`、`feed_forward.h`、`decoder_layer.h`、`decoder_context.h`
- 章节运行入口：`bash code/chapterNN_*/scripts/run.sh`
- 参照仓库：第三方公开仓库 `datawhalechina/cpp-llm-engine`（非本站代码，仅用于训练视角 ↔ 推理视角的概念对照）

## 4. Engine Playground 设计语言（复用基准）

- <playground>：调研+设计阶段产物，选定方向 A「专业开发者实验室」
- 设计 token：--bg #0a0e12 / --panel #10161d / --line #1e2a33 / --txt #dbe4ea / --grn #35d0a5 / --amb #f5a623 / mono 数值 / 细线分隔 / 非对称分栏 / 三栏实验页（300px 1fr 320px）/ VCR 播放条 / SIM(琥珀) vs REAL(绿) 模式徽章
- 设计 demos：design-demos/dir-1~3.html + directions.md + polish-log.md

## 5. 诚实性约束（本项目原则）

1. 优先映射用户自己实现的代码；找不到真实实现时标记「算法模拟」，不虚构源码位置
2. 不修改 <CS336_HOME> 下任何作业文件（只读引用）
3. 遵守课程 AI 政策：本站是概念可视化与学习辅助，不提供作业答案
4. 模拟数据与真实运行结果严格区分（SIM/REAL 徽章）
