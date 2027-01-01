---
title: "参考仓库与许可清单"
plain_title: "参考项目和许可证"
plain: "这个项目参考过哪些公开项目，它们各自用什么许可证。"
audience: "开发者"
order: 5
updated: 2027-01-01
---

更新于 2027-01-01。本清单与 [`M6GA-Fenestra/CREDITS.md`](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/blob/main/CREDITS.md)（PR #92/#93 已合入 `main`）和 [`M6GA-Plugins/CREDITS.md`](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/blob/dev/CREDITS.md)（PR #74/#75 已合入 `dev`）保持同步，直接署名全部上游开发者与参考项目。全部条目仅提供链接以作研究对照与致谢，不搬运上游固件、模型权重或与目标仓库许可证不兼容的 AGPL/GPL 代码与资产。

许可证以各上游仓库的 `LICENSE`、`NOTICE` 或 `README` 为准。未声明统一许可证的仓库仅列出链接，不表示可以复制其代码或资产。

| 参考仓库 | 主要用途 | 许可证 / 来源备注 |
|---|---|---|
| **NLoader Developers**（[ShiSheng233/NLoader](https://github.com/ShiSheng233/NLoader) · [ShiSheng233/NLoader-apps](https://github.com/ShiSheng233/NLoader-apps)） | 面向 Nikon EXPEED 7 全系的开源扩展加载器、SDK、CLI 与相机端示例应用；启发早期插件生命周期与机内交互参考 | MIT + Commons Clause v1.0；仅作参考/致谢 |
| [WonderLantern/Fenestra](https://github.com/WonderLantern/Fenestra)（WonderLantern、R3tr0ooo 与贡献者） | 相机固件扩展运行时、`.wlm` Portable EL0 模块 SDK、打包与安装文档 | PolyForm Noncommercial 1.0.0 + `EXCEPTIONS.md`（早期 `release/v1.0` 为 CC BY-NC-SA 4.0 + `EXCEPTIONS.md`）；`M6GA-Fenestra` 上游底座 |
| [RdWing/z63patch](https://github.com/RdWing/z63patch) | Z6III C2.01 固件补丁结构、菜单与功能实现对照参考；上游注明模拟器研究 `DO_NOT_FLASH` | AGPL-3.0-only；仅作参考/致谢，不并入不兼容代码 |
| [RdWing/z8-qemu](https://github.com/RdWing/z8-qemu) | Nikon Z8 C3.11 QEMU 仿真器与多图层 UI / 存储参考 | GPL-2.0；仅作参考/致谢 |
| [XinmiaoZhao/NikonFirmwarePatch](https://github.com/XinmiaoZhao/NikonFirmwarePatch) | Z8 C3.11 社区补丁与视频/色彩/预拍功能行为参考 | GPL-3.0-only；仅作参考/致谢 |
| [Ran-ying/Z63](https://github.com/Ran-ying/Z63) | EXPEED 7 固件容器与解密思路参考 | MIT；仅作参考/致谢 |
| [WonderLantern/z63-qemu](https://github.com/WonderLantern/z63-qemu) | Z6III QEMU 补丁与工具链，用于离线模拟和 PTP 调试参考 | 仓库未发现顶层统一许可证；面向 QEMU 的派生使用须按 QEMU GPL-2.0 核实 |
| [71031123/z63-qemu](https://github.com/71031123/z63-qemu) | `nikon-z63-s31` 全硬件基线、虚拟存储与显示/录制扩展参考 | GPL-2.0；仅作离线调试参考/致谢 |
| [WonderLantern/nikon-fw-key-tool](https://github.com/WonderLantern/nikon-fw-key-tool) | 早期 Nikon 固件密钥方案对照研究 | GPL-3.0；仅作参考/致谢 |
| [WonderLantern/z30-sapp](https://github.com/WonderLantern/z30-sapp) | Nikon Z30 裸机 SAPP 引导参考 | MIT；仅作参考/致谢 |
| [WonderLantern/e7-bird-network](https://github.com/WonderLantern/e7-bird-network) | `resource744` 鸟类识别网络的 CPU 复现与验证参考 | 未声明统一软件许可；`NOTICE` 明确模型资产不附统一许可，仅链接，不复制资产 |
| [WonderLantern/zr-qemu](https://github.com/WonderLantern/zr-qemu) | Nikon ZR 独立 QEMU 仿真器 | GPL-2.0；仅作参考/致谢 |
| [AnyZcam/zplugin-examples](https://github.com/AnyZcam/zplugin-examples) | SAPLUGIN v6 / v7 `.zplugin` 格式规范与卡启动加载示例 | AGPL-3.0；仅作参考/致谢 |
| [AnyZcam/ZFlashCore](https://github.com/AnyZcam/ZFlashCore) · [ZFlashKit](https://github.com/AnyZcam/ZFlashKit) · [ZFlashCli](https://github.com/AnyZcam/ZFlashCli) · [cardtool](https://github.com/AnyZcam/cardtool) | AnyZCam 免密钥卡启动安装、校验、回滚与启动卡工具链参考 | CC BY-NC-SA 4.0；仅作参考/致谢 |
| [PIPA12344/Fenestra-Z8-C311-source](https://github.com/PIPA12344/Fenestra-Z8-C311-source) | Nikon Z8 C3.11 Fenestra 移植源码与工具链参考 | CC BY-NC-SA 4.0，附商业摄影例外；仅作参考/致谢 |
| [QHXWL/zf-burst-precapture](https://github.com/QHXWL/zf-burst-precapture) | Nikon Zf C3.01 Fenestra 连拍/预拍模块参考 | CC BY-NC-SA 4.0；仅作参考/致谢 |
| [QHXWL/zf-topscreen](https://github.com/QHXWL/zf-topscreen) | Nikon Zf C3.01 肩屏电量、连拍与剩余张数模块参考 | CC BY-NC-SA 4.0；仅作参考/致谢 |
| [JKWTCN/z7ii-extensions](https://github.com/JKWTCN/z7ii-extensions) | Nikon Z7 II（EXPEED 6）固件扩展参考 | MIT；仅作参考/致谢 |
| [PuzzleFF/zfc-patchkit](https://github.com/PuzzleFF/zfc-patchkit) | Nikon Zfc 功能补丁工具参考 | MIT；仅作参考/致谢 |
| [YCX81/expeed7-models](https://github.com/YCX81/expeed7-models) | EXPEED 7 主体识别模型研究与模型文件说明 | 仓库未检测到顶层统一许可证；`README` 仅标注 `measurement/` 为 AGPL-3.0-only，模型/权重按上游单独条款处理 |

## 许可证合规与署名同步（2027-01-01）

- **`M6GA-Fenestra`**：[PR #92](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/pull/92)（移除与 `PolyForm-Noncommercial-1.0.0` 不兼容的 `blacklevel` 服务并新增 `CREDITS.md`）与 [PR #93](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/pull/93)（在 `README` 与 `NOTICE` 补充上游直接署名）已合入 `main`。
- **`M6GA-Plugins`**：[PR #74](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/pull/74)（移除不兼容的 `blacklevel` 插件并新增 `CREDITS.md`）与 [PR #75](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/pull/75)（在 `README` 与 `NOTICE` 补充上游直接署名）已合入 `dev`。

## 使用边界

- 清单不构成代码、模型权重、固件或安装包的再分发许可。
- `z63patch`、`Fenestra` 等项目的许可条件不同；将上游代码并入对应仓库前必须逐文件核对，不得并入与 `PolyForm-Noncommercial-1.0.0` 不兼容的 AGPL/GPL 代码或资产。
- 上游仓库里的固件样例、模型权重、字体、密钥和生成产物均不由本仓库托管，也不得复制进本仓库。
