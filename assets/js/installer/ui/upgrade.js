// 官方升级通道：选原厂 C2.01 固件，合成带 Loader 的升级固件，写到存储卡。

import * as upgrades from '../core/upgrade.js';
import { fail } from '../core/util.js';
import { changeCard, ops, withRuntime } from './card.js';
import { upgrade } from './feeds.js';
import { signal } from './signal.js';
import { act, card, recall, status } from './store.js';

/** 选的升级通道：`official` 或 `zplugin`。制卡页和刷写页共用。 */
export const channel = signal(['official', 'zplugin'].includes(recall('channel')) ? recall('channel') : 'official');

/** 选好并核对过的原厂固件，浏览器给的 `File`。 */
export const stock = signal(null);

export const PICK = '核对原厂固件';
export const openStock = (file) =>
  act(PICK, async () => {
    stock.set(null);
    await upgrades.original(file, upgrade.listing()?.release);
    stock.set(file);
  });

/** 卡上已有的固件文件是哪一种，见 `core/upgrade.js`；还没查或没有时为空。 */
export const onCard = signal(null);

let shown = [];
/** 换卡、写完或取到差分以后重新查。要读完整个文件，所以只在官方通道里查。 */
export function inspectCard() {
  if (channel() !== 'official') return;
  const now = [status(), upgrade.listing()];
  if (now.every((x, i) => x === shown[i])) return;
  shown = now;
  if (!now[0]) return onCard.set(null);
  upgrades.inspect(card(), now[1]?.release).catch(() => null).then((found) => { if (shown === now) onCard.set(found); });
}

export const WRITE = '制作并写入存储卡';
export const makeUpgrade = () =>
  changeCard(WRITE, async (now) => {
    const from = stock() ?? fail('no-stock', '请先选择官方 C2.01 固件');
    const using = upgrade.listing()?.release ?? fail('no-diff', '还没有取得 Loader 的差分文件');
    await ops.makeUpgrade(now, from, using);
    return withRuntime(now, `升级固件已写入（Loader ${using.tag}）`);
  });
