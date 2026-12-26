---
title: "自定义 3D LUT 与远期工作流探索"
plain_title: "载入自己的调色文件（3D LUT）"
plain_short: "拍的时候就看到调色效果"
plain: "把自己的调色文件（.cube）放进相机，拍的时候就能看到调色后的效果，也可以直接录成调好色的视频。"
plain_note: "自动标记横竖方向、去雾、胶片颗粒和无线时间码同步，目前都只是远期想法。"
kind: legacy
category: "色彩与监看"
status: in_development
evidence: source
menu: "视频记录 > LUT 监看/直出"
updated: 2026-12-25
summary: "当前推进自定义 .cube 3D LUT 监看/直出；录像自动横竖屏方向标记、DSP 去雾与胶片颗粒、BLE 无线时间码同步等仍属远期规划。"
---

## 功能说明

当前推进自定义 .cube 3D LUT 监看/直出；录像自动横竖屏方向标记、DSP 去雾与胶片颗粒、BLE 无线时间码同步等仍属远期规划。

## 菜单入口

- 路径：`视频记录 > LUT 监看/直出`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；自定义 3D LUT（item51.custom_lut 在 v4c 为 default-on）未列入本次 7 项真机确认，完整画面/文字与真机验收仍待完成；旧 8 槽分支需在 R5 4 槽方案上收敛；DSP、BLE 等未立项。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
