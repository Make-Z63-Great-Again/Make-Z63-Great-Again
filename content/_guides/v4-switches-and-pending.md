---
title: "V4 集成链开关清单与待修项"
plain_title: "开发版的开关清单和待修问题"
plain: "开发版里 31 个功能开关默认是开还是关，以及还没有修好的问题。"
audience: "开发者和测试者"
order: 4
updated: 2026-12-20
---

本页汇总 V4 集成链（`v4b` / `v4c` / `w1-lvfix-card`）的 31 项 `FEATURES.txt` 开关口径与当前未闭合待修项。

## V4 功能开关清单（31 项）

- **default-on（13 项）**：`h265_quality`、`ai_model_switch`、`nraw_tier`、`prores_ctrl`、`zh_font`、`raw_precapture`、`item51.nlog_nr`、`item51.log_type`、`item51.view_assist`、`desqueeze`、`debug_bridge`、`photo_tools`、`item51.custom_lut`
- **default-off（17 项）**：`battery_guard`、`cfgmenu`、`compose`、`false_color`、`gyro_gcsv`、`paired_hdr`、`photo_presets`、`r3d_ne`、`raw_quality`、`video_color_lut`、`wav_shutter`、`af_subject_overlay`、`pixel_shift_merge`、`black_level`、`thermal_stop`、`photo_enhance`、`card_write`
- **hidden（1 项）**：`nraw_opengate`

## 当前待修项

- **C3 RAW + Basic/Normal 变 RAW + Fine**（`open`）：C3 中选择 RAW + Basic 或 RAW + Normal 会变为 RAW + Fine，待修。
- **自定义 3D LUT 显示与兼容问题**（`open`）：v4 已落地 View Assist 4 选 1 与 LUT 选择上移 0x117；自定义 3D LUT 未列入本次 7 项真机确认，完整画面/文字与真机验收仍待完成。
- **2.39:1 / 65:24 路线 B 真裁切**（`fail_closed`）：路线 B 真裁切尚未完成；当前已 fail-closed 防卡死，不得视为已完成。
- **DevTools 完整读写卡闭环（FDBG job 仍 QUEUED）**（`blocked`）：真机两轮（v3c / loadfast）上 FDBG job（status/list/read-all/写回环）仍停在 QUEUED，疑似相机端 debug_bridge 未 attach / 无 BIND_POLL；完整读写卡闭环待 v4b/v4c 复测。
- **Bug D/E 扩展菜单安装与真机写入样片**（`open`）：宿主 228 项、Unicorn 18 场景与 QEMU 冷启通过，但扩展菜单安装未达成、真机写入与样片未验。
- **公开 fenestra-devtools 尚未同步 WinUSB 回退修复**（`open`）：公开仓仍停在 18f1521；WinUSB 自动回退修复（c2948c6）仍在本地分支，尚未同步公开仓。
