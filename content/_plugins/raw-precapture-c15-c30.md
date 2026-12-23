---
title: "C15 / C30 高速连拍 RAW 预拍摄（HE）"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "拍到按下快门之前的瞬间"
plain_short: "半按快门就开始记录 RAW"
plain: "高速连拍时半按快门，相机会先记住刚才的画面；完全按下以后，之前的那几张也会存成 RAW 照片。"
plain_note: "选择 RAW + Basic 或 RAW + Normal 时，可能会变成 RAW + Fine，这个问题还没有修好。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "照片与连拍"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "原生释放模式 & 图像品质 / RAW 记录"
updated: 2026-12-20
summary: "在 C15 / C30 高速连拍半按快门时保留历史 RAW 帧，并在全按快门后输出高效率 HE RAW 文件。"
---
## 功能说明

在 C15 / C30 高速连拍半按快门时保留历史 RAW 帧，并在全按快门后输出高效率 HE RAW 文件。

## 菜单入口

- 路径：`原生释放模式 & 图像品质 / RAW 记录`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

主人 2026-12-20 真机实测通过 RAW 预拍摄（raw_precapture）；v4 集成修复 RAW+JPEG 预拍摄档位与星标组合；早期 C3 补丁的 RAW + Basic/Normal 会变为 RAW + Fine 未查到关闭证据，仍保留待修披露。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
