// 存储卡的读取与路径规则。改动卡上受管文件全部走 txn.js。
//
// 卡来自 File System Access API 的文件夹句柄。卡上的文件名不区分大小写，所以查找
// 总是列目录后按 ASCII 小写比较。

import { M6Error, concat, crc32, fail, same, sha256, sha256hex, wrap } from './util.js';

export const FENESTRA = 'FENESTRA';
export const PLUGINS = 'PLUGINS';
/** 单个受管文件上限。 */
export const FILE_LIMIT = 16 * 1024 * 1024;

const lower = (s) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
export const sameName = (a, b) => lower(a) === lower(b);
/** macOS 往 FAT32 / exFAT 写文件时另存扩展属性的 `._同名` 文件。 */
const APPLE_DOUBLE = Uint8Array.from([0x00, 0x05, 0x16, 0x07]);

async function guard(what, body) {
  try {
    return await body();
  } catch (e) {
    throw wrap(e, what);
  }
}

/** 卡上的一个文件夹。`path` 是相对卡根目录的路径，根目录为空字符串。 */
export class Dir {
  constructor(handle, path = '') {
    this.handle = handle;
    this.path = path;
  }

  #at = (name) => (this.path ? `${this.path}/${name}` : name);

  async list() {
    return guard(`无法读取${this.path ? ` ${this.path}` : '存储卡'}`, async () => {
      const out = [];
      for await (const handle of this.handle.values()) {
        out.push({ name: handle.name, handle, isDir: handle.kind === 'directory', path: this.#at(handle.name) });
      }
      return out.sort((a, b) => (a.name < b.name ? -1 : 1));
    });
  }

  /** 不区分大小写地找一项。同名不同大小写的两项在卡上不可能存在，视为错误。 */
  async find(name) {
    const hits = (await this.list()).filter((e) => sameName(e.name, name));
    if (hits.length > 1) fail('ambiguous-name', `${name} 有多个仅大小写不同的副本`);
    return hits[0] ?? null;
  }

  async findFile(name) {
    const entry = await this.find(name);
    return entry?.isDir ? null : entry;
  }

  async findDir(name) {
    const entry = await this.find(name);
    return entry?.isDir ? new Dir(entry.handle, entry.path) : null;
  }

  async makeDir(name) {
    const handle = await guard(`无法新建 ${this.#at(name)}`, () => this.handle.getDirectoryHandle(name, { create: true }));
    await this.shed(name);
    return new Dir(handle, this.#at(name));
  }

  /**
   * 写入文件并回读核对。浏览器先写到临时文件，关闭时才替换原文件；中途失败原文件不变。
   */
  async write(name, data) {
    const path = this.#at(name);
    await guard(`写入 ${path} 失败`, async () => {
      const handle = await this.handle.getFileHandle(name, { create: true });
      const stream = await handle.createWritable();
      try {
        await stream.write(data);
        await stream.close();
      } catch (e) {
        await stream.abort().catch(() => {});
        throw e;
      }
    });
    await this.shed(name);
    const entry = await this.findFile(name);
    if (!entry || !same(await sha256(await read(entry, data.length)), await sha256(data))) {
      fail('verify-failed', `${path} 回读校验不一致`);
    }
  }

  async delete(name) {
    await guard(`无法删除 ${this.#at(name)}`, () => this.handle.removeEntry(name));
  }

  /** 写完就删掉 `._同名`：相机用不到，`._a.wlm` 还可能被当成插件。删不掉不影响已经写好的内容。 */
  async shed(name) {
    try {
      const file = await (await this.handle.getFileHandle(`._${name}`)).getFile();
      if (same(new Uint8Array(await file.slice(0, 4).arrayBuffer()), APPLE_DOUBLE)) await this.delete(`._${name}`);
    } catch {
      // 没有这个文件，或者删不掉。
    }
  }
}

/** 补上大小与修改时间。 */
export async function stat(entry) {
  const file = await guard(`无法读取 ${entry.path}`, () => entry.handle.getFile());
  return { ...entry, bytes: file.size, modifiedMs: file.lastModified };
}

/** 读取整个文件，超过 `limit` 就拒绝。 */
export async function read(entry, limit = FILE_LIMIT) {
  if (entry.isDir) fail('not-a-file', `${entry.path} 不是普通文件`);
  return guard(`无法读取 ${entry.path}`, async () => {
    const file = await entry.handle.getFile();
    if (file.size > limit) fail('too-large', `${entry.path} 超过 ${limit} 字节上限`);
    return new Uint8Array(await file.arrayBuffer());
  });
}

/**
 * 一张卡。`fs` 是 `exfat` 或 `fat32`：浏览器读不到文件系统类型，由用户在界面上确认，
 * 它决定停用插件时的文件名。
 */
export class Card {
  constructor(handle, fs = 'exfat') {
    this.root = new Dir(handle);
    this.fs = fs;
  }

  /** 卡上的 `FENESTRA` 目录（保留卡上实际的大小写）。 */
  async fenestra() {
    const entry = await this.root.find(FENESTRA);
    if (entry && !entry.isDir) fail('bad-layout', '卡根目录的 FENESTRA 不是文件夹');
    return entry && new Dir(entry.handle, entry.path);
  }

  async requireFenestra() {
    return (await this.fenestra()) ?? fail('no-fenestra', '卡上没有 FENESTRA 文件夹，请先安装 Core 与 Port');
  }

  /**
   * 相机读取 `.wlm` 的目录。规则与 Port 的 `z63_module_subdir` 相同：
   * 有 `FENESTRA/PLUGINS` 就只读它，没有才读 `FENESTRA` 本身。
   * 安装器不会新建 `PLUGINS`，否则旧版 Port 会读不到插件。
   */
  async plugins() {
    const fenestra = await this.requireFenestra();
    return (await fenestra.findDir(PLUGINS)) ?? fenestra;
  }
}

/** 只读文件摘要，供状态页显示 `GATE.CFG` 等受保护文件。 */
export async function fact(dir, name) {
  const entry = await dir.findFile(name);
  if (!entry) return null;
  const data = await read(entry);
  return { name: entry.name, bytes: data.length, sha256: await sha256hex(data) };
}

/**
 * 判断选中的文件夹像不像一张相机卡。浏览器无法确认它是不是卷的根目录，
 * 只能看里面有什么。返回 `{fs, doubt}`：`doubt` 非空时界面要求用户再确认一次。
 */
export async function inspectRoot(handle) {
  const root = new Dir(handle);
  if (/^(FENESTRA|PLUGINS|PORTS|DCIM|NIKON|BACKUP)$/i.test(handle.name) || /^\d{3}[A-Z0-9_]{5}$/.test(handle.name)) {
    fail('not-root', `选中的是「${handle.name}」文件夹。请选择存储卡本身，也就是最外面一层`);
  }
  const entries = await root.list();
  const has = (pattern) => entries.some((e) => pattern.test(e.name));
  const known = has(/^(DCIM|NIKON|FENESTRA)$/i) || has(/^SAPPLED.*\.BIN$/i);
  const visible = entries.filter((e) => !e.name.startsWith('.') && !/^(System Volume Information|\$RECYCLE\.BIN)$/i.test(e.name));
  if (has(/^(Windows|Program Files|Users|Applications|Library|etc|usr)$/i)) {
    fail('system-volume', '这看起来是电脑的系统盘，不能当作存储卡');
  }
  const card = new Card(handle);
  let names = [];
  try {
    if (await card.fenestra()) names = (await (await card.plugins()).list()).map((e) => e.name);
  } catch (e) {
    if (!(e instanceof M6Error)) throw e;
  }
  const guess = names.some((n) => /\.wlm\.disabled$/i.test(n)) || names.some((n) => /^[^.]{9,}\.wlm$/i.test(n))
    ? 'exfat'
    : names.some((n) => /\.off$/i.test(n))
      ? 'fat32'
      : null;
  return {
    fs: guess,
    doubt: known || !visible.length ? null : '这里没有相机存储卡常见的 DCIM 或 NIKON 文件夹。请确认选中的是存储卡，而不是电脑里的文件夹',
  };
}

/** `data` 在 `at` 处存有跳过自身 4 字节的 CRC-32。 */
export const sealed = (data, at) =>
  crc32(concat(data.subarray(0, at), data.subarray(at + 4))) ===
  new DataView(data.buffer, data.byteOffset).getUint32(at, true);
