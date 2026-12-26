---
title: "照片工具增强（SDR HEIF / 裁切画幅 / RAW 不裁切）"
plain_title: "更多照片格式和画幅"
plain_short: "HEIF、4:3、2.39:1、65:24"
plain: "可以输出 10-bit HEIF 照片（颜色过渡比普通 JPEG 更细），增加 4:3、2.39:1、65:24 三种画幅，裁切时还能选择保留完整的 RAW。"
plain_note: "已有真机记录显示 HEIF 照片仍会存成 JPEG，原因尚未定位；2.39:1 和 65:24 的真正裁切也还没有完成。"
current_id: photo_tools
kind: portable
category: "照片与连拍"
status: in_development
evidence: hardware
menu: "照片拍摄 > 色调模式 / 图像区域"
updated: 2026-12-25
summary: "提供 SDR 10-bit HEIF 输出、4:3 / 2.39:1 / 65:24 照片画幅裁切，以及保留全幅数据的 RAW 不裁切开关。"
---

## 功能说明

提供 SDR 10-bit HEIF 输出、4:3 / 2.39:1 / 65:24 照片画幅裁切，以及保留全幅数据的 RAW 不裁切开关。

## 菜单入口

- 路径：`照片拍摄 > 色调模式 / 图像区域`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

旧记录显示 HEIF、拼合与照片工具源码及宿主切片通过，但 QEMU、编码链与照片页未完成验收；2.39:1/65:24 路线 B 真裁切尚未完成，当前已 fail-closed 防卡死。M6GA-Plugins 主分支的 2026-12-24 已知问题另记录到：真机选择 HEIF 后照片仍输出 JPEG，原因未知。端口测试记录与当前 portable `photo_tools` 的真机失败都需要保留，不能据此认定 HEIF 可用。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
