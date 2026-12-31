// `BOOTPKG.BIN`（`FXBPKG01`）的构建、解析与同步。
//
// 布局见 `fenestra_boot_package.h`。启动包只是缓存，`.wlm` 永远是唯一事实来源；
// 没有启用的模块时必须删掉它，因为格式不允许 0 个条目。
//
// 例外是插件只在启动包里的卡。`FXBPKG02`（状态 `static`）由 `switches.js` 直接修改包，
// 不从 `.wlm` 重建。旧格式（`packed`）和拆开后装不回原样的包（`newer`）重建会丢掉插件，
// 所以只列出内容，`guard` 拒绝改动。

import { read } from './card.js';
import { checkCore, declaresFpb1, embeddedPort } from './corefile.js';
import { group, stateOf } from './modules.js';
import { validStem } from './names.js';
import * as switches from './switches.js';
import { BOOT, BOOTPKG, PORT } from './txn.js';
import { M6Error, bytesOf, cstr, fail, hex, put32, same, sha256, textOf, u32 } from './util.js';

export const MAGIC = bytesOf('FXBPKG01');
const HEADER = 128;
const ENTRY = 128;
const NAME = 32;
const MAX_ENTRIES = 64;
const LIMIT = 64 * 1024 * 1024;
const FLAG_MENU_CACHE = 4;
const FLAG_FONT = 8;
const MENU_MAGIC = bytesOf('FXMC01\0\0');
/** 最先加载的模块，其余按名字排序。 */
const FIRST = ['rawprec', 'cfgmenu', 'dbgbrdg'];

const bad = (reason) => fail('bad-bootpkg', reason);
const align = (n) => (n + 3) & ~3;
const zero = (d, from, to) => d.subarray(from, to).every((b) => b === 0);

export function order(names) {
  const rank = (n) => (FIRST.includes(n) ? FIRST.indexOf(n) : FIRST.length);
  return names.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
}

/** 按给定顺序打包。`files` 是 `[[名字, 字节], …]`。 */
export async function build(files, identity) {
  if (!files.length) bad('没有可打包的模块');
  if (files.length > MAX_ENTRIES) bad(`启用的模块超过 ${MAX_ENTRIES} 个`);
  let offset = HEADER + ENTRY * files.length;
  const total = files.reduce((n, [, d]) => n + align(d.length), offset);
  if (total > LIMIT) bad('启动包超过 64 MiB 上限');
  const out = new Uint8Array(total);
  const seen = new Set();
  for (const [i, [name, data]] of files.entries()) {
    if (!validStem(name)) bad(`模块名不合法：${name}`);
    if (seen.has(name)) bad(`模块名重复：${name}`);
    if (!data.length) bad(`模块是空文件：${name}`);
    seen.add(name);
    const at = HEADER + i * ENTRY;
    out.set(bytesOf(name), at);
    put32(out, at + 32, offset);
    put32(out, at + 36, data.length);
    out.set(await sha256(data), at + 64); // flags、mtime_kind、mtime 与保留区全为 0
    out.set(data, offset);
    offset += align(data.length);
  }
  out.set(MAGIC);
  [1, HEADER, files.length, ENTRY, ENTRY * files.length, total].forEach((v, i) => put32(out, 8 + i * 4, v));
  out.set(identity, 40);
  out.set(await sha256(out.subarray(HEADER)), 72);
  return out;
}

/** 完整校验。相机端 `fx_boot_package_parse` 查的都查，另外核对每个条目的 SHA-256。 */
export async function parse(d) {
  if (d.length < HEADER || !same(d.subarray(0, 8), MAGIC)) bad('不是 FXBPKG01 文件');
  const count = u32(d, 16);
  if (u32(d, 8) !== 1 || u32(d, 12) !== HEADER || u32(d, 20) !== ENTRY) bad('版本或头部尺寸不支持');
  // 新版打包工具可以在末尾附菜单缓存和字库，由标志位声明。
  const flags = u32(d, 32);
  const [menu, font] = [Boolean(flags & FLAG_MENU_CACHE), Boolean(flags & FLAG_FONT)];
  if (
    flags & ~(FLAG_MENU_CACHE | FLAG_FONT) || !zero(d, 36, 40) || !zero(d, 104, 116) ||
    (!menu && !zero(d, 116, 124)) || (!font && !zero(d, 124, HEADER))
  ) {
    bad('保留字段不为 0');
  }
  if (count === 0 || count > MAX_ENTRIES || u32(d, 24) !== count * ENTRY) bad('条目数不合法');
  const tableEnd = HEADER + count * ENTRY;
  if (u32(d, 28) !== d.length || d.length > LIMIT || d.length < tableEnd) bad('文件长度与头部不符');
  if (!same(await sha256(d.subarray(HEADER)), d.subarray(72, 104))) bad('整包 SHA-256 不符');
  // 字库在最后，后面是它自己的 SHA-256。
  let tail = d.length;
  if (font) {
    const bytes = u32(d, 124);
    tail = d.length - bytes - 32;
    if (!bytes || tail < tableEnd) bad('字库不合法');
    if (!same(await sha256(d.subarray(tail, tail + bytes)), d.subarray(tail + bytes))) bad('字库 SHA-256 不符');
  }
  const entries = [];
  let at = tableEnd;
  for (let i = 0; i < count; i += 1) {
    const raw = d.subarray(HEADER + i * ENTRY, HEADER + (i + 1) * ENTRY);
    const text = cstr(raw.subarray(0, NAME));
    const name = textOf(text);
    if (!validStem(name) || !zero(raw, text.length, NAME)) bad('条目名不合法');
    if (entries.some((e) => e.name === name)) bad(`条目重复：${name}`);
    const [flags, kind] = [u32(raw, 40), u32(raw, 44)];
    const mtimeOk = flags === 0 ? kind === 0 && zero(raw, 48, 56) : flags === 1 && (kind === 1 || kind === 2);
    if (!mtimeOk || !zero(raw, 56, 64) || !zero(raw, 96, ENTRY)) bad(`条目字段不合法：${name}`);
    const [offset, bytes] = [u32(raw, 32), u32(raw, 36)];
    const end = offset + bytes;
    if (bytes === 0 || offset !== at || end > d.length) bad(`条目范围不合法：${name}`);
    const next = align(end);
    if (next > d.length || !zero(d, end, next)) bad(`条目对齐不合法：${name}`);
    const sha = raw.slice(64, 96);
    if (!same(await sha256(d.subarray(offset, end)), sha)) bad(`条目 SHA-256 不符：${name}`);
    entries.push({ name, offset, bytes, sha256: hex(sha) });
    at = next;
  }
  if (menu) {
    const [offset, bytes] = [u32(d, 116), u32(d, 120)];
    const end = offset + bytes;
    // 字库按 4 字节对齐，之间补 0。
    const padded = font && end < tail && tail - end < 4 && zero(d, end, tail);
    if (offset !== at || !(end === tail || padded) || !same(d.subarray(at, at + 8), MENU_MAGIC)) bad('菜单缓存不合法');
  } else if (at !== tail) {
    bad('文件末尾有多余数据');
  }
  return { identity: d.slice(40, 72), entries };
}

const isV2 = (d) => /^FXBPKG(?!01)/.test(String.fromCharCode(...d.subarray(0, 8)));

/** 只为列出内容而读：条目表的布局各版本相同，每一条都要与自己的 SHA-256 相符，否则不列。 */
export async function contents(d) {
  if (d.length < HEADER || !/^FXBPKG/.test(String.fromCharCode(...d.subarray(0, 8))) || u32(d, 12) !== HEADER || u32(d, 20) !== ENTRY) return [];
  const count = u32(d, 16);
  if (count < 1 || count > MAX_ENTRIES || HEADER + count * ENTRY > d.length) return [];
  const entries = [];
  for (let i = 0; i < count; i += 1) {
    const raw = d.subarray(HEADER + i * ENTRY, HEADER + (i + 1) * ENTRY);
    const name = textOf(cstr(raw.subarray(0, NAME)));
    const [offset, bytes] = [u32(raw, 32), u32(raw, 36)];
    if (!validStem(name) || offset + bytes > d.length) return [];
    const data = d.slice(offset, offset + bytes);
    if (!same(await sha256(data), raw.subarray(64, 96))) return [];
    entries.push({ name, offset, bytes, sha256: hex(raw.subarray(64, 96)), data });
  }
  return entries;
}

const packageOf = async (dir) => {
  const entry = await dir?.findFile(BOOTPKG);
  return entry ? read(entry, LIMIT) : null;
};

/** 卡上有单独文件的插件，包括放在 `FENESTRA` 根目录、相机不读的那些。 */
const loose = async (card) =>
  new Set([...(await group(await card.plugins())).keys(), ...(await group(await card.requireFenestra())).keys()]);

/** 只在启动包里、卡上没有单独文件的插件。`.wlm` 是事实来源时为空。 */
export async function packed(card) {
  const names = await loose(card);
  const data = await packageOf(await card.requireFenestra());
  if (!data || (!isV2(data) && names.size)) return [];
  return (await contents(data)).filter((e) => !names.has(e.name));
}

/** 卡上的 `FXBPKG02` 启动包。没有、是别的格式或者不完全认识时为 `null`。 */
export async function editable(card) {
  const data = await packageOf(await card.fenestra());
  if (!data || !isV2(data)) return null;
  try {
    return await switches.Package.parse(data);
  } catch (e) {
    if (e instanceof M6Error) return null;
    throw e;
  }
}

/** 写入改好的 `FXBPKG02`，返回条目数。 */
export async function putStatic(txn, pack) {
  const image = await pack.build();
  await switches.Package.parse(image);
  await txn.put(await txn.card.requireFenestra(), BOOTPKG, image);
  return pack.plugins.length;
}

/** 会重建或删除启动包的操作开始前调用：重建会丢东西时拒绝。 */
export async function guard(card) {
  if (!(await card.fenestra())) return;
  const { state } = await check(card);
  if (state === 'packed') {
    fail('package-only', '卡上的插件只在启动包 BOOTPKG.BIN 里，没有单独的 .wlm 文件，现在改动会丢掉它们，所以没有写入。请用制作这张卡的工具更新，或先把各插件的 .wlm 放回卡上');
  }
  if (state === 'newer') {
    fail('package-newer', '启动包 BOOTPKG.BIN 里有安装器不认识的内容，或者已经损坏，改动可能丢掉里面的插件，所以没有写入。请用制作这张卡的工具更新');
  }
}

/** 启动包的格式版本、插件数和是否带中文字库，只用来显示。 */
export async function summary(dir) {
  const data = await packageOf(dir);
  if (!data) return null;
  try {
    if (isV2(data)) {
      const pack = await switches.Package.parse(data);
      return { version: 2, modules: pack.plugins.length, hasFont: pack.font.length > 0 };
    }
    return { version: 1, modules: (await parse(data)).entries.length, hasFont: Boolean(u32(data, 32) & FLAG_FONT) };
  } catch (e) {
    if (e instanceof M6Error) return null;
    throw e;
  }
}

/**
 * 相机实际使用的 Port：`BOOT.BIN` 是组合包时取它内置的，否则取 `PORTS/P_236BBD.BIN`。
 * 其他机型的 Port 不采用。
 */
export async function portFile(fenestra) {
  const boot = await fenestra.findFile(BOOT);
  if (boot) {
    const data = await read(boot);
    if (declaresFpb1(data)) {
      checkCore(data);
      return embeddedPort(data);
    }
  }
  const ports = await fenestra.findDir('PORTS');
  const entry = await ports?.findFile(PORT);
  if (!entry) return null;
  const data = await read(entry);
  if (data.length < 48 || textOf(data.subarray(0, 4)) !== 'FNP1') fail('bad-port', `${PORT} 不是有效的 Port 文件`);
  return data;
}

/** Port 对应的目标固件身份。 */
export const portIdentity = async (fenestra) => (await portFile(fenestra))?.slice(16, 48) ?? null;

/** 模块自带的身份（字节 24..56）。可移植模块的身份与目标固件不同，这是正常的。 */
export const moduleIdentity = (data) => (data.length >= 56 ? data.slice(24, 56) : null);

async function resolveIdentity(fenestra, files) {
  const port = await portIdentity(fenestra);
  if (port) return port;
  const ids = files.map(([, data]) => moduleIdentity(data));
  if (ids[0] && ids.every((id) => id && same(id, ids[0]))) return ids[0];
  return fail('no-identity', `缺少 PORTS/${PORT}，且各模块的身份不一致，无法生成启动包`);
}

/** 插件目录里所有启用且不冲突的模块，按加载顺序。 */
async function enabled(plugins) {
  const found = new Map();
  for (const [stem, copies] of await group(plugins)) {
    if (stateOf(copies) === 'enabled') found.set(stem, await read(copies[0]));
  }
  return order([...found.keys()]).map((name) => [name, found.get(name)]);
}

/** 按卡上现状重建启动包；没有启用的模块则删除。返回条目数。`FXBPKG02` 保持原样。 */
export async function sync(txn) {
  const fixed = await editable(txn.card);
  if (fixed) return fixed.plugins.length;
  const dir = await txn.card.requireFenestra();
  const files = await enabled(await txn.card.plugins());
  if (!files.length) {
    await dropPackage(txn);
    return 0;
  }
  const image = await build(files, await resolveIdentity(dir, files));
  await parse(image);
  await txn.put(dir, BOOTPKG, image);
  return files.length;
}

/** 删除（带备份）启动包，相机会退回逐个文件加载。 */
export async function dropPackage(txn) {
  const dir = await txn.card.requireFenestra();
  if (await dir.find(BOOTPKG)) await txn.remove(dir, BOOTPKG);
}

/**
 * 只读检查启动包是否与卡上的模块一致。返回 `{state, reason}`，`state` 是
 * `empty`（没有启用的模块，也没有启动包）、`fresh`、`missing`、`stale`、`corrupt`，
 * 以及插件只在包里的 `packed`（旧格式）、`static`（`FXBPKG02`）与 `newer`（不认识）。
 */
export async function check(card) {
  const dir = await card.requireFenestra();
  const files = await enabled(await card.plugins());
  const entry = await dir.find(BOOTPKG);
  if (!entry) return { state: files.length ? 'missing' : 'empty' };
  const data = await read(entry, LIMIT);
  if (isV2(data)) return { state: (await editable(card)) ? 'static' : 'newer' };
  try {
    const { identity, entries } = await parse(data);
    if (!(await loose(card)).size) return { state: 'packed' };
    const key = (name, sha) => `${name} ${sha}`;
    const live = await Promise.all(files.map(async ([n, d]) => key(n, hex(await sha256(d)))));
    const packed = entries.map((e) => key(e.name, e.sha256));
    if (live.join() !== packed.join()) {
      const names = files.map(([n]) => n);
      const changed = [
        ...names.filter((_, i) => !packed.includes(live[i])),
        ...entries.map((e) => e.name).filter((n) => !names.includes(n)),
      ];
      return { state: 'stale', reason: changed.join('、') || '加载顺序不同' };
    }
    try {
      const ok = same(await resolveIdentity(dir, files), identity);
      return ok ? { state: 'fresh' } : { state: 'stale', reason: '目标固件身份不同' };
    } catch (e) {
      if (!(e instanceof M6Error)) throw e;
      return { state: 'stale', reason: e.message };
    }
  } catch (e) {
    if (!(e instanceof M6Error)) throw e;
    return { state: 'corrupt', reason: e.message };
  }
}
