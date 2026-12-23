---
title: "Fenestra 原生菜单总开关"

# 【给普通读者看的文字】plain_title 显示在进度页，这几行都显示在功能页开头
plain_title: "新功能总开关"
plain: "一个开关管住所有新增功能。关着时保持原厂的样子，打开后才出现新选项，之后也能再关掉。"
plain_note: "真机上的菜单操作和重新开机后的表现，还没有试过。"

module: extension_gate  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "系统与界面"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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
switch: n/a

menu: "设定 > Fenestra"
updated: 2026-12-20
summary: "提供统一的总开关与扩展门控：默认关闭保原厂，开启后激活扩展行，关闭或恢复原厂时按反序安全回滚所有扩展与字库。"
---
## 功能说明

提供统一的总开关与扩展门控：默认关闭保原厂，开启后激活扩展行，关闭或恢复原厂时按反序安全回滚所有扩展与字库。

## 菜单入口

- 路径：`设定 > Fenestra`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity / 638d6ac QEMU 验证 Setup>Fenestra、总开关与门控计数 25、失败掩码 0、15/15 项；真实菜单交互与冷启持久化待实机验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
