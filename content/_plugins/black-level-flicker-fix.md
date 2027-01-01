---
title: "黑电平闪烁修复"
plain_title: "减轻暗部闪烁"
plain_short: "减轻高 ISO 暗处忽明忽暗"
plain: "用高 ISO 拍暗处时，画面的黑色部分可能忽明忽暗，或者偏色。这个功能用来减轻这种闪烁。"
kind: legacy
category: "色彩与画质"
status: in_development
evidence: host
menu: "自定义设定 > 拍摄/显示（静照）& 随总开关（视频）"
updated: 2027-01-01
summary: "历史条目：原 blacklevel 实现与服务已因许可证不兼容从 M6GA-Fenestra（PR #92）与 M6GA-Plugins（PR #74）移除。"
---

## 功能说明

通过稳态控制序列抑制高感暗部下的黑电平跳变与偏色闪烁，并提供静态照片黑电平开关。

> **许可证合规变更（2027-01-01）**：因与 `PolyForm-Noncommercial-1.0.0` 许可证不兼容，`M6GA-Fenestra` [PR #92](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/pull/92)（已合入 `main`）和 `M6GA-Plugins` [PR #74](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/pull/74)（已合入 `dev`）已彻底移除 `blacklevel` 相关服务与插件。`M6GA-Plugins v0.4.1-beta.1` 不包含此插件。

## 菜单入口

- 路径：`自定义设定 > 拍摄/显示（静照）& 随总开关（视频）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

仅保留历史状态记录；对应代码已从主干移除，不再分发。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
- **2027-01-01**：同步 `M6GA-Fenestra` PR #92 与 `M6GA-Plugins` PR #74 许可证合规清理结果，标明已移除、不再随包分发。
