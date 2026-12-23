---
title: "ProRes RAW Normal 低码率档"

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头
plain_title: "更小的 ProRes RAW 文件"
plain_short: "计划增加一个普通画质档"
plain: "计划给 ProRes RAW 增加一个普通画质档，让录出的文件小一些。"
plain_note: "已经暂缓：目前的固件里还没有找到能支持它的依据。"

# module:  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "视频录制与编码"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "视频记录 > 视频质量（ProRes RAW）"
updated: 2026-12-20
summary: "在 ProRes RAW 模式下增加标准低码率 Normal 档位以减小文件体积。"
---
## 功能说明

在 ProRes RAW 模式下增加标准低码率 Normal 档位以减小文件体积。

## 菜单入口

- 路径：`视频记录 > 视频质量（ProRes RAW）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

暂缓（未开发）：C2.01 原厂缺少非 HQ 样本描述模板及编码器支持依据。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
