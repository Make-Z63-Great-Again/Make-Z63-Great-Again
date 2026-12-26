---
title: "存储卡自定义 WAV 快门声"
plain_title: "自定义快门声"
plain_short: "用自己的声音文件"
plain: "把自己的声音文件放进存储卡，当作相机的快门提示音。"
plain_note: "还没有试过实际播放声音。现在能下载的 Z63RT 里另有一个自定义快门声功能。"
current_id: shutter
kind: portable
category: "拍摄辅助"
status: in_development
evidence: emulator
menu: "自定义设定 > 声音/快门音"
updated: 2026-12-25
summary: "允许从存储卡读取自定义 WAV 音频作为快门提示音。"
---

## 功能说明

允许从存储卡读取自定义 WAV 音频作为快门提示音。

## 菜单入口

- 路径：`自定义设定 > 声音/快门音`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

Round 5 C4 预览 638d6ac 单次 QEMU 冷启 6 次采样 15/15，C4 三行/听字/行距通过；未触发音频播放或实机测试，尚未进入 r4f-integrity 稳定包。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
