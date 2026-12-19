# Z63-Ultra

**仅专注 Nikon Z6III（固件 C2.01）** 的 Fenestra 相机扩展与离线验证项目。项目采用 Fenestra / AnyZCam card-boot 路线，围绕原生视频菜单、自定义快门声、拍摄工具、调试与离线审计推进；不扩展到其它机型或旧加载器路线。

> **重要声明**：本仓库仅公开项目总览、文档与功能进度数据，**不提供**原厂固件镜像、密钥/Token、私有素材或面向普通用户的已验证刷写安装包。当前实体机验收仍为 **0 项**；请勿将实验性构建刷入日常主力机身。

---

## 组织仓库导航

| 仓库 | 定位 | 说明 |
|---|---|---|
| **[Z63-Ultra/Z63-Ultra](https://github.com/Z63-Ultra/Z63-Ultra)**（本仓库） | **总门户与进度源** | 项目首页、安装指引、参考索引、面向外部用户的四档开发状态与 `data/status.json`。 |
| **[Z63-Ultra/fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii)** | **Fenestra 移植与模块源码** | Z6III C2.01 唯一主线源码：Port、原生视频菜单、FDBG v2 / `FX_SDK_NATIVE`、扩展门控与 EL0 模块。 |
| **[Z63-Ultra/fenestra-devtools](https://github.com/Z63-Ultra/fenestra-devtools)** | **开发文档与离线工具链** | 受控 USB/PTP 调试 CLI、Boot-Diag 解码、FXGT2 `GATE.CFG` 检查、宽画幅 NEF 校验、自定义快门声工具、FAT32 8.3 短名审计等离线只读工具。 |
| **[Z63-Ultra/qemu-z63](https://github.com/Z63-Ultra/qemu-z63)** | **QEMU 模拟环境** | 用于 Z6III 离线仿真与隔离验证的 QEMU 模拟环境及启动配置参考。 |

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
| **`r4f-integrity`（`2633065`）** | **QEMU 15/15** | 单次 QEMU 冷启 3 次采样均为 15/15 worker（phase=1、result=0、entered=1）；含 0x116/0x117 原生视频菜单与 5 条中文帮助、隐藏 13 个未就绪开关、`FDBG v2` / `FX_SDK_NATIVE`、`01-worker` 32 B 修复与 hidden-open 15/15 等待重试。实体机未验。 |
| **统一版 MiSans 字库** | **316/316 零缺字** | 统一 `ZH_CN.HIF` 217,800 B，覆盖 316/316 个目标字符（含“听”“僅”）；字符覆盖检查通过，真机显示待验。 |
| **FAT32 8.3 双包支持** | **离线通过** | exFAT 长名版与 FAT32 显式短名版并行；15 对短名 WLM 与无 BOM `.jsn` 映射，8.3 审计 37 项 0 标记；FAT32 默认关版 `GATE.CFG` 总关、零掩码。FAT32 包启动与真机待验。 |
| **Round 5 C4 预览（`638d6ac`）** | **QEMU 15/15** | 单次 QEMU 冷启 6 次采样均为 15/15 worker（phase=1、result=0）；C4 三行中文、听字完整、行距与原厂一致。未触发音频播放或真机测试，暂未进入 `r4f-integrity` 稳定包。 |

---

## 单功能补丁就绪表

| 功能 / 工作线 | 基线 | 当前证据 | 结论 |
|---|---|---|---|
| **C4 WAV 自定义快门声** | `638d6ac` | 宿主 225 项（221 通过 / 4 跳过 / 0 失败）；QEMU 冷启 15/15，菜单渲染通过 | 预览已验证；待真机试听与实拍验收，暂不进入稳定包 |
| **C3 RAW 预拍升级** | `638d6ac` + 补丁 | `git apply --check` 通过；13 项宿主测试通过；保持 ID 16 / bit 15 | 就绪待合并：需合并后完成 AArch64 构建与单次冷启复验 |
| **宽画幅与 RAW 不裁切** | `638d6ac` + 补丁 | `git apply --check` 通过；5 组宿主测试及门控/启动回归通过；保持 ID 21 / bit 20 | 就绪待合并：与 C3 合并后统一构建与冷启；旧宽画幅包不得当 R4/R5 包使用 |
| **视频互锁（ProRes / Log / R3D NE）** | R5 准备队列 | 宿主通过；冲突与隐藏项已记录 | 待同版卡包核验与逐项实测，暂不可直接上卡 |
| **自定义 3D LUT** | 旧 8 槽分支 | 与 `638d6ac` 的页/行/文本/ID 冲突，无 R5 补丁 | 暂缓不入包；需重做 R5 4 槽 `.cube` 补丁并保持隐藏 |
| **N-RAW Open Gate / NP3 / 温控停录** | R4F/R5 草案 | 门控、独立 Hook 或标定未闭合 | 未就绪，保持隐藏或暂缓 |
| **照片增强 / 变形反挤压增强** | 旧工作树 | 存在未解决合并路径、冲突或缺少验证说明 | 暂缓；需基于 R5 重做干净补丁并补齐回归 |

---

## 当前功能状态速览

项目使用统一的 **4 档状态**透明披露进度（完整 34 项明细见 [docs/STATUS.md](docs/STATUS.md)，机器可读数据见 [data/status.json](data/status.json)）：

| 状态 | 数量 | 含义与当前覆盖 |
|---|---:|---|
| **已实机验证** | **0 项** | 尚未在实体 Nikon Z6III（C2.01）机身上完成真实菜单、成片录制与硬件验收。 |
| **已通过模拟器验证** | **20 项** | 15 个 WLM worker、原生视频菜单、总开关、MiSans 中文字体、FDBG v2、C2.01 卡启动底座与 Round 5 C4 菜单预览等已在 QEMU 或受控模拟器中验证；不含真实传感器、屏幕像素、写卡成片与真机音频。 |
| **开发中** | **9 项** | 已有源码、宿主单测或就绪补丁，等待合并构建、QEMU 终验与实体机验收（含 C3 预拍、宽画幅、ProRes 写入、照片工具、像素位移、AF 叠加等）。 |
| **规划中（未开发）** | **5 项** | 高风险或远期方向（C60/C120、H.265 Open Gate、ProRes RAW Normal、完整模型池与远期工作流），未进入当前实现。 |

---

## 架构与安全边界

项目采用 Fenestra 分层卡启动架构，源码与工具分别位于 [fenestra-z6iii](https://github.com/Z63-Ultra/fenestra-z6iii) 与 [fenestra-devtools](https://github.com/Z63-Ultra/fenestra-devtools)：

1. **卡启动引导器（Loader）**：经由 AnyZCam 创建安装包，仅在开机阶段接管初始化，从主存储卡槽（`A:`）读取运行时文件，不修改相机原厂核心引导分区。
2. **共享运行时核心（Core / `BOOT.BIN`）**：负责模块格式校验、任务调度、界面与资源框架，与具体相机机型无关。
3. **机型适配层（Port / `P_236BBD.BIN`）**：针对 Nikon Z6III C2.01 对接原生菜单、视频/照片控制、显示叠加与内部非易失存储（NVM）写保护。
4. **独立功能模块（`.wlm`）**：每个功能作为独立模块存放在存储卡 `A:\FENESTRA\` 目录，随需加载与卸载，互不耦合。

### 安全边界

- **仅 Z6III C2.01**：当前主线只针对 Nikon Z6III C2.01；其他机型/固件不套用本项目地址、门禁或安装说明。
- **默认关闭与隐藏**：未就绪功能保持隐藏；隐藏项即使 ACTIVE 也仅表示等待授权，不能视为功能可用。关闭总开关后扩展菜单隐藏并回到原厂行为。
- **内部存储保护**：启用内部 NVM 写保护，拦截非预期的机身内部设置写入；卡上无有效运行文件时引导器旁路并按原厂固件启动。
- **调试与能力边界**：调试桥默认关闭，严禁写 Flash/NOR/NAND 或内部 NVM、刷机、任意地址写及远程执行；协作者扩展可使用 `core.hooks` 与 `FX_SDK_NATIVE`（`0x80000`）能力位，但仍须满足前像、租约、回滚和生命周期门禁。
- **验证分层**：宿主测试、QEMU 模拟与实体机硬件验收严格分开；当前实体机验收 0 项。

---

## 版权与开源许可边界

- **Fenestra 运行时**：遵循上游 [WonderLantern/Fenestra](https://github.com/WonderLantern/Fenestra) 的 **CC BY-NC-SA 4.0** 许可及商业摄影例外条款（`EXCEPTIONS.md`），允许商业摄影与拍摄使用，但禁止销售受保护软件/模块或提供有偿刷机服务。
- **参考与第三方组件**：功能行为研究与工具链致谢 [AnyZcam](https://github.com/AnyZcam)、[RdWing/z63patch](https://github.com/RdWing/z63patch)（AGPL-3.0-only）、[YCX81/expeed7-models](https://github.com/YCX81/expeed7-models) 等社区项目，具体条款以各自上游仓库为准。
- **用户自备资产**：原厂固件镜像、字体文件及第三方 AI 模型权重均不随本仓库分发，使用者须在合规授权前提下自行准备。
