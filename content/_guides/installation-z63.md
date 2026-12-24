---
title: "尼康 Z6III 固件刷写教程"
plain_title: "尼康 Z6III 固件刷写教程"
plain: "包含原厂升级与 ZFlashKit 两种 Loader 刷写方式，以及 Z63RT 稳定框架的装卡与功能使用说明。"
audience: "Z6III 用户"
order: 2
updated: 2026-12-21
---

> **注意！本页安装教程一和教程二二选一，选择其中一种即可。安装完本页教程后，才能继续下面的安装。**

## 尼康 Z63 社区固件测试版安装教程一

- **需要准备的东西**：电脑、相机（电池满电）、内存卡一张（CFB 或 SD）、读卡器。
- **固件要求**：确保相机目前是原厂 `2.01` 版本的固件。

1. 下载教程文件夹中名称为 `Z6_3_0201.bin` 的文件，使用尼康原厂固件升级方式（`Z6_3_0201.bin` 文件下载后放入内存卡根目录），在相机设置的固件版本界面升级。

## 尼康 Z63 社区固件测试版安装教程二

- **需要准备的东西**：电脑、相机（电池满电）、CFB 内存卡一张、读卡器、数据线（连接相机和电脑，确认好接口适配）。
- **固件要求**：确保相机目前是原厂 `2.01` 版本的固件。

1. 在电脑上下载并安装教程文件夹内的 `zflashkit-0.2.2` 安装包（macOS 和 Windows 用户各自选择适合自己电脑的版本）。

2. 安装完成之后打开软件，内存卡插读卡器连接电脑，选择界面上的 Z6III，然后点击下一步，选择读卡器或者内存卡的驱动器名称，软件会自动部署完成，拔掉内存卡插回相机。

   ![ZFlashKit 选择 Z6III]({{ '/assets/images/guides/installation-z63/01-select-camera.png' | relative_url }})

   ![ZFlashKit 选择 CFexpress Type B 驱动器并部署]({{ '/assets/images/guides/installation-z63/02-prepare-card.png' | relative_url }})

3. 在相机关机状态下，同时按 `AF-ON`、`ISO`、快门（全按），然后开机；看到相机指示灯在闪烁之后，用数据线连接相机和电脑，软件会自动识别并连接相机，点击继续。

   ![ZFlashKit 识别并连接 Z6III]({{ '/assets/images/guides/installation-z63/03-usb-connect.png' | relative_url }})

4. 选择界面中的“安装”并点击，然后选择界面中的“或使用这台电脑上的 .zplugin 文件”，选择 `z63-ultra-c201-loader.zplugin` 文件；勾选下方“相机已充好电，我会让相机保持连接并保持开机”，点击“开始安装”，完成后拔电池重新开机。

   ![ZFlashKit 信息页点击安装]({{ '/assets/images/guides/installation-z63/04-click-install.png' | relative_url }})

   ![ZFlashKit 点击浏览文件选择本地 .zplugin]({{ '/assets/images/guides/installation-z63/05-browse-zplugin.png' | relative_url }})

   ![ZFlashKit 勾选确认项并点击开始安装]({{ '/assets/images/guides/installation-z63/06-start-install.png' | relative_url }})

   ![ZFlashKit 提示插件已安装]({{ '/assets/images/guides/installation-z63/07-plugin-installed.png' | relative_url }})

## 社区版当前稳定框架的安装教程

> **确保完成上面安装教程其中一个，才能进行下面的教程！**

升级完成后，下载文件夹内的 `Z63RT-C2.01-card_file.zip` 文件并解压缩，之后会得到两个文件夹：`FENESTRA` 和 `NikonRuntime`。**将这两个文件夹放进存储卡根目录**，然后开机即可使用当前进度的新固件。

打开相机后，在 `我的菜单` 最下方有 `Z63RT` 选项，出现该选项说明加载成功。

1. **快门声**：将 WAV 文件保存至 `NikonRuntime/DATA/shutter_sound/` 下，然后在 `设定菜单 > 照相机声音 > 类型` 下选择自己存入的文件名即可。编译后默认提供一个“哈基米”音频。
2. **网格解锁**：
   - 照片模式：在 `自定义设定菜单 > d 拍摄/显示 > d17 网格类型` 下可以选择全部相机内置的网格，例如只给视频模式提供的 `2.35:1`，让你拍照也有电影感。
   - 视频模式：在 `自定义设定菜单 > g 视频 > g16 网格类型` 下全部解锁。
3. **语言切换**：在 `设定菜单 > 语言（Language）` 下可以选择机内全部的语言选项。
4. **竖拍方向**：在 `Z63RT` 中可以配置竖拍方向信息的写入规则。
5. **二维码扫描**：默认关闭，需要到 `Z63RT` 中开启；开启后进入照片取景后面对二维码，取景框左上角会显示扫描结果。
