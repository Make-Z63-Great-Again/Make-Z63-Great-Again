---
title: "受控 USB/PTP 调试桥"

# 【给普通读者看的文字】plain_title 显示在进度页，这几行都显示在功能页开头
plain_title: "电脑连接调试（开发者用）"
plain: "开发者用 USB 线连接相机，查看运行状态、排查问题。普通用户用不到。它不能刷写固件，也不能改相机的内部存储。"
plain_note: "相机已经能和电脑连上，但完整的读写流程还没有跑通。"

module: debug_bridge  # 代码或 FEATURES.txt 中的模块标识符（没有可删掉这一行）
category: "调试与诊断"  # 功能域：视频录制与编码 | 照片与连拍 | 色彩与监看 | AI 识别与对焦 | 系统与界面 | 调试与诊断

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

menu: "设定 > Fenestra"
updated: 2026-12-20
summary: "默认关闭的受控调试通道，提供受限安全内存读取、固定寄存器与菜单查看，以及白名单按键、模块健康、256 B scratch 与 GATE.CFG 操作；严禁 Flash/NOR/NAND 或内部 NVM 写入、刷机与任意地址写。"
---
## 功能说明

默认关闭的受控调试通道，提供受限安全内存读取、固定寄存器与菜单查看，以及白名单按键、模块健康、256 B scratch 与 GATE.CFG 操作；严禁 Flash/NOR/NAND 或内部 NVM 写入、刷机与任意地址写。

## 菜单入口

- 路径：`设定 > Fenestra`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

公开仓 fenestra-devtools 仍停在 18f1521（尚未同步今晚 WinUSB 自动回退修复）；本地分支修复 WPD 零 Nikon 接口时自动回退 WinUSB（c2948c6），离线 68 项测试通过（5 skipped）；真机已打通 GetDeviceInfo、OpenSession、FXP2 hello 与 job control，但两轮真机（v3c / loadfast）上 FDBG job（status/list/read-all/写回环）仍停在 QUEUED（疑似相机端 debug_bridge 未 attach / 无 BIND_POLL），完整读写卡闭环仍待 v4b/v4c 复测。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
