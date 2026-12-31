// EG（NOR 主固件）与 LI（NAND，`NISI`）镜像的离线检查。
//
// 固件由用户自己提供，网站不含固件，也不要求用户另外准备摘要：
// EG 用 Fenestra 的固件标识（原厂 EG 的 SHA-256 前 6 位）确认是不是原厂；
// LI 看尾部校验，没有尾部校验时放行但提醒。文件只在本机读取，不会上传到任何地方。
//
// 检查规则与相机端 `client_flash_file.c` 一致，相机刷写前还会再查一遍。

import * as profile from './profile.js';
import { bytesOf, crc16, crc32, fail, find, sha256hex, textOf, u32 } from './util.js';

/** 尼康官方更新包（加密）的前 32 字节。 */
export const ENCRYPTED = Uint8Array.from([
  0x42, 0x06, 0x01, 0xf5, 0x7f, 0x69, 0x30, 0x8e, 0xab, 0x4d, 0x2a, 0x4e, 0xa3, 0xf4, 0x86, 0xe2,
  0x56, 0xd9, 0x3c, 0x6d, 0x8f, 0x16, 0x5c, 0x96, 0x8e, 0x99, 0xe4, 0xd2, 0x0a, 0x02, 0x9f, 0xb3,
]);
/** 相机固件版本标记：`Engine %s - %d\0` 之后紧跟 `Ver.NN.NN.xx\0`。 */
const NEEDLE = bytesOf('Engine %s - %d\0Ver.');
const VERSION_LEN = 12;

export const ROLES = { eg: 'EG', li: 'LI' };
const OLD = { eg: profile.C200_EG_SHA256, li: profile.C200_LI_SHA256 };
const RULES = { egTag: profile.FENESTRA_TAG, egBytes: profile.EG_BYTES, eg: profile.EG_LIMIT, li: profile.LI_LIMIT };

/** 先看大小，免得对着误选的巨大文件读上几分钟。 */
export function checkSize(role, bytes, rules = RULES) {
  if (bytes < 4 || bytes > rules[role] + 2) {
    fail('bad-size', `${ROLES[role]} 镜像应在 4 到 ${rules[role]} 字节之间，这个文件是 ${bytes} 字节`);
  }
}

export const flashable = (image) => image.problems.length === 0;

export async function check(role, name, data, rules = RULES) {
  checkSize(role, data.length, rules);
  const label = ROLES[role];
  const body = data.subarray(0, -2);
  const trailer = (data.at(-2) << 8) | data.at(-1);
  // `member`：末尾带 2 字节 CRC-16/XMODEM 的固件成员；`raw`：没有尾部校验的裸镜像。
  const form = data.length > 2 && crc16(body) === trailer ? 'member' : 'raw';
  const payload = form === 'member' ? body : data;
  const sha256 = await sha256hex(data);
  const payloadSha256 = form === 'member' ? await sha256hex(body) : sha256;
  const problems = [];
  const warnings = [];
  const head = headProblem(role, data);
  if (head) problems.push(head);
  let version = null;
  if (role === 'eg') {
    version = findVersion(data);
    if (payload.length !== rules.egBytes && data.length !== rules.egBytes) {
      problems.push(`EG 应为 ${rules.egBytes} 字节，实际内容是 ${payload.length} 字节`);
    }
    if (form === 'raw' && versionBeforeTrailer(data.subarray(-128))) problems.push('尾部 CRC-16 不符，固件成员已损坏');
    if (version && !profile.isTargetFirmware(version)) problems.push(`镜像内的版本是 ${version}，不是 C2.01`);
  } else {
    if (payload.length % profile.LI_PAGE) problems.push('LI 长度不是 2048 的整数倍，或尾部 CRC-16 不符');
  }
  if (payload.length > rules[role]) problems.push(`内容超过 ${label} 区域上限`);
  const same = (sha) => sha === sha256 || sha === payloadSha256;
  if (same(OLD[role])) problems.push('这是 C2.00 的镜像，本程序只处理 C2.01');
  let verdict = form === 'member' ? '文件完整，尾部校验正确' : '格式正确';
  if (role === 'eg') {
    const stock = [sha256, payloadSha256].some((sha) => sha.startsWith(rules.egTag.toLowerCase()));
    // 已经说明了更具体的原因时不再重复。
    if (!stock && !problems.length) {
      problems.push('内容与原厂 C2.01 不同，可能已损坏，或是装了 Loader 之后备份的。请换一份原厂镜像');
    }
    verdict = stock ? '已确认是原厂 C2.01' : '不是原厂 C2.01';
  } else if (form === 'raw') {
    warnings.push('LI 镜像不带版本标记，这个文件也没有尾部校验，请确认它来自 C2.01 且没有损坏');
  }
  return {
    role,
    name,
    fileBytes: data.length,
    payloadBytes: payload.length,
    form,
    sha256,
    payloadSha256,
    crc32: crc32(data),
    version,
    /** 凭什么认为它可以用，一句话。 */
    verdict,
    /** 不能刷写的原因。 */
    problems,
    /** 不阻止刷写、但用户应当知道的事。 */
    warnings,
    data,
  };
}

function headProblem(role, d) {
  if (ENCRYPTED.every((b, i) => d[i] === b)) return '这是尼康官方的加密更新包，不是解出的 EG/LI 镜像';
  const li = textOf(d.subarray(0, 4)) === 'NISI';
  if (role === 'li') return li ? null : 'LI 镜像必须以 NISI 开头';
  if (li) return '这是 LI 镜像，放错了位置';
  const word = u32(d, 0);
  const plausible = word !== 0 && word !== 0xffffffff && ((word >>> 25) & 0xf) >= 4;
  return plausible ? null : 'EG 镜像的开头不是有效的 AArch64 指令';
}

/** `Ver.<ASCII>\0` 恰好位于最后 2 字节之前：这是尾部损坏的成员，不是裸镜像。 */
const versionBeforeTrailer = (tail) =>
  // 每个字节对应一个字符，免得多字节序列影响位置。
  /Ver\.[\x20-\x7e]+\0[^]{2}$/.test(String.fromCharCode(...tail));

function findVersion(d) {
  for (let at = find(d, NEEDLE); at >= 0; at = find(d, NEEDLE, at + 1)) {
    const from = at + NEEDLE.length - 4;
    const text = String.fromCharCode(...d.subarray(from, from + VERSION_LEN + 1));
    if (/^Ver\.\d\d\.\d\d\.[\x21-\x7e]{2}\0$/.test(text)) return text.slice(0, VERSION_LEN);
  }
  return null;
}
