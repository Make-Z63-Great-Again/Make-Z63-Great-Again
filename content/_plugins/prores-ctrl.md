---
title: "ProRes 422 档位控制（基础模块）"
plain_title: "选择 ProRes 422 的档位"
plain_short: "在菜单里换画质档位"
plain: "在菜单里选择 ProRes 422 的画质档位。录制时有保护，避免设置互相冲突。"
plain_note: "画质更高的 HQ 档还没有单独确认。"

module: prores_ctrl
kind: legacy
category: "视频录制与编码"
status: in_development
evidence: hardware
menu: "视频记录（基础模块）"
updated: 2026-12-25
summary: "提供 ProRes 422 编码档位控制与录制会话安全互斥保护。"
---

## 功能说明

提供 ProRes 422 编码档位控制与录制会话安全互斥保护。

## 菜单入口

- 路径：`视频记录（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

主人 2026-12-20 真机实测通过 ProRes 422 多档位（prores_ctrl）；Round 5 已在真机完成 422/LT/Proxy 1080p 写入（apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps）；v4c 补齐 0x116 10-bit (MOV)、右侧色调模式直显与按码率缩放剩余时长；HQ 仍待单独验证。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
