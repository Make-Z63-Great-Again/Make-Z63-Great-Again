---
is_readme: true
title: Loader 当前稳定版本

# 首页和教程页会读取下面几行，发新版时请一起改
plain_title: "启动器 Loader"
plain: "写进相机的一小段启动程序，只需要写一次。之后想加功能，改存储卡上的文件就行，不用再刷相机。"
version: "v0.1.4"
release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4"
---

M6GA-Loader 将最小启动器写入机身固件中，只需写入一次后，可以通过向存储卡中添加框架和插件来实现免刷机增加功能。

Loader 当前稳定版本为 [v0.1.4](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4)，推荐搭配 [Z63RT v0.1.5](https://github.com/Make-Z63-Great-Again/z63-runtime/releases/tag/v0.1.5) 使用。

## v0.1.4 更新要点

- **交接身份恢复 `P_236BBD`**：校验完整原厂 C2.01 EG 及末尾 CRC16 后，使用去掉末尾两字节的原厂正文计算摘要（与 v0.1.1 一致）；仅接受 `P_D78E4D` 的旧 Port 需重新构建。
- **稳定启动时序**：移除 `0x17a00000` EXS 槽位检测与 `100 ms` 激进快路径，收紧事件分发仅处理挂载完成（25）、应用就绪（20）、关机（8）与热恢复（16），避开 Issue #2 回退。
- **双卡轮询挂载**：保留 A 优先、B 回退，等待 `500 ms` 稳定期后在 `10 s` 内按 `250 ms` 轮询 A/B 槽。
- **未断电热恢复支持**：关机后立刻开机可重置控制页并重新加载；已搭配 `Z63RT v0.1.5` 在 Z6III C2.01 真机上验证通过。
- **ABI 3 与上游同步**：保留 ABI 3 与 `FX_BOOT_GATE_APP_READY` 同步。

## 发布文件与校验（SHA-256）

Release 仅提供 `.zplugin` 补丁与 `.z63diff` 原厂固件差分，不包含完整官方固件或密钥。完整固件可按上游 README 说明从原厂 `Z6_3_0201.bin` 本地合成。

| 文件 | SHA-256 |
|---|---|
| `z63-ultra-c201-loader.zplugin`（32024 B） | `179420b84e9dfae338c7da4a1161cd00e455f1e2e84c1d67184f25431c74c7e5` |
| `z63-c201.z63diff`（8330 B） | `f3f0c5e77057a65427d1f4ba57158cf1e38ab2ae84ce9e6f32610aabe7c2b6c8` |
| `Z6_3_0201.bin`（合成后预期值） | `9b1c423e55e84b3fe711c6e8616dd688e4d50b97ff9f5b2e8c4ae9baf9de974f` |
| `Z6_3_0201.bin`（原厂 C2.01 更新包） | `2369c01dcc194c1b9517e91ad2ee8bab8ff03cf52635473404ce8553b59ce131` |

## 安装教程

请先查看 [M6GA-Loader v0.1.4 发布说明](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.4) 或本站 [尼康 Z6III 固件刷写教程]({{ '/guides/installation-z63/' | relative_url }})。
