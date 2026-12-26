---
title: "常规 RAW 画质控制"
plain_title: "选择 RAW 照片的压缩画质"
plain_short: "普通拍摄时可以选档位"
plain: "平时拍照时，可以选择 RAW 照片的压缩画质，重新开机后设置还在。"
plain_note: "高速连拍时不会改动，真机还没有试过。"

module: raw_quality
kind: legacy
category: "照片与连拍"
status: in_development
evidence: emulator
menu: "照片拍摄（基础模块）"
updated: 2026-12-25
summary: "在常规拍摄模式下提供 RAW 压缩画质选项控制与冷启保留。"
---

## 功能说明

在常规拍摄模式下提供 RAW 压缩画质选项控制与冷启保留。

## 菜单入口

- 路径：`照片拍摄（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中保留为隐藏项（即使 ACTIVE 也仅等待授权），15/15 项加载；高速连拍期间拒绝盲改，真机待验。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
