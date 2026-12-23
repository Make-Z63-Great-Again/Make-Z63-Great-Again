---
title: "存储卡自定义 WAV 快门声"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "自定义快门声"
plain_short: "用自己的声音文件"
plain: "把自己的声音文件放进存储卡，当作相机的快门提示音。"
plain_note: "还没有试过实际播放声音。现在能下载的 Z63RT 里另有一个自定义快门声功能。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "拍摄辅助"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "自定义设定 > 声音/快门音"
updated: 2026-12-20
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
