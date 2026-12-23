---
title: "N-Log 高感降噪解锁"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "N-Log 录像降噪可调"
plain_short: "暗光噪点，强弱自己选"
plain: "用 N-Log 录像时，可以选择高 ISO 降噪的强弱：关、低、标准、高，用来控制暗光下的噪点。适用于 H.265 和 ProRes 422 HQ。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "色彩与画质"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "视频记录 > 高 ISO 降噪"
updated: 2026-12-20
summary: "在 N-Log 色调下的 H.265 与 ProRes 422 HQ 模式解锁 Off / Low / Normal / High 高 ISO 降噪选项。"
---
## 功能说明

在 N-Log 色调下的 H.265 与 ProRes 422 HQ 模式解锁 Off / Low / Normal / High 高 ISO 降噪选项。

## 菜单入口

- 路径：`视频记录 > 高 ISO 降噪`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

主人 2026-12-20 真机实测通过 N-Log 高 ISO 降噪（item51.nlog_nr）；v4c 31 项功能开关中 item51.nlog_nr 为 default-on；宿主前像/运行时切片证据保留。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
