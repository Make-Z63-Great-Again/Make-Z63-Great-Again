// 机内 zplugin 升级通道要装的 Loader：取得官方的 `.zplugin`，放到卡的根目录。
//
// 安装由相机里的 SAPP 完成。它只列出根目录里的 `.zplugin`，所以不能放进文件夹。

import { read, sameName, stat } from './card.js';
import * as releases from './release.js';
import * as txn from './txn.js';
import { REPO } from './upgrade.js';
import { fail, sha256hex } from './util.js';
import { parse } from './zplugin.js';

export { REPO };
/** Loader 只有几十 KiB。更大的不会是它，不必读。 */
const FILE_CAP = 1024 * 1024;

const isZplugin = (name) => /^[^.].*\.zplugin$/i.test(name);
const nameOf = (tag) => `M6GA-Loader-${tag}.zplugin`;

/** 附件名每个版本不同，但只会有一个 `.zplugin`。没有就返回空。 */
export function assetOf(r) {
  const [one, more] = (r.assets ?? []).map((a) => a.name).filter(isZplugin);
  return more ? undefined : one;
}

/** Loader 只改 EG。改 LI 或同时改几处的插件不是 Loader。 */
export async function check(data) {
  const { members } = await parse(data);
  if (members.length !== 1 || members[0].region !== 'EG') fail('not-loader', '这个插件改动的不只是 EG，不是 Loader');
}

/** 最新的、附带 `.zplugin` 的稳定版 Loader。 */
export const load = (web, test) =>
  releases.newest(web, REPO, test, async (r) => {
    const data = await releases.download(web, REPO, r, assetOf(r));
    await check(data);
    return { tag: r.tag_name, stable: releases.isStable(r), url: releases.pageOf(REPO, r.tag_name), sha256: await sha256hex(data), data };
  }, (r) => Boolean(assetOf(r)));

/** 放到卡的根目录。以前放的其他版本删掉，免得在相机上选错；用户自己放的不动。 */
export async function install(card, loader) {
  const name = nameOf(loader.tag);
  const { receipt } = await txn.run(card, 'loader', (t) => t.put(card.root, name, loader.data));
  for (const entry of await card.root.list()) {
    // 随时可以再下载，不备份。删不掉也不影响使用，文件名里有版本。
    if (!entry.isDir && txn.isLoader(entry.name) && !sameName(entry.name, name)) await card.root.delete(entry.name).catch(() => {});
  }
  return receipt;
}

/** 根目录里 SAPP 能选到的 Loader：`[{name, sha256}]`。名字里没有 loader 的是别的插件。 */
export async function inspect(card) {
  const out = [];
  for (const entry of await card.root.list()) {
    if (entry.isDir || !isZplugin(entry.name) || !/loader/i.test(entry.name) || (await stat(entry)).bytes > FILE_CAP) continue;
    const data = await read(entry, FILE_CAP);
    if (await check(data).then(() => true, () => false)) out.push({ name: entry.name, sha256: await sha256hex(data) });
  }
  return out;
}
