---
title: "C15 / C30 高速连拍 RAW 预拍摄（HE）"
plain_title: "拍到按下快门之前的瞬间"
plain_short: "半按快门就开始记录 RAW"
plain: "高速连拍时半按快门，相机会先记住刚才的画面；完全按下以后，之前的那几张也会存成 RAW 照片。"
plain_note: "选择 RAW + Basic 或 RAW + Normal 时，可能会变成 RAW + Fine，这个问题还没有修好。"
kind: legacy
category: "照片与连拍"
status: in_development
evidence: hardware
menu: "原生释放模式 & 图像品质 / RAW 记录"
updated: 2026-12-25
summary: "在 C15 / C30 高速连拍半按快门时保留历史 RAW 帧，并在全按快门后输出高效率 HE RAW 文件。"
---

## 功能说明

在 C15 / C30 高速连拍半按快门时保留历史 RAW 帧，并在全按快门后输出高效率 HE RAW 文件。

## 菜单入口

- 路径：`原生释放模式 & 图像品质 / RAW 记录`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

主人 2026-12-20 真机实测通过 RAW 预拍摄（raw_precapture）；v4 集成修复 RAW+JPEG 预拍摄档位与星标组合；早期 C3 补丁的 RAW + Basic/Normal 会变为 RAW + Fine 未查到关闭证据，仍保留待修披露。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
