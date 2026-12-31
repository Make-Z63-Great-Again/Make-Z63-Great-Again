// 恢复：清除启动标志、还原卡上的备份、去卸载 Loader。

import * as modules from '../../core/modules.js';
import { CLEAR, changeCard, clearFlag, ops } from '../card.js';
import { h } from '../dom.js';
import { idle, openUninstall } from '../flash.js';
import { bytes, time } from '../format.js';
import { Body, Btn, Empty, Fact, Heading, NoCard, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { busy, card, reason, say, status } from '../store.js';

const OPERATION = {
  bootflag: '清除启动标志',
  install: '安装插件',
  uninstall: '卸载插件',
  enable: '启用插件',
  disable: '停用插件',
  rebuild: '重建启动包',
  restore: '恢复备份',
  sapp: '制作启动卡',
  fenestra: '安装 Core 与 Port',
  theme: '安装主题',
  'theme-remove': '删除主题',
};

const backups = signal([]);
/** 列表属于哪一次读取。卡的状态每次重新读取后，备份列表也跟着更新。 */
let shown = null;
export function tick() {
  const now = status();
  if (now === shown) return;
  shown = now;
  if (!now) return backups.set([]);
  modules.backups(card()).then(
    (list) => { if (status() === now) backups.set(list); },
    (error) => { if (status() === now) say('bad', reason(error)); },
  );
}

const RESTORE = '恢复备份';
const restore = ({ id }) =>
  changeCard(RESTORE, async (now) => {
    const { warning } = await ops.restore(now, id);
    return warning ? `已恢复。${warning}` : '已恢复';
  });

function Flag({ flag }) {
  return [
    Fact('B_236BBD.FLG', flag.present ? 'warn' : 'ok',
      Body(flag.present ? `存在，写于 ${time(flag.modifiedMs)}，${bytes(flag.bytes)}` : '没有残留')),
    flag.present && Note(flag.recognized
      ? 'Fenestra 激活时建立这个标志。频繁拔电池会让它残留，之后启动时插件会被跳过'
      : '内容不完整，但仍然可以清除'),
    h('div', { class: 'row' },
      Btn({ label: CLEAR, kind: 'primary', disabled: !flag.present || busy(), busy: busy() === CLEAR, onPress: () => void clearFlag() })),
  ];
}

export const view = () => [
  Heading('恢复', '插件没有加载、相机启动不正常时，从这里处理'),
  Section({ title: '启动标志' }, status() ? Flag(status()) : NoCard()),
  Section({ title: '卡上备份' },
    backups().length
      ? h('ul', { class: 'lines' }, backups().map((b) =>
        h('li', { key: b.id },
          h('div', {}, h('strong', {}, OPERATION[b.operation] ?? b.operation), Note(time(b.createdMs)), Note(b.files.join('、'))),
          b.restorable ? Btn({ label: '恢复', disabled: busy(), onPress: () => void restore(b) }) : Note('仅供查看'))))
      : Empty('no-backups', '没有备份。每次改动卡之前都会自动备份')),
  Section({ title: '卸载 Loader', side: Btn({ label: '去卸载', disabled: !idle(), onPress: openUninstall }) },
    Body('用相机里的存档，把 Loader 改动过的地方恢复原样。与存储卡上的备份无关。')),
];
