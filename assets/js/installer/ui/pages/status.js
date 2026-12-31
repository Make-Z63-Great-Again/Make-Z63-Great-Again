// 状态：这张卡上有什么。有问题的那一行旁边就是处理它的按钮。

import { CLEAR, REBUILD, clearFlag, installedText, rebuild, refresh } from '../card.js';
import { h } from '../dom.js';
import { bytes, time } from '../format.js';
import { Body, Btn, ChooseCard, Empty, Fact, Heading, Note, Section } from '../parts.js';
import { SEALED, countText, sealed } from '../plugins.js';
import { busy, card, env, go, status } from '../store.js';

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
  Note('卡上还没有 Core 与 Port。安装插件时会一并装好，也可以现在就把卡做好'), h('div', { class: 'row' }, ToMake()));
const ToMake = () => Btn({ label: '去制卡', onPress: () => go('card') });

const REPAIR = ['missing', 'stale', 'corrupt'];

function CardFacts({ boot, plugins, flag, fenestra: { core, port, problem } }) {
  const whole = core && port && !problem;
  return [
    Fact('启动文件', boot.ready ? 'ok' : 'plain', Body(boot.ready ? 'SAPP 校验一致' : '没有 SAPP。只有机内 zplugin 升级通道用得到')),
    Fact('Core 与 Port', problem ? 'bad' : whole ? 'ok' : 'plain', Body(installedText()), !whole && ToMake()),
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

/** 还没有卡时，页面上只有这一件事可做。 */
const Start = () => env.support.card
  ? Empty('no-card', '用读卡器接上相机的存储卡，再选中它', ChooseCard())
  : Empty('no-card', '要查看卡上的内容，请用电脑上的 Chrome 或 Edge 打开本页。插件和主题在这里可以照常浏览',
    Btn({ label: '看看有哪些插件', onPress: () => go('plugins') }));

export const view = () => [
  Heading('状态', '这张卡上有什么。有问题的那一行旁边就是处理它的按钮'),
  Section({ title: card() ? `存储卡 ${card().name}` : '存储卡' }, status() ? CardFacts(status()) : busy() ? Note('正在读取…') : card() ? Unread() : Start()),
];
