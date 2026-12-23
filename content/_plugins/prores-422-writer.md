---
title: "ProRes 422 多档位真机写入"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "录制 ProRes 422 视频"
plain_short: "剪辑常用的格式，共三档"
plain: "ProRes 是剪辑时常用的视频格式，处理起来比较轻松。现在能录 422、LT、Proxy 三档，1080p 已经在真机上拍出成片。"
plain_note: "画质更高的 HQ 档还没有单独确认。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "视频录制与编码"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

# 【开发与验证进度】只能填下面 4 个之一，严禁跨档虚报：
# - hardware_verified : 已实机验证（实体 Z6III C2.01 实测通过）
# - emulator_verified : 已通过模拟器验证（QEMU 冷启/菜单通过，真机未验）
# - in_development    : 开发中（有源码/宿主单测或补丁，待合入与终验）
# - planned           : 规划中（仅评估或暂缓，未写代码）
status: hardware_verified

# 【卡包默认开关口径】对应 FEATURES.txt，只能填下面 4 个之一：
# - default-on        : 卡包中默认开启
# - default-off       : 卡包中默认关闭，需手动开启
# - hidden            : 菜单中隐藏，不向用户暴露
# - n/a               : 无独立开关（如底层底座或未开发规划项）
switch: default-on

menu: "视频记录 > 视频质量（ProRes 422）"
updated: 2026-12-20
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
