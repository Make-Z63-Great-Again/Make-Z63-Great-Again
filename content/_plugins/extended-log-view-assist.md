---
title: "扩展 Log 曲线与 View Assist 监看辅助"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "更多 Log 曲线和监看还原"
plain_short: "加入 S-Log3 和 Log3G10"
plain: "Log 是一种画面发灰、但为后期调色留足余地的录像方式。这里加入 S-Log3 和 Log3G10，并让屏幕和取景器显示还原后的颜色，方便现场判断。"
plain_note: "真机上录出的样片还没有验过。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "色彩与监看"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

# 【开发与验证进度】只能填下面 4 个之一，严禁跨档虚报：
# - hardware_verified : 已实机验证（实体 Z6III C2.01 实测通过）
# - emulator_verified : 已通过模拟器验证（QEMU 冷启/菜单通过，真机未验）
# - in_development    : 开发中（有源码/宿主单测或补丁，待合入与终验）
# - planned           : 规划中（仅评估或暂缓，未写代码）
status: in_development

# 【卡包默认开关口径】对应 FEATURES.txt，只能填下面 4 个之一：
# - default-on        : 卡包中默认开启
# - default-off       : 卡包中默认关闭，需手动开启
# - hidden            : 菜单中隐藏，不向用户暴露
# - n/a               : 无独立开关（如底层底座或未开发规划项）
switch: default-on

menu: "视频记录 > Log 类型 & 监看菜单"
updated: 2026-12-20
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
