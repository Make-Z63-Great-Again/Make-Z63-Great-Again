# Make-Z63-Great-Again 进度汇总仓库

网站：<https://m6ga.rany.ing>（GitHub Pages，Jekyll 3.10）

## 想改内容，改哪里

| 想改什么 | 改哪个文件 |
|---|---|
| 关于页面的标题和正文 | 根目录的 `ABOUT.md` |
| 一项功能的介绍、进度、测试记录 | `content/_plugins/`、`content/_fenestra/`、`content/_loader/` 里对应的 `.md` |
| 新增一项功能或教程 | 复制 `_templates/module.md` 或 `_templates/guide.md` 到对应文件夹，再填写 |
| Loader、Z63RT 的版本号和下载地址 | `content/_loader/README.md`、`content/_Z63RT/README.md` 开头的 `version` 和 `release_url` |
| 首页 Z63RT 卡片里的用法 | `content/_Z63RT/README.md` 开头每个功能的 `use`，补充的要求写在 `more` |
| 首页的 QQ 群号和加群链接 | `_config.yml` 的 `contact_qq_group` 和 `contact_qq_group_url` |
| M6GA 主线发布了稳定版 | 在 `content/_M6GA/README.md` 开头加上 `version` 和 `release_url`，再改一下 `plain`，“还没有稳定版”的提示会自动消失 |
| 四种进度的叫法和解释 | `_data/status.yml` |
| 功能怎样分类 | `_data/topics.yml` |

## 两层文字

- `plain_title`、`plain_short`、`plain`、`plain_note` 给没有固件知识的读者看。前两项显示在进度页，后两项显示在功能页开头。
- `title`、`summary` 和正文给开发者看，收在功能页的“技术细节”里，照原来的写法写就行。

没有写 `plain` 的文件也能正常显示，会自动用 `title` 和 `summary`。进度页只列 `content/_plugins/` 里的插件，不列 Loader 和框架；数量都是自动数出来的，不用手改。
