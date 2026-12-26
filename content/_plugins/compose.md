---
title: "实时构图参考线"
plain_title: "构图参考线"
plain_short: "取景时帮你摆正画面"
plain: "在取景画面上叠加参考线，帮你摆正画面、安排主体的位置。"
plain_note: "在真机屏幕和取景器里显示得怎么样，还没有试过。"

module: compose
current_id: compose
kind: portable
category: "色彩与监看"
status: in_development
evidence: emulator
menu: "拍摄/显示（基础模块）"
updated: 2026-12-25
summary: "提供实时取景构图参考线叠加控制。"
---

## 功能说明

提供实时取景构图参考线叠加控制。

## 菜单入口

- 路径：`拍摄/显示（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中隐藏并等待 camera.display.scene 授权；15/15 项加载；真实屏幕像素与 EVF 表现待实机验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
