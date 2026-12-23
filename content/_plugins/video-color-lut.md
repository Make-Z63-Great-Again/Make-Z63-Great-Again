---
title: "Log3G10 曲线与色彩状态"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "Log3G10 录像曲线"
plain_short: "给后期调色留足余地"
plain: "加入 Log3G10，一种画面发灰、但为后期调色留足余地的录像方式。重新开机后设置还在。"

module: video_color_lut  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "色彩与监看"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

# 【开发与验证进度】只能填下面 4 个之一，严禁跨档虚报：
# - hardware_verified : 已实机验证（实体 Z6III C2.01 实测通过）
# - emulator_verified : 已通过模拟器验证（QEMU 冷启/菜单通过，真机未验）
# - in_development    : 开发中（有源码/宿主单测或补丁，待合入与终验）
# - planned           : 规划中（仅评估或暂缓，未写代码）
status: emulator_verified

# 【卡包默认开关口径】对应 FEATURES.txt，只能填下面 4 个之一：
# - default-on        : 卡包中默认开启
# - default-off       : 卡包中默认关闭，需手动开启
# - hidden            : 菜单中隐藏，不向用户暴露
# - n/a               : 无独立开关（如底层底座或未开发规划项）
switch: default-off

menu: "视频记录（基础模块）"
updated: 2026-12-20
summary: "支持 Log3G10 曲线资源绑定、状态查询与冷启保留。"
---
## 功能说明

支持 Log3G10 曲线资源绑定、状态查询与冷启保留。

## 菜单入口

- 路径：`视频记录（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

v4 已落地 View Assist（g13/0x193）4 选 1、LUT 选择上移 0x117 色调模式行并统一单一状态，N-Log 解码采用公开 OETF 机内 1D 曲线；RAW（N-RAW / ProRes RAW）在 0x117 只保留原厂 SDR / N-Log。QEMU 已见 0x117 的 S-Log3/Log3G10 中文帮助与 Log3G10 状态；该项未列入本次 7 项真机确认，仍保留模拟器验证口径。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
