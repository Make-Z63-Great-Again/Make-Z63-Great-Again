---
title: "模块中文名"            # 技术名称，显示在功能页的“技术细节”里

# 【给普通读者看的文字】plain_title 和 plain_short 显示在进度页，plain 和 plain_note 显示在功能页开头。不写也能显示，会退回 title 和 summary。
# 写法：不用术语和代号；先说能帮拍摄者做什么，再说怎么用；不确定、没测过的不要写成已经能用。
plain_title: "一看就懂的功能名"
plain_short: "进度页名称下面的一句话，15 个字左右"
plain: "一两句话说清楚它能帮拍摄者做什么。"
plain_note: "还要提醒读者的事，例如哪部分没在真机上试过、有什么已知问题。没有就删掉这一行。"

module: module_id                # 旧代码或 FEATURES.txt 中的标识符；没有就删掉
current_id: current_plugin_id    # M6GA-Plugins 当前清单中的 portable 插件标识；没有就删掉

# 【项目类型】四选一：
# - portable  : 当前 M6GA-Plugins 清单中有对应 portable 插件
# - fenestra  : Fenestra 功能分支或 PR，尚未迁移为独立插件
# - research  : 研究原型，尚无独立 .wlm 实现
# - legacy    : 旧路线条目，未进入当前 M6GA-Plugins 清单
kind: legacy

category: "视频录制与编码"       # 功能域取值与归类规则见 _data/topics.yml

# 独立版正式发布后改为 standalone_released 并填写 version，在 plain_short 标明版本。验证进度写在 evidence 和正文。
status: in_development

# 【现有验证证据】只说明做过哪类验证，不代表当前版本已经通过：
# - hardware  : 有真机测试记录（可能通过，也可能记录了故障）
# - emulator  : 有 QEMU 或其他模拟环境记录
# - host      : 有宿主测试、契约测试、构建或源码记录
# - prototype : 有真机只读实验或电脑端研究原型
# - source    : 已有代码或补丁，但现有文档没有完整验证结果
# - none      : 尚无实现证据
evidence: none

menu: "相机菜单入口路径"
updated: 2026-12-25
summary: "一句话说明这个模块解决什么问题。"
---

## 功能说明

（写清功能目标、提供的选项与生效条件。）

## 菜单入口与使用约束

- **菜单入口**：
- **使用限制**：

## 验证边界与实测记录

- **已验证**：（明确区分宿主单测 / QEMU / 真机）
- **未覆盖边界**：

## 已知问题 / 待修项

- 暂无。

## 更新记录

- **2026-12-25**：首次创建文档。
