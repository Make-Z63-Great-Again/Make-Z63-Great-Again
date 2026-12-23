---
title: "N-RAW Open Gate 3:2（6K / 4K 24–30p）"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "N-RAW 的 3:2 全高录像"
plain_short: "用满传感器高度，方便裁切"
plain: "用上传感器的整个高度来录 N-RAW（一种保留原始数据的录像格式），后期裁成横版或竖版都更自由。先做 6K 和 4K，每秒 24、25、30 帧。"
plain_note: "每秒 50 帧要看真机表现再决定，60 帧暂缓。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "视频录制与编码"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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
switch: hidden

menu: "视频记录 > 帧尺寸/帧速率 & i 菜单"
updated: 2026-12-20
summary: "开放全传感器高度 3:2 N-RAW 录制（6K 与 4K 24/25/30p）；50p 将视实机行率与带宽余量有条件评估，60p 全幅暂缓。"
---
## 功能说明

开放全传感器高度 3:2 N-RAW 录制（6K 与 4K 24/25/30p）；50p 将视实机行率与带宽余量有条件评估，60p 全幅暂缓。

## 菜单入口

- 路径：`视频记录 > 帧尺寸/帧速率 & i 菜单`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

源码与宿主测试存在；独立门控/同版卡包未闭合，未做 QEMU 与实机录制验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
