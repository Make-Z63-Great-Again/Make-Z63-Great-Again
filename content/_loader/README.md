---
is_readme: true
title: Loader 当前稳定版本

# 首页和教程页会读取下面几行，发新版时请一起改
plain_title: "启动器 Loader"
plain: "写进相机的一小段启动程序，只需要写一次。之后想加功能，改存储卡上的文件就行，不用再刷相机。"
version: "v0.1.5"
release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.5"
diff_version: "v0.1.4"
diff_release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4"
---

M6GA-Loader 将最小启动器写入机身固件中，只需写入一次后，可以通过向存储卡中添加框架和插件来实现免刷机增加功能。

Loader 当前稳定版本为 [v0.1.5](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.5)，推荐搭配 [Z63RT v0.1.5](https://github.com/Make-Z63-Great-Again/z63-runtime/releases/tag/v0.1.5) 或 [Fenestra v0.4.0-beta.1](https://github.com/Make-Z63-Great-Again/Make-Z63-Great-Again/releases/tag/v0.4.0-beta.1) 使用。

## v0.1.5 更新要点

- **Loader 版本号透传（向后兼容 ABI 3）**：复用 `FxCardPayloadBoot.reserved`（偏移 `100`）与 `loader_flags` bit 7（`0x80`）传递打包后的版本号 `0x00010500`（`v0.1.5`）；`M6GA-Fenestra v0.3.0-alpha.2+` 可在「关于 Fenestra」菜单及日志中显示 Loader 版本，旧版 Port 忽略该标志位即可正常工作。
- **真机实测通过**：已在 Nikon Z6III C2.01 真机验证通过。
- **其余逻辑与 `v0.1.4` 一致**：保留 `P_236BBD` 交接身份、双卡轮询挂载（`A:` 优先 `B:` 回退）、稳定启动时序与未断电热恢复支持。

## 发布文件与校验（SHA-256）

Release 仅提供补丁文件，不包含完整官方固件或密钥。`v0.1.5` 目前仅提供 ZFlashKit 刷入用的 `.zplugin`；需要通过原厂升级方式使用 `.z63diff` 的用户请下载 [v0.1.4](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4)（启动、双卡与热恢复行为完全一致，仅不含 Loader 版本号透传）。

| 文件 | SHA-256 |
|---|---|
| `z63-ultra-c201-loader.zplugin`（`v0.1.5`，32063 B） | `8f5e070bd0f12ee5d7ea84c091cfe9ceee511f6b0028c5120395472edc88ed61` |
| `bootstrap.bin`（`v0.1.5`，8168 B） | `0df2e2dc2d11e550068dc3611c55d17f1936cdb82928967e50de9412ba9fd70b` |
| `z63-c201.z63diff`（`v0.1.4`，8330 B，用于原厂升级方式） | `f3f0c5e77057a65427d1f4ba57158cf1e38ab2ae84ce9e6f32610aabe7c2b6c8` |
| `Z6_3_0201.bin`（`v0.1.4` 差分合成后预期值） | `9b1c423e55e84b3fe711c6e8616dd688e4d50b97ff9f5b2e8c4ae9baf9de974f` |
| `Z6_3_0201.bin`（原厂 C2.01 更新包） | `2369c01dcc194c1b9517e91ad2ee8bab8ff03cf52635473404ce8553b59ce131` |

## 安装教程

请先查看 [M6GA-Loader v0.1.5 发布说明](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.5) 或本站 [尼康 Z6III 固件刷写教程]({{ '/guides/installation-z63/' | relative_url }})。
