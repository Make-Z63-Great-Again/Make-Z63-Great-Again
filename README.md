# Make-Z63-Great-Again 进度汇总仓库

网站：<https://m6ga.rany.ing>（GitHub Pages，Jekyll 3.10）

## 想改内容，改哪里

| 想改什么 | 改哪个文件 |
|---|---|
| 关于页面的标题和正文 | 根目录的 `ABOUT.md` |
| 一项功能的介绍、进度、测试记录 | `content/_plugins/`、`content/_fenestra/`、`content/_loader/` 里对应的 `.md` |
| 新增一项功能或教程 | 复制 `_templates/module.md` 或 `_templates/guide.md` 到对应文件夹，再填写 |
| Loader、Fenestra 的版本号和下载地址 | `content/_loader/README.md` 开头的 `version` 和 `release_url`、`content/_M6GA/README.md` 开头的 `beta_version` 和 `beta_release_url` |
| 首页“现在能装的功能” | `content/_M6GA/README.md` 开头的 `features`：用法写在 `use`，补充的要求写在 `more` |
| 给 Z63RT 老用户的迁移说明 | `z63rt.md` |
| 首页的 QQ 群号和加群链接 | `_config.yml` 的 `contact_qq_group` 和 `contact_qq_group_url` |
| M6GA 主线发布了稳定版 | 在 `content/_M6GA/README.md` 开头加上 `version` 和 `release_url`，再改一下 `plain`，“还没有稳定版”的提示会自动消失 |
| 在线安装器的页面和功能 | `installer.html`、`assets/js/installer/`、`assets/css/installer.css`；改完运行 `npm test` |
| 在线安装器里的 Loader、Fenestra、插件版本 | 运行 `node scripts/sync-releases.mjs`，从 GitHub 发布更新站内镜像，再改上面两处版本号；没改时 `npm test` 会报错 |
| 在线安装器的插图 | 运行 `node scripts/sync-installer-art.mjs <M6GA-Installer 目录>` |
| 手动安装说明 | `installer-manual.html` |
| 四种进度的叫法和解释 | `_data/status.yml` |
| 功能怎样分类 | `_data/topics.yml` |
| 插件研发条目的项目类型 | `_data/kinds.yml`、各插件文档的 `kind` |
| 现有验证证据的叫法和解释 | `_data/evidence.yml`、各插件文档的 `evidence` |

## 两层文字

- `plain_title`、`plain_short`、`plain`、`plain_note` 给没有固件知识的读者看。前两项显示在进度页，后两项显示在功能页开头。
- `title`、`summary` 和正文给开发者看，收在功能页的“技术细节”里，照原来的写法写就行。

没有写 `plain` 的文件也能正常显示，会自动用 `title` 和 `summary`。进度页只列 `content/_plugins/` 里的研发条目，不列 Loader 和框架；数量都是自动数出来的，不用手改。

## 插件研发条目的口径

- 插件开发期间使用 `status: in_development`。独立版正式发布后可使用 `status: standalone_released` 并填写 `version`，在 `plain_short` 标明版本。验证记录单独填写 `evidence`。
- `evidence` 单独记录现有证据类型：`hardware`、`emulator`、`host`、`prototype`、`source` 或 `none`。它只说明做过哪类验证，不表示当前版本已经通过。
- `kind` 区分项目所属：`portable`（可对应当前 `M6GA-Plugins` 清单）、`fenestra`（Fenestra 功能分支或 PR）、`research`（研究原型）和 `legacy`（旧路线或未进入当前清单）。
- `current_id` 只在当前 `M6GA-Plugins` 清单中存在明确的 portable 插件标识时填写。旧标识仍写在 `module`，两者不要混用。
- 开发中的插件不公开展示默认开关。稳定版发布前，默认值可能随版本改变；需要核对时以对应版本的 `plugin.json` 为准。

进度页按 `kind` 筛选，不再按验证进度筛选。功能分类仍由 `category` 和 `_data/topics.yml` 决定。

## 2027-01-01 公开状态与线上部署

- **M6GA-Plugins**：最新公测包为 [`v0.4.1-beta.1`](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/v0.4.1-beta.1)（`SHA256SUMS.txt` 已补齐 13 行逐文件校验）；固定目录索引 [`catalog` Release](https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases/tag/catalog)（`release-beta.json`）已上线；PR #74/#75/#76/#77/#78 已合入 `dev`（合规清理、直接署名、外置校验、31 个原创 SVG 图标与 `icon_path`/`icon_url` 规范）。
- **M6GA-Fenestra**：PR #92/#93 已合入 `main`（移除不兼容 `blacklevel` 服务、新增 `CREDITS.md` 与上游直接署名）。
- **M6GA-Installer**：[PR #10](https://github.com/Make-Z63-Great-Again/M6GA-Installer/pull/10)（草稿，未合入）正在接入远程 SVG 图标与 `catalog` 目录索引。
- **线上部署**：本仓库通过 GitHub Pages（`build_type: legacy`，源分支 `main` 根目录，绑定域名 `CNAME` = `m6ga.rany.ing`）自动构建发布，无自定义 Actions 部署脚本。合并到 `main` 后会自动触发 GitHub Pages 重建，无需手动覆盖服务器文件。
