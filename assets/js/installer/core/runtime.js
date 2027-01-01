// Fenestra 的 Core（`BOOT.BIN`）与 Port（`PORTS/P_236BBD.BIN`）：取官方新版，
// 或使用本地文件，再写到卡上。
//
// 组合包把 Port 装进 `BOOT.BIN`，卡上就不再需要外置的 Port。
// 官方发布包另外核对 GitHub 摘要与 `SHA256SUMS.txt`。

import { editable, guard, portFile } from './bootpkg.js';
import { FILE_LIMIT, read } from './card.js';
import { checkCore, checkPort, embeddedPort, kindOf, versionIn } from './corefile.js';
import { syncOrDrop } from './modules.js';
import * as releases from './release.js';
import { SUMS, TEXT_LIMIT, badPackage, sumsOf } from './release.js';
import * as txn from './txn.js';
import { BOOT, PORT } from './txn.js';
import { M6Error, fail, sha256hex, textOf } from './util.js';
import { extract } from './zip.js';

export const REPO = 'M6GA-Fenestra';
const CORE_PATH = `FENESTRA/${BOOT}`;
const PORT_PATH = `FENESTRA/PORTS/${PORT}`;

const part = async (data, version = versionIn(data)) => ({ bytes: data.length, sha256: await sha256hex(data), version, data });

/** `{core, port, bundled}`。组合包的 `port` 是 Core 里内置的那一份。 */
async function asCore(data) {
  checkCore(data);
  const inner = embeddedPort(data);
  return { core: await part(data), port: inner && (await part(inner.slice())), bundled: Boolean(inner) };
}
async function asPort(data) {
  checkPort(data);
  return part(data);
}

/**
 * 卡上现有的文件：`{core, port, bundled, staleExternalPort, problem}`。
 * `problem` 说明损坏或属于其他固件的文件；`staleExternalPort` 是组合包用不到的外置 Port。
 */
export async function onCard(card) {
  const dir = await card.fenestra();
  const load = async (entry) => (entry ? read(entry) : null);
  const boot = await load(await dir?.findFile(BOOT));
  const target = await load(await (await dir?.findDir('PORTS'))?.findFile(PORT));
  const problems = [];
  const attempt = async (work, fallback) => {
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof M6Error)) throw e;
      problems.push(e.message);
      return fallback();
    }
  };
  const own = boot && (await attempt(() => asCore(boot), async () => ({ core: await part(boot), port: null, bundled: false })));
  if (own?.bundled) return { ...own, staleExternalPort: Boolean(target), problem: null };
  const port = target && (await attempt(() => asPort(target), () => part(target)));
  return { core: own?.core ?? null, port, bundled: false, staleExternalPort: false, problem: problems.join('；') || null };
}

export const load = (web, test) => releases.newest(web, REPO, test, (r) => fetchBundle(web, r));

/** 从 v0.5.4 起包名改为 `M6GA-Z63-C201-Port-<标签>.zip`，而且只发组合包。 */
const STEMS = [`${REPO}-z63-c201`, 'M6GA-Z63-C201-Port'];

/** 发布里能用的安装包，普通包在前，组合包在后。名字都对不上、但只附了一个 `.zip` 时就用它。 */
export function assetsOf(release) {
  const names = (release.assets ?? []).map((a) => a.name);
  const named = (suffix) => STEMS.map((stem) => `${stem}-${release.tag_name}${suffix}.zip`).find((n) => names.includes(n));
  const found = [named(''), named('-fpb1') ?? named('-bundled')].filter(Boolean);
  if (found.length) return found;
  const zips = names.filter((n) => /\.zip$/i.test(n));
  return zips.length === 1 ? zips : [];
}

/**
 * 普通包里 Core 与 Port 是两个文件；组合包是单个 `BOOT.BIN`。两种都有时组合包放在 `combined` 里。
 * 是哪一种以内容为准，不看名字。
 */
async function fetchBundle(web, release) {
  const [first, combined] = assetsOf(release);
  if (!first) fail('no-package', `${release.tag_name} 没有附带 Z6III C2.01 的安装包`);
  const main = await fetchOne(web, release, first);
  if (!combined) return main;
  try {
    const extra = await fetchOne(web, release, combined);
    return { ...main, combined: extra.bundled ? extra : null };
  } catch {
    // 组合包是可选的，它出问题时不妨碍用普通包。
    return main;
  }
}

async function fetchOne(web, r, name) {
  const parts = await unpack(await releases.download(web, REPO, r, name), true);
  if (!parts.core || !parts.port) badPackage(`${name} 里没有同时包含 Core 与 Port（或 FPB1 组合包）`);
  parts.core.version ??= r.tag_name;
  return {
    source: 'github',
    name,
    tag: r.tag_name,
    stable: releases.isStable(r),
    publishedAt: r.published_at ?? null,
    url: releases.pageOf(REPO, r.tag_name),
    notes: r.body ?? '',
    combined: null,
    ...parts,
  };
}

/** 读取用户选择的发布包、`BOOT.BIN` 或 Port。按内容识别，不看文件名。可以只有其中一个。 */
export async function open(name, data) {
  if (data.length > releases.PACKAGE_LIMIT) fail('too-large', `${name} 过大`);
  const local = { source: 'local', name, tag: null, stable: false, publishedAt: null, url: null, notes: '', combined: null };
  switch (kindOf(data)) {
    case 'PK\x03\x04':
      return { ...local, ...(await unpack(data, false)) };
    case 'FNB3':
      return { ...local, ...(await asCore(data)) };
    case 'FNP1':
      return { ...local, core: null, port: await asPort(data), bundled: false };
    default:
      return fail('bad-runtime', '这不是 Fenestra 的文件。请选择发布包 .zip、BOOT.BIN 或 P_236BBD.BIN');
  }
}

/** 从压缩包里取出两个文件。官方包必须带 `SHA256SUMS.txt`；本地包带了就同样核对。 */
export async function unpack(data, official) {
  // 有的包外面多一层目录。
  const inner = (raw) => {
    const name = raw.replaceAll('\\', '/');
    return [CORE_PATH, PORT_PATH, SUMS].find((want) => name === want || name.endsWith(`/${want}`));
  };
  const { found } = await extract(data, (name) => {
    const known = inner(name);
    return known && (known === SUMS ? TEXT_LIMIT : FILE_LIMIT);
  });
  const files = new Map();
  for (const [path, content] of found) {
    if (files.has(inner(path))) badPackage(`${inner(path)} 重复出现`);
    files.set(inner(path), content);
  }
  const sums = files.has(SUMS) ? sumsOf(textOf(files.get(SUMS))) : null;
  files.delete(SUMS);
  if (!files.size) badPackage('里面没有 Core 或 Z6III C2.01 的 Port');
  for (const [name, content] of sums ? files : []) {
    const want = sums.get(name) ?? badPackage(`${SUMS} 没有列出 ${name}`);
    if ((await sha256hex(content)) !== want) fail('sha-mismatch', `${name} 与 ${SUMS} 不符，没有使用`);
  }
  const [boot, target] = [files.get(CORE_PATH), files.get(PORT_PATH)];
  const own = boot ? await asCore(boot) : { core: null, port: null, bundled: false };
  const port = target ? await asPort(target) : null;
  // 组合包只有一个文件，发布时不附清单；整个压缩包已经按 GitHub 的摘要核对过。
  if (official && !sums && !own.bundled) badPackage(`缺少 ${SUMS}`);
  return own.bundled ? own : { ...own, port };
}

/** 写到卡上，并让启动包跟随新的 Port。没有 `FENESTRA` 时新建。 */
export async function install(card, bundle) {
  const before = await onCard(card);
  await guard(card);
  // 这种启动包不随 Port 重建，换上不认识它的 Port 会一个插件都不加载。
  const fixed = await editable(card);
  if (fixed && bundle.port) {
    fixed.checkNewPort(await portFile(await card.requireFenestra()).catch(() => null), bundle.port.data);
  }
  const { value, receipt } = await txn.run(card, 'fenestra', async (t) => {
    const dir = await t.fenestra();
    if (bundle.bundled) {
      await t.put(dir, BOOT, bundle.core.data);
      const ports = await txn.portsOf(dir);
      if (await ports?.find(PORT)) await t.remove(ports, PORT);
    } else {
      if (bundle.port) await t.put(await t.ports(), PORT, bundle.port.data);
      if (bundle.core) await t.put(dir, BOOT, bundle.core.data);
    }
    return syncOrDrop(t);
  });
  const now = await onCard(card);
  const ignored = !bundle.bundled && !bundle.core && before.bundled;
  const lacks = !now.core ? BOOT : !now.port ? PORT : null;
  return {
    stem: '',
    sha256: null,
    packaged: value.packaged,
    warning: value.warning
      ?? ((ignored && `卡上的 BOOT.BIN 是组合包，会忽略外置 ${PORT}；如需独立模式请同时安装通用 BOOT.BIN`)
      || (lacks && `卡上还缺少 ${lacks}，两个文件齐全才能启动`) || null),
    receipt,
  };
}
