---
title: "Log3G10 曲线与色彩状态"
plain_title: "Log3G10 录像曲线"
plain_short: "给后期调色留足余地"
plain: "加入 Log3G10，一种画面发灰、但为后期调色留足余地的录像方式。重新开机后设置还在。"

module: video_color_lut
current_id: video_color_lut
kind: portable
category: "色彩与监看"
status: in_development
evidence: emulator
menu: "视频记录（基础模块）"
updated: 2026-12-25
summary: "支持 Log3G10 曲线资源绑定、状态查询与冷启保留。"
---

## 功能说明

支持 Log3G10 曲线资源绑定、状态查询与冷启保留。

## 菜单入口

- 路径：`视频记录（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

v4 已落地 View Assist（g13/0x193）4 选 1、LUT 选择上移 0x117 色调模式行并统一单一状态，N-Log 解码采用公开 OETF 机内 1D 曲线；RAW（N-RAW / ProRes RAW）在 0x117 只保留原厂 SDR / N-Log。QEMU 已见 0x117 的 S-Log3/Log3G10 中文帮助与 Log3G10 状态；该项未列入本次 7 项真机确认，仍保留模拟器验证口径。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
