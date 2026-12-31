// 选择存储卡，以及改动卡的几件整件事：制卡、清除启动标志、重建启动包。

import { Card, inspectRoot } from '../core/card.js';
import * as loaders from '../core/loader.js';
import * as modules from '../core/modules.js';
import * as recovery from '../core/recovery.js';
import * as runtimes from '../core/runtime.js';
import * as sapp from '../core/sapp.js';
import * as themes from '../core/themes.js';
import * as upgrades from '../core/upgrade.js';
import { fail } from '../core/util.js';
import { compareVersions } from '../core/version.js';
import { loader, runtime } from './feeds.js';
import { changeText } from './format.js';
import { signal } from './signal.js';
import { act, busy, card, env, logged, reason, say, status } from './store.js';

/** 上次用过、还要再点一次才能访问的卡 `{handle, fs}`。 */
export const remembered = signal(null);
/** 刚选中、等用户确认的文件夹 `{handle, name, fs, doubt, sure}`。 */
export const pending = signal(null);

/** Windows 的盘符带着反斜杠，有的浏览器给出空名字。 */
const nameOf = (handle) => handle.name.replace(/[\\/]+$/, '') || '存储卡';

/** 卡最外层与 FENESTRA 里有什么，用来发现拔卡、换卡和相机写入的新文件。 */
let seen = null;
async function outline(now) {
  const names = (await now.root.list()).map((e) => e.name);
  const inner = (await (await now.fenestra())?.list()) ?? [];
  return [...names, ...inner.map((e) => e.path)].join('\n');
}

export async function loadCard() {
  const now = card();
  if (!now) return status.set(null);
  try {
    const found = {
      boot: await sapp.inspect(now),
      loaders: await loaders.inspect(now),
      /** 卡上没有 FENESTRA 目录时为空。 */
      plugins: (await now.fenestra()) ? await modules.inventory(now) : null,
      fenestra: await runtimes.onCard(now),
      flag: await recovery.bootFlag(now),
    };
    seen = await outline(now);
    status.set(found);
  } catch (error) {
    status.set(null);
    throw error;
  }
}

async function use(handle, fs) {
  const now = new Card(handle, fs);
  now.name = nameOf(handle);
  pending.set(null);
  remembered.set(null);
  status.set(null);
  card.set(now);
  await env.handles?.set({ handle, fs });
  await loadCard();
}

export const READ = '读取存储卡';
async function consider(handle) {
  const { fs, doubt } = await inspectRoot(handle);
  if (fs && !doubt) return use(handle, fs);
  return pending.set({ handle, name: nameOf(handle), fs: fs ?? 'exfat', doubt, sure: !doubt });
}
/** 请用户选卡。只能在点击之后调用。 */
export const chooseCard = () =>
  act(READ, async () => {
    const handle = await env.pickDirectory();
    if (handle) await consider(handle);
  });
/** 把卡直接拖进网页。 */
export const dropCard = (handle) => act(READ, () => consider(handle));

export const confirmCard = () => act(READ, () => use(pending().handle, pending().fs));

/** 继续使用上次的卡。`silent`：只在不用再问用户时使用。 */
export async function resume(silent = false) {
  const last = remembered() ?? (await env.handles?.get());
  if (!last || card()) return;
  const wanted = { mode: 'readwrite' };
  if (silent && (await last.handle.queryPermission(wanted)) !== 'granted') return remembered.set(last);
  await act(READ, async () => {
    if (!silent && (await last.handle.requestPermission(wanted)) !== 'granted') {
      fail('denied', '没有得到读写这张卡的许可');
    }
    await use(last.handle, last.fs);
  }, silent);
}

export function forget() {
  card.set(null);
  status.set(null);
  remembered.set(null);
  void env.handles?.set(null);
}

/** 改用另一种文件系统的规则。 */
export const setFs = (fs) =>
  act(READ, async () => {
    card().fs = fs;
    await env.handles?.set({ handle: card().root.handle, fs });
    await loadCard();
  });

export const refresh = () => act('刷新', loadCard);

/** 看看卡还在不在、内容有没有变。没有变化时什么也不做，也不打扰用户。 */
export async function glance() {
  const now = card();
  if (!now || busy()) return;
  const found = await outline(now).catch(() => null);
  if (busy() || card() !== now || (found === null ? !status() : status() && found === seen)) return;
  if (found === null) return status.set(null);
  await act(READ, async () => {
    // 同一个位置可能换了另一张卡。
    if (!status()) {
      const { fs } = await inspectRoot(now.root.handle);
      if (fs) now.fs = fs;
    }
    await loadCard();
  }, true);
}

/**
 * 改动当前的卡，然后重新读取。改动失败也重新读取，因为卡可能已经不同。
 * `work` 返回一句话，或 `{text, undo}`；依次做完 `undo` 就回到改动之前。
 */
export const changeCard = (name, work) =>
  act(name, () => env.lock('card', async () => {
    const now = card() ?? fail('no-card', '请先选择存储卡');
    let done;
    try {
      done = await work(now);
    } finally {
      await loadCard().catch(() => {});
    }
    const { text, undo = [] } = typeof done === 'string' ? { text: done } : done;
    say('ok', text, undo.length ? () => void revert(now, undo) : undefined);
  }));

const revert = (was, undo) =>
  changeCard('撤销', async (now) => {
    if (now !== was) fail('changed', '已经换了一张卡，不能撤销。可以在恢复页还原');
    for (const step of undo) await step(now);
    return '已撤销';
  });

const saved = ({ receipt }) => (receipt?.backup ? `备份在 ${receipt.backup}` : '完成');

// 会改动卡的核心操作，每一件都留下记录。
export const ops = {
  makeSapp: (c) => logged('制作启动卡', async () => ({ receipt: await sapp.makeCard(c, await env.sapp()) }), saved),
  putLoader: (c, using) => logged(`放入 Loader ${using.tag}`, async () => ({ receipt: await loaders.install(c, using) }), saved),
  makeUpgrade: (c, file, using) => logged(`制作升级固件（Loader ${using.tag}）`, async () => ({ receipt: await upgrades.make(c, file, using) }), saved),
  installRuntime: (c, pack) => logged(`安装 Core 与 Port（${pack.tag ?? pack.name}）`, () => runtimes.install(c, pack), saved),
  install: (c, name, data, sha) => logged(`安装插件 ${name}`, () => modules.install(c, name, data, sha), saved),
  uninstall: (c, stem) => logged(`卸载插件 ${stem}`, () => modules.uninstall(c, stem), saved),
  enable: (c, stem, on) => logged(`${on ? '启用' : '停用'}插件 ${stem}`, () => modules.setEnabled(c, stem, on), saved),
  rebuild: (c) => logged('重建启动包', () => modules.rebuild(c), saved),
  restore: (c, id) => logged(`恢复备份 ${id}`, () => modules.restore(c, id), saved),
  addTheme: (c, theme) => logged(`安装主题 ${theme.tag}`, () => themes.install(env.web, c, theme), saved),
  removeTheme: (c, path) => logged(`删除主题 ${path}`, () => themes.remove(c, path), saved),
  restoreTheme: (c, id, path) => logged(`恢复主题 ${path}`, () => themes.restore(c, id, path), saved),
  clearFlag: (c) => logged('清除启动标志', async () => ({ receipt: await recovery.clearBootFlag(c) }), saved),
};

/** 卡上的 Core 与 Port 齐全而且可用。 */
export const runtimeReady = () => {
  const on = status()?.fenestra;
  return Boolean(on?.core && on.port && !on.problem);
};
export const cardReady = () => Boolean(status()?.boot.ready && status().loaders.length) && runtimeReady();

/** 缺少 Core 或 Port 时装上官方版本。返回装了什么；本来就齐全时为空。 */
export async function ensureRuntime(now) {
  if (runtimeReady()) return null;
  if (!runtime.listing()?.release) await runtime.load();
  const found = runtime.listing()?.release;
  if (!found) {
    fail('no-runtime', `没能取得 Core 与 Port：${runtime.failure() ?? '官方仓库还没有稳定版，可以在制卡页打开「显示测试版」'}`);
  }
  await ops.installRuntime(now, found);
  return `Core 与 Port ${found.tag}${found.stable ? '' : '（测试版）'}`;
}

/** 卡上装着的版本，写在 Port 里。 */
export const runtimeVersion = () => status()?.fenestra.port?.version ?? null;

/** 卡上的版本，组合包另外注明。 */
export function installedText() {
  const on = status()?.fenestra;
  if (on?.problem) return on.problem;
  if (!on?.core && !on?.port) return '还没有安装';
  const version = runtimeVersion() ?? '版本未知';
  if (!on.core || !on.port) return on.port ? `只有 Port ${version}` : '只有 Core';
  return `已安装 ${version}${on.bundled ? '（组合包）' : ''}`;
}

/** 与 GitHub 上的版本相比：负数是卡上较旧。不知道时为空。 */
export function runtimeAge() {
  const [now, tag] = [runtimeVersion(), runtime.listing()?.release?.tag];
  return now && tag ? compareVersions(now, tag) : null;
}

/** 卡上的 Core 与 Port 完好但较旧时，该换成的包。卡上是组合包时只换成组合包。 */
export function newerRuntime() {
  const found = runtime.listing()?.release;
  if (!found || !runtimeReady() || (runtimeAge() ?? 0) >= 0) return null;
  return !status().fenestra.bundled || found.bundled ? found : found.combined;
}

async function renew(now, pack) {
  const text = `Core 与 Port 从 ${runtimeVersion()} 更新到 ${pack.tag}${pack.stable ? '' : '（测试版）'}`;
  return { text, change: await ops.installRuntime(now, pack) };
}

export const UPDATE = '更新 Core 与 Port';
export const updateRuntime = () =>
  changeCard(UPDATE, async (now) => {
    const pack = newerRuntime();
    if (!pack) return 'Core 与 Port 不需要更新';
    const { text, change } = await renew(now, pack);
    const id = change.receipt.backup;
    return { text: [`已把 ${text}`, change.warning].filter(Boolean).join('。'), undo: id ? [(c) => ops.restore(c, id)] : [] };
  });

/** 制卡时顺带更新。卡上的本来就能用，所以更新不了也不算失败。 */
async function freshen(now) {
  try {
    if (!runtime.listing()?.release) await runtime.load();
    if (runtime.failure()) fail('no-runtime', runtime.failure());
    const pack = newerRuntime();
    if (!pack) return null;
    const { text, change } = await renew(now, pack);
    return [text, change.warning].filter(Boolean).join('。');
  } catch (error) {
    return `Core 与 Port 保持 ${runtimeVersion() ?? '原样'}，没能更新：${reason(error)}`;
  }
}

/** 升级文件写好以后，补齐或更新 Core 与 Port。返回整件事的结果，`done` 是已经做好的部分。 */
export async function withRuntime(now, done, ...more) {
  let added;
  try {
    if (runtimeReady()) added = await freshen(now);
    else added = `装上了 ${await ensureRuntime(now)}`;
  } catch (error) {
    fail('no-runtime', `${done}，但${reason(error)}。可以稍后再点一次，或把本地文件拖进来`);
  }
  return [done, added, ...more].filter(Boolean).join('。');
}

export const MAKE = '一键制卡';
export const makeCard = () =>
  changeCard(MAKE, async (now) => {
    const done = status()?.boot.ready ? null : await ops.makeSapp(now);
    const { text, why } = await putLoader(now);
    const all = await withRuntime(now, '启动文件已就绪', text, done?.receipt.backup && `原来的启动文件备份在 ${done.receipt.backup}`);
    if (why) fail('no-loader', `${all}。但没能放入 Loader：${why}。可以稍后再点一次`);
    return all;
  });

/** 卡上的 Loader 与官方的不同时，该换成的版本。卡上还没有时也算。 */
export function newerLoader() {
  const found = loader.listing()?.release;
  return found && !status()?.loaders.some((l) => l.sha256 === found.sha256) ? found : null;
}

/** SAPP 从根目录里选 Loader 来安装。卡上已经有时，换不了新的也不算失败。 */
async function putLoader(now) {
  const [had] = status()?.loaders ?? [];
  try {
    if (!loader.listing()?.release) await loader.load();
    if (!loader.listing()?.release) fail('no-loader', loader.failure() ?? '官方仓库还没有稳定版');
    const found = newerLoader();
    if (!found) return {};
    await ops.putLoader(now, found);
    return { text: `放入了 Loader ${found.tag}` };
  } catch (error) {
    return had ? { text: `Loader 仍是 ${had.name}，没能更新：${reason(error)}` } : { why: reason(error) };
  }
}

export const PUT = '更新 Loader';
export const updateLoader = () =>
  changeCard(PUT, async (now) => {
    const { text, why } = await putLoader(now);
    if (why) fail('no-loader', `没能放入 Loader：${why}`);
    return text ?? 'Loader 不需要更新';
  });

export const CLEAR = '清除启动标志';
export const clearFlag = () =>
  changeCard(CLEAR, async (now) => {
    const { receipt } = await ops.clearFlag(now);
    return `启动标志已清除，备份在 ${receipt.backup ?? 'BACKUP'}。相机再出现同样的问题时，先停用最近装的插件`;
  });

export const REBUILD = '重建启动包';
export const rebuild = () => changeCard(REBUILD, async (now) => changeText('已重建', await ops.rebuild(now)));
