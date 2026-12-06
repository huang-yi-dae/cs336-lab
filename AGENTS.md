# AGENTS.md — CS336 Lab 项目约定

> 面向在本项目工作的 AI Agent。规则手册，不是变更日志。
> 项目：Stanford CS336 可视化实验室（Vite + React + TS，纯前端）。

## 项目一句话

把 CS336 的理论/作业/作者本人的真实代码变成可交互实验；五个实验室各已有代表实验，
引擎与源码映射在 `src/`，设计资产在 `design-demos/`。

## 硬边界（违反即事故）

1. **作者的 CS336 作业仓库只读**（本机路径由 `CS336_HOME` 环境变量指定）。绝不修改、绝不代做作业（课程 AGENTS.md 同样禁止）。
   本站只做「引用 + 映射」：源码面板逐字引用本地文件并标注行号/GitHub。
2. **诚实分级不可破**：每个实验/代码片段必须带 `REAL`（映射本地真实实现）或
   `SIMULATION`（同规则复刻）徽章；找不到真实实现就标 SIMULATION 并写原因，
   **不得虚构源码位置、不得把模拟数据说成真实运行**。
3. **新实验必须配 vitest 测试**；与真实实现相关的数值必须先由 `tools/gen_*.py`
   生成基准（调用作者本地 Python 实现）再写断言。禁止没有基准的「自证正确」。
4. **不创建子 Agent**：本项目由单一 Agent 顺序完成全部工作。

## 命令速查

```bash
npm run dev        # 开发服务器 :5173
npm run build      # tsc -b && vite build → dist/
npm run preview    # 预览生产构建
npm test           # vitest run（77 个测试）
npm run typecheck  # tsc -b --noEmit

python tools/gen_bpe_fixture.py      # 重新生成 BPE 基准（需 regex）
python tools/gen_rope_lr_fixture.py  # RoPE + LR 基准（需 torch/numpy）
python tools/gen_memory_fixture.py   # 参数量基准（需 einx/jaxtyping）
python tools/copy_isoflops_fixture.py# 复制等算力真实数据
```

## 架构要点

- **统一引擎** `src/engine/timeline.ts`：所有实验共用 Timeline（播放/暂停/单步/
  后退/跳转/重置/倍速）；交互式实验用 `appendSnapshot` 把玩家操作并入时间轴。
  预计算实验直接构造 trace。改引擎行为先跑 `src/engine/timeline.test.ts`。
- **实验 = 纯 TS 模块 + React 组件**：逻辑在 `src/experiments/<name>.ts`（可单测），
  视图在 `<Name>Lab.tsx`。新实验按此拆分，禁止把算法写进组件。
- **源码映射** `src/experiments/sources.ts`：`SOURCES[experimentId]` 登记
  file/lines/github/mode/code；SourcePanel 与 SourceMapPage 都读它。
- **路由**：hash 路由（`#/`、`#/lab/a1`…`#/lab/a5`、`#/source-map`），见 `src/App.tsx`；
  实验室注册表在 `src/pages/LabPage.tsx`（LABS + EXPERIMENT_COMPONENTS）。
- **设计 token**：方向 1 训练舱（深色仪器/荧光绿/琥珀/VCR），在 `src/styles.css`
  的 `:root`；三方向原型在 `design-demos/dir-*.html`。

## 踩坑警示

- **hash 导航不重载页面**：重建后浏览器可能还在跑旧 bundle，验证前先 `reload`。
- **selector 点击对首屏外元素不可靠**：浏览器实测优先用 run_script 程序化点击
  （run_script 的 code 是函数体，不要包 `async (page) =>`；仅 HTTP(S) 页面可用）。
- **React 读 DOM 与渲染竞态**：点击后读状态要 `waitForTimeout(200+)`。
- **`pip install einx jaxtyping`** 仅服务于 model.py 基准生成，不进项目依赖。

## 深入文档

| 想知道什么 | 读 |
|---|---|
| 课程/仓库/实现状态事实 | `product-facts.md` |
| 任务进度与已知问题 | `TASKS.md` |
| 设计方向与选择记录 | `design-demos/directions.md`、`direction-approved.md` |
| 面向使用者的完整说明 | `README.md` |
