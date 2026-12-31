// 字节与摘要工具。其余模块只通过这里接触 crypto 和编码。

/** 统一错误：`code` 给界面和测试判断，`message` 直接显示给用户。 */
export class M6Error extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'M6Error';
    this.code = code;
  }
}

export const fail = (code, message) => { throw new M6Error(code, message); };

/** 把浏览器抛出的各种异常转成能直接显示的错误。 */
export function wrap(error, what = '操作失败') {
  if (error instanceof M6Error) return error;
  const known = {
    NotFoundError: '找不到文件，卡可能已经拔出',
    NotAllowedError: '浏览器没有读写这张卡的权限，请重新选择存储卡',
    NoModificationAllowedError: '文件正被占用或卡处于写保护状态',
    QuotaExceededError: '卡上空间不足',
    InvalidStateError: '卡的状态已经变化，请重新选择存储卡',
    NetworkError: '网络连接失败',
  };
  const text = known[error?.name] ?? error?.message ?? String(error);
  return new M6Error('io', `${what}：${text}`);
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
export const bytesOf = (text) => encoder.encode(text);
export const textOf = (bytes) => decoder.decode(bytes);

export function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export function same(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

const view = (d) => new DataView(d.buffer, d.byteOffset, d.byteLength);
export const u16 = (d, at) => view(d).getUint16(at, true);
export const u32 = (d, at) => view(d).getUint32(at, true);
export const u64 = (d, at) => view(d).getBigUint64(at, true);
export const put16 = (d, at, v) => view(d).setUint16(at, v, true);
export const put32 = (d, at, v) => view(d).setUint32(at, v, true);

export function le32(...values) {
  const out = new Uint8Array(values.length * 4);
  values.forEach((v, i) => put32(out, i * 4, v));
  return out;
}

const CRC32 = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

/** CRC-32（ISO-HDLC）。传入上一段的结果可以接着算。 */
export function crc32(data, previous = 0) {
  let c = ~previous;
  for (let i = 0; i < data.length; i += 1) c = CRC32[(c ^ data[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

const CRC16 = Uint16Array.from({ length: 256 }, (_, n) => {
  let c = n << 8;
  for (let k = 0; k < 8; k += 1) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1;
  return c;
});

/** CRC-16/XMODEM：尼康固件成员尾部的 BE16 校验。 */
export function crc16(data) {
  let c = 0;
  for (let i = 0; i < data.length; i += 1) c = ((c << 8) ^ CRC16[(c >> 8) ^ data[i]]) & 0xffff;
  return c;
}

export const hex = (data) => Array.from(data, (b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256(data) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

export const sha256hex = async (data) => hex(await sha256(data));

/** 解析 64 位十六进制摘要，允许首尾空白和大写。 */
export function parseSha(text) {
  const clean = text.trim();
  if (!/^[0-9a-f]{64}$/i.test(clean)) fail('bad-digest', 'SHA-256 必须是 64 位十六进制');
  return clean.toLowerCase();
}

export const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** 去掉第一个 NUL 之后的内容。 */
export function cstr(bytes) {
  const end = bytes.indexOf(0);
  return end < 0 ? bytes : bytes.subarray(0, end);
}

/** 在 `data` 里找 `needle`，从 `from` 开始；找不到返回 -1。 */
export function find(data, needle, from = 0) {
  const last = data.length - needle.length;
  for (let at = data.indexOf(needle[0], from); at >= 0 && at <= last; at = data.indexOf(needle[0], at + 1)) {
    let i = 1;
    while (i < needle.length && data[at + i] === needle[i]) i += 1;
    if (i === needle.length) return at;
  }
  return -1;
}
