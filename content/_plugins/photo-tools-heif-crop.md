---
title: "照片工具增强（SDR HEIF / 裁切画幅 / RAW 不裁切）"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "更多照片格式和画幅"
plain_short: "HEIF、4:3、2.39:1、65:24"
plain: "可以输出 10-bit HEIF 照片（颜色过渡比普通 JPEG 更细），增加 4:3、2.39:1、65:24 三种画幅，裁切时还能选择保留完整的 RAW。"
plain_note: "2.39:1 和 65:24 的真正裁切还没有完成，目前会被拦下，防止相机卡死。"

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
switch: default-on

menu: "照片拍摄 > 色调模式 / 图像区域"
updated: 2026-12-20
summary: "提供 SDR 10-bit HEIF 输出、4:3 / 2.39:1 / 65:24 照片画幅裁切，以及保留全幅数据的 RAW 不裁切开关。"
---
## 功能说明

提供 SDR 10-bit HEIF 输出、4:3 / 2.39:1 / 65:24 照片画幅裁切，以及保留全幅数据的 RAW 不裁切开关。

## 菜单入口

- 路径：`照片拍摄 > 色调模式 / 图像区域`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

HEIF/拼合与照片工具源码、宿主切片通过；QEMU、编码链与照片页未验收；2.39:1/65:24 路线 B 真裁切尚未完成，当前已 fail-closed 防卡死。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
