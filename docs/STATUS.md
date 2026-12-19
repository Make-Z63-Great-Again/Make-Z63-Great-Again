# Z63 功能开发状态

更新于 2026-12-20（UTC+8）。目标机型与固件：**Nikon Z6III / C2.01**（仅专注此目标，基于 Fenestra / AnyZCam card-boot 路线）。机器可读版本见 [data/status.json](../data/status.json)。

- 源码与移植实现：[Z63-Ultra/fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii)
- 开发文档与离线工具：[Z63-Ultra/fenestra-devtools](https://github.com/Z63-Ultra/fenestra-devtools)
- QEMU 模拟环境：[Z63-Ultra/qemu-z63](https://github.com/Z63-Ultra/qemu-z63)

---

## 最新稳定进展

| 里程碑 | 状态 | 验证边界 |
|---|---|---|
| **主人真机实测通过 7 项功能（2026-12-20）** | `hardware_verified` | RAW 预拍摄（`raw_precapture`）、ProRes 422 多档位（`prores_ctrl`）、反挤压（`desqueeze`）、中文字库（`zh_font`）、H.265 可调码率档位（`h265_quality`）、N-RAW 可调码率档位（`nraw_tier`）、N-Log 高 ISO 降噪（`item51.nlog_nr`）已由主人在 Nikon Z6III C2.01 真机实测确认通过；仅覆盖这 7 项，不代表整包或其它未列明功能通过。 |
| **V4 集成链卡包（v4b / v4c）** | `card_package_produced` | v4b（`b42ad2d`）已出卡包并同步卡端测试；v4c（`d0f8735`）为最新卡包，补充启动耗时与写属性诊断；`w1-lvfix-card`（`9e2247f`）亦在推进中。31 项功能开关见下节。 |
| **V4 关键修复与拍板口径** | 已落地（部分待真机复验） | View Assist（g13/0x193）改为 4 选 1（关闭 / 仅监看 / 仅烧录 / 监看加烧录），LUT 选择上移到 0x117 色调模式行并统一单一状态，N-Log 解码采用公开 OETF 机内 1D 曲线；0x116 ProRes 422/LT/Proxy 补齐 10-bit (MOV) 并右侧直显色调模式，按码率缩放剩余时长；RAW（N-RAW / ProRes RAW）在 0x117 只保留原厂 SDR / N-Log，避免假成功；RAW+JPEG 预拍摄档位与星标组合修复；MiSans 2048-EM 英文 ASCII 间距校准（等宽 1024）；`GATE.CFG` / 配置覆盖写由独占新建 0x101 改为覆盖写 0x301；菜单短名与帮助说明简化。 |
| **Bug D/E 收尾提交 `dc0c70c`** | 宿主 / Unicorn / QEMU 通过 | 补齐 Log 互锁与 ProRes 确认门控；宿主 228 项通过、Unicorn 18 场景通过、QEMU 冷启通过；扩展菜单安装与真机写入样片仍待验。 |
| **DevTools / USB 调试桥** | 部分联通，读写闭环阻塞 | 公开仓 `fenestra-devtools` 仍停在 `18f1521`（尚未同步今晚 WinUSB 自动回退修复）；本地分支修复 WPD 零 Nikon 接口时自动回退 WinUSB（`c2948c6`），离线 68 项测试通过（5 skipped）；真机已打通 GetDeviceInfo、OpenSession、FXP2 hello 与 job control，但两轮真机（v3c / loadfast）上 FDBG job（status/list/read-all/写回环）仍停在 QUEUED（疑似相机端 `debug_bridge` 未 attach / 无 BIND_POLL），完整读写卡闭环仍待 v4b/v4c 复测。 |
| **Round 5 ProRes 422 / LT / Proxy（1080p）** | `hardware_verified` | Nikon Z6III C2.01 实拍通过：apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps；主人 2026-12-20 再次确认 `prores_ctrl` 真机通过，v4c 已补齐 0x116 10-bit (MOV)、色调模式直显与剩余时长；HQ 仍待单独验证。 |
| **MiSans 2048-EM 中文字库** | `hardware_verified` | MiSans 2048-EM 中文字库真机点亮正常；ASCII 英文间距已按等宽 1024 校准；主人 2026-12-20 确认 `zh_font` 真机通过。统一版字库 316/316 目标字符（含“听”“僅”）的离线覆盖检查保留。 |
| **公开协作分支 bugfix/realcam-c201** | 已发布 | 已于 [fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii/tree/bugfix/realcam-c201) 发布（`e747e56`），供公开协作；不代表已合并 `main`。 |
| **PR #1 六项亮点** | 本地手工吸收评估完成（未合并） | [fenestra-z6iii PR #1](https://github.com/Z63-Ultra/fenestra-z6iii/pull/1) 的六项亮点已完成本地手工吸收评估，未合并，也不计为已实机验证。 |
| **稳定基线 r4f-integrity（2633065）** | `emulator_verified` | QEMU 单次冷启 3 次采样 15/15 项通过（phase=1、result=0、entered=1）；含 0x116/0x117 原生视频菜单与 5 条中文帮助、FDBG v2 / FX_SDK_NATIVE、隐藏 13 个未就绪开关与隐藏服务 15/15 等待重试修复；整包实体机待验。 |
| **FAT32 8.3 双包支持** | `offline_verified` | exFAT 长名版与 FAT32 显式短名版并行；15 对短名 WLM 与无 BOM `.jsn` 映射；8.3 审计 37 项 0 标记；FAT32 默认关版 GATE.CFG 总关、零掩码；FAT32 包启动、真机与 QEMU 验收待做。 |
| **Round 5 C4 预览（638d6ac）** | `emulator_verified` | 单次 QEMU 冷启 6 次采样 15/15 项通过（phase=1、result=0）；C4 三行中文、听字完整、行距与原厂一致；未触发音频播放或真机测试，未进入 r4f-integrity 稳定包。 |

---

## V4 功能开关清单（31 项，以 FEATURES.txt 为准）

**default-on（13 项）**：`h265_quality`、`ai_model_switch`、`nraw_tier`、`prores_ctrl`、`zh_font`、`raw_precapture`、`item51.nlog_nr`、`item51.log_type`、`item51.view_assist`、`desqueeze`、`debug_bridge`、`photo_tools`、`item51.custom_lut`。

**default-off（17 项）**：`battery_guard`、`cfgmenu`、`compose`、`false_color`、`gyro_gcsv`、`paired_hdr`、`photo_presets`、`r3d_ne`、`raw_quality`、`video_color_lut`、`wav_shutter`、`af_subject_overlay`、`pixel_shift_merge`、`black_level`、`thermal_stop`、`photo_enhance`、`card_write`。

**hidden（1 项）**：`nraw_opengate`。

> 开关状态仅表示 v4b / v4c 卡包的默认配置口径，不等于对应功能均已实机验收；真机确认仅覆盖上节列明的 7 项功能。

---

## 当前待修项

- **C3 RAW 画质**：RAW + Basic/Normal 会变为 RAW + Fine，未查到关闭证据，仍待修。
- **自定义 3D LUT**：v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；自定义 LUT 未列入本次 7 项真机确认，完整画面/文字与真机验收仍待完成。
- **2.39:1 / 65:24 路线 B 真裁切**：真裁切尚未完成；当前已 fail-closed 防卡死，不得视为已完成。
- **DevTools 完整读写卡闭环**：FDBG job 在真机两轮（v3c / loadfast）上仍停在 QUEUED（疑似 `debug_bridge` 未 attach / 无 BIND_POLL）；status/list/read-all/写回环待 v4b/v4c 复测。
- **Bug D/E 真机边界**：扩展菜单安装未达成、真实写入与样片未验；宿主 228 项、Unicorn 18 场景与 QEMU 冷启通过不等于真机通过。
- **公开仓工具同步**：公开 `fenestra-devtools` 仍停在 `18f1521`，WinUSB 自动回退修复（`c2948c6`）尚未同步公开仓。

---

## 状态口径说明

| 状态 | 数量 | 判定标准与说明 |
|---|---:|---|
| **已实机验证** | **8 项** | 2026-12-20 主人确认 7 项功能通过（RAW 预拍摄、ProRes 422 多档位、反挤压、中文字库、H.265 可调码率、N-RAW 可调码率、N-Log 高 ISO 降噪），对应门户 8 条功能记录；仅覆盖已列明条目，不代表整包或全部功能通过。 |
| **已通过模拟器验证** | **15 项** | 已在隔离的 C2.01 QEMU 模拟器中通过模块加载、菜单控件发布、交互事件、状态读写与适用项冷启持久化检查（不含真实传感器、真实屏幕像素或真实写卡成片）。 |
| **开发中** | **7 项** | 已完成或正在推进核心代码实现与宿主离线单元测试，等待合并构建、QEMU 终验与后续实体机验收。 |
| **规划中（未开发）** | **4 项** | 已完成可行性评估或列入后续路线，受限于真机硬件风险、带宽容量或原厂接口尚未闭合，暂未进入代码实现。 |

> **安全提示**：目前已有上述真机条目进展，但仍没有面向普通用户的 Z6III C2.01 整包已验证安装件，扩展菜单安装与完整读写卡闭环也仍待验。请勿将实验性构建刷入日常主力机身；未列明功能与待修项不得视为完成，隐藏项即使 ACTIVE 也仅表示等待授权。安装与支持范围见 [Any Z Cam 插件安装教程](installation-anyzcam.md)。

---

## 单功能补丁就绪表

| 功能 / 工作线 | 基线 | 已有证据 | 当前结论 |
|---|---|---|---|
| **主人真机实测 7 项** | v4 集成链 | RAW 预拍摄、ProRes 422 多档位、反挤压、中文字库、H.265 可调码率、N-RAW 可调码率、N-Log 高 ISO 降噪 | 2026-12-20 真机确认通过；未提及项保持原有诚实状态 |
| **V4 卡包 v4b / v4c** | `b42ad2d` / `d0f8735` | v4b 已出卡包并同步卡端测试；v4c 为最新卡包，补充启动耗时与写属性诊断；`w1-lvfix-card` 推进中 | 卡包与集成进展；不等于真机整包验收 |
| **V4 关键修复** | v4b / v4c | View Assist 4 选 1、N-Log 公开 OETF 机内 1D 曲线、0x116 10-bit (MOV)/色调/剩余时长、RAW 仅保留原厂 SDR/N-Log、RAW+JPEG 预拍摄档位与星标、MiSans ASCII 等宽 1024、配置覆盖写 0x301、菜单文案简化 | 已落地；未列明项待复验 |
| **Bug D/E 收尾（`dc0c70c`）** | `cc35389` 系 | 宿主 228 项通过、Unicorn 18 场景通过、QEMU 冷启通过 | Log 互锁与 ProRes 确认门控已补齐；扩展菜单安装与真机写入样片待验 |
| **DevTools / USB 调试桥** | `18f1521`（公开）/ `c2948c6`（本地） | 离线 68 项通过（5 skipped）；真机 GetDeviceInfo、OpenSession、FXP2 hello 与 job control 打通；FDBG job 仍 QUEUED | 传输链路部分打通；完整读写卡闭环待 v4b/v4c 复测与公开仓同步 |
| **Round 5 ProRes 422 / LT / Proxy 真机写入** | Round 5 | 1080p 实拍通过：apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps | 核心写入已实机验证；0x116 已补齐，HQ 待单独验证 |
| **MiSans 2048-EM 中文字库** | 公开协作进展 | 真机点亮正常；ASCII 间距校准（等宽 1024） | 已实机验证 |
| **公开协作分支 bugfix/realcam-c201** | [fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii/tree/bugfix/realcam-c201) | 已发布（`e747e56`） | 供公开协作；未合并 `main` |
| **PR #1 六项亮点** | [fenestra-z6iii PR #1](https://github.com/Z63-Ultra/fenestra-z6iii/pull/1) | 本地手工吸收评估完成 | 未合并，不计入已完成 |
| **C4 WAV 自定义快门声** | `638d6ac` | 宿主 225 项（221 通过/4 跳过/0 失败）；单次 QEMU 冷启 15/15，C4 菜单渲染通过 | 预览已验证；待真机试听/实拍验收，暂不进入 r4f 稳定包 |
| **RAW 预拍摄（`raw_precapture`）** | `638d6ac` + 补丁 / v4 | 主人 2026-12-20 真机实测通过；v4 修复 RAW+JPEG 预拍摄档位与星标组合 | 已实机验证；C3 RAW + Basic/Normal 变 RAW + Fine 未查到关闭证据，仍列为待修 |
| **宽画幅与 RAW 不裁切（photo_tools）** | `638d6ac` + 宽画幅补丁 | `git apply --check` 返回 0；5 组宿主测试及门控/启动回归通过；保持 ID 21 / bit 20 | 待合并与复验；2.39:1/65:24 路线 B 真裁切未完成，当前 fail-closed 防卡死 |
| **视频互锁（ProRes / Log / R3D NE）** | D/E 收尾 `dc0c70c` | 宿主 228 项、Unicorn 18 场景、QEMU 冷启通过 | 互锁与确认门控已补齐；扩展菜单安装与真机写入样片待验 |
| **自定义 3D LUT（旧 8 槽）** | 旧 8 槽分支 / v4 集成 | v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；自定义 LUT 未列入本次 7 项真机确认 | 保持开发中；旧 8 槽分支仍需在 R5 4 槽方案上收敛 |
| **N-RAW Open Gate 3:2** | `R4F 源码切片` | 独立门控与 i 菜单接入未闭合；v4c 31 项开关中为 hidden | 未就绪，保持隐藏；不得复用色调扩展行 |
| **NP3 shell** | `R5 预留位` | 仅占位，独立 Hook 未核定 | 未就绪，保持隐藏 |
| **温控停录（thermal_stop）** | `R5 草案` | 改写共享录像/文件路径且对 638d6ac 应用失败；无标定与测试 | 暂缓不入包；未标定前保持关闭 |
| **照片增强（photo_enhance）** | 旧源码树 | 13 个未解决合并路径；DEFAULT_OFF 不等于隐藏；ID 26 与 LUT 草案冲突，行 0x7f60/0x7f61 与 C4 冲突 | 暂缓；需基于 R5 重做干净补丁并解决冲突 |
| **变形反挤压增强（desqueeze）** | 旧工作树 / v4 | 主人 2026-12-20 真机实测通过 `desqueeze`；v4c 31 项开关中为 default-on | 已实机验证 |

---

## 一、已实机验证（8 项）

| 功能 | 功能域 | 对应菜单 / 入口 | 当前进度与验证边界 |
|---|---|---|---|
| **H.265 码率档位控制（基础模块）** | 视频录制与编码 | 视频记录（基础模块） | 主人 2026-12-20 真机实测通过 `h265_quality`；r4f-integrity（2633065）QEMU 冷启 15/15 与 0x116 菜单显示保留为模拟器证据。 |
| **N-RAW 画质档位控制（基础模块）** | 视频录制与编码 | 视频记录（基础模块） | 主人 2026-12-20 真机实测通过 `nraw_tier`；r4f-integrity QEMU 15/15 与 0x116 菜单显示保留为模拟器证据。 |
| **ProRes 422 档位控制（基础模块）** | 视频录制与编码 | 视频记录（基础模块） | 主人 2026-12-20 真机实测通过 `prores_ctrl`；Round 5 已在真机完成 422/LT/Proxy 1080p 写入（apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps）；v4c 补齐 0x116 10-bit (MOV)、色调直显与剩余时长；HQ 仍待单独验证。 |
| **中文界面与 MiSans 2048-EM 字库** | 系统与界面 | 全局菜单界面 | MiSans 2048-EM 中文字库真机点亮正常；ASCII 英文间距已按等宽 1024 校准；主人 2026-12-20 确认 `zh_font` 真机通过；统一版字库 316/316 目标字符离线覆盖检查保留。 |
| **原生视频菜单三入口与变形反挤压** | 视频录制与编码 | 视频记录原生菜单（H.265 质量 / N-RAW 画质 / 变形反挤压） | 主人 2026-12-20 真机实测通过 H.265、N-RAW 与 `desqueeze`；r4f-integrity QEMU 已验 0x116/0x117 原生视频菜单与中文帮助保留为模拟器证据。 |
| **ProRes 422 多档位真机写入** | 视频录制与编码 | 视频记录 > 视频质量（ProRes 422） | Round 5 在 Nikon Z6III C2.01 上完成 1080p 实拍：apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps；v4c 补齐 0x116 显示与剩余时长；主人 2026-12-20 确认 ProRes 422 多档位真机通过；HQ 待单独验证。 |
| **C15 / C30 高速连拍 RAW 预拍摄（HE）** | 照片与连拍 | 原生释放模式 & 图像品质 / RAW 记录 | 主人 2026-12-20 真机实测通过 `raw_precapture`；v4 修复 RAW+JPEG 预拍摄档位与星标组合；早期 C3 补丁的 RAW + Basic/Normal 变 RAW + Fine 未查到关闭证据，仍保留待修披露。 |
| **N-Log 高感降噪解锁** | 色彩与画质 | 视频记录 > 高 ISO 降噪 | 主人 2026-12-20 真机实测通过 `item51.nlog_nr`；v4c 31 项开关中为 default-on；宿主前像/运行时切片证据保留。 |

---

## 二、已通过模拟器验证（15 项）

| 功能 | 功能域 | 对应菜单 / 入口 | 当前进度与验证边界 |
|---|---|---|---|
| **常规 RAW 画质控制** | 照片与连拍 | 照片拍摄（基础模块） | r4f-integrity 中保留为隐藏项（即使 ACTIVE 也仅等待授权），15/15 项加载；高速连拍期间拒绝盲改，真机待验。 |
| **机内直出 R3D NE 控制** | 视频录制与编码 | 视频记录（基础模块） | r4f-integrity 中保持隐藏并等待授权；15/15 项加载；机内 R3D 写入器与真机成片未验收。 |
| **Log3G10 曲线与色彩状态** | 色彩与监看 | 视频记录（基础模块） | v4 已落地 View Assist 4 选 1、LUT 选择上移 0x117 与公开 OETF 机内 1D 解码曲线；RAW 在 0x117 只保留原厂 SDR / N-Log；该项未列入本次 7 项真机确认，仍保留模拟器验证口径。 |
| **优化校准与白平衡快捷预设** | 照片与连拍 | 照片拍摄（基础模块） | r4f-integrity 中隐藏并等待 camera.photo.color 授权；15/15 项加载；实拍色彩与白平衡待真机验收。 |
| **配对 HDR 曝光控制** | 照片与连拍 | 照片拍摄（基础模块） | r4f-integrity 中隐藏并等待授权；15/15 项加载；快门同帧完成回执与真实 HDR 成片待验。 |
| **AI 主体识别模型切换框架** | AI 识别与辅助 | 自动对焦（基础模块） | r4f-integrity QEMU 15/15；5 槽位切换与恢复原厂已有宿主/模拟验证；外部模型加载与识别效果待实机验收。 |
| **实时构图参考线** | 色彩与监看 | 拍摄/显示（基础模块） | r4f-integrity 中隐藏并等待 camera.display.scene 授权；15/15 项加载；真实屏幕像素与 EVF 表现待实机验收。 |
| **ARRI IRE 伪色监看** | 色彩与监看 | 拍摄/显示（基础模块） | r4f-integrity 中隐藏并等待 camera.video.preview_frame 授权；15/15 项加载；实机取景渲染待验。 |
| **陀螺仪与减震数据导出** | 拍摄辅助与导出 | 拍摄/显示（基础模块） | r4f-integrity 中隐藏并等待 camera.motion.gyro 授权；15/15 项加载；真实传感器采样与防抖效果待实机验收。 |
| **电池与运行状态监测** | 系统与诊断 | 设定 690（基础模块） | r4f-integrity 中为隐藏项；基础状态页曾通过模拟器加载/显示测试；实机电源策略联动待验。 |
| **卡配置与状态诊断菜单** | 系统与诊断 | 设定 690（基础模块） | r4f-integrity 中为隐藏项；基础卡配置/诊断页曾通过模拟器测试；真实卡兼容性待验。 |
| **Fenestra 原生菜单总开关** | 系统与界面 | 设定 > Fenestra | r4f-integrity / 638d6ac QEMU 验证 Setup>Fenestra、总开关与门控计数 25、失败掩码 0、15/15 项；真实菜单交互与冷启持久化待实机验收。 |
| **受控 USB/PTP 调试桥** | 调试与诊断 | 设定 > Fenestra | 公开仓 `fenestra-devtools` 仍停在 `18f1521`；本地分支 WinUSB 自动回退修复（`c2948c6`）离线 68 项通过（5 skipped）；真机已打通 GetDeviceInfo、OpenSession、FXP2 hello 与 job control，但 FDBG job（status/list/read-all/写回环）仍 QUEUED，完整读写卡闭环待 v4b/v4c 复测。 |
| **Fenestra C2.01 卡启动底座与写保护** | 系统与界面 | 卡启动引导层 | r4f-integrity（2633065）单次 QEMU 冷启 3 次采样 15/15：phase=1/result=0/entered=1；隐藏服务首次拒绝等待重试；实体机启动/持久化/录制未验。 |
| **存储卡自定义 WAV 快门声** | 拍摄辅助 | 自定义设定 > 声音/快门音 | Round 5 C4 预览 638d6ac 单次 QEMU 冷启 6 次采样 15/15，C4 三行/听字/行距通过；未触发音频播放或实机测试，尚未进入 r4f-integrity 稳定包。 |

---

## 三、开发中（7 项）

| 功能 | 功能域 | 对应菜单 / 入口 | 当前进度与验证边界 |
|---|---|---|---|
| **黑电平闪烁修复** | 色彩与画质 | 自定义设定 > 拍摄/显示（静照）& 随总开关（视频） | 源码、宿主测试与前像表已存在；保持隐藏，未完成 QEMU 与实机高感暗场验收。 |
| **扩展 Log 曲线与 View Assist 监看辅助** | 色彩与监看 | 视频记录 > Log 类型 & 监看菜单 | v4 已落地 View Assist 4 选 1、LUT 选择上移 0x117、公开 OETF 机内 1D 曲线与 RAW 仅保留原厂 SDR / N-Log；Bug D/E 收尾 `dc0c70c` 补齐 Log 互锁与 ProRes 确认门控（宿主 228 项通过、Unicorn 18 场景通过、QEMU 冷启通过），但扩展菜单安装与真机写入样片仍待验。 |
| **N-RAW Open Gate 3:2（6K / 4K 24–30p）** | 视频录制与编码 | 视频记录 > 帧尺寸/帧速率 & i 菜单 | 源码与宿主测试存在；独立门控/同版卡包未闭合；v4c 31 项开关中 `nraw_opengate` 为 hidden，未做真机录制验收。 |
| **照片工具增强（SDR HEIF / 裁切画幅 / RAW 不裁切）** | 照片与连拍 | 照片拍摄 > 色调模式 / 图像区域 | `photo_tools` 在 v4c 31 项开关中为 default-on；HEIF/拼合与照片工具源码、宿主切片通过；2.39:1/65:24 路线 B 真裁切尚未完成，当前 fail-closed 防卡死；未列入本次 7 项真机确认。 |
| **机内像素位移 .NEFX 合成** | 照片与连拍 | 润饰 > 像素变化合成 | 源码、NEFX 合并与宿主测试存在；`pixel_shift_merge` 为 default-off；保持隐藏，未做真机 .NEFX 验收。 |
| **单点 AF 主体侦测框叠加** | AI 识别与辅助 | 自动对焦相关菜单 | AF 叠加与菜单源码、宿主测试存在；`af_subject_overlay` 为 default-off；保持隐藏，QEMU 与实机取景框未验收。 |
| **自定义 3D LUT 与远期工作流探索** | 色彩与监看 | 视频记录 > LUT 监看/直出 | v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；`item51.custom_lut` 在 v4c 为 default-on，但未列入本次 7 项真机确认，完整画面/文字与真机验收仍待完成；旧 8 槽分支需在 R5 4 槽方案上收敛；DSP、BLE 等未立项。 |

---

## 四、规划中（未开发）（4 项）

| 功能 | 功能域 | 对应菜单 / 入口 | 当前进度与验证边界 |
|---|---|---|---|
| **Z8 社区 YCX81 完整主体模型适配** | AI 识别与辅助 | 自动对焦 > 对象侦测与模型版本 | 5 槽位框架已验证；完整鸟类 V3_CAL/V4 与飞机 754 模型池尚未接入，模型权重需用户本地合规准备。 |
| **C60 / C120 超高速 RAW 预拍摄及 HE★** | 照片与连拍 | 原生释放模式 & 图像品质 / RAW 记录 | 高风险暂缓（未开发）：受传感器行率、带宽与真实像素池容量约束。 |
| **H.265 Open Gate 3:2** | 视频录制与编码 | 视频记录 > 帧尺寸/帧速率 | 高风险暂缓（未开发）：3840×2560 / 4800×3200 缓冲余量小，未实施。 |
| **ProRes RAW Normal 低码率档** | 视频录制与编码 | 视频记录 > 视频质量（ProRes RAW） | 暂缓（未开发）：C2.01 原厂缺少非 HQ 样本描述模板及编码器支持依据。 |

---

## 相关链接

- 首页说明：[README.md](../README.md)
- 机器可读进度数据：[data/status.json](../data/status.json)
- 参考仓库清单：[docs/reference-repositories.md](reference-repositories.md)
- 安装与安全提示：[docs/installation-anyzcam.md](installation-anyzcam.md)
- 组织仓库：[Z63-Ultra/fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii) · [Z63-Ultra/fenestra-devtools](https://github.com/Z63-Ultra/fenestra-devtools) · [Z63-Ultra/qemu-z63](https://github.com/Z63-Ultra/qemu-z63)
