---
title: "机内直出 R3D NE 控制"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "直接录成 R3D NE"
plain_short: "一种 RAW 录像格式"
plain: "R3D NE 是一种 RAW 录像格式。这个功能提供在相机里直接录成这种格式的开关。"
plain_note: "真正写出视频文件的部分还没有验过。"

module: r3d_ne  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "视频录制与编码"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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
summary: "提供 R3D NE 视频直出模式的开关控制与状态保持。"
---
## 功能说明

提供 R3D NE 视频直出模式的开关控制与状态保持。

## 菜单入口

- 路径：`视频记录（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity 中保持隐藏并等待授权；15/15 项加载；机内 R3D 写入器与真机成片未验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
