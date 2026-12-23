---
title: "机内像素位移 .NEFX 合成"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "机内合成高分辨率照片"
plain_short: "像素位移照片不用上电脑合成"
plain: "像素位移会连拍多张、每张错开一点点。这个功能让相机自己把它们合成一张高分辨率照片，不用再到电脑上做。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "照片与连拍"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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
switch: default-off

menu: "润饰 > 像素变化合成"
updated: 2026-12-20
summary: "在相机内直接浏览多张像素位移照片并合成为高分辨率 .NEFX 文件。"
---
## 功能说明

在相机内直接浏览多张像素位移照片并合成为高分辨率 .NEFX 文件。

## 菜单入口

- 路径：`润饰 > 像素变化合成`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

源码、NEFX 合并与宿主测试存在；保持隐藏，未做 QEMU 与实机 .NEFX 验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
