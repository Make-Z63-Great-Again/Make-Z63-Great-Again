---
title: "C60 / C120 超高速 RAW 预拍摄及 HE★"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "更高速连拍时也能预先拍摄"
plain_short: "评估 C60、C120 能不能做到"
plain: "评估在 C60、C120 超高速连拍时，能不能也把按下快门之前的画面存成 RAW 照片。"
plain_note: "受传感器速度和相机内存限制，风险较高，已经暂缓，还没有开始开发。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "照片与连拍"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

# 【开发与验证进度】只能填下面 4 个之一，严禁跨档虚报：
# - hardware_verified : 已实机验证（实体 Z6III C2.01 实测通过）
# - emulator_verified : 已通过模拟器验证（QEMU 冷启/菜单通过，真机未验）
# - in_development    : 开发中（有源码/宿主单测或补丁，待合入与终验）
# - planned           : 规划中（仅评估或暂缓，未写代码）
status: planned

# 【卡包默认开关口径】对应 FEATURES.txt，只能填下面 4 个之一：
# - default-on        : 卡包中默认开启
# - default-off       : 卡包中默认关闭，需手动开启
# - hidden            : 菜单中隐藏，不向用户暴露
# - n/a               : 无独立开关（如底层底座或未开发规划项）
switch: n/a

menu: "原生释放模式 & 图像品质 / RAW 记录"
updated: 2026-12-20
summary: "评估 C60 DX 与 C120 超高速连拍下的 RAW 预拍及高效率★格式。"
---
## 功能说明

评估 C60 DX 与 C120 超高速连拍下的 RAW 预拍及高效率★格式。

## 菜单入口

- 路径：`原生释放模式 & 图像品质 / RAW 记录`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

高风险暂缓（未开发）：受传感器行率、带宽与真实像素池容量约束。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
