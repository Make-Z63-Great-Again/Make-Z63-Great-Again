---
title: "存储卡自定义 WAV 快门声"
plain_title: "自定义快门声"
plain_short: "用自己的声音文件（v0.3.5）"
plain: "把自己的声音文件放进存储卡，当作相机的快门提示音。"
plain_note: "声音文件放在卡上的 FENESTRA/SHUTSND 文件夹，最多 13 个，每个不超过 1.5 秒，文件名只用英文字母和数字。"
current_id: shutter
kind: portable
category: "拍摄辅助"
status: standalone_released
version: "0.3.5"
evidence: hardware
menu: "设定菜单 > 相机声音 > 类型"
updated: 2027-01-02
summary: "允许从存储卡读取自定义 WAV 音频作为快门提示音。"
---

## 功能说明

允许从存储卡读取自定义 WAV 音频作为快门提示音。

## 菜单入口

- 路径：`设定菜单 > 相机声音 > 类型`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

`shutter.wlm` v0.3.0 于 2026-12-26 在 Nikon Z6III C2.01 实机测试通过，随 `M6GA-Plugins v0.4.0-beta.1` 公测包发布。

`shutter` v0.3.5 已作为单插件稳定版发布（`shutter@v0.3.5`，`m6ga.plugin/v2`），并随 `M6GA-Plugins v0.4.2-beta.1` 公测包发布。清单记录的真机验证为 Nikon Z6III C2.01、Port `v0.4.0-alpha.4`、2026-12-26，维护者确认 0.3.x 各版本功能已验证通过。示例声音 `HAJIMI.WAV` 为必需资源，卡内目录为 `FENESTRA/SHUTSND`（兼容旧目录 `FENESTRA/SHUTTER_SOUND`）。

早期记录：Round 5 C4 预览 638d6ac 单次 QEMU 冷启 6 次采样 15/15，C4 三行/听字/行距通过；未触发音频播放或实机测试，尚未进入 r4f-integrity 稳定包。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
- **2026-12-31**：按 `M6GA-Plugins v0.4.0-beta.1` 更新菜单位置与实机记录。
- **2027-01-02**：发布 `shutter@v0.3.5` 稳定版与 `v0.4.2-beta.1` 合集包；卡内目录改为 `FENESTRA/SHUTSND`，示例声音改为必需资源。
