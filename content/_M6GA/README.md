---
is_readme: true
title: M6GA 当前版本
nav_id: guides

# 首页、教程页、进度页、功能页和手动安装页会读取下面几行，发新版时请一起改；`npm test` 会核对版本与站内镜像一致。
# 正式稳定版发布后再填写 version 和 release_url；公测版使用 beta_* 字段
plain_title: "Fenestra 和插件怎样用"
plain: "Fenestra 是放在存储卡上的底座，插件是一个个功能文件。目前是公测版，还没有正式稳定版。"
beta_version: "v0.5.2-beta.3"
beta_release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/releases/tag/v0.5.2-beta.3"
beta_plugins_url: "https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases"
# 已经能装的插件。id 与插件文档的 current_id 相同，file 是卡上的文件名
features:
  - id: shutter
    file: shutter.wlm
    name: "自定义快门声"
    use: "把 WAV 声音文件放进存储卡的 FENESTRA/SHUTTER_SOUND 文件夹，开机后在“设定菜单 → 相机声音 → 类型”里选，选中就能试听。"
    more: "最多列出 13 个，每个不超过 1.5 秒。要求 16 位、8–48 kHz，文件名只用英文字母和数字。"
  - id: grid_unlock
    file: grid_unlock.wlm
    name: "更多参考线"
    use: "在“扩展功能”里打开“参考线解锁”，再到原厂的 d16（拍照）和 g17（视频）菜单里选，9 种参考线都能用，包括 2.35:1 电影画幅。"
  - id: lang_switch
    file: lang_switch.wlm
    name: "切换菜单语言"
    use: "在“扩展功能”的“语言切换”里，可以直接换成简体中文、繁體中文、English 或日本語，也可以解锁全部 36 种语言，再到原厂语言菜单里选。"
  - id: vorient
    file: vorient.wlm
    name: "视频方向数据"
    use: "竖着录的视频，在手机和剪辑软件里会自动转正。在“扩展功能”的“视频方向数据”里选自动，或指定一个方向。"
    more: "只对设置之后新录的视频有效。"
  - id: nraw_tier
    file: nrawtier.wlm
    name: "N-RAW 画质分四档"
    use: "在“扩展功能 → 视频功能”里打开“N-RAW 档位”，再到“视频拍摄菜单 → 视频品质（N-RAW）”里选高品质、精细、标准或基本。"
    more: "测试时有人遇到切换档位后相机自动重启，重要拍摄前请先试录。"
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
  - 最新公测包：[v0.4.1-beta.1](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/v0.4.1-beta.1)（Pre-release，12 个散装 `.wlm` 合集包；外置 `SHA256SUMS.txt` 已补齐 13 行逐文件校验；不含 `blacklevel`）
  - 固定目录索引（`catalog` Release）：[`release-beta.json`](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/catalog)（供 `M6GA-Installer` 读取插件元数据与原创 SVG 图标地址）
  - `dev` 分支进展：PR #74/#75（合规清理与上游直接署名）、PR #76（外置 `SHA256SUMS.txt` 逐文件校验）、PR #77（31 个插件原创 `64×64` SVG 图标）、PR #78（`m6ga.release/v2` 的 `icon_path`/`icon_url` 规范）均已合入 `dev`
- [M6GA-Installer PR #10（草稿）](https://github.com/Make-Z63-Great-Again/M6GA-Installer/pull/10)：正在接入远程 SVG 图标（`icon_url`）与 `catalog` 目录索引（及 `tools`/`audio` 分类映射），尚未合入，并非正式发布版。

> 门户站内离线镜像（`assets/packages/releases/`）当前仍保留上一版校验包以匹配网页安装器测试；上游最新包请以上述 GitHub Release 页面为准。
