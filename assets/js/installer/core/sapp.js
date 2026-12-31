// 机内 zplugin 升级通道的启动文件 SAPP：校验与制卡。
//
// SAPP 装在卡的根目录，相机按住三键开机时从它启动，之后的操作都在相机上完成。

import { read, sameName, stat } from './card.js';
import * as txn from './txn.js';
import { SAPP_FILE } from './txn.js';
import { fail, sha256hex } from './util.js';

/** 站内的 SAPP（`assets/packages/sapp`）。换文件时 SHA-256 一起改。 */
export const BUNDLED = {
  file: 'SAPPM6GAPBC.bin',
  sha256: 'c5b989f31c0d66f68600347ffa30497c95a0a457976e7b8f9a13b8c945f2c2a0',
};
export const MISSING = '这个网页还没有附带新版 SAPP，请先用机内官方升级通道';
export const missing = () => (BUNDLED.sha256 ? null : MISSING);
/** 判断卡上的启动文件时最多读这么多，更大的不可能是 SAPP。 */
const FILE_CAP = 16 * 1024 * 1024;

/** 核对取来的文件。每次取用都重新校验，绝不写出未通过校验的数据。 */
export async function verify(image) {
  if (missing()) fail('sapp-missing', MISSING);
  if ((await sha256hex(image)) !== BUNDLED.sha256) fail('sapp-damaged', 'SAPP 校验失败，请刷新网页后重试');
  return image;
}

/** 返回 `{files, ready}`。`ready`：恰好一个启动文件，名为 `SAPPM6GAPBC.bin`，且与站内的一致。 */
export async function inspect(card) {
  const files = [];
  for (const entry of await card.root.list()) {
    if (entry.isDir || !txn.isBootFile(entry.name)) continue;
    const { bytes } = await stat(entry);
    const current = !missing() && bytes <= FILE_CAP && (await sha256hex(await read(entry, FILE_CAP))) === BUNDLED.sha256;
    files.push({ name: entry.name, bytes, current });
  }
  const [one] = files;
  return { files, ready: files.length === 1 && one.current && sameName(one.name, SAPP_FILE) };
}

/** 制卡：写入 `SAPPM6GAPBC.bin`。其他启动文件改名为 `PARK*.BIN`，不删除。 */
export async function makeCard(card, image) {
  await verify(image);
  const before = await inspect(card);
  if (before.ready) return { backup: null, changed: [] };
  const { receipt } = await txn.run(card, 'sapp', async (t) => {
    for (const file of before.files) {
      if (file.current && sameName(file.name, SAPP_FILE)) continue;
      await t.rename(card.root, file.name, await freeParkName(card));
    }
    await t.put(card.root, SAPP_FILE, image);
    if (!(await inspect(card)).ready) fail('verify-failed', '写入后复查未通过');
  });
  return receipt;
}

/** `PARK.BIN`、`PARK1.BIN`…… */
async function freeParkName(card) {
  const taken = (await card.root.list()).map((e) => e.name.toUpperCase());
  for (let n = 0; n < 1000; n += 1) {
    const name = `PARK${n || ''}.BIN`;
    if (!taken.includes(name)) return name;
  }
  return fail('exists', '卡上的 PARK*.BIN 过多，请先清理');
}
