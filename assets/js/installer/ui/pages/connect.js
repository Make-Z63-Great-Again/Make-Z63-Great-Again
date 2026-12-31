// 怎么让相机进入 SAPP：四个动作，各配一段动画，点哪个看哪个。

import { BOOT_CHORD, BOOT_SLOT } from '../../core/profile.js';
import { h } from '../dom.js';
import { Stage } from '../guide.js';
import { Banner, Body, Btn, DESKTOP, Mark, Note, Tabs } from '../parts.js';
import { signal } from '../signal.js';
import { env, go } from '../store.js';
import { CameraSearch } from './operation.js';

const MOVES = [
  ['insert', '插入启动卡', `先在电脑上推出存储卡再取下。相机关机，把启动卡插入 ${BOOT_SLOT} 卡槽，合上卡仓盖`],
  ['power', '按住三键开机', `同时按住 ${BOOT_CHORD}，不要松开，再把电源开关拨到 ON`],
  ['lamp', '等指示灯闪烁', '背面 i 键旁的指示灯先常亮，再一直闪绿光，就可以松手。相机屏幕不会有显示'],
  ['plug', '接上数据线', '用能传数据的 USB-C 线连接电脑，再点右下角的「读取相机」。连过一次以后，接好线就会自动识别'],
];
/** 灯没有闪时逐项检查。 */
const HINTS = [
  '关机后重新按住三个键再开机，快门要按到底',
  '卡已插到底，电池电量充足',
  '卡使用 MBR 分区表。安装器读不到分区表类型，需要自己检查',
];

const at = signal('insert');
const dark = signal(false);

export function Connect() {
  const [id, , text] = MOVES.find(([move]) => move === at());
  const hints = id === 'lamp' && dark();
  return h('div', { class: 'stack', key: 'connect' },
    !env.support.serial && Banner({ tone: 'warn', text: '这个浏览器不能连接相机。请用电脑上的 Chrome 或 Edge 打开本页，或者使用桌面版安装器', ...DESKTOP }),
    Tabs({ label: '进入 SAPP 的步骤', items: MOVES, value: id, onPick: at.set, numbered: true }),
    h('div', { class: 'move' }, Body(text),
      id === 'insert' && Btn({ key: 'make', label: '还没有启动卡？去制作', kind: 'link', onPress: () => go('card') }),
      id === 'lamp' && Btn({ key: 'dark', label: dark() ? '看动画' : '没有闪？', kind: 'link', onPress: () => dark.set(!dark()) })),
    hints
      ? h('div', { class: 'stage stage-hints', key: 'hints' }, h('strong', {}, '没有闪时，逐项检查'), HINTS.map((t) => h('div', { class: 'row line', key: t }, Mark(), Note(t))))
      : Stage(id),
    env.support.serial && CameraSearch());
}
