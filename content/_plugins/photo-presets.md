---
title: "优化校准与白平衡快捷预设"
plain_title: "色彩和白平衡快捷预设"
plain_short: "快速切换，重新开机还在"
plain: "快速切换几组照片色彩风格和白平衡，重新开机后设置还在。"
plain_note: "真机拍出的颜色还没有验过。"

module: photo_presets
kind: legacy
category: "照片与连拍"
status: in_development
evidence: emulator
menu: "照片拍摄（基础模块）"
updated: 2026-12-25
summary: "提供优化校准与白平衡快捷预设切换，并支持设置冷启保留。"
---

## 功能说明

提供优化校准与白平衡快捷预设切换，并支持设置冷启保留。

## 菜单入口

- 路径：`照片拍摄（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中隐藏并等待 camera.photo.color 授权；15/15 项加载；实拍色彩与白平衡待真机验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
