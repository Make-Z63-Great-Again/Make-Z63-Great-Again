---
is_readme: true
title: Z63RT 当前稳定版本
---

Z63RT GitHub仓库：[Make-Z63-Great-Again/z63-runtime](https://github.com/Make-Z63-Great-Again/z63-runtime)

## 安装教程


解压 [Release](https://github.com/Make-Z63-Great-Again/z63-runtime/releases/tag/v0.1.4) 附件，将 `card_file/` 内的 `FENESTRA/` 和 `NikonRuntime/` 复制到 SD 或 CFB 卡根目录。切换到社区主线时，更换卡上的 BOOT、运行时及配套插件即可。

打开相机后，在 `我的菜单` 最下方有 `Z63RT` 选项，出现该选项说明加载成功。
1. 快门声
从 v0.1.3 起，Port 在插件启动时直接枚举启动卡的 `NikonRuntime/DATA/shutter_sound/`，按小写文件名排序，最多追加 13 个 WAV。建议使用英文字母、数字、下划线和连字符命名，文件名含扩展名最多 63 字节。推荐 48 kHz、16 位 PCM、单声道，有效音频不超过 1.36 秒（65472 帧），文件不超过 256 KiB；超出部分会被截断。重新加载后在 `设定菜单 照相机声音 类型` 中选择。v0.1.2 发布包的旧 Port 仍依赖 diridx.txt。
2. 网格解锁
照片模式：在 `自定义设定菜单 d 拍摄/显示 d17 网格类型` 下可以选择全部相机内置的网格，例如只给视频模式提供的 `2.35:1`，让你拍照也有电影感。
视频模式：在 `自定义设定菜单 g 视频 g16 网格类型` 下全部解锁
3. 语言切换
在 `设定菜单 语言（Language）` 下可以选择机内全部的语言选项。
4. 竖拍方向
在 `Z63RT` 中可以配置竖拍方向信息的写入规则。
5. 二维码扫描
默认关闭，需要到 `Z63RT` 中开启，开启后进入照片取景后面对二维码，取景框左上角会显示扫描结果。