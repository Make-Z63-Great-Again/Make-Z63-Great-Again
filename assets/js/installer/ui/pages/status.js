// 状态：这张卡上有什么。有问题的那一行旁边就是处理它的按钮。

import { CLEAR, REBUILD, chooseCard, clearFlag, forget, installedText, rebuild, refresh, remembered, resume, setFs } from '../card.js';
import { h } from '../dom.js';
import { bytes, time } from '../format.js';
import { Body, Btn, ChooseCard, Empty, Fact, Heading, Note, Section } from '../parts.js';
import { SEALED, countText, sealed } from '../plugins.js';
import { busy, card, env, go, openPlugins, status } from '../store.js';
import { tourFocus } from '../tour.js';

const PACKAGE = {
  empty: ['plain', '没有启用的插件，不需要启动包'],
  fresh: ['ok', '与已启用的插件一致'],
  missing: ['bad', '缺少 BOOTPKG.BIN，需要重建'],
  static: ['ok', '插件都在启动包里，增减时直接改包'],
  packed: ['warn', '插件只在启动包里，没有单独的 .wlm 文件'],
  newer: ['warn', '里面有安装器不认识的内容，只能查看'],
  stale: ['bad', '与当前插件不一致，需要重建'],
  corrupt: ['bad', 'BOOTPKG.BIN 已损坏，需要重建'],
};
export function packageText({ package: { state, reason }, packageVersion, packageModules, packageHasFont }) {
  if (['static', 'fresh'].includes(state) && packageVersion === 2) {
    return ['ok', `静态分级启动包 v2（含 ${packageModules ?? 0} 个模块${packageHasFont ? '，内嵌中文字体' : ''}），增减插件时直接改包`];
  }
  const [tone, text] = PACKAGE[state];
  return [tone, reason ? `${text}（${reason}）` : text];
}

/** 卡上没有 FENESTRA 目录时，插件相关的内容都换成这一条。 */
export const NoFenestra = () => h('div', { class: 'stack' },
  Note('卡上还没有 Core 与 Port。安装插件时会一并装好，也可以先到 Loader 页把卡做好'));

const REPAIR = ['missing', 'stale', 'corrupt'];

function CardFacts({ boot, plugins, flag, fenestra: { core, port, problem } }) {
  const whole = core && port && !problem;
  return [
    Fact('启动文件', boot.ready ? 'ok' : 'plain', Body(boot.ready ? 'SAPP 校验一致' : '没有 SAPP。只有机内 zplugin 升级通道用得到')),
    Fact('Core 与 Port', problem ? 'bad' : whole ? 'ok' : 'plain', Body(installedText())),
    !plugins && Fact('插件', 'plain', Body('卡上没有 FENESTRA 目录')),
    plugins && [
      Fact('插件', null, Body(countText(plugins.modules)), sealed() && Note(SEALED)),
      Fact('启动包', packageText(plugins)[0], Body(packageText(plugins)[1]),
        REPAIR.includes(plugins.package.state) && Btn({ label: REBUILD, disabled: busy(), busy: busy() === REBUILD, onPress: () => void rebuild() })),
      Fact('GATE.CFG', plugins.gate ? 'ok' : 'plain', Body(plugins.gate ? `存在，${bytes(plugins.gate.bytes)}，安装器不会改动` : '卡上没有')),
    ],
    Fact('启动标志', flag.present ? 'warn' : 'ok',
      Body(flag.present ? `残留，写于 ${time(flag.modifiedMs)}，启动时插件可能被跳过` : '没有残留'),
      flag.present && Btn({ label: CLEAR, disabled: busy(), busy: busy() === CLEAR, onPress: () => void clearFlag() })),
  ];
}

const Unread = () => h('div', { class: 'stack' },
  Note('没有读到这张卡。请重新插好存储卡，再试一次'), h('div', { class: 'row' }, Btn({ label: '重试', onPress: () => void refresh() })));

const NEXT = [
  ['我需要安装或者更新 Loader', 'Loader 只需要安装一次！如果 Loader 可用，则不需要再次安装！或者您可以更新到最新版 Loader！', 'loader', '跳转到 Loader 安装', () => go('loader')],
  ['我需要安装或更新框架', '框架（Core 与 Port）负责加载卡上的插件和主题。相机必须已经装有 Loader，才能进行这一步；还没有 Loader，请先安装 Loader。', 'plugins', '跳转到框架安装', () => openPlugins('mine')],
];

/** 卡加载以后，问一句接下来要做什么，并给出入口。 */
const Next = () => h('section', { class: 'part', key: 'next', 'aria-label': '下一步应该做什么？' },
  h('header', { class: 'part-head' }, h('h3', {}, '下一步应该做什么？')),
  h('ol', { class: 'next' }, NEXT.map(([title, text, where, button, open], i) =>
    h('li', { key: where },
      h('span', { class: 'step-dot', 'aria-hidden': 'true' }, String(i + 1)),
      h('div', { class: 'next-text' }, h('strong', {}, title), Note(text)),
      Btn({ label: button, kind: 'primary', onPress: open })))));

/** 选卡、换卡、刷新、改文件系统。原来在导航栏下面，现在就在这一页。 */
function CardControls() {
  const now = card();
  const wait = Boolean(busy());
  if (now) {
    return [
      h('p', { class: 'volume-name' }, now.name),
      Note(busy() ?? (status() ? now.fs === 'fat32' ? 'FAT32' : 'exFAT' : '没有读到')),
      h('div', { class: 'row' },
        Btn({ key: 'refresh', label: '刷新', disabled: wait, onPress: () => void refresh() }),
        Btn({ key: 'swap', label: '换一张', kind: 'quiet', disabled: wait, onPress: () => void chooseCard() }),
        Btn({ key: 'fs', label: now.fs === 'fat32' ? '改为 exFAT' : '改为 FAT32', kind: 'quiet', disabled: wait, onPress: () => void setFs(now.fs === 'fat32' ? 'exfat' : 'fat32') }),
        Btn({ key: 'drop', label: '移除', kind: 'quiet', disabled: wait, onPress: forget })),
    ];
  }
  if (!env.support.card) return Note('这个浏览器不能读写存储卡');
  return remembered()
    ? [
      Btn({ key: 'resume', label: `继续使用 ${remembered().handle.name || '上次的卡'}`, kind: 'primary', disabled: wait, onPress: () => void resume() }),
      ChooseCard('选别的卡', 'quiet'),
    ]
    : ChooseCard();
}

/** 还没有卡时，页面上只有这一件事可做。 */
const Start = () => env.support.card
  ? Empty('no-card', '用读卡器接上相机的存储卡，再选中它。加载以后才能用 Loader、日志和恢复', CardControls())
  : Empty('no-card', '要查看卡上的内容，请用电脑上的 Chrome 或 Edge 打开本页。插件和主题在这里可以照常浏览',
    Btn({ label: '看看有哪些插件', onPress: () => go('plugins') }));

export const view = () => [
  Heading('加载存储卡', '选中相机的存储卡，再看它上面有什么。有问题的那一行旁边就是处理它的按钮'),
  card()
    ? [
      Next(),
      h('div', { key: 'volume', class: tourFocus() === 'volume' ? 'ring' : null }, Section({ title: '存储卡', key: 'volume' }, CardControls())),
      Section({ title: '卡上的内容', key: 'facts' }, status() ? CardFacts(status()) : busy() ? Note('正在读取…') : Unread()),
    ]
    : Start(),
];
