---
title: "Loader"

# 【给普通读者看的文字】plain_title 显示在进度页，这几行都显示在功能页开头
plain_title: "启动器（Loader）"
plain: "写进相机一次，之后相机开机时就会到存储卡上找新功能。它还会拦住对相机内部存储的写入，防止误改。"
plain_note: "v0.1.5 已在 Z6III 真机实测通过，并新增 ABI 3 向后兼容的版本号透传；v0.1.4 搭配 Z63RT v0.1.5 已验证冷启动与关机后热恢复。"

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
updated: 2026-12-26
summary: "提供 Z6III C2.01 的 Core / Port 启动适配、非阻塞加载与内部 NVM 写保护，防止误改机身内部存储。"
---
## 功能说明

提供 Z6III C2.01 的 Core / Port 启动适配、非阻塞加载与内部 NVM 写保护，防止误改机身内部存储。

## 菜单入口

- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

- **v0.1.5（2026-12-26）**：
  - 在 `v0.1.4` 基础上新增向后兼容 ABI 3 的 Loader 版本号透传（`0x00010500`）。
  - 宿主机单测 27/27 通过，`check_public_export.py` 0 违规（62 个文件），离线双向回放校验通过（`loader_bytes = 8,168 / 8,192 B`）。
  - 已在 Nikon Z6III C2.01 真机实测通过；因发布环境无本地 RSA 密钥，仅提供 `.zplugin`（原厂升级方式 `.z63diff` 可继续使用 `v0.1.4`）。
- **v0.1.4（2026-12-23）**：
  - 宿主机单测 27/27 通过，`check_public_export.py` 0 违规（62 个文件）。
  - 离线 `verify_release.py` 双向回放校验通过（`loader_bytes = 8160 / 8192`，`stock_roundtrip: true`）。
  - 联合 QEMU 回归（`M6GA-Loader v0.1.4` + `Z63RT v0.1.5`）通过：`phase=4`、`result=0 (OK)`、`loaded=5, failed=0`，三核「我的菜单」25 行一致并正常关机。
  - Z6III C2.01 真机（拔掉 Type-C，单 SD B 槽，搭配 `Z63RT v0.1.5`）验证冷启动与关机后立刻开机热恢复均通过。
- **v0.1.1（2026-12-20，历史记录）**：QEMU 冷启验证通过（2633065，单次冷启 3 次采样，15/15）。[V0.1.1 发布说明](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.1)记录了虚拟 A 槽加载 5 个插件并完成关机。
- **未覆盖边界**：M6GA 主线完整插件组合尚未在实体机上全部验完。

## 更新记录

- **2026-12-26**：[v0.1.5](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.5)
- **2026-12-23**：[v0.1.4](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4)
- **2026-12-20**：[V0.1.1](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.1)