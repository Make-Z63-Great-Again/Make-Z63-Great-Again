# AGENTS.md — Z63-Ultra（总门户）

本文件对本仓库所有目录生效。中文为主；提交说明用英文。

## 仓库用途

Nikon Z6III（固件 C2.01）Fenestra 项目的**总门户**：项目总览、参考仓库清单、功能状态、安装教程。这里**不放源码、不放二进制、不放固件**，只放文档和状态数据；源码在 `fenestra-z6iii`，工具在 `fenestra-devtools`，仿真在 `qemu-z63`。

## 目录结构

| 文件 | 内容 |
|---|---|
| `README.md` | 项目首页、组织仓库导航、三个核心入口、最新稳定进展 |
| `docs/STATUS.md` | 逐项功能状态：真实进度、验证边界、待修项 |
| `data/status.json` | `STATUS.md` 的机器可读版本（`z63-ultra.public-status/v2`），两处必须一致 |
| `docs/reference-repositories.md` | 上游固件研究、Fenestra 运行时、安装工具与模型仓库清单（只放公开链接与许可证） |
| `docs/installation-anyzcam.md` | 安装步骤、停止条件、恢复方法 |

## 状态四档（改 `STATUS.md` / `status.json` 必须遵守）

| id | 含义 | 门槛 |
|---|---|---|
| `hardware_verified` | 已实机验证 | 实体 Z6III C2.01 上真实菜单交互、成片、热机稳定、恢复原厂全部通过 |
| `emulator_verified` | 已通过模拟器验证 | QEMU 冷启通过；**不等于**真机通过，必须注明"整包实体机待验" |
| `in_development` | 开发中 | 尚未通过上面任一档；写清做到哪一步 |
| `planned` | 规划中（未开发） | 只有计划，没有代码 |

只允许这四个 id。**不得升档。** 没有对应证据就不写高一档；QEMU 通过不能写成实机通过，离线通过不能写成 QEMU 通过。汇报里的"验证边界"一栏要写清楚哪一步没做。

## 本机工具

本仓库是纯文档仓，不需要本机工具。其它仓库的工具位置见各自的 `AGENTS.md`；本机实际取值写在 `AGENTS.host.md`（已 gitignore）。

## 硬约束

1. **绝不写相机 Flash/NOR/NAND/NVM，不刷固件。** 本仓库的安装教程只描述上游公开支持机型（Nikon ZR、Z9）的安装；**Z6III C2.01 尚无已验证安装件**，不要写成已有。
2. **不写卡。** 教程里涉及写卡的步骤，只由主管执行。
3. **不提供固件、密钥、Token、私有素材、面向普通用户的已验证刷写包。** README 的"重要声明"是硬边界，改动时不要削弱。
4. **不自行 push。** 本地提交可以，推送由主管统筹。
5. **提交前过公开闸门。** 本机路径、内部分支名、模型/会话标识、日志、`out/` 报告一律不进仓库。

## 提交规范

- 提交小而独立：状态更新、教程修订、导航修正分开提交。
- 状态更新的提交说明里写明依据：哪个仓库的哪个 commit、什么验证（QEMU / 离线 / 真机）、结果数字。
- 中文文案：教程和状态说明用中文，面向外部用户，避免内部术语；术语首次出现要解释。
- 汇报写明：commit、改了哪些条目、每条的依据。没验证的不要写成已验证。

## 已知边界

- README 和 `status.json` 里的组织链接写的是旧路径 `Z63-Ultra/...`，实际组织已迁移，链接需要项目主人确认后再统一改。
- `docs/STATUS.md` 的"FAT32 8.3 双包支持"一行用了 `offline_verified`，它不在 `status.json` 的四档枚举里；按现行枚举应归 `in_development` 并在验证边界里写"离线通过"。改动前先问主管。
- `docs/reference-repositories.md` 只放公开链接；不要把上游固件、模型权重、二进制搬进来。


## 固件解析参考

开发或修复任何相机功能前，先查组织私有仓 `Make-Z63-Great-Again/Z-Firmware-Analysis` 的 `docs/`，其中收录 ZR、Z6III 等 EXPEED 7 固件解析成果。公开仓只引用文档名，不复制解析产物、密钥、固件镜像或文档原文。

入口文档按用途使用：

- `README`：解析仓总览、范围和证据边界。
- `FEATURE_MAP`、`FUNCTION_CATALOG`：功能与函数索引。
- `DIFF_Z63_ZR`：Z63 与 ZR 的差异。
- `PORTING_ZR_TO_Z63`、`PORTING_PLAN`、`PORTING_GAPS`：移植路径、计划和缺口。
- `MENU_ENABLE`、`MENU_PORTING`：菜单启用与移植参考。

按主题查阅：

- 色彩：`LOG3G10_CURVE`、`COLOR_LUT_PORT`、`LUT_CONSUMERS`、`DSP_PIPELINE`。
- 视频格式/R3D：`R3D_PAYLOAD`、`FORMAT_WRITER`、`FORMAT_RECORD_FILL`、`MOVIE_CONTAINERS`、`CODEC_MATRIX`。
- 照片：`EG_PHOTO_PIPELINE`、`HEVC_STILL_*`、`STILL_CODEC_TASKS`。
- 陀螺仪：`VR_*`、`EG_VR_VIDEO_METADATA`。
- 系统：`EG_SYSTEM_RUNTIME`、`STORAGE_PLAYBACK`。

使用文档中已核实的地址前，仍需对目标固件版本重新核对。解析产物、密钥、固件镜像和文档原文不得复制进公开仓，公开仓只引用文档名。

## Collaboration rules

- Use a branch named `<topic>-<yyyymmdd>` from the current `main` or the explicitly documented dependency branch. Keep one theme per pull request.
- PR descriptions must include background, changed files and behavior, validation (QEMU and/or real camera), and known limitations.
- Run `tools/check_public_export.py` or this repository's documented public sanitization check before pushing, and require zero findings. Never include `out/`, logs, local absolute paths, private keys, or factory images.
- Never push `main`, force-push another developer's branch, or merge a pull request. Maintainers decide review and merge.
- Commit messages use `<type>(<scope>): <imperative summary>`, for example `fix(port): bound APP_READY retry`.
- Safety rules are mandatory: never write camera Flash, NOR, NAND, or NVM. No card I/O before APP_READY. New features default off. QEMU and host evidence must be labeled separately from real-camera acceptance.
- Repository roles are separate. `fenestra-z6iii` contains source, Port, Core, and WLM modules. `fenestra-devtools` contains the host debug bridge and deployment tooling. `qemu-z63` contains the offline emulator and fixtures. `Z63-Ultra` contains the public project portal and status documents.
- Machine-specific paths and credentials belong in the gitignored `AGENTS.host.md`, never in tracked files.
