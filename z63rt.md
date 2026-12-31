---
layout: module
is_readme: true
title: 从 Z63RT 换到 Fenestra
nav_id: guides
permalink: /z63rt/readme/
plain: "Z63RT 是早期的过渡版本，已经停止推荐。它的功能大多已经做成 Fenestra 插件。"
---

## 怎样换

1. 把卡上的照片和视频备份到电脑。放过自己的快门声的话，把 `NikonRuntime/DATA/shutter_sound/` 里的 WAV 文件也复制出来。
2. 相机里的启动器低于 v0.1.5 时，先在[在线安装器]({{ '/installer/#flash' | relative_url }})里换成新版。
3. 用在线安装器的[制卡]({{ '/installer/#card' | relative_url }})页把 Fenestra 装到这张卡上，再到[插件]({{ '/installer/#plugins' | relative_url }})页挑选功能。
4. 删掉卡上的 `NikonRuntime` 文件夹，Fenestra 用不到它。快门声文件放进 `FENESTRA/SHUTTER_SOUND/`。
5. 开机，到“设定菜单 → 扩展功能”里打开需要的插件。

## 功能对照

| Z63RT 里的功能 | 现在的插件 |
|---|---|
| 换快门声 | 自定义快门声 |
| 更多网格线 | 更多参考线 |
| 切换菜单语言 | 切换菜单语言 |
| 竖拍方向 | 视频方向数据 |
| 扫二维码 | 还没有 |

各个插件的用法见 [Fenestra 和插件怎样用]({{ '/m6ga/readme/' | relative_url }})。旧版文件仍保留在 [z63-runtime 的发布页](https://github.com/Make-Z63-Great-Again/z63-runtime/releases)。
