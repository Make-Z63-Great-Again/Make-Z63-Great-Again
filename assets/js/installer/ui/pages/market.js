// 插件市场与插件详情。

import { fileName, bytes } from '../format.js';
import { runtimeReady } from '../card.js';
import { h } from '../dom.js';
import { catalog } from '../feeds.js';
import { Guide } from '../markdown.js';
import { Banner, Body, Btn, Code, Empty, Fact, Link, Note, PluginIcon, Section, Tag } from '../parts.js';
import {
  UPDATE, artOf, clashes, companions, groupOf, grouped, iconUrlOf, install, installing, nameOnCard, onCard, ready, sealed, SEALED, standing, toggle, uninstall, updateAll, updates, versionOnCard,
} from '../plugins.js';
import { signal } from '../signal.js';
import { busy, env, pluginDetail, status } from '../store.js';
import { Channel, Fetching, Freshness, Links, TestToggle, Version, nothing } from './releases.js';

const LABEL = { none: '安装', latest: '已安装', other: '更新' };

function Install(item) {
  const state = standing(item);
  return Btn({
    label: LABEL[state], kind: state === 'latest' ? 'plain' : 'primary', disabled: !ready() || state === 'latest' || busy(),
    busy: installing() === item.stem, onPress: () => void install(item), 'aria-label': `${LABEL[state]}「${item.name}」`,
  });
}

const Item = (item) =>
  h('li', { key: item.stem },
    PluginIcon(iconUrlOf(item.id) ?? iconUrlOf(item.stem), artOf(item.stem)),
    h('div', { class: 'item-text' },
      // 整行都能点开，读屏时仍然是一个按钮。
      h('button', { type: 'button', class: 'item-open', onClick: () => pluginDetail.set(item.stem) }, item.name),
      h('p', { class: 'item-by' }, Channel(item.stable), [item.version && `v${item.version}`, item.maintainers.join('、')].filter(Boolean).join('，')),
      Note(item.summary || '这个插件没有简介')),
    Install(item));

/** 选中的分类；换页后仍然保留。 */
const group = signal(null);

const Groups = (names, current) =>
  h('div', { class: 'chips', role: 'group', 'aria-label': '分类' },
    [null, ...names].map((name) =>
      h('button', { key: name ?? '', type: 'button', 'aria-pressed': String(name === current), onClick: () => group.set(name) }, name ?? '全部')));

/** 装之前需要知道的。 */
function before() {
  if (busy()) return null;
  if (!status()) {
    return env.support.card ? '可以先看看有哪些插件。安装前，请先选择存储卡' : '这个浏览器不能写存储卡，这里只能浏览。安装请用电脑上的 Chrome 或 Edge，或桌面版安装器';
  }
  if (sealed()) return SEALED;
  return runtimeReady() ? null : '卡上还缺 Core 与 Port，安装第一个插件时会一并装好';
}
const Before = () => before() && Note(before());

export function Market() {
  const listing = catalog.loading() ? null : catalog.listing();
  const release = listing?.release;
  const groups = grouped(release?.plugins ?? [], groupOf);
  const current = groups.some((g) => g.name === group()) ? group() : null;
  const reload = Btn({ label: '重新获取', disabled: catalog.loading() || busy(), onPress: () => void catalog.load() });
  return [
    Before(),
    Fetching(catalog, '插件'),
    catalog.failure() && h('div', { class: 'row', key: 'again' }, reload),
    listing && !release && Empty('no-plugins', nothing(listing.test, '插件'), listing.test && Btn({
      label: '查看测试版', kind: 'primary',
      onPress: () => {
        catalog.withTest.set(true);
        void catalog.load();
      },
    })),
    release && [
      updates().length > 0 && Banner({
        key: 'updates',
        text: `卡上有 ${updates().length} 个插件可以更新：${updates().map((u) => u.name).join('、')}`,
        action: UPDATE, onAction: () => void updateAll(),
      }),
      groups.length > 1 && Groups(groups.map((g) => g.name), current),
      release.warning && Note(release.warning),
      groups.filter((g) => !current || g.name === current).map((g) =>
        h('section', { class: 'shelf', key: g.name }, h('h3', {}, g.name), h('ul', { class: 'items' }, g.items.map(Item)))),
      Section({ title: '关于这次发布', side: reload }, Version(release), Freshness(listing), Links(release), TestToggle(catalog, Boolean(busy()))),
    ],
  ];
}

/** 把使用说明按二级标题分开；代码块里的 `##` 不算。 */
export function chapters(markdown) {
  const found = [{ title: '', body: '' }];
  let code = false;
  for (const line of markdown.split('\n')) {
    if (line.trimStart().startsWith('```')) code = !code;
    if (!code && line.startsWith('## ')) found.push({ title: line.slice(3).trim(), body: '' });
    // 一级标题就是插件的名称，页面上已经有了。
    else if (code || !line.startsWith('# ')) found.at(-1).body += `${line}\n`;
  }
  return found.map((c) => ({ ...c, body: c.body.trim() })).filter((c) => c.body);
}

const STATE = { enabled: ['已启用', 'ok'], disabled: ['已停用', 'plain'], conflict: ['文件冲突', 'bad'], packed: ['在启动包里', 'plain'] };
/** 卡上那一个的状态标签；相机菜单里关掉的另外注明。 */
export const StateTag = (m) => (m.state === 'enabled' && m.switched === false ? Tag('相机里已关', 'plain') : Tag(...STATE[m.state]));
export const versionText = (m) => {
  const v = versionOnCard(m);
  return v && `${v.text}${v.stable === false ? '（测试版）' : ''}`;
};
const Mine = (item, mine) => h('div', { class: 'inset row', key: 'mine' },
  StateTag(mine),
  Note(standing(item) === 'latest' ? '卡上就是这个版本' : `卡上的是另一个版本：${versionText(mine) ?? '版本未知'}`),
  h('span', { class: 'gap' }),
  !sealed() && mine.state !== 'conflict' && Btn({ label: mine.state === 'enabled' ? '停用' : '启用', disabled: busy(), onPress: () => void toggle(mine) }),
  !sealed() && Btn({ key: 'uninstall', label: '卸载', kind: 'quiet', disabled: busy(), onPress: () => void uninstall(mine) }));

export function Detail(item, release) {
  const mine = onCard(item.stem);
  // 怎么用排在最前面；作者已经写在标题下面了。
  const useful = ({ title }) => /使用|功能|用法/.test(title);
  const guide = chapters(item.guide);
  const intro = guide.find((c) => !c.title)?.body ?? item.summary;
  const named = guide.filter((c) => c.title && c.title !== '维护者');
  const ordered = [...named.filter(useful), ...named.filter((c) => !useful(c))];
  const others = clashes(item);
  return h('article', { class: 'stack detail', key: item.stem },
    h('header', { class: 'detail-head' },
      PluginIcon(iconUrlOf(item.id) ?? iconUrlOf(item.stem), artOf(item.stem), 1.6),
      h('div', {}, h('h2', {}, item.name), h('p', { class: 'item-by' }, Channel(item.stable), [`v${item.version || '未知'}`, groupOf(item), ...item.maintainers].join('，'))),
      Install(item)),
    Before(),
    others.length > 0 && Banner({
      key: 'clash', tone: 'warn', text: `它与已启用的 ${others.map((m) => nameOnCard(m.stem)).join('、')} 冲突，安装或启用时会自动停用对方`,
    }),
    intro && Guide(intro),
    mine && Mine(item, mine),
    companions(item, release).map((path) => Banner({
      key: path, tone: 'warn', action: '打开发布页', onAction: release.url,
      text: `它还要用到 ${fileName(path)}。请从发布页下载，放到卡上的 ${path.split('/').slice(0, -1).join('/')}`,
    })),
    ordered.map((c) => h('details', {
      class: 'more', key: `c-${c.title}`, onMount: (el) => { el.open = useful(c) || ordered.length === 1; },
    }, h('summary', {}, c.title), Guide(c.body))),
    !item.guide && Note('没有取到这个插件的使用说明'),
    Section({ title: '版本信息' },
      Version(item),
      item.minPortVersion && Fact('最低 Port 版本', null, Body(item.minPortVersion)),
      Fact('文件', null, Body(`${item.stem}.wlm，${bytes(item.bytes)}`), Code(item.sha256)),
      item.requires.length > 0 && Fact('依赖的服务', null, Body('由 Fenestra Port 提供，旧版 Port 可能没有'), item.requires.map(Code)),
      item.conflicts.length > 0 && Fact('不能同时启用', null, Code(item.conflicts.join('、'))),
      h('div', { class: 'row' }, Link('查看源码', item.page))));
}
