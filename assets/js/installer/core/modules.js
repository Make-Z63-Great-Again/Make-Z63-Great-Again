// `.wlm` 插件：列出、安装、卸载、启停与还原。每次变更同步 `BOOTPKG.BIN`。
//
// 插件只在 `FXBPKG02` 启动包里的卡由 `static.js` 直接改包，不从 `.wlm` 重建。

import * as bootpkg from './bootpkg.js';
import { FENESTRA, FILE_LIMIT, PLUGINS, fact, read, sameName, stat } from './card.js';
import { checkStem, parseName } from './names.js';
import { Static, Switches } from './static.js';
import { MAGIC as MAGIC_V2 } from './switches.js';
import * as txn from './txn.js';
import { BOOT, BOOTPKG, MANIFEST, PORT } from './txn.js';
import { M6Error, bytesOf, fail, hex, same, sha256hex, textOf } from './util.js';

/** 受管文件总量上限。 */
const TOTAL_LIMIT = 64 * 1024 * 1024;

/** 主名 → 该插件的全部副本。 */
export async function group(dir) {
  const out = new Map();
  for (const entry of await dir.list()) {
    const parsed = entry.isDir ? null : parseName(entry.name);
    if (parsed) out.set(parsed.stem, [...(out.get(parsed.stem) ?? []), entry]);
  }
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : 1)));
}

const isOn = (entry) => parseName(entry.name).enabled;
/** `conflict`：启用与停用的副本并存，相机两份都不会加载。 */
export const stateOf = (copies) => (copies.length > 1 ? 'conflict' : isOn(copies[0]) ? 'enabled' : 'disabled');

export async function inventory(card) {
  const fenestra = await card.requireFenestra();
  const dir = await card.plugins();
  // 损坏的 Port 由 runtime.js 的 `onCard` 报告，不能妨碍读取状态和重新安装。
  const port = await bootpkg.portIdentity(fenestra).catch(() => null);
  const native = (data) => {
    const id = bootpkg.moduleIdentity(data);
    return port && id ? same(id, port) : null;
  };
  let modules = [];
  for (const [stem, copies] of await group(dir)) {
    const main = await stat(copies.find(isOn) ?? copies[0]);
    const data = await read(main);
    modules.push({
      stem,
      state: stateOf(copies),
      files: copies.map((e) => e.name),
      bytes: main.bytes,
      sha256: await sha256hex(data),
      modifiedMs: main.modifiedMs,
      /** 模块头里的身份是否等于 Port 的固件身份；没有 Port 时为空。 */
      native: native(data),
      /** 相机里的开关（`GATE.CFG`）；不知道时为空。 */
      switched: null,
    });
  }
  const inside = async ({ stem, data }, state, switched) => ({
    stem, state, files: [], bytes: data.length, sha256: await sha256hex(data), modifiedMs: null, native: native(data), switched,
  });
  const pack = await bootpkg.editable(card);
  if (pack) {
    const switches = await Switches.read(fenestra);
    // 相机不看包外的文件：同名的是多余的，其余的等于停用。
    modules = modules.filter((m) => !pack.find(switches.stem(m.stem))).map((m) => ({ ...m, state: 'disabled' }));
    for (const p of pack.plugins) modules.push(await inside(p, 'enabled', switches.on(p.stem)));
  } else {
    for (const { name, data } of await bootpkg.packed(card)) modules.push(await inside({ stem: name, data }, 'packed', null));
  }
  modules.sort((a, b) => (a.stem < b.stem ? -1 : 1));
  const about = await bootpkg.summary(fenestra);
  const nested = dir.path !== fenestra.path;
  return {
    modules,
    /** 相机读取插件的目录，相对卡的根目录。 */
    dir: nested ? `${FENESTRA}/${PLUGINS}` : FENESTRA,
    /** 放在 `FENESTRA` 根目录、但相机因为有 `PLUGINS` 而不会读取的插件。 */
    ignored: nested ? [...(await group(fenestra)).values()].flat().map((e) => e.name) : [],
    package: await bootpkg.check(card),
    packageVersion: about?.version ?? null,
    packageModules: about?.modules ?? null,
    packageHasFont: about?.hasFont ?? false,
    portIdentity: port && hex(port),
    gate: await fact(fenestra, 'GATE.CFG'),
  };
}

// 参考资料没有给出 .wlm 的魔数，这里只排除已知的其他格式。
const FOREIGN = [
  ['ZPLUGIN\0', 'ZFlashCore 插件（.zplugin）'],
  ['FXBPKG01', '启动包'],
  [textOf(MAGIC_V2), '启动包'],
  ['FNP1', 'Fenestra Port'],
  ['FNB3', 'Fenestra BOOT.BIN'],
  ['NISI', 'LI 固件'],
  ['PK\x03\x04', 'ZIP 压缩包'],
  ['MZ', 'Windows 程序'],
].map(([magic, what]) => [bytesOf(magic), what]);

/** 针对一张卡检查源文件，只读。返回它在这张卡上的 `{stem, sha256}`。 */
export async function checkFor(card, fileName, data, expected = null) {
  const fixed = await Static.open(card);
  // 名字由 Port 决定，不受卡的格式限制。
  const found = await checkSource(fileName, data, expected, fixed ? 'exfat' : card.fs);
  return fixed ? { ...found, stem: fixed.add(found.stem, data) } : found;
}

/** 安装前检查源文件，不碰卡。返回 `{stem, sha256}`。 */
export async function checkSource(fileName, data, expected, fs) {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith('.wlm')) fail('not-wlm', `${fileName} 不是 .wlm 插件`);
  const stem = lower.slice(0, -4);
  checkStem(stem, fs);
  if (data.length < 56) fail('bad-wlm', '文件太短，不是完整的 .wlm 插件');
  if (data.length > FILE_LIMIT) fail('too-large', '插件超过 16 MiB 上限');
  const foreign = FOREIGN.find(([magic]) => same(data.subarray(0, magic.length), magic));
  if (foreign) fail('bad-wlm', `内容是${foreign[1]}，不是 .wlm 插件`);
  const sha256 = await sha256hex(data);
  if (expected && expected !== sha256) {
    fail('sha-mismatch', `SHA-256 不符，文件可能损坏或被替换。实际为 ${sha256}`);
  }
  return { stem, sha256 };
}

export const change = ({ value, receipt }, stem = '', sha256 = null) => ({
  stem,
  sha256,
  /** 启动包里的模块数；0 表示没有启动包。 */
  packaged: value.packaged,
  warning: value.warning ?? null,
  receipt,
});

export async function install(card, fileName, data, expected = null) {
  const fixed = await Static.open(card);
  if (fixed) {
    const { stem, sha256 } = await checkSource(fileName, data, expected, 'exfat');
    return change(await fixed.install(card, stem, data), fixed.stem(stem), sha256);
  }
  const { stem, sha256 } = await checkSource(fileName, data, expected, card.fs);
  await bootpkg.guard(card);
  const dir = await card.plugins();
  const others = [...(await group(dir))].filter(([s]) => s !== stem).flatMap(([, copies]) => copies);
  const used = (await Promise.all(others.map(stat))).reduce((n, e) => n + e.bytes, 0);
  if (used + data.length > TOTAL_LIMIT) fail('too-large', '插件总量会超过 64 MiB 上限');
  const done = await txn.run(card, 'install', async (t) => {
    const target = `${stem}.wlm`;
    // 清掉同名的其他副本以免冲突。
    for (const copy of (await group(dir)).get(stem) ?? []) {
      if (!sameName(copy.name, target)) await t.remove(dir, copy.name);
    }
    await t.put(dir, target, data);
    return { packaged: await bootpkg.sync(t) };
  });
  return change(done, stem, sha256);
}

async function copiesOf(dir, stem) {
  return (await group(dir)).get(stem) ?? fail('not-found', `卡上没有插件 ${stem}`);
}

export async function uninstall(card, stem) {
  const fixed = await Static.open(card);
  if (fixed) return change(await fixed.uninstall(card, stem), fixed.stem(stem));
  await bootpkg.guard(card);
  const dir = await card.plugins();
  const copies = await copiesOf(dir, stem);
  const done = await txn.run(card, 'uninstall', async (t) => {
    for (const copy of copies) await t.remove(dir, copy.name);
    return syncOrDrop(t);
  });
  return change(done, stem);
}

export async function setEnabled(card, stem, enable) {
  const fixed = await Static.open(card);
  if (fixed) return change(await fixed.setEnabled(card, stem, enable), fixed.stem(stem));
  await bootpkg.guard(card);
  const dir = await card.plugins();
  const copies = await copiesOf(dir, stem);
  const state = stateOf(copies);
  if (state === 'conflict') fail('conflict', `${stem} 有多个副本，请重新安装或卸载它`);
  if (enable) checkStem(stem, card.fs);
  const to = stem + (enable ? '.wlm' : card.fs === 'fat32' ? '.off' : '.wlm.disabled');
  const done = await txn.run(card, enable ? 'enable' : 'disable', async (t) => {
    if ((state === 'enabled') !== enable) await t.rename(dir, copies[0].name, to);
    return enable ? { packaged: await bootpkg.sync(t) } : syncOrDrop(t);
  });
  return change(done, stem);
}

/** 手动重建启动包。 */
export async function rebuild(card) {
  await bootpkg.guard(card);
  return change(await txn.run(card, 'rebuild', async (t) => ({ packaged: await bootpkg.sync(t) })));
}

/**
 * 移除插件是恢复手段，不能因为启动包生成不了就卡住：此时删掉旧包，
 * 相机会退回逐个加载 `.wlm`。
 */
export async function syncOrDrop(t) {
  try {
    return { packaged: await bootpkg.sync(t) };
  } catch (e) {
    if (!['no-identity', 'bad-port', 'bad-bootpkg'].includes(e.code)) throw e;
    await bootpkg.dropPackage(t);
    return { packaged: 0, warning: `启动包未重建，已移除旧包，相机会逐个加载插件。原因：${e.message}` };
  }
}

/** Core 或 Port。 */
export const isRuntime = (name) => sameName(name, BOOT) || sameName(name, PORT);
const isPackage = (name) => sameName(name, BOOTPKG);

export async function putRuntime(t, name, data) {
  await t.put(sameName(name, BOOT) ? await t.fenestra() : await t.ports(), name, data);
}

/** 备份里的启动包是不是 `FXBPKG02`。旧格式只是缓存，不需要还原。 */
async function holdsPlugins(dir) {
  const entry = await dir.findFile(BOOTPKG);
  return Boolean(entry) && same((await read(entry, TOTAL_LIMIT)).subarray(0, 8), MAGIC_V2);
}

async function manifestOf(dir) {
  const entry = (await dir.findFile(MANIFEST)) ?? fail('manifest', '备份缺少清单');
  try {
    const { operation, createdMs, files } = JSON.parse(textOf(await read(entry, 1024 * 1024)));
    if (typeof operation !== 'string' || !Number.isFinite(createdMs)) throw new Error('缺少字段');
    if (!files.every((f) => typeof f.name === 'string' && typeof f.sha256 === 'string')) throw new Error('文件列表');
    return { operation, createdMs, files };
  } catch (e) {
    if (e instanceof M6Error) throw e;
    return fail('manifest', `备份清单损坏：${e.message}`);
  }
}

/** 本程序留下的备份，新的在前。 */
export async function backups(card) {
  const fenestra = await card.fenestra();
  const root = fenestra && (await txn.backupRoot(fenestra));
  const out = [];
  for (const entry of (await root?.list()) ?? []) {
    if (!entry.isDir) continue;
    try {
      const dir = await root.findDir(entry.name);
      const { operation, createdMs, files } = await manifestOf(dir);
      const names = files.map((f) => f.name);
      out.push({
        id: entry.name,
        operation,
        createdMs,
        files: names,
        /** 含有插件、`BOOT.BIN` 或 Port，可以还原。 */
        restorable: names.some((n) => parseName(n) || isRuntime(n)) || (names.some(isPackage) && (await holdsPlugins(dir))),
      });
    } catch (e) {
      if (!(e instanceof M6Error)) throw e;
    }
  }
  return out.sort((a, b) => b.createdMs - a.createdMs || (a.id < b.id ? 1 : -1));
}

/** 备份里的一个文件，按清单核对。 */
export async function backedUp(card, id, name) {
  const root = await txn.backupRoot(await card.requireFenestra());
  const known = (await root?.list())?.find((e) => e.isDir && e.name === id) ?? fail('not-found', `没有备份 ${id}`);
  const source = await root.findDir(known.name);
  const file = (await manifestOf(source)).files.find((f) => sameName(f.name, name)) ?? fail('not-found', `备份里没有 ${name}`);
  return readBack(source, file);
}
async function readBack(source, { name, sha256 }) {
  const entry = (await source.findFile(name)) ?? fail('backup-damaged', `备份缺少 ${name}`);
  const data = await read(entry);
  if ((await sha256hex(data)) !== sha256) fail('backup-damaged', `备份中的 ${name} 已损坏`);
  return data;
}

/** 把备份里的插件、Core 与 Port 放回卡上，并重建启动包。备份先按清单校验 SHA-256。 */
export async function restore(card, id) {
  await bootpkg.guard(card);
  const fixed = await Static.open(card);
  const dir = await card.plugins();
  const root = await txn.backupRoot(await card.requireFenestra());
  const known = (await root?.list())?.find((e) => e.isDir && e.name === id);
  if (!known) fail('not-found', `没有备份 ${id}`);
  const source = await root.findDir(id);
  const files = [];
  for (const { name, sha256 } of (await manifestOf(source)).files) {
    if (!parseName(name) && !isRuntime(name) && !(fixed && isPackage(name))) continue;
    files.push([name, await readBack(source, { name, sha256 })]);
  }
  if (!files.length) fail('nothing-to-restore', '这个备份里没有可以还原的文件');
  if (fixed) {
    const { stems, ...done } = await fixed.restore(card, files);
    return change(done, stems.join('、'));
  }
  const stems = files.map(([name]) => parseName(name)?.stem);
  const done = await txn.run(card, 'restore', async (t) => {
    for (const stem of stems.filter(Boolean)) {
      for (const copy of (await group(dir)).get(stem) ?? []) {
        if (!files.some(([name]) => sameName(name, copy.name))) await t.remove(dir, copy.name);
      }
    }
    for (const [name, data] of files) {
      if (isRuntime(name)) await putRuntime(t, name, data);
      else await t.put(dir, name, data);
    }
    return syncOrDrop(t);
  });
  return change(done, files.map(([name], i) => stems[i] ?? name).join('、'));
}
