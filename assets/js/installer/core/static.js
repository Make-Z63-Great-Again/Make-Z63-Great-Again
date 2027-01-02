// 插件只在 `FXBPKG02` 启动包里的卡：直接改包。
//
// 停用是把插件从包里拿出来，存成相机不读的 `.off`；启用是放回去。

import * as bootpkg from './bootpkg.js';
import { read, sameName } from './card.js';
import { group, isRuntime, putRuntime } from './modules.js';
import { parseName } from './names.js';
import { Package, slotOf, slots, switchedOn } from './switches.js';
import * as txn from './txn.js';
import { M6Error, fail, same } from './util.js';

const missing = (stem) => fail('not-found', `卡上没有插件 ${stem}`);

/** Port 认识的插件，以及相机里各自的开关。 */
export class Switches {
  constructor(table, mask) {
    Object.assign(this, { table, mask });
  }

  static async read(fenestra) {
    const port = await bootpkg.portFile(fenestra).catch(() => null);
    const entry = await fenestra.findFile('GATE.CFG');
    const gate = entry && (await read(entry, 64).catch(() => null));
    return new Switches(port ? slots(port) : [], gate && switchedOn(gate));
  }

  /** 启动包里用的名字。发布的文件可能以编号命名。 */
  stem(name) {
    return slotOf(this.table, name)?.stem ?? name;
  }

  on(stem) {
    const slot = this.table.find((s) => s.stem === stem);
    return slot && slot.bit !== null && this.mask !== null ? ((this.mask >> BigInt(slot.bit)) & 1n) === 1n : null;
  }

  slot(name) {
    if (!this.table.length) fail('port-unfit', '读不出卡上的 Port 认识哪些插件，不能往启动包里加。已有的插件仍然可以停用或卸载');
    return slotOf(this.table, name)
      ?? fail('unknown-plugin', `卡上的 Port 不认识插件 ${name}。放进启动包会让相机一个插件都不加载，所以没有写入。请先更新 Port`);
  }
}

export class Static {
  constructor(pack, switches, dir, port) {
    Object.assign(this, { pack, switches, dir, port });
  }

  /** 这张卡不是这种启动包时为 `null`。 */
  static async open(card) {
    const pack = await bootpkg.editable(card);
    if (!pack) return null;
    const fenestra = await card.requireFenestra();
    // Port 损坏时加不了插件，但不能妨碍卸载。
    const port = await bootpkg.portFile(fenestra).catch(() => null);
    return new Static(pack, await Switches.read(fenestra), await card.plugins(), port ?? new Uint8Array());
  }

  stem(name) {
    return this.switches.stem(name);
  }

  /** 同一个插件在包外的副本，启用名在前。 */
  async #loose(stem) {
    const all = [...(await group(this.dir))].filter(([name]) => this.stem(name) === stem).flatMap(([, copies]) => copies);
    return all.sort((a, b) => Number(parseName(b.name).enabled) - Number(parseName(a.name).enabled));
  }

  async #clear(t, stem, keep = null) {
    for (const copy of await this.#loose(stem)) if (!keep || !sameName(copy.name, keep)) await t.remove(this.dir, copy.name);
  }

  /** 加进内存里的包，返回它在包里的名字。 */
  add(name, data) {
    const slot = this.switches.slot(name);
    this.pack.checkPort(this.port);
    this.pack.put(slot, data);
    return slot.stem;
  }

  /** 从包里拿掉。相机不接受空的启动包。 */
  #take(stem) {
    if (this.pack.plugins.length === 1 && this.pack.find(stem)) {
      fail('last-plugin', '启动包里至少要留一个插件，不能去掉最后一个');
    }
    return this.pack.remove(stem);
  }

  /** 装上了，但相机里的开关还关着。`GATE.CFG` 由相机管理，这里不改。 */
  #closed(stem) {
    return this.switches.on(stem) === false
      ? '它在相机里的开关还是关着的，请在相机的插件设置菜单里打开，再重新启动相机'
      : null;
  }

  async #run(card, operation, body, warning = null) {
    return txn.run(card, operation, async (t) => {
      await body(t);
      return { packaged: await bootpkg.putStatic(t, this.pack), warning };
    });
  }

  install(card, name, data) {
    const stem = this.add(name, data);
    return this.#run(card, 'install', (t) => this.#clear(t, stem), this.#closed(stem));
  }

  async uninstall(card, name) {
    const stem = this.stem(name);
    if (!this.#take(stem) && !(await this.#loose(stem)).length) missing(name);
    return this.#run(card, 'uninstall', (t) => this.#clear(t, stem));
  }

  async setEnabled(card, name, enable) {
    const stem = this.stem(name);
    const copies = await this.#loose(stem);
    const inside = this.pack.find(stem);
    if (!inside && !copies.length) missing(name);
    const off = `${stem}.off`;
    if (enable) {
      if (!inside) this.add(stem, await read(copies[0]));
      return this.#run(card, 'enable', (t) => this.#clear(t, stem), this.#closed(stem));
    }
    if (inside) {
      // 不认识的插件拿出来就放不回去了：它的菜单说明只在包里。
      this.pack.checkKnown(stem);
      this.#take(stem);
    }
    return this.#run(card, 'disable', async (t) => {
      if (!inside) return;
      await this.#clear(t, stem, off);
      await t.put(this.dir, off, inside.data);
    });
  }

  /** 把备份里的插件放回包里，之后加进来的不动。备份里没有包时逐个放回。 */
  async restore(card, files) {
    const named = (name) => files.find(([n]) => sameName(n, name))?.[1];
    const stems = [];
    const parked = [];
    const old = named(txn.BOOTPKG) && (await Package.parse(named(txn.BOOTPKG)).catch((e) => {
      if (e instanceof M6Error) return null;
      throw e;
    }));
    for (const plugin of old?.plugins ?? []) {
      const now = this.pack.find(plugin.stem);
      if (now && same(now.data, plugin.data) && same(now.row, plugin.row)) continue;
      this.pack.putBack(plugin);
      stems.push(plugin.stem);
    }
    for (const [file, data] of files) {
      const parsed = parseName(file);
      if (!parsed) continue;
      const stem = this.stem(parsed.stem);
      if (old?.find(stem)) continue;
      // 有包时，包外的 `.wlm` 相机本来就不读，按停用放回。
      if (parsed.enabled && !old) this.add(stem, data);
      else {
        this.#take(stem);
        parked.push([stem, data]);
      }
      stems.push(stem);
    }
    const port = named(txn.PORT);
    if (port) this.pack.checkNewPort(this.port, port);
    else this.pack.checkPort(this.port);
    const runtime = files.filter(([name]) => isRuntime(name));
    const done = await this.#run(card, 'restore', async (t) => {
      for (const stem of stems) await this.#clear(t, stem);
      for (const [stem, data] of parked) await t.put(this.dir, `${stem}.off`, data);
      for (const [name, data] of runtime) await putRuntime(t, name, data);
    });
    return { ...done, stems: [...stems, ...runtime.map(([name]) => name)] };
  }
}
