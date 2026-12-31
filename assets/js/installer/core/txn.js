// 卡上唯一的写入口。
//
// 每次改动是一个事务：先把将被覆盖或删除的文件备份到
// `FENESTRA/BACKUP/M6GA/<时间>-<操作>/` 并回读校验，再写入并回读校验。
// 事务体抛出错误就按相反顺序撤销。
//
// 可写目标是**白名单**：`GATE.CFG`、`NVM`、`S_*`、`AUDIT.LOG` 不在其中，因此任何代码路径
// 都无法改动它们。`BOOT.BIN` 只能写入，不能删除或改名；C2.01 的 Port 不能改名。

import { FENESTRA, read, sameName } from './card.js';
import { parseName } from './names.js';
import { FENESTRA_TAG, PACKAGE } from './profile.js';
import { M6Error, bytesOf, fail, same, sha256hex, wrap } from './util.js';

export const BOOTPKG = 'BOOTPKG.BIN';
export const BOOT = 'BOOT.BIN';
export const SAPP_FILE = 'SAPPM6GAPBC.bin';
export const MANIFEST = 'manifest.json';
export const BOOT_FLAG = `B_${FENESTRA_TAG}.FLG`;
export const PORT = `P_${FENESTRA_TAG}.BIN`;
const PORTS = 'PORTS';
export const THEMES = 'THEMES';
/** 主题文件：普通字母数字的名字，扩展名 `.Z6T`。 */
export const isTheme = (name) => /^[A-Za-z0-9_][A-Za-z0-9_ .-]*\.Z6T$/i.test(name) && !name.includes('..');
/** 事务里单个文件的读取上限：启动包最大 64 MiB。 */
const LIMIT = 64 * 1024 * 1024;
/** 固件文件的读取上限。 */
const FIRMWARE_LIMIT = 256 * 1024 * 1024;

/** `THEMES` 本身，或者其中一层主题文件夹。 */
function underThemes(fenestra, dir) {
  const rest = dir.path.startsWith(`${fenestra.path}/`) ? dir.path.slice(fenestra.path.length + 1).split('/') : [];
  return rest.length >= 1 && rest.length <= 2 && sameName(rest[0], THEMES);
}

/** 相机从名为 `SAPP*.BIN` 的文件启动。 */
export const isBootFile = (name) => /^SAPP.*\.BIN$/i.test(name);

/** 由安装器放在根目录的 Loader，名字里带版本。 */
export const isLoader = (name) => /^M6GA-Loader-[\w@-]+(\.[\w@-]+)*\.zplugin$/i.test(name);

/** 官方升级通道的固件文件。 */
export const isFirmware = (name) => sameName(name, PACKAGE);
/** `Z6_3_0201.OLD`、`Z6_3_0201.OLD1`……相机不会当成固件。 */
const OLD = PACKAGE.replace(/\.bin$/i, '.OLD');
const isOldFirmware = (name) => /^\d*$/.test(name.toUpperCase().slice(OLD.length)) && sameName(name.slice(0, OLD.length), OLD);

/** `20261226-080000`，UTC。 */
const compact = (ms) => new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');

export async function portsOf(fenestra) {
  const entry = await fenestra.find(PORTS);
  if (entry && !entry.isDir) fail('bad-layout', 'FENESTRA 里的 PORTS 不是文件夹');
  return entry && fenestra.findDir(PORTS);
}

/** 本程序的备份目录；没有就返回 `null`。 */
export async function backupRoot(fenestra) {
  return (await (await fenestra.findDir('BACKUP'))?.findDir('M6GA')) ?? null;
}

class Txn {
  #operation;
  #createdMs = Date.now();
  #backup = null;
  #files = [];
  #undo = [];
  changed = [];

  constructor(card, operation) {
    this.card = card;
    this.#operation = operation;
  }

  /** `FENESTRA` 目录，没有就新建。 */
  async fenestra() {
    return (await this.card.fenestra()) ?? this.#makeDir(this.card.root, FENESTRA);
  }

  /** `FENESTRA/PORTS` 目录，没有就新建。 */
  async ports() {
    const dir = await this.fenestra();
    return (await portsOf(dir)) ?? this.#makeDir(dir, PORTS);
  }

  /** `parent/name` 目录，没有就新建。 */
  async folder(parent, name) {
    return (await parent.findDir(name)) ?? this.#makeDir(parent, name);
  }
  /** `FENESTRA/THEMES` 目录，没有就新建。 */
  async themes() {
    return this.folder(await this.fenestra(), THEMES);
  }

  async #makeDir(parent, name) {
    const dir = await parent.makeDir(name);
    this.#undo.push(() => parent.delete(name));
    return dir;
  }

  /** 写入 `dir/name`。内容相同则不动，返回是否真的改了。 */
  async put(dir, name, data) {
    await this.#authorize(dir, name, 'write');
    const existing = await dir.find(name);
    if (existing) {
      const old = await read(existing, LIMIT);
      if (same(old, data)) return false;
      await this.#backUp(existing.name, old);
      this.#undo.push(() => dir.write(existing.name, old));
    } else {
      this.#undo.push(async () => {
        if (await dir.findFile(name)) await dir.delete(name);
      });
    }
    await dir.write(existing?.name ?? name, data);
    this.changed.push(`写入 ${name}`);
    return true;
  }

  /**
   * 写入固件文件。它有一百多 MiB，所以不做备份：原来的由 `known(旧内容)` 判断，
   * 认识的直接换掉，不认识的改名留着。
   */
  async putFirmware(data, known) {
    const { root } = this.card;
    await this.#authorize(root, PACKAGE, 'write');
    const existing = await root.find(PACKAGE);
    if (existing?.isDir) fail('exists', `卡上的 ${PACKAGE} 是文件夹，请先改名`);
    const old = existing && (await read(existing, FIRMWARE_LIMIT));
    if (old && same(old, data)) return;
    if (old && (await known(old))) this.#undo.push(() => root.write(existing.name, old));
    else {
      if (old) {
        const taken = (await root.list()).map((e) => e.name.toUpperCase());
        let name = OLD;
        for (let n = 1; taken.includes(name.toUpperCase()); n += 1) name = `${OLD}${n}`;
        await this.rename(root, existing.name, name);
      }
      this.#undo.push(async () => {
        if (await root.findFile(PACKAGE)) await root.delete(PACKAGE);
      });
    }
    await root.write(PACKAGE, data);
    this.changed.push(`写入 ${PACKAGE}`);
  }

  /** 备份后删除。 */
  async remove(dir, name) {
    await this.#authorize(dir, name, 'remove');
    const entry = (await dir.find(name)) ?? fail('not-found', `卡上没有 ${name}`);
    const old = await read(entry, LIMIT);
    await this.#backUp(entry.name, old);
    this.#undo.push(() => dir.write(entry.name, old));
    await dir.delete(entry.name);
    this.changed.push(`删除 ${name}`);
  }

  /**
   * 同目录改名；目标已存在就拒绝，绝不覆盖。浏览器没有可靠的改名接口，
   * 所以是「复制 → 回读校验 → 删除原文件」。
   */
  async rename(dir, from, to) {
    await this.#authorize(dir, from, 'move');
    await this.#authorize(dir, to, 'move');
    const entry = (await dir.find(from)) ?? fail('not-found', `卡上没有 ${from}`);
    if (await dir.find(to)) fail('exists', `${to} 已经存在`);
    const data = await read(entry, isFirmware(from) ? FIRMWARE_LIMIT : LIMIT);
    this.#undo.push(async () => {
      if (!(await dir.findFile(entry.name))) await dir.write(entry.name, data);
      if (await dir.findFile(to)) await dir.delete(to);
    });
    await dir.write(to, data);
    await dir.delete(entry.name);
    this.changed.push(`${from} → ${to}`);
  }

  get receipt() {
    return { backup: this.#backup?.path.split('/').pop() ?? null, changed: this.changed };
  }

  /** 撤销全部改动并把结果并入原错误，让用户知道卡现在的状态。 */
  async abort(cause) {
    let first = null;
    while (this.#undo.length) {
      try {
        await this.#undo.pop()();
      } catch (e) {
        first ??= wrap(e, '无法撤销');
      }
    }
    if (!first) return new M6Error(cause.code, `${cause.message}。卡已恢复到操作前的状态`);
    return new M6Error(
      'rollback-failed',
      `${cause.message}；回滚也失败：${first.message}。原文件的备份在 ${this.#backup?.path ?? '（无）'}`,
    );
  }

  async #authorize(dir, name, action) {
    const upper = name.toUpperCase();
    const fenestra = await this.card.fenestra();
    const plugins = fenestra && (await this.card.plugins());
    const ports = fenestra && (await portsOf(fenestra));
    const is = (other) => other?.path === dir.path;
    let allowed = false;
    if (is(plugins) && parseName(name)) {
      allowed = true;
    } else if (is(fenestra)) {
      allowed =
        (upper === BOOTPKG && action !== 'move') ||
        (upper === BOOT && action === 'write') ||
        (upper === BOOT_FLAG && action === 'remove');
    } else if (is(ports)) {
      allowed = upper === PORT && action !== 'move';
    } else if (fenestra && underThemes(fenestra, dir)) {
      allowed = isTheme(name) && action !== 'move';
    } else if (is(this.card.root)) {
      allowed =
        (action === 'write' && (upper === SAPP_FILE.toUpperCase() || isFirmware(name) || isLoader(name))) ||
        (action === 'move' && (isBootFile(name) || /^PARK\d*\.BIN$/.test(upper) || isFirmware(name) || isOldFirmware(name)));
    }
    if (!allowed) fail('protected', `${name} 受保护，安装器不会改动它`);
  }

  async #backUp(name, data) {
    if (!this.#backup) {
      const sub = async (dir, child) => (await dir.findDir(child)) ?? dir.makeDir(child);
      const base = await sub(await sub(await this.card.requireFenestra(), 'BACKUP'), 'M6GA');
      const stamp = `${compact(this.#createdMs)}-${this.#operation}`;
      const taken = (await base.list()).map((e) => e.name);
      let free = stamp;
      for (let n = 1; taken.some((t) => sameName(t, free)); n += 1) free = `${stamp}-${n}`;
      this.#backup = await base.makeDir(free);
    }
    await this.#backup.write(name, data);
    this.#files.push({ name, bytes: data.length, sha256: await sha256hex(data) });
    const manifest = { operation: this.#operation, createdMs: this.#createdMs, files: this.#files };
    await this.#backup.write(MANIFEST, bytesOf(JSON.stringify(manifest, null, 2)));
  }
}

/**
 * 在事务里执行 `body(txn)`，失败就回滚并抛出说明了卡状态的错误。
 * 返回 `{value, receipt: {backup, changed}}`；没有覆盖或删除任何文件时 `backup` 为空。
 */
export async function run(card, operation, body) {
  const txn = new Txn(card, operation);
  try {
    const value = await body(txn);
    return { value, receipt: txn.receipt };
  } catch (e) {
    throw await txn.abort(wrap(e));
  }
}
