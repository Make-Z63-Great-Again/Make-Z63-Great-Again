---
is_readme: true
title: Z63RT 当前稳定版本
nav_id: guides

# 首页和教程页会读取下面几行，发新版时请一起改
plain_title: "Z63RT 安装和使用"
plain: "Z63RT 是现在就能下载的功能包，里面有五个小功能。把文件复制到存储卡上，开机就会加载。"
version: "v0.1.5"
release_url: "https://github.com/Make-Z63-Great-Again/z63-runtime/releases/tag/v0.1.5"
card_zip: "/assets/packages/z63rt/Z63RT-C2.01-card_file.zip"
card_zip_sha256: "f09cb5d275a889fcea7e0eaf087723484762e46c0511be803e93cdb5a9d338dc"
boot_bin_sha256: "6432029ebcdd63761460839ccf9eb89870b6c39f82aa16e7660af0fbae11ba21"
port_sha256: "a3774d19354532e56f2a31473c812e4e8214754619b78ec2e0adf95d4ee95deb"
features:
  - name: "换快门声"
    plain: "放进自己的声音文件，最多 13 个。"
    use: "把 WAV 文件放进存储卡的 NikonRuntime/DATA/shutter_sound 文件夹，重新开机后在“设定菜单 → 照相机声音 → 类型”里选。"
    more: "声音文件最多 13 个，每个不超过 1.36 秒、256 KiB，超出的部分会被截断。推荐 48 kHz、16 位、单声道，文件名用英文字母和数字。全快门速度及 B 门均在快门按下时完整播放一次。"
  - name: "更多网格线"
    plain: "拍照时也能用录像才有的网格，例如 2.35:1 电影画幅。"
    use: "在“自定义设定菜单”里选：拍照用 d17 网格类型，录像用 g16 网格类型。"
  - name: "切换菜单语言"
    plain: "可以选相机里自带的全部语言。"
    use: "在“设定菜单 → 语言（Language）”里选。"
  - name: "竖拍方向"
    plain: "自己决定竖着拍时怎样记录方向。"
    use: "在“我的菜单 → Z63RT”里设置竖着拍时怎样记录方向。"
  - name: "扫二维码"
    plain: "取景时对准二维码，画面左上角显示结果。默认关闭。"
    use: "先在“我的菜单 → Z63RT”里打开。拍照取景时对准二维码，结果显示在画面左上角。"
---

## 安装教程

1. 从 [Release](https://github.com/Make-Z63-Great-Again/z63-runtime/releases/tag/v0.1.5) 下载附件并解压。
2. 将 `card_file/` 内的 `FENESTRA/` 和 `NikonRuntime/` 两个文件夹复制到 SD 或 CFB（CFexpress Type B）卡的根目录。从 v0.1.4 升级的用户需同时替换 `FENESTRA/BOOT.BIN` 与 `NikonRuntime/ports/Z6III-C201.PORT`。
3. 打开相机，在 `我的菜单` 最下方出现 `Z63RT` 选项，说明加载成功。

相机里需要先写好 Loader。以后切换到社区主线时，更换卡上的 BOOT、运行时及配套插件即可。

## v0.1.5 更新要点

- **冷启动加速**：去除 `BOOT.BIN` 与 `Z6III-C201.PORT` 的固定盲等，改用 20 ms 轮询就绪检测。
- **未断电热恢复支持**：关机时自动还原菜单、字库与音频描述符及指令补丁；配合 [M6GA-Loader v0.1.4](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4)，支持关机后立刻开机重新加载。
- **长快门自定义快门声修复**：修复慢快门（≥ 1/50s 及 B 门）下后帘双响与提前截断自定义 WAV 的问题；全快门速度均只在快门按下时完整播放一次，切回原厂音色或关机时自动还原。

## 五个功能怎么用

### 换快门声

1. 把 WAV 文件放进启动卡的 `NikonRuntime/DATA/shutter_sound/`。
2. 重新加载后，在 `设定菜单` 的 `照相机声音` → `类型` 中选择。

对声音文件的要求：

- **数量**：最多追加 13 个，按小写文件名排序。
- **格式**：推荐 48 kHz、16 位 PCM、单声道的 WAV。
- **长度**：有效音频不超过 1.36 秒（65472 帧），文件不超过 256 KiB，超出部分会被截断。
- **文件名**：建议使用英文字母、数字、下划线和连字符，含扩展名最多 63 字节。

从 v0.1.3 起，Port 在插件启动时直接枚举这个文件夹。v0.1.2 发布包的旧 Port 仍依赖 `diridx.txt`。

### 更多网格线

- **照片模式**：在 `自定义设定菜单` 的 `d 拍摄/显示` → `d17 网格类型` 下，可以选择相机内置的全部网格，例如只给视频模式提供的 `2.35:1`，让你拍照也有电影感。
- **视频模式**：在 `自定义设定菜单` 的 `g 视频` → `g16 网格类型` 下全部解锁。

### 切换菜单语言

在 `设定菜单` 的 `语言（Language）` 下可以选择机内全部的语言选项。

### 竖拍方向

在 `Z63RT` 中可以配置竖拍方向信息的写入规则。

### 扫二维码

默认关闭，需要到 `Z63RT` 中开启。开启后进入照片取景，面对二维码，取景框左上角会显示扫描结果。

## 项目仓库

[Make-Z63-Great-Again/z63-runtime](https://github.com/Make-Z63-Great-Again/z63-runtime)
