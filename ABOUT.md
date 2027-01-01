---
layout: about
title: 关于
heading: 关于 M6GA
nav_id: about
team: true
permalink: /about/
---

{{ site.title | escape }}（M6GA）是为尼康 Z6III 开发拍照和录像扩展功能的社区项目，与尼康官方无关。
{: .lead }

## 项目进展

在[功能进度]({{ '/progress/' | relative_url }})中查看每项功能的开发状态和测试记录。模拟器验证通过的功能仍需实机测试。

## 参与交流

可以在 [GitHub](https://github.com/Make-Z63-Great-Again) 查看项目仓库。{% if site.contact_qq_group and site.contact_qq_group_url %}也欢迎加入 [QQ 群 {{ site.contact_qq_group | escape }}]({{ site.contact_qq_group_url }})，分享使用体验和建议。{% endif %}

## 开源合规与致谢

本项目感谢并直接署名全部上游开发者与参考项目，包括 [WonderLantern/Fenestra](https://github.com/WonderLantern/Fenestra)、[RdWing/z63patch](https://github.com/RdWing/z63patch) 及 NLoader Developers 等社区项目。完整上游清单与许可证边界见[参考项目和许可证]({{ '/guides/reference-repositories/' | relative_url }})，以及 [`M6GA-Fenestra/CREDITS.md`](https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/blob/main/CREDITS.md)（PR #92/#93 已合入 `main`）和 [`M6GA-Plugins/CREDITS.md`](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/blob/dev/CREDITS.md)（PR #74/#75 已合入 `dev`）。
