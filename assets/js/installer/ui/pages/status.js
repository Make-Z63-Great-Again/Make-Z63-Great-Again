// 状态：这张卡和相机现在怎么样，下一步该做什么。

import { MODEL } from '../../core/profile.js';
import { CLEAR, MAKE, REBUILD, chooseCard, clearFlag, installedText, makeCard, rebuild, refresh } from '../card.js';
import { h } from '../dom.js';
import { READ, camera, findCamera, idle, ports, unsupported } from '../flash.js';
import { bytes, time } from '../format.js';
import { Art, Body, Btn, Code, DESKTOP, Fact, NoCard, Note, Section } from '../parts.js';
import { SEALED, countText, sealed } from '../plugins.js';
import { busy, cameraBusy, card, env, openPlugins, status } from '../store.js';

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

const ARCHIVE = {
  unknown: '未知',
  empty: '没有插件存档',
  present: '有插件存档，可以卸载',
  degraded: '存档有损，仍可卸载',
  legacy: '旧格式存档',
  orphan: '存档与机身不对应',
};

export const CameraFacts = (c) => [
  Fact('机型', c.model === MODEL ? 'ok' : 'bad', Body(c.model)),
  Fact('固件', !c.info.firmware ? 'warn' : unsupported() ? 'bad' : 'ok',
    Body(!c.info.firmware ? '相机没有报告固件版本' : unsupported() ? `${c.info.firmware}，不受支持。只支持 Z6III C2.01` : c.info.firmware)),
  Fact('存储卡', c.info.cardReady ? 'ok' : 'bad', Body(c.info.cardReady ? '相机可以读写' : '相机读不到卡')),
  Fact('插件存档', null, Body(ARCHIVE[c.archive])),
  c.installed && Fact('已装插件', null, Body(`相机里已安装 ${c.installed}`)),
  Fact('SAPP 构建', null, Code(c.build)),
];

const MakeBtn = (kind) => Btn({ label: MAKE, kind, disabled: busy(), busy: busy() === MAKE, onPress: () => void makeCard() });

/** 卡上没有 FENESTRA 目录时，插件相关的内容都换成这一条。 */
export const NoFenestra = () => h('div', { class: 'stack' },
  Note('卡上还没有 Core 与 Port。安装插件时会一并装好，也可以现在就把卡做好'), h('div', { class: 'row' }, MakeBtn()));

/** 根据卡的状态给出下一步，一次只说一件事，最要紧的在前。 */
function next() {
  const make = [MAKE, makeCard];
  const now = status();
  if (!now) {
    if (busy()) return { title: '正在读取…', text: '' };
    if (card()) return { title: '没有读到这张卡', text: '请重新插好存储卡，再试一次', action: ['重试', refresh] };
    if (!env.support.card) {
      return { title: '这个浏览器不能写存储卡', text: '请用电脑上的 Chrome 或 Edge 打开本页，或者使用桌面版安装器。插件市场和主题可以照常浏览', action: [DESKTOP.action, DESKTOP.onAction] };
    }
    return { title: '选择一张存储卡', text: '用读卡器把相机的存储卡接到电脑，再在弹出的窗口里选中它', action: ['选择存储卡', chooseCard] };
  }
  if (now.flag.present) return { title: '启动标志没有清除', text: '相机启动时可能跳过插件', action: [CLEAR, clearFlag] };
  if (!now.plugins) {
    return { title: '这张卡还没有做好', text: '点一下就会写入修复版 SAPP、Core 与 Port。照片不受影响', action: make };
  }
  const { core, port, problem } = now.fenestra;
  if (!core || !port || problem) {
    const lacks = [!core && 'Core', !port && 'Port'].filter(Boolean).join(' 与 ');
    return { title: 'Core 与 Port 不完整', text: problem ?? `卡上缺少 ${lacks}，相机不会加载插件`, action: make };
  }
  if (['missing', 'stale', 'corrupt'].includes(now.plugins.package.state)) {
    return { title: '启动包需要重建', text: packageText(now.plugins)[1], action: [REBUILD, rebuild] };
  }
  if (sealed()) {
    return { title: '插件只能查看', text: `${countText(now.plugins.modules)}。${SEALED}`, action: ['去插件页', () => openPlugins('mine')] };
  }
  if (!now.boot.ready) {
    return { title: '这张卡不能启动 SAPP', text: '插件可以用。要读取或刷写相机，还需要写入启动文件', action: make };
  }
  return { title: '存储卡已就绪', text: '可以安装或管理插件', action: ['去插件页', () => openPlugins('market')] };
}

function Hero() {
  const { title, text, action } = next();
  return h('section', { class: 'hero-card' },
    Art('camera', 1.35),
    h('div', { class: 'stack' },
      h('h2', {}, title),
      text && Note(text),
      action && h('div', { class: 'row' }, Btn({ label: action[0], kind: 'primary', disabled: busy(), busy: busy() === action[0], onPress: () => void action[1]() }))));
}

function CardFacts({ boot, plugins, flag, fenestra }) {
  return [
    Fact('启动文件', boot.ready ? 'ok' : 'bad', Body(boot.ready ? '修复版 SAPP 0.2.1，校验一致' : '不是可用的启动卡')),
    Fact('Core 与 Port', fenestra.problem ? 'bad' : fenestra.core && fenestra.port ? 'ok' : 'plain', Body(installedText())),
    !plugins && Fact('插件', 'plain', Body('卡上没有 FENESTRA 目录')),
    plugins && [
      Fact('插件', null, Body(countText(plugins.modules))),
      Fact('启动包', packageText(plugins)[0], Body(packageText(plugins)[1])),
      Fact('GATE.CFG', plugins.gate ? 'ok' : 'plain', Body(plugins.gate ? `存在，${bytes(plugins.gate.bytes)}，安装器不会改动` : '卡上没有')),
    ],
    Fact('启动标志', flag.present ? 'warn' : 'ok',
      Body(flag.present ? `残留，写于 ${time(flag.modifiedMs)}，启动时插件可能被跳过` : '没有残留')),
  ];
}

const cameraNote = () => {
  if (!env.support.serial) return '这个浏览器不能连接相机，请用电脑版 Chrome 或 Edge';
  if (ports()?.length === 0) return '没有找到相机。请先用启动卡进入 SAPP，再用数据线连接电脑';
  if (ports()?.length > 1) return '找到多台相机，请在刷写页的第一步选择';
  return '相机运行 SAPP 并连接数据线后，可以读取机型、固件和存档。只读取，不写入';
};

export const view = () => [
  Hero(),
  Section({ title: '存储卡' }, status() ? CardFacts(status()) : busy() ? Note('正在读取…') : card() ? Note('没有读到这张卡') : NoCard()),
  Section({
    title: '相机',
    side: Btn({ label: READ, disabled: !env.support.serial || !idle(), busy: cameraBusy() === READ, onPress: () => void findCamera() }),
  }, camera() ? CameraFacts(camera()) : Note(cameraNote())),
];
