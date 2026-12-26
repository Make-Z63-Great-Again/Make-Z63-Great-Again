---
title: "ARRI IRE 伪色监看"
plain_title: "用颜色看曝光（伪色）"
plain_short: "一眼看出太亮和太暗"
plain: "把画面里不同的亮度换成不同的颜色，一眼看出哪里太亮、哪里太暗。"
plain_note: "真机取景时的显示效果还没有试过。"

module: false_color
kind: legacy
category: "色彩与监看"
status: in_development
evidence: emulator
menu: "拍摄/显示（基础模块）"
updated: 2026-12-25
summary: "提供基于 IRE 亮度分区的取景伪色监看开关与亮度映射。"
---

## 功能说明

提供基于 IRE 亮度分区的取景伪色监看开关与亮度映射。

## 菜单入口

- 路径：`拍摄/显示（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中隐藏并等待 camera.video.preview_frame 授权；15/15 项加载；实机取景渲染待验。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
