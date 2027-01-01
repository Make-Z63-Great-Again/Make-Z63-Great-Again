// 选升级通道的胶囊选项卡，制卡页和刷写页共用。

import { h } from '../dom.js';
import { Tabs } from '../parts.js';
import { keep } from '../store.js';
import { channel } from '../upgrade.js';

const CHANNELS = [
  ['official', '机内官方升级通道', '我有 CFB 卡或者 SD 卡'],
  ['zplugin', '机内 zplugin 升级通道', '我有 CFB 卡（CFexpress 2.0 & PCIe 3.0）'],
];

export const Channels = () => Tabs({
  label: '升级通道', kind: 'channels', value: channel(), onPick: (id) => { channel.set(id); keep('channel', id); },
  items: CHANNELS.map(([id, name, need]) => [id, [name, h('small', {}, need)]]),
});
