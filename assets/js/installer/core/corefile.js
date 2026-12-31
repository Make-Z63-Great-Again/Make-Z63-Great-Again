// Core（`FNB3`）与 Port（`FNP1`）两种文件的检查。
//
// 两者各有一个 CRC-32，Loader 与 Core 加载前会核对；这里用同样的规则提前拒绝损坏的文件，
// 以及不属于 Z6III C2.01 的 Port。组合包（`FPB1`）是把 Port 装进 Core 的单个 `BOOT.BIN`。

import { FILE_LIMIT, sealed } from './card.js';
import { FENESTRA_TAG } from './profile.js';
import { bytesOf, fail, find, hex, textOf, u32 } from './util.js';

/** 固定的 `FNB3` 头，后面是扩展头。 */
const HEAD = 24;
const PIE_FLAG = 1;
const PIE_BYTES = 24;
const PAGE = 4096;
const VERSION = bytesOf('Port: v');

const magic = (d, at) => String.fromCharCode(...d.subarray(at, at + 4));
const badCore = (why) => fail('bad-core', `BOOT.BIN 不可用：${why}`);
const tagOf = (port) => hex(port.subarray(16, 19)).toUpperCase();

/** `FNB3`：头长 24–256、长度相符、CRC-32 正确。 */
export function checkCore(d) {
  if (d.length < 28 || magic(d, 0) !== 'FNB3' || d.length > FILE_LIMIT) badCore('不是 FNB3 格式');
  const [header, image] = [u32(d, 4), u32(d, 8)];
  if (header < HEAD || header > 256 || header + image !== d.length) badCore('长度与文件头不符');
  if (!sealed(d, 20)) badCore('CRC-32 不符，文件已损坏');
}

/** `FNP1`：目标固件身份属于 C2.01，CRC-32 正确。 */
export function checkPort(d) {
  const bad = (code, why) => fail(code, `Port 不可用：${why}`);
  if (d.length < 144 || magic(d, 0) !== 'FNP1' || d.length > FILE_LIMIT) bad('bad-port', '不是 FNP1 格式');
  if (tagOf(d) !== FENESTRA_TAG) bad('wrong-firmware', `它属于固件身份 ${tagOf(d)}，不是 Z6III C2.01`);
  if (!sealed(d, 12)) bad('bad-port', 'CRC-32 不符，文件已损坏');
}

/** 文件头是否声明了组合包。 */
export function declaresFpb1(d) {
  const least = HEAD + PIE_BYTES + 4;
  if (d.length < least || magic(d, 0) !== 'FNB3') return false;
  const header = u32(d, 4);
  return Boolean(u32(d, 16) & PIE_FLAG) && header >= least && header <= d.length && magic(d, HEAD + PIE_BYTES) === 'FPB1';
}

/** 组合包里内置的 Port；不是组合包时为 `null`。先要通过 `checkCore`。 */
export function embeddedPort(d) {
  if (!declaresFpb1(d)) return null;
  const [header, bytes] = [u32(d, 4), u32(d, 8)];
  if (header !== HEAD + PIE_BYTES + 4 || magic(d, HEAD) !== 'FPI1') badCore('FPB1 扩展头无效');
  const [rx, rwFile, rwMem, end, relocs] = [4, 8, 12, 16, 20].map((at) => u32(d, HEAD + at));
  if (rx < PAGE || rx % PAGE || rwFile > rwMem || rx + rwFile !== end || end + relocs * 4 !== bytes) {
    badCore('FPB1 镜像边界无效');
  }
  const image = d.subarray(header);
  const found = [];
  for (let at = rx; at < end; at += PAGE) {
    const port = image.subarray(at, end);
    if (port.length >= 144 && magic(port, 0) === 'FNP1' && sealed(port, 12)) found.push(port);
  }
  if (found.length > 1) badCore('FPB1 组合包中出现多个内嵌 Port');
  if (!found.length) badCore('BOOT.BIN 声明了 FPB1 组合包，但内嵌 Port 缺失或已损坏');
  if (tagOf(found[0]) !== FENESTRA_TAG) {
    fail('wrong-firmware', `组合包内嵌 Port 属于固件身份 ${tagOf(found[0])}，不是 Z6III C2.01`);
  }
  return found[0];
}

/** Port「关于」页里的 `Port: v0.5.2-beta.2`。单独的 Core 里没有，返回 `null`。 */
export function versionIn(d) {
  for (let at = find(d, VERSION); at >= 0; at = find(d, VERSION, at + 1)) {
    const from = at + VERSION.length - 1;
    const text = /^(v\d[A-Za-z0-9.+-]*)[^A-Za-z0-9.+-]/.exec(String.fromCharCode(...d.subarray(from, from + 48)));
    if (text) return text[1];
  }
  return null;
}

/** 开头四个字节，用来认文件。 */
export const kindOf = (d) => (d.length < 4 ? '' : textOf(d.subarray(0, 4)));
