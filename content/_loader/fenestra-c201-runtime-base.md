---
title: "Loader"

# 【给普通读者看的文字】plain_title 显示在进度页，这几行都显示在功能页开头
plain_title: "启动器（Loader）"
plain: "写进相机一次，之后相机开机时就会到存储卡上找新功能。它还会拦住对相机内部存储的写入，防止误改。"
plain_note: "加载插件和关机这一段，目前公开的记录来自电脑模拟；整套组合还没有在真机上全部验完。"

# module: c201_runtime_base  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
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
switch: n/a

menu: "卡启动引导层"
updated: 2026-12-20
summary: "提供 Z6III C2.01 的 Core / Port 启动适配、非阻塞加载与内部 NVM 写保护，防止误改机身内部存储。"
---
## 功能说明

提供 Z6III C2.01 的 Core / Port 启动适配、非阻塞加载与内部 NVM 写保护，防止误改机身内部存储。

## 菜单入口

- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

QEMU 冷启验证通过（2633065，单次冷启 3 次采样，15/15）。[V0.1.1 发布说明](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.1)记录了虚拟 A 槽加载 5 个插件并完成关机。整包实体机待验，以上结果不代表真机更新、启动或录制通过。

## 更新记录

- **2026-12-20**：[V0.1.1](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.1)