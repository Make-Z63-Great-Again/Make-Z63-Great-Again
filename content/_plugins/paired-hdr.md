---
title: "配对 HDR 曝光控制"
plain_title: "成对拍摄 HDR"
plain_short: "亮处和暗处都看得清"
plain: "HDR 把明暗不同的照片合在一起，让亮处和暗处都看得清。这里提供一个成对拍摄的开关。"
plain_note: "还没有验证过实际拍出的 HDR 照片。"

module: paired_hdr
kind: legacy
category: "照片与连拍"
status: in_development
evidence: emulator
menu: "照片拍摄（基础模块）"
updated: 2026-12-25
summary: "提供配对 HDR 拍摄开关与命令下发控制。"
---

## 功能说明

提供配对 HDR 拍摄开关与命令下发控制。

## 菜单入口

- 路径：`照片拍摄（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中隐藏并等待授权；15/15 项加载；快门同帧完成回执与真实 HDR 成片待验。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
