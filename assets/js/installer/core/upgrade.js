// 官方升级通道：把原厂 C2.01 更新包和 Loader 发布的差分合成升级固件，放到卡的根目录。
//
// 相机用自己的「固件版本 › 更新」安装它，不经过 SAPP。原厂更新包由用户提供，全程不离开这台电脑。
// 差分格式 `Z63D` v1 与合成规则取自 M6GA-Loader 的 `host/firmware_delta.py`：
// 对整个更新包逐字节异或，按 64 KiB 分块，每块最多一条记录。

import { read } from './card.js';
import { PACKAGE, PACKAGE_BYTES, PACKAGE_SHA256 } from './profile.js';
import * as releases from './release.js';
import * as txn from './txn.js';
import { bytesOf, fail, hex, same, sha256, sha256hex, u32 } from './util.js';

export const REPO = 'M6GA-Loader';
export const ASSET = 'z63-c201.z63diff';
const MAGIC = Uint8Array.of(...bytesOf('Z63D'), 1, 0, 0, 0);
const HEADER = 80;
const RECORD = 8;
const BLOCK = 65536;
/** 固件的上限。 */
export const LIMIT = 256 * 1024 * 1024;

/** 合成所依据的原厂更新包。测试用合成数据代替。 */
const STOCK = { bytes: PACKAGE_BYTES, sha256: PACKAGE_SHA256 };

const bad = (reason) => fail('bad-diff', `差分文件不可用：${reason}`);

/** 核对整份差分的校验和与文件头。 */
export async function parse(patch) {
  const end = patch.length - 32;
  if (end < HEADER) bad('文件太短');
  const body = patch.subarray(0, end);
  if (!same(await sha256(body), patch.subarray(end))) bad('校验和不符');
  if (!same(body.subarray(0, MAGIC.length), MAGIC)) bad('格式不认识，可能需要刷新网页');
  const [before, after] = [u32(body, 8), u32(body, 12)];
  if ([before, after].some((n) => n < 1 || n > LIMIT)) bad('固件大小超出范围');
  const [source, target] = [hex(body.subarray(16, 48)), hex(body.subarray(48, 80))];
  if (source === target) bad('合成前后没有区别');
  return { before, after, source, target, records: body.subarray(HEADER) };
}

/** 合成。结果必须与差分里写明的 SHA-256 一致，否则不返回任何数据。 */
export async function apply(original, patch) {
  const { before, after, source, target, records } = await parse(patch);
  if (original.length !== before || (await sha256hex(original)) !== source) bad('它不是为这个原厂固件做的');
  const out = new Uint8Array(after);
  out.set(original.subarray(0, after));
  let last = -1;
  for (let at = 0; at < records.length;) {
    if (records.length - at < RECORD) bad('记录不完整');
    const [start, size] = [u32(records, at), u32(records, at + 4)];
    at += RECORD;
    if (records.length - at < size) bad('记录不完整');
    const delta = records.subarray(at, at + size);
    const block = Math.floor(start / BLOCK);
    const trimmed = delta[0] && delta[size - 1];
    if (!trimmed || Math.floor((start + size - 1) / BLOCK) !== block || block <= last) bad('记录的范围不对');
    if (start + size > after) bad('记录越界');
    for (let i = 0; i < size; i += 1) out[start + i] ^= delta[i];
    at += size;
    last = block;
  }
  if ((await sha256hex(out)) !== target) bad('合成结果的 SHA-256 不符');
  return out;
}

const hasDiff = (r) => (r.assets ?? []).some((a) => a.name === ASSET);

/** 最新的、附带差分的稳定版 Loader。不是每个版本都附带，所以只看附带了的。 */
export const load = (web, test, stock = STOCK) =>
  releases.newest(web, REPO, test, async (r) => {
    const data = await releases.download(web, REPO, r, ASSET);
    const { before, after, source, target } = await parse(data);
    if (source !== stock.sha256 || before !== stock.bytes) bad('它不是为原厂 C2.01 做的');
    return {
      tag: r.tag_name,
      stable: releases.isStable(r),
      publishedAt: r.published_at ?? null,
      url: releases.pageOf(REPO, r.tag_name),
      notes: r.body ?? '',
      /** 合成以后的大小与 SHA-256。 */
      bytes: after,
      sha256: target,
      data,
    };
  }, hasDiff);

/** 取出原厂 C2.01 更新包的内容。不看文件名，只看内容。`made`：正在用的差分，用来认出已经合成过的。 */
export async function original(file, made = null, stock = STOCK) {
  const wrong = (why) => fail('not-stock', `${why}。请选择从尼康官网下载的 C2.01 固件 ${PACKAGE}`);
  if (file.size > LIMIT) wrong('这个文件太大，不是相机固件');
  const data = new Uint8Array(await file.arrayBuffer());
  const sha = await sha256hex(data);
  if (sha === stock.sha256) return data;
  if (made?.sha256 === sha) wrong('这是已经合成好的升级固件，不是原厂的');
  return wrong(data.length === stock.bytes ? '内容与原厂 C2.01 不同，可能没有下载完整，或已经改过' : '这不是原厂 C2.01 固件');
}

/** 合成并写到卡的根目录。 */
export async function make(card, file, upgrade, stock = STOCK) {
  const image = await apply(await original(file, upgrade, stock), upgrade.data);
  // 原厂的和同一版合成的随时可以再得到，直接换掉；不认识的改名留着。
  const ours = [stock.sha256, upgrade.sha256];
  const { receipt } = await txn.run(card, 'firmware', (t) =>
    t.putFirmware(image, async (old) => ours.includes(await sha256hex(old))));
  return receipt;
}

/** 卡上已有的固件文件是哪一种：`made` 与这一版合成的相同，`stock` 原厂，`other` 其他。没有就返回 `null`。 */
export async function inspect(card, upgrade = null, stock = STOCK) {
  const entry = await card.root.findFile(PACKAGE);
  if (!entry) return null;
  const sha = await sha256hex(await read(entry, LIMIT));
  return sha === upgrade?.sha256 ? 'made' : sha === stock.sha256 ? 'stock' : 'other';
}
