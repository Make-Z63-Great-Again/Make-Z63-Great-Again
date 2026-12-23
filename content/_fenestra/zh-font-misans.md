---
title: "中文界面与 MiSans 默认字库"

# 【给普通读者看的文字】plain_title 显示在进度页，这几行都显示在功能页开头
plain_title: "中文菜单和字体"
plain: "让新增的菜单显示中文，并换上 MiSans 字体。字体文件缺失或损坏时，会自动用回原厂字体。"

module: zh_font  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "系统与界面"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "全局菜单界面"
updated: 2026-12-20
summary: "实现中文菜单本地化并随卡加载 MiSans 字库；字库缺失、损坏或停用扩展时自动回退至原厂字体。"
---
## 功能说明

实现中文菜单本地化并随卡加载 MiSans 字库；字库缺失、损坏或停用扩展时自动回退至原厂字体。

## 菜单入口

- 路径：`全局菜单界面`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

MiSans 2048-EM 中文字库已在 Nikon Z6III C2.01 真机点亮正常；MiSans 英文 ASCII 间距已校准（等宽 1024）；主人 2026-12-20 真机实测通过中文字库（zh_font）。统一版字库 316/316 目标字符（含“听”“僅”）的离线覆盖检查保留。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
