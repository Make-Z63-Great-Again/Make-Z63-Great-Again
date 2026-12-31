// 关于：适用范围、修复版 SAPP 的说明、桌面版，以及致谢与许可。

import * as sapp from '../../core/sapp.js';
import { M6Error } from '../../core/util.js';
import { apiOf, pageOf } from '../../core/release.js';
import { h } from '../dom.js';
import { Guide } from '../markdown.js';
import { Art, Body, Btn, Code, Fact, Link, Mark, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { APP, TARGET, env, reason } from '../store.js';

const REPO = 'M6GA-Installer';
const SITE = 'https://github.com/Make-Z63-Great-Again/Make-Z63-Great-Again';

/** SAPP 去掉的只有一项比较，这些检查都还在。 */
const RETAINED = [
  'vendor：厂商字符串合法且等于 Nikon',
  'model：机型字符串合法且等于 Z6III',
  'model_compat_id：兼容编号必须是 Z6III 的 3',
  'SHA-256：档案与插件的正文、成员摘要',
  '容量：成员数、单元数与存储区边界',
];

const ONLY_DESKTOP = [
  '保护格式化：清空存储卡，保留 FENESTRA 目录',
  '优化启动布局、深度整理：让开机读卡更快',
  '相机打开 USB 调试后，不拔卡就能管理插件、提取日志',
];

const CREDITS = [
  ['ZFlashCore', '修复版 SAPP 是它的修改版，作者 AnyZcam', 'CC BY-NC-SA 4.0', 'https://github.com/AnyZcam/ZFlashCore'],
  ['ZFlashKit', '参考了通信协议、刷写流程和界面思路', 'CC BY-NC-SA 4.0', 'https://github.com/AnyZcam/ZFlashKit'],
  ['M6GA-Loader', '刷写页安装的启动器', 'CC BY-NC-SA 4.0', 'https://github.com/Make-Z63-Great-Again/M6GA-Loader'],
  ['Fenestra 与 M6GA-Plugins', '制卡、插件和主题页安装的内容。Required Notice: Fenestra (Copyright the Fenestra contributors). Not affiliated with or endorsed by Nikon or RED.', 'PolyForm Noncommercial 1.0.0', 'https://github.com/Make-Z63-Great-Again/M6GA-Fenestra'],
  ['M6GA-Installer', '桌面版安装器，本页的功能与它对应', '', null],
];

/** 桌面版的最新发布 `{tag, at, notes, url}`。 */
const desktop = signal(null);
const failure = signal('');
const verdict = signal(null);
let asked = false;

/** 第一次打开这一页时，核对站内的 SAPP，并问一下桌面版的最新版本。 */
export async function enter() {
  if (asked) return;
  asked = true;
  env.sapp().then(sapp.verify).then(() => verdict.set(['ok', '修复版 0.2.1，校验一致']), (e) => verdict.set(['bad', reason(e)]));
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

const yes = (ok, text) => [ok ? 'ok' : 'bad', Body(ok ? text : '不支持。请用电脑上的 Chrome 或 Edge')];

export const view = () => [
  h('section', { class: 'hero-card' }, Art('camera'),
    h('div', { class: 'stack' }, h('h2', {}, APP), Note('为 Nikon Z6III 制卡、安装插件、刷写。所有文件都在你的电脑上处理，不会上传'),
      h('div', { class: 'row' }, Link('反馈问题', `${SITE}/issues`, 'plain')))),
  Section({ title: '这个网页' },
    Fact('适用范围', null, Body(`${TARGET}，不支持其他机型和固件`)),
    Fact('读写存储卡', ...yes(env.support.card, '这个浏览器支持')),
    Fact('连接相机', ...yes(env.support.serial, '这个浏览器支持')),
    Fact('修复版 SAPP', verdict()?.[0] ?? 'plain', Body(verdict()?.[1] ?? '正在校验…'))),
  Section({ title: '桌面版', side: desktop() && Link('下载桌面版', desktop().url, 'plain') },
    Body('支持 Windows 和搭载 Apple 芯片的 Mac，插上存储卡会自动识别。本页的功能它都有，另外还能做这些浏览器做不到的事：'),
    ONLY_DESKTOP.map((text) => h('div', { class: 'row line', key: text }, Mark(), Body(text))),
    desktop() && Note(`最新版本 ${desktop().tag}，${desktop().at?.slice(0, 10) ?? '时间未知'} 发布`),
    desktop()?.notes && h('details', { class: 'more' }, h('summary', {}, '发布说明'), Guide(desktop().notes)),
    failure() && h('div', { class: 'row' }, Note(failure()), Btn({ label: '再试一次', kind: 'link', onPress: () => void askDesktop() }))),
  Section({ title: '修复版 SAPP' },
    Body('修复了 C2.01 机身上的「插件存储区不可用」。改动只有一条指令：不再要求存档记录的固件号与机型表相等。下列检查全部保留：'),
    RETAINED.map((text) => h('div', { class: 'row line', key: text }, Mark('ok'), Body(text))),
    Code(`SHA-256 ${sapp.FIXED_SHA256}`)),
  Section({ title: '使用前请知道' },
    Body('本项目与尼康无关，不提供尼康固件。Nikon 与 Z6III 是其权利人的商标。'),
    Body('在线安装器还没有在真实相机上验证过。刷写可能使相机无法启动，风险由使用者承担。'),
    Body('修复版 SAPP、Loader、Fenestra 和插件都只允许非商业使用。')),
  Section({ title: '致谢与许可' },
    h('ul', { class: 'lines' }, CREDITS.map(([name, what, licence, url]) =>
      h('li', { key: name }, h('div', {}, h('strong', {}, name), Note(what), licence && Note(licence)), url && Link('打开网页', url)))),
    h('div', { class: 'row' }, Link('站内文件的来源与许可', new URL('../../../../packages/NOTICE.txt', import.meta.url).href))),
];
