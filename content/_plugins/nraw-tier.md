---
title: "N-RAW 画质档位控制（基础模块）"
plain_title: "N-RAW 画质分四档"
plain_short: "在画质和文件大小之间选"
plain: "N-RAW 是保留原始数据的录像格式，文件很大。现在可以在 High、Fine、Normal、Basic 四档里选，在画质和文件大小之间取舍。"

module: nraw_tier
current_id: nraw_tier
kind: portable
category: "视频录制与编码"
status: in_development
evidence: hardware
menu: "视频记录（基础模块）"
updated: 2026-12-25
summary: "提供 High / Fine / Normal / Basic 四档 N-RAW 码率控制与 6K Open Gate 安全上限保护。"
---

## 功能说明

提供 High / Fine / Normal / Basic 四档 N-RAW 码率控制与 6K Open Gate 安全上限保护。

## 菜单入口

- 路径：`视频记录（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

主人 2026-12-20 真机实测通过 N-RAW 可调码率档位（nraw_tier）；r4f-integrity QEMU 15/15 与 0x116 原生菜单显示保留为模拟器证据。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
