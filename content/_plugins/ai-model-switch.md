---
title: "AI 主体识别模型切换框架"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "更换主体识别模型"
plain_short: "人物、动物、鸟、车、飞机"
plain: "相机靠识别模型认出人物、动物、鸟、车和飞机。这个功能可以给这五类分别换上别的模型，也能一键换回原厂。"
plain_note: "换上别的模型以后认得准不准，还没有在真机上试过。"

module: ai_model_switch  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "AI 识别与辅助"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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
switch: default-on

menu: "自动对焦（基础模块）"
updated: 2026-12-20
summary: "支持人物、动物、鸟类、车辆、飞机 5 个识别模型槽位的安全校验切换与一键恢复原厂。"
---
## 功能说明

支持人物、动物、鸟类、车辆、飞机 5 个识别模型槽位的安全校验切换与一键恢复原厂。

## 菜单入口

- 路径：`自动对焦（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity QEMU 15/15；5 槽位切换与恢复原厂已有宿主/模拟验证；外部模型加载与识别效果待实机验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
