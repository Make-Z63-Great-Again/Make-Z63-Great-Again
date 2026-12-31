// 修复版 SAPP（`SAPPLED.BIN`）的校验与制卡。文件由 ZFlashCore 自行编译，不含尼康固件。

import { read, sameName, stat } from './card.js';
import * as txn from './txn.js';
import { SAPPLED } from './txn.js';
import { fail, sha256hex, u32 } from './util.js';

export const FIXED_SHA256 = '41ada8f16a25ced618b5d84d58d1619652b60ee4d21a4869e2e6a273edae81ee';
export const ORIGINAL_SHA256 = '8b19983aad268c8cf5866fde3056b369dfc82f211791e5685d2365ad8adb3af2';
export const BYTES = 293548;
/** 修复点：`cmp w1,w0` 之后的 `b.ne`（拒绝分支）改为 `nop`。 */
export const FIX_OFFSET = 0x2b0b0;
export const FIX_BEFORE = 0x54fffa81;
export const FIX_AFTER = 0xd503201f;
/** 载荷文件上限（ZFlashCore 的镜像窗口）。 */
const FILE_CAP = 0x50000;

/** `fixed` 修复版 0.2.1；`original` 未修复的原版；`unknown` 其他文件，不作判断，也不会使用。 */
const verdictOf = (sha) => ({ [FIXED_SHA256]: 'fixed', [ORIGINAL_SHA256]: 'original' })[sha] ?? 'unknown';

/** 核对站内的修复版。每次取用都重新校验，绝不写出未通过校验的数据。 */
export async function verify(image) {
  if (
    image.length !== BYTES ||
    u32(image, FIX_OFFSET) !== FIX_AFTER ||
    (await sha256hex(image)) !== FIXED_SHA256
  ) {
    fail('sapp-damaged', 'SAPP 校验失败，请刷新网页后重试');
  }
  return image;
}

/** 返回 `{files, ready}`。`ready`：恰好一个启动文件，名为 `SAPPLED.BIN`，且是修复版。 */
export async function inspect(card) {
  const files = [];
  for (const entry of await card.root.list()) {
    if (entry.isDir || !txn.isBootFile(entry.name)) continue;
    const { bytes } = await stat(entry);
    // 过大的文件不可能是 SAPP，不必读完整个文件。
    const sha256 = bytes <= FILE_CAP ? await sha256hex(await read(entry, FILE_CAP)) : '';
    files.push({ name: entry.name, bytes, sha256, verdict: verdictOf(sha256) });
  }
  const [one] = files;
  return { files, ready: files.length === 1 && one.verdict === 'fixed' && sameName(one.name, SAPPLED) };
}

/** 制卡：写入修复版 `SAPPLED.BIN`。其他启动文件改名为 `PARK*.BIN`，不删除。 */
export async function makeCard(card, image) {
  await verify(image);
  const before = await inspect(card);
  if (before.ready) return { backup: null, changed: [] };
  const { receipt } = await txn.run(card, 'sapp', async (t) => {
    for (const file of before.files) {
      if (file.verdict === 'fixed' && sameName(file.name, SAPPLED)) continue;
      await t.rename(card.root, file.name, await freeParkName(card));
    }
    await t.put(card.root, SAPPLED, image);
    if (!(await inspect(card)).ready) fail('verify-failed', '写入后复查未通过');
  });
  return receipt;
}

/** 与 ZFlashCore 的命名一致：`PARK.BIN`、`PARK1.BIN`…… */
async function freeParkName(card) {
  const taken = (await card.root.list()).map((e) => e.name.toUpperCase());
  for (let n = 0; n < 1000; n += 1) {
    const name = `PARK${n || ''}.BIN`;
    if (!taken.includes(name)) return name;
  }
  return fail('exists', '卡上的 PARK*.BIN 过多，请先清理');
}
