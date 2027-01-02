---
is_readme: true
title: M6GA 当前版本
nav_id: guides

# 首页、教程页、进度页、功能页和手动安装页会读取下面几行，发新版时请一起改；`npm test` 会核对版本与站内镜像一致。
# 正式稳定版发布后再填写 version 和 release_url；公测版使用 beta_* 字段
plain_title: "Fenestra 和插件怎样用"
plain: "Fenestra 是放在存储卡上的底座，插件是一个个功能文件。目前是公测版，还没有正式稳定版。"
beta_version: "v0.5.4-beta.3"
beta_release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/releases/tag/v0.5.4-beta.3"
beta_plugins_url: "https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases"
# 已经能装的插件。id 与插件文档的 current_id 相同，file 是卡上的文件名
features:
  - id: cfgmenu
    file: cfgmenu.wlm
    name: "配置菜单开关"
    use: "管理 Fenestra 扩展总开关与功能开关策略，支持 FXMC 配置格式。"
  - id: debug_bridge
    file: dbgbrdg.wlm
    name: "USB 调试桥"
    use: "连接电脑端工具查看运行日志与排查问题，不写入机身闪存。"
  - id: grid_unlock
    file: gridunlk.wlm
    name: "参考线解锁"
    use: "在“扩展功能 → 拍摄辅助”里打开“参考线解锁”，再回原厂 d16（拍照网格）与 g17（视频网格）菜单选择全部 9 种参考线并自动记忆。"
  - id: gyro_sidecar
    file: gyroside.wlm
    name: "陀螺仪动作数据导出"
    use: "录像结束后在视频旁生成 .graw 原始陀螺仪数据文件。"
  - id: lang_switch
    file: langsw.wlm
    name: "切换菜单语言"
    use: "在“扩展功能”里打开“语言解锁”，开启后解锁原厂菜单中的 36 种语言并自动记忆，不写闪存。"
  - id: luotianyi
    file: luotian.wlm
    name: "Project LuoTianyi"
    use: "在“扩展功能 → 视频功能”里打开“Project LuoTianyi”，独立开关海边城录音底噪滤波与夏日无尽蓝只读电平表。"
    more: "需要 M6GA-Fenestra v0.5.4-beta.3 或更新底座。"
  - id: nlog_nr
    file: nlog_nr.wlm
    name: "N-Log 高感降噪"
    use: "在 N-Log 模式下提供高 ISO 降噪档位控制与 Log 互锁策略。"
  - id: nraw_tier
    file: nrawtier.wlm
    name: "N-RAW 画质分四档"
    use: "在“扩展功能 → 视频功能”里打开“N-RAW 档位”，再到“视频拍摄菜单 → 视频品质（N-RAW）”里选高品质、精细、标准或基本。"
    more: "重要拍摄前请先试录确认稳定性。"
  - id: photo_tools
    file: phottool.wlm
    name: "SDR HEIF"
    use: "在原厂 SDR 行中选择 JPEG、HEIF 或 HEIF 超精细格式。"
  - id: raw_precapture
    file: rawprec.wlm
    name: "高速连拍 RAW 预拍"
    use: "在高速连拍模式下提前缓存按下快门前的 RAW 画面。"
  - id: safe_format
    file: safefmt.wlm
    name: "格式化保护"
    use: "格式化存储卡时保留 FENESTRA 插件目录，照片和视频仍按原厂流程清除。"
  - id: shutter
    file: shutter.wlm
    name: "自定义快门声"
    use: "在“扩展功能 → 拍摄辅助”里打开“快门声”，再到“设定菜单 → 相机声音 → 类型”里选卡上的声音。把 WAV 文件放进 FENESTRA/SHUTSND，最多 13 个。"
    more: "每个声音不超过 1.5 秒，文件名只用英文字母和数字。"
  - id: video_color_lut
    file: videocol.wlm
    name: "Log 与 Lut"
    use: "提供 Log 曲线、监看 LUT 与原厂色调/文件类型互锁支持。"
  - id: vidrate
    file: vidrate.wlm
    name: "录像码率"
    use: "调整 N-RAW、H.265 与 ProRes 的录制码率。"
  - id: vorient
    file: vorient.wlm
    name: "视频方向数据"
    use: "竖着录的视频，在手机和剪辑软件里会自动转正。录制开始时锁定姿态并写入带 tx/ty 平移的旋转矩阵。"
    more: "只对设置之后新录的视频有效。"
---

## 用之前

相机里要先写好[启动器 Loader]({{ '/loader/readme/' | relative_url }})，推荐 v0.1.7，最低 v0.1.5。

制卡和装插件都可以在[在线安装器]({{ '/installer/#card' | relative_url }})里完成。想自己复制文件，看[手动安装]({{ '/installer/manual/' | relative_url }})。

## 能装的插件

插件装好后默认是关的。开机后到相机的“设定菜单 → 扩展功能”里打开，它在设定菜单的最上面。

{% for f in page.features %}
### {{ f.name }}

{{ f.use }}{% if f.more %} {{ f.more }}{% endif %}

{% endfor %}

## 注意

- 这是公测版，可能遇到死机或重启。出问题时取出存储卡再开机，相机就不会加载这些功能。
- 格式化会清掉卡上的功能文件，格式化前请先备份。
- 旧版 Z63RT 的扫二维码还没有做成插件。

## 发布页

- [M6GA-Fenestra {{ page.beta_version }}]({{ page.beta_release_url }})（PR #92/#93 已合入 `main`：移除不兼容 `blacklevel` 服务、补充 `CREDITS.md` 与上游直接署名）
- [M6GA-Plugins 全部发布]({{ page.beta_plugins_url }})
  - 最新公测包：[v0.4.2-beta.1](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/v0.4.2-beta.1)（Pre-release，13 个散装 `.wlm` 合集包，新增自定义快门声 `shutter` 及示例声音 `HAJIMI.WAV`；不含 `blacklevel`）。自定义快门声另有单插件稳定版 [shutter@v0.3.5](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/shutter@v0.3.5)
  - 固定目录索引（`catalog` Release）：[`release-beta.json`](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/catalog)（供 `M6GA-Installer` 读取插件元数据与原创 SVG 图标地址）
  - `dev` 分支进展：PR #74/#75（合规清理与上游直接署名）、PR #76（外置 `SHA256SUMS.txt` 逐文件校验）、PR #77（31 个插件原创 `64×64` SVG 图标）、PR #78（`m6ga.release/v2` 的 `icon_path`/`icon_url` 规范）均已合入 `dev`
- [M6GA-Installer PR #10（草稿）](https://github.com/Make-Z63-Great-Again/M6GA-Installer/pull/10)：正在接入远程 SVG 图标（`icon_url`）与 `catalog` 目录索引（及 `tools`/`audio` 分类映射），尚未合入，并非正式发布版。

> 门户站内离线镜像（`assets/packages/releases/`）已同步至 `M6GA-Fenestra v0.5.4-beta.3`、`M6GA-Plugins v0.4.2-beta.1`、`shutter@v0.3.5`、`grid_unlock@v0.1.1-beta.1`、`luotianyi@v0.2.0-beta.1` 与 `nraw_tier-v0.3.0-beta.1`，供网页安装器离线校验下载。
