---
title: "扩展 Log 曲线与 View Assist 监看辅助"
plain_title: "更多 Log 曲线和监看还原"
plain_short: "加入 S-Log3 和 Log3G10"
plain: "Log 是一种画面发灰、但为后期调色留足余地的录像方式。这里加入 S-Log3 和 Log3G10，并让屏幕和取景器显示还原后的颜色，方便现场判断。"
plain_note: "真机上录出的样片还没有验过。"
kind: legacy
category: "色彩与监看"
status: in_development
evidence: emulator
menu: "视频记录 > Log 类型 & 监看菜单"
updated: 2026-12-25
summary: "在原生菜单中完整支持 N-Log、S-Log3 与 Log3G10 曲线/色域矩阵及对应的后屏/EVF View Assist 监看还原。"
---

## 功能说明

在原生菜单中完整支持 N-Log、S-Log3 与 Log3G10 曲线/色域矩阵及对应的后屏/EVF View Assist 监看还原。

## 菜单入口

- 路径：`视频记录 > Log 类型 & 监看菜单`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

v4 已落地 View Assist（g13/0x193）4 选 1（关闭 / 仅监看 / 仅烧录 / 监看加烧录），LUT 选择上移 0x117 色调模式行并统一单一状态，N-Log 解码采用公开 OETF 机内 1D 曲线，RAW 在 0x117 只保留原厂 SDR / N-Log；Bug D/E 收尾 dc0c70c 补齐 Log 互锁与 ProRes 确认门控（宿主 228 项通过、Unicorn 18 场景通过、QEMU 冷启通过），但扩展菜单安装与真机写入样片仍待验；未计入本次 7 项真机确认。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
