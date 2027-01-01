---
is_readme: true
title: Loader 当前稳定版本

# 首页和教程页会读取下面几行，发新版时请一起改
plain_title: "启动器 Loader"
plain: "写进相机的一小段启动程序，只需要写一次。之后想加功能，改存储卡上的文件就行，不用再刷相机。"
version: "v0.1.7"
release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.7"
---

M6GA-Loader 将最小启动器写入机身固件中，只需写入一次后，可以通过向存储卡中添加框架和插件来实现免刷机增加功能。

当前稳定版是 [v0.1.7](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.7)，配合 [Fenestra]({{ '/m6ga/readme/' | relative_url }}) 使用。v0.1.8 是测试版，稳定性还有问题；v0.1.9-beta.1 也是测试版。请先用 v0.1.7。v0.1.9-beta.1 只有 `.zplugin`，没有官方升级通道要用的差分。

## v0.1.7 更新要点（相对 v0.1.5）

- **USB 供电唤醒修复**：充电期间先收到 `APP_READY`、电源恢复后只收到取消关机事件时，Loader 也能正常启动；关机时清理旧事件，避免重复创建启动任务。
- **启动时机**：挂卡先到时只记录事件，等原厂 `APP_READY` 之后才读卡。
- **读取方式**：`BOOT.BIN` 每次最多直读 64 KiB，短读时最多中转 511 字节恢复对齐。
- **版本号透传**：可在「关于 Fenestra」和启动日志里看到 `v0.1.7`。

## 发布文件与校验（SHA-256）

Release 仅提供补丁文件，不包含完整官方固件或密钥。

| 文件 | SHA-256 |
|---|---|
| `z63-ultra-c201-loader.zplugin`（32169 B） | `51e061e94ec410514b989c40e768634d049d203fa39dd85da9a8c7a568f23f33` |
| `z63-c201.z63diff`（8250 B，在线安装器和手动合成都用它） | `aaef17fb1d1341ef9e67e6844184e3fdd068922d8ef54535f652ee2dc3171b8c` |
| `bootstrap.bin`（8080 B） | `ec35cb0a321d03bd34e598da9be13cfb97068c944ca9422788d3c2e57686db22` |
| `Z6_3_0201.bin`（原厂 C2.01 更新包） | `2369c01dcc194c1b9517e91ad2ee8bab8ff03cf52635473404ce8553b59ce131` |
| `restored/Z6_3_0201.bin`（差分合成后预期值） | `6ce6e3019eabac1a7f4173f0a52c91ddfcb36e329bfb4fd06d016718de1bc51a` |

用差分合成的升级包已在真机上升级成功。

## 安装教程

推荐用[在线安装器]({{ '/installer/#card' | relative_url }})制作存储卡，再在相机上更新。手动步骤见[手动安装]({{ '/installer/manual/' | relative_url }})。
