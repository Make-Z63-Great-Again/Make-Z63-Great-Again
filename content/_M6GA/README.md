---
is_readme: true
title: M6GA 当前版本

# 正式稳定版发布后再填写 version 和 release_url；公测版使用 beta_* 字段
plain_title: "M6GA 主线（Fenestra）"
plain: "M6GA 主线尚未发布正式稳定版；目前提供公测版 Fenestra v0.4.0-beta.1（兼容 M6GA-Loader v0.1.4+，推荐 v0.1.5，含 4 个已验证便携插件），可在在线安装器中体验。"
beta_version: "v0.4.0-beta.1"
beta_release_url: "https://github.com/Make-Z63-Great-Again/Make-Z63-Great-Again/releases/tag/v0.4.0-beta.1"
beta_fenestra_url: "https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/releases/tag/v0.4.0-beta.1"
beta_plugins_url: "https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/v0.4.0-beta.1"
beta_card_zip: "/assets/packages/fenestra/M6GA-Z6III-C201-v0.4.0-beta.1.zip"
beta_card_zip_sha256: "17b1e9a719e12281fd441f72c6cd7ffdc0a3934b3f1134037c4aff7abe74a66c"
beta_boot_bin_sha256: "be84000bc55d507a762a07000772112cfb129362f7e537f3154c7125c377092e"
beta_port_sha256: "8c430e6db8a9cfed9d0c5a6a8c9a6e60f4b38e79e0739499bf122964c5ec0f1c"
beta_plugins:
  grid_unlock.wlm: "81cd0f27fa512d50a0978dbaa11998951633a14d01cc81d2ec5700f960239850"
  lang_switch.wlm: "82136cecf3bbf95df1a1f0c1aaa3ea64231911f7b031abec789030b9b40404c2"
  shutter.wlm: "375ba6e6fe5a7b53f4c0e5248db12c5ef1b6e1ebd6c24b0caeb279f3251c58bb"
  vorient.wlm: "6d624e8f3f0a4288ef78ac85e34c5117e551256973d2cd302a0617e52f100cd7"
---

M6GA 为项目主线（共享框架 `M6GA-Fenestra` 与便携插件 `M6GA-Plugins`），目前暂未发布正式稳定版。

## 当前公测版：v0.4.0-beta.1（Z6III C2.01）

- 整合包：[Make-Z63-Great-Again v0.4.0-beta.1](https://github.com/Make-Z63-Great-Again/Make-Z63-Great-Again/releases/tag/v0.4.0-beta.1)
- 核心与端口：[M6GA-Fenestra v0.4.0-beta.1](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/releases/tag/v0.4.0-beta.1)
- 便携插件：[M6GA-Plugins v0.4.0-beta.1](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/v0.4.0-beta.1)（`lang_switch`、`grid_unlock`、`shutter`、`vorient`）
- 兼容启动器：[M6GA-Loader v0.1.5](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.5)（兼容 `v0.1.4+`）

可直接前往 [在线安装器]({{ '/installer/' | relative_url }}) 制卡、刷写启动器和安装插件，不用自己下载这些文件。插件默认关闭，开机后需在相机「设定菜单 → 扩展功能」中启用。

## 注意事项

- 安全格式化（Safe Format）尚未在真机实测，格式化前请先备份存储卡。
- `qr_scan`（二维码识别）尚未迁移为 `.wlm` 插件，如需使用请暂选 Z63RT v0.1.5。
