// `.zplugin` / `.spt`（ZPLUGIN v6 单成员、v7 组合包）的离线检查。
//
// 修复版 SAPP 不再比较固件号，所以由安装器补上这道门：只接受标明
// C2.01（`0x00020001`）的 Z6III 插件。

import { EG_BYTES, FIRMWARE_CODE, LI_LIMIT, MODEL, VENDOR, firmwareLabel } from './profile.js';
import { M6Error, bytesOf, crc32, cstr, fail, same, sha256, sha256hex, textOf, u16, u32, u64 } from './util.js';

const MAGIC = bytesOf('ZPLUGIN\0');
const HEADER = 256;
const ENVELOPE = 128;
const RECORD = 32;
const MEMBER_ENTRY = 24;
/** 上传上限（`SHELL_XFER_MAX`）。 */
export const LIMIT = 0x08000000;

const bad = (reason) => fail('bad-zplugin', reason);
const isMagic = (d) => same(d.subarray(0, 8), MAGIC);
/** 64 位长度；超出安全整数的一律当成不可能的值。 */
const size = (d, at) => {
  const v = u64(d, at);
  return v > 0xffffffffffffn ? Infinity : Number(v);
};

/** 可打印 ASCII、不含双引号、以 0 填充。 */
function identity(field) {
  const text = cstr(field);
  const ok =
    text.length > 0 &&
    text.length < field.length &&
    text.every((b) => b >= 0x20 && b <= 0x7e && b !== 0x22) &&
    field.subarray(text.length).every((b) => b === 0);
  return ok ? textOf(text) : null;
}

function checkTarget(d, firmware) {
  const vendor = identity(d.subarray(32, 64)) ?? bad('厂商字段不合法');
  const model = identity(d.subarray(64, 96)) ?? bad('机型字段不合法');
  if (vendor !== VENDOR || model !== MODEL) {
    throw new M6Error('wrong-model', `这个插件属于 ${vendor} ${model}，不是 Z6III`);
  }
  if (firmware !== FIRMWARE_CODE) {
    throw new M6Error('wrong-firmware', `这个插件适用于固件 ${firmwareLabel(firmware)}，不是 2.01`);
  }
}

/** 返回 `{version, firmware, members: [{region, records, changedBytes}], sha256}`。 */
export async function parse(data) {
  if (data.length < ENVELOPE || !isMagic(data)) bad('不是 ZPLUGIN 文件');
  if (data.length > LIMIT) bad('插件超过 128 MiB 上限');
  const version = u16(data, 8);
  if (version !== 6 && version !== 7) bad(`不支持的格式版本 ${version}`);
  const members = version === 6 ? [(await member(data)).member] : await bundle(data);
  return { version, firmware: firmwareLabel(FIRMWARE_CODE), members, sha256: await sha256hex(data) };
}

async function bundle(d) {
  const count = u32(d, 20);
  if (u16(d, 10) !== ENVELOPE || u16(d, 12) !== MEMBER_ENTRY || u16(d, 14) !== 0) bad('组合包头部不合法');
  if (count < 1 || count > 3 || size(d, 24) !== d.length) bad('组合包成员数或长度不合法');
  checkTarget(d, u32(d, 16));
  let at = ENVELOPE + count * MEMBER_ENTRY;
  if (at > d.length || !same(d.subarray(96, 128), await sha256(d.subarray(ENVELOPE)))) {
    bad('组合包正文 SHA-256 不符，文件已损坏');
  }
  const out = [];
  let previous = 0;
  for (let i = 0; i < count; i += 1) {
    const entry = d.subarray(ENVELOPE + i * MEMBER_ENTRY);
    const region = u32(entry, 0);
    if (u32(entry, 4) !== 0 || size(entry, 8) !== at || region <= previous) bad('组合包成员顺序不合法');
    const end = at + size(entry, 16);
    if (end > d.length) bad('组合包成员越界');
    const inner = await member(d.subarray(at, end));
    if (inner.region !== region) bad('组合包成员的区域不一致');
    out.push(inner.member);
    previous = region;
    at = end;
  }
  if (at !== d.length) bad('组合包末尾有多余数据');
  return out;
}

async function member(d) {
  if (d.length < HEADER || !isMagic(d) || u16(d, 8) !== 6) bad('成员头部不合法');
  const [count, region] = [u32(d, 16), u32(d, 20)];
  const tableEnd = HEADER + count * RECORD;
  if (tableEnd > d.length) bad('记录表越界');
  if (
    u16(d, 10) !== HEADER ||
    u16(d, 12) !== RECORD ||
    u16(d, 14) !== 0 ||
    u32(d, 28) !== 0 ||
    size(d, 104) !== HEADER ||
    size(d, 112) !== tableEnd ||
    size(d, 120) !== d.length
  ) {
    bad('成员头部布局不合法');
  }
  checkTarget(d, u32(d, 24));
  const regionBytes = size(d, 96);
  const [name, limit] = { 1: ['EG', EG_BYTES], 2: ['LI', LI_LIMIT] }[region] ?? bad(`未知的存储区域 ${region}`);
  if (regionBytes === 0 || regionBytes > limit) bad('区域长度超出 Z6III 的范围');
  if (!same(d.subarray(224, 256), await sha256(d.subarray(HEADER)))) bad('插件正文 SHA-256 不符，文件已损坏');
  let end = 0;
  let cursor = tableEnd;
  for (let at = HEADER; at < tableEnd; at += RECORD) {
    const r = d.subarray(at, at + RECORD);
    const [length, offset] = [u32(r, 4), size(r, 8)];
    if (
      u32(r, 0) !== region ||
      length === 0 ||
      offset < end ||
      offset > regionBytes ||
      length > regionBytes - offset ||
      size(r, 16) !== cursor
    ) {
      bad('修改记录的顺序或范围不合法');
    }
    const stop = cursor + length;
    if (stop > d.length) bad('修改记录越界');
    if (crc32(d.subarray(cursor, stop)) !== u32(r, 28)) bad('修改记录的 CRC-32 不符');
    end = offset + length;
    cursor = stop;
  }
  if (cursor !== d.length) bad('插件末尾有多余数据');
  return { region, member: { region: name, records: count, changedBytes: d.length - tableEnd } };
}
