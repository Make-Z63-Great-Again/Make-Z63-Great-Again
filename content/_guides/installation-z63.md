---
title: "尼康 Z6III 固件刷写教程"
plain_title: "尼康 Z6III 固件刷写教程"
plain: "包含原厂升级与 ZFlashKit 两种 Loader 刷写方式，以及怎样把 Fenestra 和插件装进存储卡。"
audience: "Z6III 用户"
order: 2
updated: 2026-12-31
---

> 推荐直接用[在线安装器]({{ '/installer/' | relative_url }})，写入启动器和制作存储卡都能在网页里完成。下面是手动步骤。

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

## 制作存储卡

> **确保完成上面安装教程其中一个，才能进行下面的步骤！**

1. 用读卡器把存储卡接上电脑，打开在线安装器的[制卡]({{ '/installer/#card' | relative_url }})页，装好 Fenestra。
2. 到[插件]({{ '/installer/#plugins' | relative_url }})页挑选需要的功能。
3. 把卡插回相机开机，`设定菜单` 最上面出现 `扩展功能`，说明加载成功。插件默认是关的，在这里打开。

想自己复制文件，看[手动安装]({{ '/installer/manual/' | relative_url }})。每个插件的用法见 [Fenestra 和插件怎样用]({{ '/m6ga/readme/' | relative_url }})。
