# 方向批准（direction-approved.md）

> 2026-11-19 21:48 · huashu-design 三方向门 · Phase 1 → Phase 2

## 用户选择原话

> 「方向 1 · 训练舱」

## 展示过的版本

| 方向 | 文件 | 状态 |
|---|---|---|
| 1 · 训练舱 Training Bay | design-demos/dir-1.html | ✅ **已选定** |
| 2 · 蓝图实验室 Blueprint Lab | design-demos/dir-2.html | 备选 |
| 3 · 梯度街机 Gradient Arcade | design-demos/dir-3.html | 备选 |

选定方向的首屏截图/实测记录见 design-demos/polish-log.md（Console 0 error；播放/暂停/单步/重置实测通过）。

## 授权范围

「方向 1 · 训练舱」授权进入 Phase 2 开发（五个实验室模块 + 统一引擎 + A1 三实验 + 测试/README/部署）。
不授权跳过任何 gate：正式版仍需打磨环（截图级）、源码映射诚实分级、测试验收。

## 设计 token（沿用 Engine Playground 方向 A + CS336 特色）

- 底色 #0a0e12 / 面板 #10161d / 细线 #1e2a33 / 荧光绿 #35d0a5 / 琥珀 #f5a623
- 等宽数值、非对称 hero（文案 5 栏 / 仪器 7 栏）、三栏实验页（300px 1fr 320px）
- VCR 播放条（⏮ ⤺ ▶ ⤦ + 倍速）、SIM(琥珀) vs REAL(绿) 双模徽章
- CS336 特色：训练监控台为首席仪器（loss 曲线 + step/LR/token 读数 + runlog 事件流）
