---
title: "机内直出 R3D NE 控制"
plain_title: "直接录成 R3D NE"
plain_short: "一种 RAW 录像格式"
plain: "R3D NE 是一种 RAW 录像格式。这个功能提供在相机里直接录成这种格式的开关。"
plain_note: "真正写出视频文件的部分还没有验过。"

module: r3d_ne
current_id: r3d_ne
kind: portable
category: "视频录制与编码"
status: in_development
evidence: emulator
menu: "视频记录（基础模块）"
updated: 2026-12-25
summary: "提供 R3D NE 视频直出模式的开关控制与状态保持。"
---

## 功能说明

提供 R3D NE 视频直出模式的开关控制与状态保持。

## 菜单入口

- 路径：`视频记录（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中保持隐藏并等待授权；15/15 项加载；机内 R3D 写入器与真机成片未验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
