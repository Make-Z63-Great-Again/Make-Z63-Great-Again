# Z63-Ultra

**仅专注 Nikon Z6III（固件 C2.01）** 的 Fenestra 相机扩展与离线验证项目。项目采用 Fenestra / AnyZCam card-boot 路线，围绕原生视频菜单、自定义快门声、拍摄工具、调试与离线审计推进；不扩展到其它机型或旧加载器路线。

> **重要声明**：本仓库仅公开项目总览、文档与功能进度数据，**不提供**原厂固件镜像、密钥/Token、私有素材或面向普通用户的已验证刷写安装包。2026-12-20 主人已在真机实测确认 7 项功能通过（见下表），但整包、扩展菜单安装与完整读写卡闭环仍未验收；请勿将实验性构建刷入日常主力机身。

---

## 组织仓库导航

### 总门户与进度源

- **[Z63-Ultra](https://github.com/Make-Z63-Great-Again/Z63-Ultra)**（本仓库）
  项目首页、安装指引、参考索引、面向外部用户的四档开发状态与 `data/status.json`。

### Loader

- **[M6GA-Loader](https://github.com/Make-Z63-Great-Again/M6GA-Loader)**
  - 本项目的 Loader，需先在相机内安装本仓库固件，才能进行下一步。

### Fenestra (BOOT & PORT)

- **[M6GA-Fenestra](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra)**
  - Fenestra 移植与模块源码
  - Z6III C2.01 唯一主线源码：Port、原生视频菜单、FDBG v2 / `FX_SDK_NATIVE`、扩展门控与 EL0 模块。

### Plugins

- **[M6GA-Plugins](https://github.com/Make-Z63-Great-Again/M6GA-Plugins)**
  - 本项目所有测试成熟、正式发布的 wlm 插件

### 开发工具

- **[fenestra-devtools](https://github.com/Make-Z63-Great-Again/fenestra-devtools)**
  - **开发文档与离线工具链**
  - 受控 USB/PTP 调试 CLI、Boot-Diag 解码、FXGT2 `GATE.CFG` 检查、宽画幅 NEF 校验、自定义快门声工具、FAT32 8.3 短名审计等离线只读工具。
- **[qemu-z63](https://github.com/Make-Z63-Great-Again/qemu-z63)**
  - **QEMU 模拟环境**
  - 用于 Z6III 离线仿真与隔离验证的 QEMU 模拟环境及启动配置参考。

---

## 三个核心入口

| 入口 | 内容 | 说明 |
|---|---|---|
| **① [参考仓库清单](docs/reference-repositories.md)** | 上游固件研究、Fenestra 运行时、AnyZCam 安装工具与模型仓库清单 | 仅提供公开链接与许可证说明，不搬运上游固件、模型权重或二进制。 |
| **② [Z63 功能开发状态](docs/STATUS.md)** | 逐项展示各功能在 Z6III C2.01 上的真实进度、单功能补丁就绪表与验证边界 | 状态统一为四档；机器可读数据见 [data/status.json](data/status.json)。 |
| **③ [Any Z Cam 插件安装教程](docs/installation-anyzcam.md)** | 基于 Fenestra 公开文档整理的安装步骤、停止条件与恢复方法 | 当前仅适用于上游公开支持的 **Nikon ZR C1.10** 与 **Z9 C5.32**；Z6III C2.01 尚未发布已验证安装件。 |

---

## 最新稳定进展

| 里程碑 | 状态 | 验证边界 |
|---|---|---|
| **主人真机实测通过 7 项功能（2026-12-20）** | **已实机验证** | RAW 预拍摄（`raw_precapture`）、ProRes 422 多档位（`prores_ctrl`）、反挤压（`desqueeze`）、中文字库（`zh_font`）、H.265 可调码率档位（`h265_quality`）、N-RAW 可调码率档位（`nraw_tier`）、N-Log 高 ISO 降噪（`item51.nlog_nr`）已由主人在 Nikon Z6III C2.01 真机实测确认通过；仅覆盖这 7 项，不代表整包或其它未列明功能通过。 |
| **V4 集成链卡包（v4b / v4c）** | **卡包已产出** | v4b（`b42ad2d`）已出卡包并同步卡端测试；v4c（`d0f8735`）为最新卡包，补充启动耗时与写属性诊断；`w1-lvfix-card` 仍在推进中。31 项功能开关以 `FEATURES.txt` 为准（13 项 default-on、17 项 default-off、1 项 hidden）。 |
| **V4 关键修复与拍板口径** | **已落地（部分待真机复验）** | View Assist（g13/0x193）改为 4 选 1（关闭 / 仅监看 / 仅烧录 / 监看加烧录），LUT 选择上移到 0x117 色调模式行并统一单一状态，N-Log 解码采用公开 OETF 机内 1D 曲线；0x116 ProRes 422/LT/Proxy 补齐 10-bit (MOV) 并右侧直显色调模式、按码率缩放剩余时长；RAW（N-RAW / ProRes RAW）在 0x117 只保留原厂 SDR / N-Log；RAW+JPEG 预拍摄档位与星标组合修复；MiSans 2048-EM 英文 ASCII 间距校准（等宽 1024）；`GATE.CFG` / 配置覆盖写由独占新建 0x101 改为覆盖写 0x301；菜单短名与帮助说明简化。 |
| **Bug D/E 收尾提交 `dc0c70c`** | **宿主 / Unicorn / QEMU 通过，真机未验** | 补齐 Log 互锁与 ProRes 确认门控：宿主 228 项通过、Unicorn 18 场景通过、QEMU 冷启通过；扩展菜单安装与真机写入样片仍待验。 |
| **Round 5 ProRes 422 / LT / Proxy（1080p）** | **已实机验证** | Nikon Z6III C2.01 实拍通过：apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps；主人 2026-12-20 再次确认 `prores_ctrl` 真机通过，v4c 已补齐 0x116 10-bit (MOV)、色调模式直显与剩余时长；HQ 仍待单独验证。 |
| **MiSans 2048-EM 中文字库** | **已实机验证** | MiSans 2048-EM 中文字库真机点亮正常；ASCII 英文间距已按等宽 1024 校准；主人 2026-12-20 确认 `zh_font` 真机通过。统一版字库 316/316 目标字符（含“听”“僅”）离线覆盖检查保留。 |
| **DevTools / USB 调试桥** | **部分联通，读写闭环阻塞** | 公开仓 `fenestra-devtools` 仍停在 `18f1521`（尚未同步 WinUSB 自动回退修复）；本地分支修复 WPD 零 Nikon 接口时自动回退 WinUSB（`c2948c6`），离线 68 项测试通过（5 skipped）；真机已打通 GetDeviceInfo、OpenSession、FXP2 hello 与 job control，但两轮真机（v3c / loadfast）上 FDBG job（status/list/read-all/写回环）仍停在 QUEUED（疑似相机端 `debug_bridge` 未 attach / 无 BIND_POLL），完整读写卡闭环仍待 v4b/v4c 复测。 |
| **公开协作分支 `bugfix/realcam-c201`** | **已发布** | 已于 [fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii/tree/bugfix/realcam-c201) 发布（`e747e56`），供公开协作；不代表已合并 `main`。 |
| **PR #1 六项亮点** | **本地手工吸收评估完成（未合并）** | [fenestra-z6iii PR #1](https://github.com/Z63-Ultra/fenestra-z6iii/pull/1) 的六项亮点已完成本地手工吸收评估，未合并，也不计为已实机验证。 |
| **`r4f-integrity`（`2633065`）** | **QEMU 15/15** | 单次 QEMU 冷启 3 次采样均为 15/15 项通过（phase=1、result=0、entered=1）；含 0x116/0x117 原生视频菜单与 5 条中文帮助、隐藏 13 个未就绪开关、`FDBG v2` / `FX_SDK_NATIVE`、启动服务 32 B 修复与隐藏服务 15/15 等待重试。整包实体机未验。 |
| **FAT32 8.3 双包支持** | **离线通过** | exFAT 长名版与 FAT32 显式短名版并行；15 对短名 WLM 与无 BOM `.jsn` 映射，8.3 审计 37 项 0 标记；FAT32 默认关版 `GATE.CFG` 总关、零掩码。FAT32 包启动与真机待验。 |
| **Round 5 C4 预览（`638d6ac`）** | **QEMU 15/15** | 单次 QEMU 冷启 6 次采样均为 15/15 项通过（phase=1、result=0）；C4 三行中文、听字完整、行距与原厂一致。未触发音频播放或真机测试，暂未进入 `r4f-integrity` 稳定包。 |

---

## 当前待修项

- **C3 RAW 画质**：RAW + Basic/Normal 会变为 RAW + Fine，待修。
- **自定义 3D LUT**：v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117，但自定义 LUT 的完整画面/文字与真机验收未列入本次 7 项确认，保持开发中口径。
- **2.39:1 / 65:24 路线 B 真裁切**：真裁切尚未完成；当前已 fail-closed 防卡死，不得视为已完成。
- **DevTools 完整读写卡闭环**：FDBG job 在真机两轮（v3c / loadfast）上仍停在 QUEUED（疑似 `debug_bridge` 未 attach / 无 BIND_POLL），status/list/read-all/写回环待 v4b/v4c 复测。
- **Bug D/E 真机边界**：扩展菜单安装未达成、真实写入与样片未验；宿主 228 项、Unicorn 18 场景与 QEMU 冷启通过不等于真机通过。
- **公开仓工具同步**：公开 `fenestra-devtools` 仍停在 `18f1521`，WinUSB 自动回退修复仍在本地分支（`c2948c6`），尚未同步公开仓。

---

## 单功能补丁就绪表

| 功能 / 工作线 | 基线 | 当前证据 | 结论 |
|---|---|---|---|
| **主人真机实测 7 项** | v4 集成链 | RAW 预拍摄、ProRes 422 多档位、反挤压、中文字库、H.265 可调码率、N-RAW 可调码率、N-Log 高 ISO 降噪 | 2026-12-20 真机确认通过；未提及项保持原有诚实状态 |
| **V4 卡包 v4b / v4c** | `b42ad2d` / `d0f8735` | v4b 已出卡包并同步卡端测试；v4c 为最新卡包，补充启动耗时与写属性诊断；`w1-lvfix-card` 推进中 | 卡包与集成进展；不等于真机整包验收 |
| **V4 关键修复** | v4b / v4c | View Assist 4 选 1、N-Log 公开 OETF 机内 1D 曲线、0x116 10-bit (MOV)/色调/剩余时长、RAW 仅保留原厂 SDR/N-Log、RAW+JPEG 预拍摄档位与星标、MiSans ASCII 等宽 1024、配置覆盖写 0x301、菜单文案简化 | 已落地；未列明项待复验 |
| **Bug D/E 收尾（`dc0c70c`）** | `cc35389` 系 | 宿主 228 项通过、Unicorn 18 场景通过、QEMU 冷启通过 | Log 互锁与 ProRes 确认门控已补齐；扩展菜单安装与真机写入样片待验 |
| **DevTools / USB 调试桥** | `18f1521`（公开）/ `c2948c6`（本地） | 离线 68 项通过（5 skipped）；真机 GetDeviceInfo、OpenSession、FXP2 hello 与 job control 打通；FDBG job 仍 QUEUED | 传输链路部分打通；完整读写卡闭环待 v4b/v4c 复测与公开仓同步 |
| **Round 5 ProRes 422 / LT / Proxy 真机写入** | Round 5 | 1080p 实拍通过：apcn 306.2 Mbps、apcs 214.6 Mbps、apco 99.8 Mbps | 核心写入已实机验证；0x116 已补齐，HQ 待单独验证 |
| **MiSans 2048-EM 中文字库** | 公开协作进展 | 真机点亮正常；ASCII 间距校准（等宽 1024） | 已实机验证 |
| **公开协作分支 `bugfix/realcam-c201`** | [fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii/tree/bugfix/realcam-c201) | 已发布（`e747e56`） | 供公开协作；未合并 `main` |
| **PR #1 六项亮点** | [fenestra-z6iii PR #1](https://github.com/Z63-Ultra/fenestra-z6iii/pull/1) | 本地手工吸收评估完成 | 未合并，不计入已完成 |
| **C4 WAV 自定义快门声** | `638d6ac` | 宿主 225 项（221 通过 / 4 跳过 / 0 失败）；QEMU 冷启 15/15，菜单渲染通过 | 预览已验证；待真机试听与实拍验收，暂不进入稳定包 |
| **RAW 预拍摄（`raw_precapture`）** | `638d6ac` + 补丁 / v4 | 主人 2026-12-20 真机实测通过；v4 修复 RAW+JPEG 预拍摄档位与星标组合 | 已实机验证；C3 RAW + Basic/Normal 变 RAW + Fine 未查到关闭证据，仍列为待修 |
| **宽画幅与 RAW 不裁切** | `638d6ac` + 补丁 | `git apply --check` 通过；5 组宿主测试及门控/启动回归通过；保持 ID 21 / bit 20 | 待合并与复验；2.39:1/65:24 路线 B 真裁切未完成，当前 fail-closed 防卡死 |
| **视频互锁（ProRes / Log / R3D NE）** | D/E 收尾 `dc0c70c` | 宿主 228 项、Unicorn 18 场景、QEMU 冷启通过 | 互锁与确认门控已补齐；扩展菜单安装与真机写入样片待验 |
| **自定义 3D LUT** | 旧 8 槽分支 / v4 集成 | v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；自定义 LUT 未列入本次 7 项真机确认 | 保持开发中；旧 8 槽分支仍需在 R5 4 槽方案上收敛 |
| **N-RAW Open Gate / NP3 / 温控停录** | R4F/R5 草案 | 门控、独立 Hook 或标定未闭合 | 未就绪，保持隐藏或暂缓 |
| **照片增强 / 变形反挤压增强** | 旧工作树 / v4 | 变形反挤压（`desqueeze`）已由主人 2026-12-20 真机确认通过；照片增强仍未就绪 | `desqueeze` 已实机验证；照片增强暂缓，需基于 R5 重做干净补丁 |

---

## 当前功能状态速览

项目使用统一的 **4 档状态**透明披露进度（完整 34 项明细见 [docs/STATUS.md](docs/STATUS.md)，机器可读数据见 [data/status.json](data/status.json)）：

| 状态 | 数量 | 含义与当前覆盖 |
|---|---:|---|
| **已实机验证** | **8 项** | 2026-12-20 主人确认 7 项功能（RAW 预拍摄、ProRes 422 多档位、反挤压、中文字库、H.265 可调码率、N-RAW 可调码率、N-Log 高 ISO 降噪），对应门户 8 条功能记录；各自边界与未提及项见“当前待修项”。 |
| **已通过模拟器验证** | **15 项** | 模块、总开关、FDBG v2、C2.01 卡启动底座、RAW 画质、Log3G10、C4 菜单预览等已在 QEMU 或受控模拟器中验证；不含真实传感器、屏幕像素、写卡成片与真机音频。 |
| **开发中** | **7 项** | 已有源码、宿主单测或就绪补丁，等待合并构建、QEMU 终验与实体机验收（含 View Assist、宽画幅路线 B、3D LUT、照片工具、像素位移、AF 叠加等）。 |
| **规划中（未开发）** | **4 项** | 高风险或远期方向（C60/C120、H.265 Open Gate、ProRes RAW Normal 与完整模型池），未进入当前实现。 |

---

## 架构与安全边界

项目采用 Fenestra 分层卡启动架构，源码与工具分别位于 [fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii) 与 [fenestra-devtools](https://github.com/Z63-Ultra/fenestra-devtools)：

1. **卡启动引导器（Loader）**：经由 AnyZCam 创建安装包，仅在开机阶段接管初始化，从主存储卡槽读取运行时文件，不修改相机原厂核心引导分区。
2. **共享运行时核心（Core）**：负责模块格式校验、任务调度、界面与资源框架，与具体相机机型无关。
3. **机型适配层（Port）**：针对 Nikon Z6III C2.01 对接原生菜单、视频/照片控制、显示叠加与内部非易失存储（NVM）写保护。
4. **独立功能模块（`.wlm`）**：每个功能作为独立模块存放在主卡槽的 `FENESTRA/` 目录，随需加载与卸载，互不耦合。

### 安全边界

- **仅 Z6III C2.01**：当前主线只针对 Nikon Z6III C2.01；其他机型/固件不套用本项目地址、门禁或安装说明。
- **默认关闭与隐藏**：未就绪功能保持隐藏；隐藏项即使 ACTIVE 也仅表示等待授权，不能视为功能可用。关闭总开关后扩展菜单隐藏并回到原厂行为。
- **内部存储保护**：启用内部 NVM 写保护，拦截非预期的机身内部设置写入；卡上无有效运行文件时引导器旁路并按原厂固件启动。
- **调试与能力边界**：调试桥默认关闭，严禁写 Flash/NOR/NAND 或内部 NVM、刷机、任意地址写及远程执行；协作者扩展可使用 `core.hooks` 与 `FX_SDK_NATIVE`（`0x80000`）能力位，但仍须满足前像、租约、回滚和生命周期门禁。
- **验证分层**：宿主测试、QEMU 模拟与实体机硬件验收严格分开；当前真机结论仅覆盖已列明条目，不代表整包或全部功能完成验收。

---

## 版权与开源许可边界

- **Fenestra 运行时**：遵循上游 [WonderLantern/Fenestra](https://github.com/WonderLantern/Fenestra) 的 **CC BY-NC-SA 4.0** 许可及商业摄影例外条款（`EXCEPTIONS.md`），允许商业摄影与拍摄使用，但禁止销售受保护软件/模块或提供有偿刷机服务。
- **参考与第三方组件**：功能行为研究与工具链致谢 [AnyZcam](https://github.com/AnyZcam)、[RdWing/z63patch](https://github.com/RdWing/z63patch)（AGPL-3.0-only）、[YCX81/expeed7-models](https://github.com/YCX81/expeed7-models) 等社区项目，具体条款以各自上游仓库为准。
- **用户自备资产**：原厂固件镜像、字体文件及第三方 AI 模型权重均不随本仓库分发，使用者须在合规授权前提下自行准备。
