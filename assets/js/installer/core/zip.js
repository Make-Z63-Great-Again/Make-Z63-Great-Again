// ZIP 的读取与写出。读取只在内存里进行，按实际解出的字节数限制大小。

import { badPackage } from './release.js';
import { bytesOf, concat, crc32, put16, put32, textOf, u16, u32 } from './util.js';

const MAX_FILES = 4096;
const TOTAL_LIMIT = 64 * 1024 * 1024;

async function inflate(data, limit) {
  const out = [];
  let size = 0;
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return concat(...out);
    size += value.length;
    if (size > limit) {
      reader.cancel().catch(() => {});
      return null;
    }
    out.push(value);
  }
}

function endRecord(d) {
  for (let at = d.length - 22; at >= 0 && at >= d.length - 22 - 0xffff; at -= 1) {
    if (u32(d, at) === 0x06054b50 && at + 22 + u16(d, at + 20) === d.length) return at;
  }
  return badPackage('不是 ZIP 文件');
}

/**
 * 只读取 `want(name)` 给出上限的文件。返回 `{found: Map, others: [没有读取的文件名]}`。
 */
export async function extract(d, want) {
  const end = endRecord(d);
  const count = u16(d, end + 10);
  if (count > MAX_FILES) badPackage('文件过多');
  const found = new Map();
  const others = [];
  let total = 0;
  let at = u32(d, end + 16);
  for (let i = 0; i < count; i += 1) {
    if (at + 46 > end || u32(d, at) !== 0x02014b50) badPackage('目录已损坏');
    const [flags, method, crc] = [u16(d, at + 8), u16(d, at + 10), u32(d, at + 16)];
    const [packed, nameLen] = [u32(d, at + 20), u16(d, at + 28)];
    const local = u32(d, at + 42);
    if (at + 46 + nameLen > end) badPackage('目录已损坏');
    const name = textOf(d.subarray(at + 46, at + 46 + nameLen));
    at += 46 + nameLen + u16(d, at + 30) + u16(d, at + 32);
    if (name.endsWith('/')) continue;
    const limit = want(name);
    if (limit == null) {
      others.push(name);
      continue;
    }
    if (flags & 1 || (method !== 0 && method !== 8)) badPackage(`${name} 的压缩方式不支持`);
    if (local + 30 > d.length || u32(d, local) !== 0x04034b50) badPackage(`${name} 已损坏`);
    const from = local + 30 + u16(d, local + 26) + u16(d, local + 28);
    if (from + packed > d.length) badPackage(`${name} 已损坏`);
    const raw = d.subarray(from, from + packed);
    let data;
    try {
      data = method === 8 ? await inflate(raw, limit) : raw.slice();
    } catch {
      badPackage(`${name} 已损坏`);
    }
    total += data?.length ?? 0;
    if (!data || data.length > limit || total > TOTAL_LIMIT) badPackage(`${name} 过大`);
    if (crc32(data) !== crc) badPackage(`${name} 的 CRC-32 不符`);
    if (found.has(name)) badPackage(`${name} 重复`);
    found.set(name, data);
  }
  return { found, others };
}

/** 写出不压缩的 ZIP。`files` 是 `[[名字, 字节], …]`。 */
export function archive(files) {
  const [body, directory] = [[], []];
  let offset = 0;
  for (const [name, data] of files) {
    const raw = bytesOf(name);
    const common = new Uint8Array(26);
    put16(common, 0, 20);
    put16(common, 2, 0x0800); // 文件名是 UTF-8
    put16(common, 8, 0x21); // 1980-01-01
    put32(common, 10, crc32(data));
    put32(common, 14, data.length);
    put32(common, 18, data.length);
    put16(common, 22, raw.length);
    body.push([0x50, 0x4b, 3, 4], common, raw, data);
    const tail = new Uint8Array(14);
    put32(tail, 10, offset);
    directory.push([0x50, 0x4b, 1, 2, 20, 0], common, tail, raw);
    offset += 30 + raw.length + data.length;
  }
  const list = concat(...directory);
  const end = new Uint8Array(22);
  put32(end, 0, 0x06054b50);
  put16(end, 8, files.length);
  put16(end, 10, files.length);
  put32(end, 12, list.length);
  put32(end, 16, offset);
  return concat(...body, list, end);
}
