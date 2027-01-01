// 插件：市场、卡上的插件和详情。

import * as zplugin from '../../core/zplugin.js';
import { REBUILD, newerRuntime, rebuild, refresh, runtimeReady } from '../card.js';
import { h } from '../dom.js';
import { catalog, runtime } from '../feeds.js';
import { bytes } from '../format.js';
import { Banner, Body, Btn, Code, Empty, Fact, Field, FileBtn, Heading, NoCard, Note, PluginIcon, Section, Tabs, Tag } from '../parts.js';
import {
  UPDATE, artOf, expected, groupOnCard, grouped, iconUrlOf, installPicked, installed, nameOnCard, named, openWlm, packaged, picked, ready, same, sealed, SEALED, toggle, uninstall, updateAll, updates,
} from '../plugins.js';
import { signal } from '../signal.js';
import { act, busy, card, openPlugins, pluginDetail, pluginTab, say, status } from '../store.js';
import { fail } from '../../core/util.js';
import { Detail, Market, StateTag, versionText } from './market.js';
import { RuntimePanel } from './runtime.js';
import { NoFenestra, packageText } from './status.js';

const offline = signal(null);
const runtimeAlert = signal(false);
let alerted = false;
const marketLocked = () => Boolean(status()) && (!runtimeReady() || Boolean(newerRuntime()));

function enforce() {
  if (!marketLocked()) {
    alerted = false;
    runtimeAlert.set(false);
    return;
  }
  if (pluginDetail()) pluginDetail.set(null);
  if (pluginTab() !== 'mine') {
    pluginTab.set('mine');
  }
    if (!alerted) {
        alerted = true;
        runtimeAlert.set(true);
    }
}

export const enter = () => {
  runtime.want();
  enforce();
};
export const tick = enforce;
const openZplugin = (file) =>
  act('检查文件', async () => {
    offline.set(null);
    if (file.size > zplugin.LIMIT) fail('bad-zplugin', '插件超过 128 MiB 上限');
    offline.set({ name: file.name, ...(await zplugin.parse(new Uint8Array(await file.arrayBuffer()))) });
  });

/** 从任何一页拖入。结果不一定在眼前，所以再说一句。 */
export async function dropWlm(file) {
  openPlugins('mine');
  if (await openWlm(file)) say('ok', `${file.name} 可以安装，点页面上方的「安装」`);
}
export async function dropZplugin(file) {
  openPlugins('mine');
  if (await openZplugin(file)) say('ok', `${file.name} 检查通过，详情在页面下方`);
}

/** 离开插件页后不留着没装的文件。 */
export function leave() {
  picked.set(null);
  offline.set(null);
  runtimeAlert.set(false);
  alerted = false;
}

const Picked = (file) => h('div', { class: 'inset stack', key: 'picked' },
  Fact(file.stem, null, Body(`${file.name}，${bytes(file.bytes)}`), Code(file.sha256)),
  Field({ label: '发布者公布的 SHA-256', hint: '可选，填写后会先核对再安装', value: expected(), onChange: expected.set }),
  h('div', { class: 'row' },
    Btn({ label: '安装', kind: 'primary', disabled: !ready() || busy(), busy: busy() === '安装插件', onPress: () => void installPicked() }),
    Btn({ label: '取消', disabled: busy(), onPress: () => picked.set(null) })));

function Module(m) {
  const item = named(m.stem);
  return h('li', { key: m.stem },
    PluginIcon(iconUrlOf(item?.id) ?? iconUrlOf(m.stem), artOf(m.stem), 0.72),
    h('div', { class: 'item-text' },
      h('div', { class: 'item-name' }, h('strong', {}, nameOnCard(m.stem)), StateTag(m), updates().some((u) => same(u.stem, m.stem)) && Tag('可更新', 'warn')),
      Note(m.state === 'conflict'
        ? '启用与停用的文件同时存在，请卸载后重装'
        : [versionText(m), packaged() || m.state === 'packed' ? m.stem : `${m.stem}.wlm`, bytes(m.bytes)].filter(Boolean).join('，'))),
    h('div', { class: 'row' },
      item && Btn({ key: 'detail', label: '详情', kind: 'quiet', onPress: () => pluginDetail.set(item.stem) }),
      !sealed() && m.state !== 'conflict' && Btn({ key: 'toggle', label: m.state === 'enabled' ? '停用' : '启用', disabled: busy(), onPress: () => void toggle(m) }),
      !sealed() && Btn({ key: 'uninstall', label: '卸载', kind: 'quiet', disabled: busy(), onPress: () => void uninstall(m) })));
}

const OnCard = ({ ignored, modules }) => [
  sealed() && Banner({ key: 'sealed', tone: 'warn', text: SEALED }),
  ignored.length > 0 && Banner({
    key: 'ignored', tone: 'warn', text: `卡上有 FENESTRA/PLUGINS，相机只读取其中的插件。FENESTRA 里的 ${ignored.join('、')} 不会加载`,
  }),
  grouped(modules, groupOnCard).map((g) =>
    h('section', { class: 'shelf', key: g.name }, h('h4', {}, g.name), h('ul', { class: 'items items-mine' }, g.items.map(Module)))),
  !modules.length && Empty('no-plugins', '卡上还没有插件。可以去市场挑选，或把 .wlm 拖进网页',
    Btn({ label: '去插件市场', kind: 'primary', onPress: () => pluginTab.set('market') })),
];

function Offline(z) {
  return [
    Fact(z.name, 'ok', Body(`适用于 ${z.firmware}，格式 v${z.version}`), Code(z.sha256)),
    z.members.map((m) => Fact(m.region, null, Body(`${m.records} 处改动，${bytes(m.changedBytes)}`))),
  ];
}

const Mine = () => [
  RuntimePanel(),
  Section({
    title: '插件', meta: status()?.plugins?.dir,
    side: [
      updates().length > 0 && Btn({ key: 'all', label: `${UPDATE}（${updates().length}）`, kind: 'primary', disabled: busy(), busy: busy() === UPDATE, onPress: () => void updateAll() }),
      FileBtn({ key: 'pick', label: '选择 .wlm…', accept: '.wlm', disabled: !ready() || busy(), onFile: openWlm }),
    ],
  },
  picked() && Picked(picked()),
  !status() ? NoCard() : !status().plugins ? NoFenestra() : OnCard(status().plugins)),
  Section({
    title: '启动包',
    side: !packaged() && !sealed() && Btn({ label: '重建', disabled: !status()?.plugins || busy(), busy: busy() === REBUILD, onPress: () => void rebuild() }),
  }, status()?.plugins
    ? Fact('BOOTPKG.BIN', packageText(status().plugins)[0], Body(packageText(status().plugins)[1]))
    : Note('每次改动插件都会同步重建 BOOTPKG.BIN')),
  Section({
    title: '.zplugin 检查',
    side: FileBtn({ label: '选择文件…', accept: '.zplugin', disabled: busy(), onFile: openZplugin }),
  }, offline() ? Offline(offline()) : Note('核对 .zplugin 的结构、机型和固件。可以直接拖进网页。这里只检查，不写入存储卡和相机')),
];

const RuntimeAlert = () => runtimeAlert() && h('dialog', {
  class: 'confirm', key: 'runtime-alert', 'aria-labelledby': 'runtime-alert-title',
  onMount: (el) => queueMicrotask(() => { if (el.isConnected && !el.open) el.showModal?.(); }),
  onCancel: (e) => { e.preventDefault(); runtimeAlert.set(false); },
},
h('h2', { id: 'runtime-alert-title' }, '当前框架非最新版，请更新！'),
Note('请先在「卡上的插件」顶部更新 Core 与 Port，再使用插件市场。'),
h('div', { class: 'row' },
  h('span', { class: 'gap' }),
  Btn({ key: 'ok', label: '知道了', kind: 'primary', onPress: () => runtimeAlert.set(false) })));

export function view() {
  // 「卡上的插件」要靠它们标出能更新的插件与框架。
  catalog.want();
  runtime.want();
  const locked = marketLocked();
  const tab = locked ? 'mine' : pluginTab();
  /** 列表重新获取后，详情里的插件可能已经不在了。 */
  const item = !locked && pluginDetail() && named(pluginDetail());
  if (item) {
    return [
      h('div', { class: 'row', key: 'back' }, Btn({ label: '返回', onPress: () => pluginDetail.set(null) })),
      Detail(item, catalog.listing().release),
    ];
  }
  const count = installed().length;
  return [
    Heading('插件'),
    h('div', { class: 'row', key: 'tabs' },
      Tabs({
        label: '插件', value: tab, onPick: pluginTab.set,
        items: [
          ['market', '插件市场', { disabled: locked, title: locked ? '当前框架非最新版，请先更新' : null }],
          ['mine', count ? `卡上的插件 ${count}` : '卡上的插件'],
        ],
      }),
      h('span', { class: 'gap' }),
      card() && Btn({ label: '重新读取卡', disabled: busy(), onPress: () => void refresh() })),
    h('div', { class: 'stack', key: tab }, tab === 'market' ? Market() : Mine()),
    RuntimeAlert(),
  ];
}
