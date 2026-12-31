// 卡侧恢复：Fenestra 启动标志 `B_236BBD.FLG`。
//
// Fenestra 激活时建立这个标志。频繁拔电池会让它残留，下次启动时插件被跳过。
// 清除前先备份到 `FENESTRA/BACKUP/M6GA/`，并且只碰 Z6III C2.01 自己的标志。

import { read, stat } from './card.js';
import * as txn from './txn.js';
import { BOOT_FLAG } from './txn.js';
import { bytesOf, fail, same, sha256hex } from './util.js';

const MAGIC = bytesOf('FXBOOT1');
/** 标志只有几十字节；明显过大的文件不是它。 */
const LIMIT = 64 * 1024;

export async function bootFlag(card) {
  const flag = {
    path: `FENESTRA/${BOOT_FLAG}`,
    present: false,
    bytes: 0,
    /** 文件修改时间，由相机时钟写入。 */
    modifiedMs: null,
    /** 内容以 `FXBOOT1` 开头。断电可能留下残缺的标志，此时为假但仍可清除。 */
    recognized: false,
    sha256: null,
  };
  const entry = await (await card.fenestra())?.find(BOOT_FLAG);
  if (!entry) return flag;
  if (entry.isDir) fail('bad-layout', `${BOOT_FLAG} 是文件夹，不是启动标志`);
  const { bytes, modifiedMs } = await stat(entry);
  Object.assign(flag, { present: true, bytes, modifiedMs });
  if (bytes <= LIMIT) {
    const data = await read(entry, LIMIT);
    flag.recognized = same(data.subarray(0, MAGIC.length), MAGIC);
    flag.sha256 = await sha256hex(data);
  }
  return flag;
}

/** 一键清除脏启动标志：备份、校验备份、删除、复查。 */
export async function clearBootFlag(card) {
  const flag = await bootFlag(card);
  if (!flag.present) fail('no-flag', '卡上没有启动标志，无需清除');
  if (!flag.sha256) fail('bad-flag', '这个文件大得不像启动标志，未作改动');
  const dir = await card.requireFenestra();
  const { receipt } = await txn.run(card, 'bootflag', async (t) => {
    await t.remove(dir, BOOT_FLAG);
    if ((await bootFlag(card)).present) fail('verify-failed', '删除后复查，标志仍然存在');
  });
  return receipt;
}
