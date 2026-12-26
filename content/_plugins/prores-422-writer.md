---
title: "ProRes 422 多档位真机写入"
plain_title: "录制 ProRes 422 视频"
plain_short: "剪辑常用的格式，共三档"
plain: "ProRes 是剪辑时常用的视频格式，处理起来比较轻松。现在能录 422、LT、Proxy 三档，1080p 已经在真机上拍出成片。"
plain_note: "画质更高的 HQ 档还没有单独确认。"
kind: legacy
category: "视频录制与编码"
status: in_development
evidence: hardware
menu: "视频记录 > 视频质量（ProRes 422）"
updated: 2026-12-25
summary: "打通 ProRes 422 / LT / Proxy 真实写入与 1080p 实拍成片验证，并保留文件样本描述；HQ 未列入本轮已验证范围。"
---

## 功能说明

打通 ProRes 422 / LT / Proxy 真实写入与 1080p 实拍成片验证，并保留文件样本描述；HQ 未列入本轮已验证范围。

## 菜单入口

- 路径：`视频记录 > 视频质量（ProRes 422）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

Round 5 在 Nikon Z6III C2.01 完成 1080p 实拍：apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps；v4c 已补齐 0x116 10-bit (MOV)、右侧色调模式直显与按码率缩放剩余时长；主人 2026-12-20 真机实测通过 prores_ctrl；HQ 待单独验证。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
