// 刷写：卡做好以后，在相机上怎么操作。一次只显示一步，点「下一步」往下走。网页不连接相机。

import { BOOT_CHORD, BOOT_SLOT } from '../../core/profile.js';
import { cardReady, runtimeReady } from '../card.js';
import { h } from '../dom.js';
import { Stage } from '../guide.js';
import { Body, Btn, Heading, Note } from '../parts.js';
import { signal } from '../signal.js';
import { go, openPlugins, status } from '../store.js';
import { channel } from '../upgrade.js';
import { Channels } from './channels.js';

/** 卡上的 Loader 叫什么，在相机上就选哪一个。 */
const file = () => status()?.loaders[0]?.name ?? 'M6GA-Loader.zplugin';

/** `[名称, 说明, 动画名、SAPP 的第几屏，或者用大字写的几个词]` */
const STEPS = {
  official: () => [
    ['装回存储卡', '先在电脑上推出存储卡再取下。相机关机，把卡装进卡槽，电池要充足', 'insert'],
    ['在相机上更新', '开机，在「设定菜单 › 固件版本」里选「更新」。版本号仍是 C2.01，相机可能拒绝同版本升级', ['设定菜单', '固件版本', '更新']],
    ['等它做完', '完成之前不要关机，不要取出存储卡。做完后按相机的提示关机再开机，就可以装插件了', ['不要关机', '不要取卡']],
  ],
  zplugin: () => [
    ['插入启动卡', `先在电脑上推出存储卡再取下。相机关机，把启动卡插入 ${BOOT_SLOT} 卡槽，合上卡仓盖`, 'insert'],
    ['按住三键开机', `同时按住 ${BOOT_CHORD}，不要松开，再把电源开关拨到 ON`, 'power'],
    ['点「确定」', '相机屏幕上出现免费软件声明。看完以后，用手指点「确定」', 0],
    ['点「安装 loader」', '显示「非 2.01」时先不要装，要先把相机升级到 C2.01。想先留一份备份，点「导出NOR备份」', 1],
    ['选中 Loader', `选中 ${file()}，再点「安装 zplugin 插件」`, 2],
    ['点「开始刷写」', '从这时到完成，不要关机，不要取出存储卡', 3],
    ['安装完成', '显示「loader安装完成」后关机，再正常开机，就可以装插件了。以后换插件只改存储卡，不用再刷写', 4],
  ],
};
const HELP = [
  '关机后重新按住三个键再开机，快门要按到底',
  '卡已插到底，电池电量充足',
  '卡使用 MBR 分区表。安装器读不到分区表类型，需要自己检查',
  '列表里写着「根目录中没有匹配文件」时，回到制卡页再点一次「一键制卡」',
];

/** 两个通道各自记住走到了哪一步。 */
export const places = { official: signal(0), zplugin: signal(0) };
/** 正在看「没有反应？」。 */
const stuck = signal(false);
/** 最近一次往哪边走，决定新的一步从哪边进来。 */
let way = 0;

function move(step) {
  way = step;
  stuck.set(false);
  const place = places[channel()];
  place.set(place() + step);
}

function Walk() {
  const id = channel();
  const steps = STEPS[id]();
  const at = places[id]();
  const last = at === steps.length - 1;
  const [title, text, scene] = steps[at];
  const enter = (el) => {
    if (way && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.animate({ opacity: [0, 1], translate: [`${way * 32}px 0`, '0 0'] }, { duration: 260, easing: 'cubic-bezier(.2,0,0,1)' });
    }
  };
  return h('section', { class: 'walk', key: id, 'aria-label': '操作步骤' },
    h('div', { class: 'walk-at' }, h('span', {}, `第 ${at + 1} 步，共 ${steps.length} 步`),
      h('span', { class: 'dots', 'aria-hidden': 'true' }, steps.map((_, i) => h('i', { key: i, class: i === at ? 'on' : i < at ? 'past' : '' })))),
    h('div', { class: 'walk-step', key: `step-${at}`, onMount: enter, 'aria-live': 'polite' },
      h('div', { class: 'walk-text' }, h('h2', {}, stuck() ? '没有反应？逐项检查' : title),
        Body(stuck() ? '都没有问题还是进不去，就回到制卡页重新制卡' : text)),
      stuck()
        ? h('ul', { class: 'stage walk-help', key: 'help' }, HELP.map((line) => h('li', { key: line }, line)))
        : Array.isArray(scene)
          ? h('div', { class: 'stage', key: 'words', 'aria-hidden': 'true' }, h('div', { class: 'words' }, scene.map((word) => h('b', { key: word }, word))))
          : Stage(scene, file())),
    h('div', { class: 'row walk-go' },
      at > 0 && Btn({ key: 'back', label: '上一步', onPress: () => move(-1) }),
      h('span', { class: 'gap' }),
      id === 'zplugin' && at > 0 && !last && Btn({ key: 'help', label: stuck() ? '回到这一步' : '没有反应？', kind: 'quiet', onPress: () => stuck.set(!stuck()) }),
      last
        ? Btn({ key: 'done', label: '去装插件', kind: 'primary', onPress: () => openPlugins('market') })
        : Btn({ key: 'next', label: '下一步', kind: 'primary', onPress: () => move(1) })));
}

export function view() {
  // 官方通道写的是固件文件，状态里看不出来，所以只看 Core 与 Port。
  const lacking = status() && !(channel() === 'zplugin' ? cardReady() : runtimeReady());
  return [
    Heading('刷写', '给相机装上 Loader。全部在相机上完成，不用连接电脑'),
    h('div', { key: 'channels' }, Channels()),
    lacking && h('div', { class: 'inset row spread', key: 'lacking' }, Note('选中的这张卡还没有做好'), Btn({ label: '去制卡', onPress: () => go('card') })),
    Walk(),
  ];
}
