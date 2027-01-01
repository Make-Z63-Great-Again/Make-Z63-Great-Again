// 关于：适用范围、桌面版，以及致谢与许可。

import { M6Error } from '../../core/util.js';
import { apiOf, pageOf } from '../../core/release.js';
import { h } from '../dom.js';
import { Guide } from '../markdown.js';
import { Art, Body, Btn, Fact, Link, Mark, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { APP, TARGET, env, reason } from '../store.js';

const REPO = 'M6GA-Installer';
const SITE = 'https://github.com/Make-Z63-Great-Again/Make-Z63-Great-Again';

const ONLY_DESKTOP = [
  '保护格式化：清空存储卡，保留 FENESTRA 目录',
  '优化启动布局、深度整理：让开机读卡更快',
  '相机打开 USB 调试后，不拔卡就能管理插件、提取日志',
];

const CREDITS = [
  ['M6GA-Loader', '制作升级固件时用的启动器差分', 'CC BY-NC-SA 4.0', 'https://github.com/Make-Z63-Great-Again/M6GA-Loader'],
  ['Fenestra 与 M6GA-Plugins', '制卡、插件和主题页安装的内容。Required Notice: Fenestra (Copyright the Fenestra contributors). Not affiliated with or endorsed by Nikon or RED.', 'PolyForm Noncommercial 1.0.0', 'https://github.com/Make-Z63-Great-Again/M6GA-Fenestra'],
  ['上游项目与参考致谢', '致谢 WonderLantern/Fenestra、RdWing/z63patch、NLoader Developers、AnyZcam 等全部上游开发者与参考仓库；仅作参考/致谢，不并入不兼容的 AGPL/GPL 代码或资产。', '详见各仓 CREDITS.md', 'https://github.com/Make-Z63-Great-Again/M6GA-Plugins/blob/dev/CREDITS.md'],
  ['M6GA-Installer', '桌面版安装器，本页的功能与它对应（PR #10 草稿正接入远程 SVG 图标与 catalog 目录索引，尚未合入正式版）', '', 'https://github.com/Make-Z63-Great-Again/M6GA-Installer/pull/10'],
];

/** 桌面版的最新发布 `{tag, at, notes, url}`。 */
const desktop = signal(null);
const failure = signal('');
let asked = false;

/** 第一次打开这一页时，问一下桌面版的最新版本。 */
export async function enter() {
  if (asked) return;
  asked = true;
  await askDesktop();
}
async function askDesktop() {
  failure.set('');
  try {
    const [latest] = (await env.web.json(apiOf(REPO))).filter((r) => !r.draft && !r.prerelease);
    if (latest) desktop.set({ tag: latest.tag_name, at: latest.published_at, notes: latest.body ?? '', url: pageOf(REPO, latest.tag_name) });
  } catch (error) {
    if (!(error instanceof M6Error)) throw error;
    failure.set(error.code === 'http' || /404/.test(error.message) ? '桌面版还没有公开下载' : `没有查到桌面版的最新版本：${reason(error)}`);
  }
}

export const view = () => [
  h('section', { class: 'hero-card' }, h('div', { class: 'hero-art' }, Art('camera', 1.25)),
    h('div', { class: 'stack' }, h('h2', {}, APP), Note('为 Nikon Z6III 制作升级用的存储卡、安装插件。所有文件都在你的电脑上处理，不会上传'),
      h('div', { class: 'row' }, Link('反馈问题', `${SITE}/issues`, 'plain')))),
  Section({ title: '这个网页' },
    Fact('适用范围', null, Body(`${TARGET}，不支持其他机型和固件`)),
    Fact('读写存储卡', ...(env.support.card ? ['ok', Body('这个浏览器支持')] : ['bad', Body('不支持。请用电脑上的 Chrome 或 Edge')]))),
  Section({ title: '桌面版', side: desktop() && Link('下载桌面版', desktop().url, 'plain') },
    Body('支持 Windows 和搭载 Apple 芯片的 Mac，插上存储卡会自动识别。本页的功能它都有，另外还能做这些浏览器做不到的事：'),
    ONLY_DESKTOP.map((text) => h('div', { class: 'row line', key: text }, Mark(), Body(text))),
    desktop() && Note(`最新版本 ${desktop().tag}，${desktop().at?.slice(0, 10) ?? '时间未知'} 发布`),
    desktop()?.notes && h('details', { class: 'more' }, h('summary', {}, '发布说明'), Guide(desktop().notes)),
    failure() && h('div', { class: 'row' }, Note(failure()), Btn({ label: '再试一次', kind: 'link', onPress: () => void askDesktop() }))),
  Section({ title: '使用前请知道' },
    Body('本项目与尼康无关，不提供尼康固件。Nikon 与 Z6III 是其权利人的商标。'),
    Body('在相机上刷写可能使它无法启动，风险由使用者承担。'),
    Body('Loader、Fenestra 和插件都只允许非商业使用。')),
  Section({ title: '致谢与许可' },
    h('ul', { class: 'lines' }, CREDITS.map(([name, what, licence, url]) =>
      h('li', { key: name }, h('div', {}, h('strong', {}, name), Note(what), licence && Note(licence)), url && Link('打开网页', url)))),
    h('div', { class: 'row' }, Link('站内文件的来源与许可', new URL('../../../../packages/NOTICE.txt', import.meta.url).href))),
];
