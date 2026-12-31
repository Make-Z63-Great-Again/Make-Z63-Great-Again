// 主题：从主题仓库安装，以及管理卡上已有的。

import * as core from '../core/themes.js';
import { changeCard, ops } from './card.js';
import { themes } from './feeds.js';
import { installed, same } from './plugins.js';
import { signal } from './signal.js';
import { card, env, status } from './store.js';

/** 相机靠这个插件读取主题。 */
const PLUGIN = 'theme';

const loaded = signal(null);
/** 列表和这次读取绑定：换卡后，上一张卡晚到的结果不会显示在新卡下。 */
export const onCard = () => (status() && loaded()?.status === status() ? loaded().list : null);
export async function loadMine() {
  const now = status();
  if (!now) return loaded.set(null);
  const list = now.plugins ? await core.inventory(card()) : [];
  if (now === status()) loaded.set({ status: now, list });
}

const home = (theme) => `${theme.id}/${core.FILE}`;
const find = (theme) => onCard()?.find((m) => same(m.path, home(theme)));
/** 仓库里的主题和卡上的那一个相比：`none`、`latest` 或 `other`。 */
export function standing(theme) {
  const mine = find(theme);
  return !mine ? 'none' : same(mine.sha256, theme.sha256) ? 'latest' : 'other';
}
/** 卡上的主题在仓库里是哪个。 */
export const named = (mine) => themes.listing()?.release?.themes.find((t) => same(home(t), mine.path));
export const titleOf = (mine) => named(mine)?.name ?? (mine.name || mine.path);

/** 装之前或装之后还差什么 `{text, plugins}`；什么都不缺时为空。 */
export function missing() {
  if (!status()) return { text: env.support.card ? '可以先看看有哪些主题。安装前，请先选择存储卡' : '这个浏览器不能写存储卡，这里只能浏览。安装请用电脑上的 Chrome 或 Edge，或桌面版安装器', plugins: false };
  if (!status().plugins) return { text: '这张卡还没有制作过，请先到制卡页制卡', plugins: false };
  const plugin = installed().find((m) => same(m.stem, PLUGIN));
  if (plugin && plugin.state !== 'disabled') return null;
  return { text: `相机要靠插件「显示风格与中文字体」读取主题，${plugin ? '卡上的已停用，请先启用' : '卡上还没有装'}`, plugins: true };
}
export const ready = () => Boolean(status()?.plugins);

/** 正在安装哪一个。 */
export const installing = signal(null);
const putBack = ({ path, receipt }) => (c) => ops.restoreTheme(c, receipt.backup, path);

export async function install(theme) {
  installing.set(theme.id);
  await changeCard('安装主题', async (now) => {
    const old = find(theme);
    const change = await ops.addTheme(now, theme);
    const undo = !old ? [(c) => ops.removeTheme(c, change.path)] : change.receipt.backup ? [putBack(change)] : [];
    return { text: `${old ? '已更新' : '已安装'}主题「${theme.name}」。在相机的「设定菜单 › 显示风格」里选「${change.name || theme.id}」`, undo };
  });
  installing.set(null);
}

export const remove = (mine) =>
  changeCard('删除主题', async (now) => {
    const title = titleOf(mine);
    const change = await ops.removeTheme(now, mine.path);
    return { text: `已删除主题「${title}」`, undo: change.receipt.backup ? [putBack(change)] : [] };
  });
