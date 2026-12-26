---
title: "AI 主体识别模型切换框架"
plain_title: "更换主体识别模型"
plain_short: "人物、动物、鸟、车、飞机"
plain: "相机靠识别模型认出人物、动物、鸟、车和飞机。这个功能可以给这五类分别换上别的模型，也能一键换回原厂。"
plain_note: "换上别的模型以后认得准不准，还没有在真机上试过。"

module: ai_model_switch
current_id: ai_model_switch
kind: portable
category: "AI 识别与辅助"
status: in_development
evidence: emulator
menu: "自动对焦（基础模块）"
updated: 2026-12-25
summary: "支持人物、动物、鸟类、车辆、飞机 5 个识别模型槽位的安全校验切换与一键恢复原厂。"
---

## 功能说明

支持人物、动物、鸟类、车辆、飞机 5 个识别模型槽位的安全校验切换与一键恢复原厂。

## 菜单入口

- 路径：`自动对焦（基础模块）`
- 适用机型与固件：Nikon Z6III（`C2.01`）

## 验证边界与实测记录

r4f-integrity QEMU 15/15；5 槽位切换与恢复原厂已有宿主/模拟验证；外部模型加载与识别效果待实机验收。

## 更新记录

- **2026-12-20**：从 `data/status.json` 迁移为独立模块文档。
- **2026-12-25**：统一为开发中口径，补充项目类型与现有验证证据。
