// Loader 的相机步骤：卡做好以后，在相机上怎么操作。每一步在 Loader 页左边的步骤线上单独占一格。网页不连接相机。

import { BOOT_CHORD, BOOT_SLOT } from '../../core/profile.js';
import { h } from '../dom.js';
import { Stage } from '../guide.js';
import { Body, Btn } from '../parts.js';
import { signal } from '../signal.js';
import { status } from '../store.js';
import { channel } from '../upgrade.js';

/** 卡上的 Loader 叫什么，在相机上就选哪一个。 */
const file = () => status()?.loaders[0]?.name ?? 'M6GA-Loader.zplugin';

/** `[名称, 说明, 动画名、SAPP 的第几屏，或者用大字写的几个词]` */
const STEPS = {
  official: () => [
    ['装回存储卡', '先在电脑上推出存储卡再取下。相机关机，把卡装进卡槽，电池要充足', 'insert'],
    ['在相机上更新', '开机，在「设定菜单 › 固件版本」里选「更新」', ['设定菜单', '固件版本', '更新']],
    ['等它做完', '完成之前不要关机，不要取出存储卡。做完后按相机的提示关机再开机，就可以装插件了', ['不要关机', '不要取卡']],
  ],
  zplugin: () => [
    ['插入启动卡', `先在电脑上推出存储卡再取下。相机关机，把启动卡插入 ${BOOT_SLOT} 卡槽，合上卡仓盖`, 'insert'],
    ['按住三键开机', `确保电池电量大于50%！同时按住 ${BOOT_CHORD}，不要松开，再把电源开关拨到 ON`, 'power'],
    ['点「确定」', '相机屏幕上出现免费软件声明。看完以后，用手指点「确定」', 0],
    ['点「安装 loader」', '显示「非 2.01」时先不要装，要先把相机升级到 C2.01。想先留一份备份，点「导出NOR备份」', 1],
    ['选中 Loader', `选中 ${file()}，再点「安装 zplugin 插件」`, 2],
    ['点「开始刷写」', '从这时到完成，不要关机，不要取出存储卡', 3],
    ['安装完成', '显示「loader安装完成」后，点击确定，拔掉电池关机！再正常开机，就可以装插件了。以后换插件只改存储卡，不用再刷写', 4],
  ],
};
const HELP = [
  '关机后重新按住三个键再开机，快门要按到底',
  '卡已插到底，电池电量充足',
  '卡使用 MBR 分区表。安装器读不到分区表类型，需要自己检查',
  '列表里写着「根目录中没有匹配文件」时，回到第 1 步再点一次「一键制卡」',
];

/** 正在看「没有反应？」。 */
const stuck = signal(null);

/** 当前通道在相机上的每一步，Loader 页把它们逐条放进左边的步骤线。 */
export const cameraSteps = () => STEPS[channel()]().map(([title, text, scene]) => ({ title, text, scene }));

/** 一步的具体操作：说明、示意动画，以及「没有反应？」。 */
export function Camera({ title, text, scene }, { first, last }) {
  const help = stuck() === title && channel() === 'zplugin' && !first;
  return h('div', { class: 'camera', 'aria-live': 'polite' },
    Body(help ? '都没有问题还是进不去，就回到第 1 步重新制卡' : text),
    help
      ? h('ul', { class: 'stage walk-help', key: 'help' }, HELP.map((line) => h('li', { key: line }, line)))
      : Array.isArray(scene)
        ? h('div', { class: 'stage', key: 'words', 'aria-hidden': 'true' }, h('div', { class: 'words' }, scene.map((word) => h('b', { key: word }, word))))
        : Stage(scene, file()),
    channel() === 'zplugin' && !first && !last && h('div', { class: 'row' },
      Btn({ key: 'help', label: help ? '回到这一步' : '没有反应？', kind: 'quiet', onPress: () => stuck.set(help ? null : title) })));
}
