# CS336 Lab · 统一任务清单

> 单 Agent 工作模式：全部工作由当前 Agent 依次承担，不创建子 Agent。
> 2026-11-20 更新。

## 已完成

- [x] **Phase 1 资料研究**：官方课程核实（product-facts.md）；本地五作业逐文件核对实现状态
- [x] **Phase 1 三方向原型**：huashu-design 三方向 + 内置浏览器实测；**用户选定方向 1 · 训练舱**（direction-approved.md）
- [x] **Phase 2/3 工程 + 引擎**：Vite+React+TS 骨架；统一 Timeline 引擎（播放/暂停/单步/后退/跳转/重置/倍速/追加快照）+ useTimeline React 绑定
- [x] **五个实验室代表实验全部上线**（每个都有 Concept/可视化/交互/时间轴/Inspector/源码面板/挑战）：
  - A1 · BPE Tokenizer Game（交互合并 + 自动训练回放 + pair 频率图 + 记分挑战）
  - A1 · RoPE Visualizer（旋转矢量/表盘 + 位置时间轴 + 相对位置分数图）
  - A1 · Training Dynamics Playground（loss 曲线 VCR + LR 调度条 + 终局预测挑战）
  - A2 · GPU Memory Accounting（堆叠条 + step 时间轴 + ZeRO 分片 + 逐项账本 + 容量挑战）
  - A3 · IsoFLOPs & Scaling Laws（72 条真实数据 + 最小二乘拟合 + 反解挑战）
  - A4 · MinHash 去重（k-shingle/签名/LSH banding 五阶段时间轴 + 调参抓重复挑战）
  - A5 · GRPO 策略优化（策略分布/优势表/奖励曲线 + 三线调参挑战）
- [x] **Phase 4 源码关联**：sources.ts（实验→作业→文件→函数→行号→GitHub）+ SourcePanel + SourceMapPage 总表 + cpp-llm-engine 跨链接
- [x] **Phase 6 正确性测试**：77/77 通过——BPE 合并序列对照真实 train_bpe 逐位一致；RoPE 输出对照真实 forward（1e-4）；LR 对照真实 get_cosine_lr；参数量对照真实 BasicsTransformerLM；MinHash 估计 vs 精确 Jaccard < 0.1；幂律拟合 R²>0.99；GRPO 优势均值 0/std 1
- [x] **浏览器实测（部分）**：首页 / A1 三实验 / A2 显存账本 Console 均 0 error；BPE 自动回放 12 步合并与真实实现一致；A2 滑块改层数显存 0.41→1.10 GiB 且时间轴重建
- [x] **知识库清理（neat-freak，2026-11-20）**：README/TASKS 同步到 7 实验状态；删除 7 个一次性探索脚本；新建 AGENTS.md

## 当前进行中

- [ ] **A3/A4/A5 浏览器实测**（单测+构建已过；上轮被上下文压缩打断，需重开 preview 补测）
- [ ] **公开部署待用户确认**（website_deploy 需显式确认；用户 2026-11-19 选择「暂不，继续开发」）

## 尚未完成

- [ ] A2–A5 后续实验（Profiling/Triton/DDP；WET 抽取/质量过滤；SFT/DPO）
- [ ] GIF 导出能力
- [ ] 截图级视觉打磨环（需 Playwright 浏览器或用户授权）
- [ ] 响应式真机实测（375px）

## 已发现的问题（含修复记录）

1. ~~dir-2 蓝图初版 η 量程不足~~ → 原型阶段已修复（0.4→1.0 + 振荡检测）
2. ~~dir-3 提示显示时间过短~~ → 原型阶段已修复（2.6s→4s）
3. ~~Timeline pause() 非幂等~~ → 引擎阶段已修复（未播放时不发通知）
4. ~~训练 loss 公式起点超图表范围~~ → 已修复为纯指数衰减（6.95 起，单调下降）
5. ~~GRPO 目标函数漏除组大小 G~~ → 已修复为组内均值（β 相对强度恢复，三线挑战可达）
6. ~~LSH 16 段漏掉低相似对~~ → 候选生成参数化（8–64 段可调），「调参抓全」成为教学挑战
7. **浏览器 selector 点击对首屏外元素不可靠** → 实测中改用程序化点击；正式验收需注意
8. **hash 导航不重载页面** → 重建后需 reload 才能看到新 bundle（实测踩坑）
9. 环境无 Playwright + runtime 无看图能力 → 验证为 DOM/Console 级，已如实记录

## 下一步计划

1. 重开 `npx vite preview` → 补 A3/A4/A5 浏览器实测（Console + 交互 + 读数核对）
2. 用户确认 → 公开部署 dist/
3. 按各实验室路线图逐个补实验 + GIF 导出
