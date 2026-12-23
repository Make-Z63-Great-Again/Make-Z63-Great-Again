---
title: "单点 AF 主体侦测框叠加"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "单点对焦时也显示识别框"
plain_short: "标出主体，焦点仍由你定"
plain: "用单个对焦点时，屏幕上同时标出相机认出的主体作为参考。焦点对在哪里，仍然由你决定。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "AI 识别与辅助"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "自动对焦相关菜单"
updated: 2026-12-20
summary: "在单点对焦模式下同步显示主体侦测参考框，同时不改变单点对焦控制权。"
---
## 功能说明

在单点对焦模式下同步显示主体侦测参考框，同时不改变单点对焦控制权。

## 菜单入口

- 路径：`自动对焦相关菜单`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

AF 叠加与菜单源码、宿主测试存在；保持隐藏，QEMU 与实机取景框未验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
