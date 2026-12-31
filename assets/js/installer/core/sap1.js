// SAP1 v1 帧编解码（对应相机端 `sap1_registry.h` 与 `client_framed.c`）。
//
// 这里只列出本页面会用到的操作。相机支持的 FORCE、SCRATCH 刷写和内存、NOR、NAND
// 直接读写都**故意不提供编码**，上层没有办法发出它们。

import { M6Error, bytesOf, concat, crc32, fail, le32, put16, put32, same, textOf, u16, u32, u64 } from './util.js';

export const HEADER = 16;
/** 每个载荷的前缀 E：CDC 代次 u32 + 客户端随机数 u64。 */
export const EPOCH = 12;
export const MAX_RX = 303;
export const MAX_TX = 1036;
export const OPERAND_MAX = 291;
const FIN_COMMON = 12;
const STREAM_TAIL = 32;

export const KIND = { REQ: 0x01, FIN: 0x80, TEXT: 0x81, RESP: 0x82 };
export const RESP = { STATE: 1, CANCEL_REQUESTED: 2, CHALLENGE: 3, READY_STREAM: 4, CONTROL_REJECT: 5 };
export const RESULT = { OK: 0, CANCELLED: 5 };

export const OP = {
  HELLO: 0x01,
  STATUS: 0x02,
  CANCEL: 0x03,
  PATCH_UPLOAD: 0x13,
  PATCH_CHECK: 0x14,
  PATCH_APPLY: 0x15,
  REVERT: 0x16,
  FLASH: 0x17,
  CARD_PUSH: 0x25,
  CARD_HASH: 0x26,
};

const RESULTS = [
  '完成', '参数错误', '相机上的 SAPP 不支持此操作', '相机正忙', '相机报告执行失败',
  '已取消', '传输校验错误', '协议版本不符', '会话已过期', '相机暂时不可用（请检查卡）',
];
export const resultText = (code) => RESULTS[code] ?? '未知结果';

export const EG_NAME = 'EGFLASH.BIN';
export const LI_NAME = 'LIFLASH.BIN';

/** FLASH 操作数。`write=false` 是相机端只读检查（CHECK）。同时刷写时相机规定先 EG 后 LI。 */
export function flashOperand(target, write) {
  const [sub, names] = {
    eg: [4, bytesOf(EG_NAME)],
    li: [5, bytesOf(LI_NAME)],
    both: [6, concat([EG_NAME.length], bytesOf(EG_NAME), bytesOf(LI_NAME))],
  }[target];
  return concat([write ? sub : sub + 3], names);
}

export const pushOperand = (name, bytes) => concat(le32(bytes), bytesOf(name));
/** 插件上传：长度、SHA-256、文件名。 */
export const pluginOperand = (name, bytes, sha) => concat(le32(bytes), sha, bytesOf(name));

export function encode(kind, code, id, payload) {
  const out = new Uint8Array(HEADER + payload.length);
  out.set([0x01, 0xf1, kind, code]);
  put16(out, 4, id);
  put16(out, 6, payload.length);
  put32(out, 8, crc32(payload));
  put32(out, 12, crc32(out.subarray(0, 12)));
  out.set(payload, HEADER);
  return out;
}

/** `nonce` 是 8 字节。 */
export const hello = (nonce) => encode(KIND.REQ, OP.HELLO, 0, concat([1, 1, 0, 0], nonce));

export function request(op, id, epoch, operand) {
  if (operand.length > OPERAND_MAX) fail('protocol', 'SAP1 操作数过长');
  return encode(KIND.REQ, op, id, concat(epoch, operand));
}

/** 增量解码器。相机的帧之间没有垃圾字节，任何错位都是错误，不做重新同步。 */
export class Decoder {
  buffer = new Uint8Array();

  push(data) {
    if (data.length) this.buffer = concat(this.buffer, data);
  }

  frame() {
    const bad = (why) => fail('protocol', `相机发来的数据无效：${why}`);
    const b = this.buffer;
    if (b.length < HEADER) return null;
    if (b[0] !== 0x01 || b[1] !== 0xf1 || crc32(b.subarray(0, 12)) !== u32(b, 12)) bad('帧头');
    const len = u16(b, 6);
    if (len > MAX_TX) bad('长度');
    if (b.length < HEADER + len) return null;
    const payload = b.slice(HEADER, HEADER + len);
    if (crc32(payload) !== u32(b, 8)) bad('载荷校验');
    const frame = { kind: b[2], code: b[3], id: u16(b, 4), payload };
    this.buffer = b.slice(HEADER + len);
    return frame;
  }
}

/** HELLO 应答：相机身份与能力表。 */
export function parseHello({ kind, code, id, payload }, nonce) {
  const bad = (why) => fail('protocol', `握手失败：${why}`);
  if (kind !== KIND.FIN || id !== 0) bad('应答类型不对');
  if (payload.length < EPOCH) bad('应答过短');
  if (code !== RESULT.OK) bad(resultText(code));
  const epoch = payload.slice(0, EPOCH);
  const body = payload.subarray(EPOCH);
  if (!same(epoch.subarray(4), nonce)) bad('应答属于另一个会话');
  if (body.length < 42 || body[0] !== 1) bad('协议版本不符');
  const [m, b] = [body[40], body[41]];
  if (body.length !== 42 + m + b) bad('身份长度不符');
  const ops = body.slice(8, 40);
  return {
    epoch,
    model: textOf(body.subarray(42, 42 + m)),
    build: textOf(body.subarray(42 + m)),
    supports: (op) => (ops[op >> 3] & (1 << (op & 7))) !== 0,
  };
}

/** 操作的最终结果。`body` 是去掉 E 之后的载荷。 */
export function parseFin(code, body) {
  if (body.length < FIN_COMMON) fail('protocol', '相机的结束帧过短');
  return {
    code,
    ok: code === RESULT.OK,
    op: body[0],
    /** 结束时相机所处的活动，见 status.js。 */
    phase: body[1],
    detail: u32(body, 4) | 0,
    job: u32(body, 8),
    extra: body.slice(FIN_COMMON),
  };
}

/** CARD_HASH 的结果：文件大小与 CRC-32。 */
export const finCardHash = (fin) =>
  fin.ok && fin.extra.length === 8 ? { bytes: u32(fin.extra, 0), crc32: u32(fin.extra, 4) } : null;

/** 原始上传的结果：相机收到的字节数与 CRC-32。 */
export const finUpload = (fin) =>
  fin.ok && fin.extra.length === STREAM_TAIL + 4
    ? { bytes: Number(u64(fin.extra, 8)), crc32: u32(fin.extra, STREAM_TAIL) }
    : null;

/** 插件上传的结果：相机收到的字节数、SHA-256 与文件名。 */
export const finPlugin = (fin) =>
  fin.ok && fin.extra.length > STREAM_TAIL + 32
    ? {
        bytes: Number(u64(fin.extra, 8)),
        sha: fin.extra.slice(STREAM_TAIL, STREAM_TAIL + 32),
        name: textOf(fin.extra.subarray(STREAM_TAIL + 32)),
      }
    : null;

/** READY_STREAM：相机准备好接收 `bytes` 个原始字节。 */
export function readyUpload(body, bytes) {
  if (!(body.length === 16 && body[0] === 1 && body[1] === 1 && u64(body, 8) === BigInt(bytes))) {
    throw new M6Error('protocol', '相机准备接收的数据与请求不符');
  }
}
