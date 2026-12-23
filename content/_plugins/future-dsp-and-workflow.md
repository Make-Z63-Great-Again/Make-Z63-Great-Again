---
title: "自定义 3D LUT 与远期工作流探索"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "载入自己的调色文件（3D LUT）"
plain_short: "拍的时候就看到调色效果"
plain: "把自己的调色文件（.cube）放进相机，拍的时候就能看到调色后的效果，也可以直接录成调好色的视频。"
plain_note: "自动标记横竖方向、去雾、胶片颗粒和无线时间码同步，目前都只是远期想法。"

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

menu: "视频记录 > LUT 监看/直出"
updated: 2026-12-20
summary: "当前推进自定义 .cube 3D LUT 监看/直出；录像自动横竖屏方向标记、DSP 去雾与胶片颗粒、BLE 无线时间码同步等仍属远期规划。"
---
## 功能说明

当前推进自定义 .cube 3D LUT 监看/直出；录像自动横竖屏方向标记、DSP 去雾与胶片颗粒、BLE 无线时间码同步等仍属远期规划。

## 菜单入口

- 路径：`视频记录 > LUT 监看/直出`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；自定义 3D LUT（item51.custom_lut 在 v4c 为 default-on）未列入本次 7 项真机确认，完整画面/文字与真机验收仍待完成；旧 8 槽分支需在 R5 4 槽方案上收敛；DSP、BLE 等未立项。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
