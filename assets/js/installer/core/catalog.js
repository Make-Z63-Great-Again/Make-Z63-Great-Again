// 官方插件目录：发布包里的 `.wlm` 与它们的说明。
//
// 校验分三层：压缩包对 GitHub 公布的资产摘要（release.js），`.wlm` 对包内的
// `SHA256SUMS.txt`，写卡时再由 `modules.install` 核对一次。说明取自同一个标签的源码
// （同步脚本整理成 `guides.json`），取不到只会少了说明，不影响安装。

import { FILE_LIMIT } from './card.js';
import * as modules from './modules.js';
import * as releases from './release.js';
import { OWNER, SUMS, TEXT_LIMIT, badPackage, sumsOf } from './release.js';
import { M6Error, fail, textOf } from './util.js';
import { compareNumbers, splitTag } from './version.js';
import { extract } from './zip.js';

export const REPO = 'M6GA-Plugins';
/** 官方索引专用的标签，不是插件发布。 */
const INDEX_TAG = 'catalog';

const text = (v) => (typeof v === 'string' ? v : '');
const texts = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

/** 单独发布的插件的编号；整包为 `null`。 */
const single = (r) => splitTag(r.tag_name)?.[0].toLowerCase() ?? null;

/** 选出要用的整包和单独发布的插件。`list` 新的在前。没有可用的时 `base` 为空。 */
export function choose(list, test) {
  const wanted = list.filter((r) => test || releases.isStable(r));
  const seen = new Set();
  // 每个插件只留最新的一次。
  const singles = wanted.filter((r) => single(r) && !seen.has(single(r)) && seen.add(single(r)));
  const base = wanted.find((r) => !single(r));
  if (base) return { base, singles };
  // 有整包但不合要求：只列出零星几个插件会让人以为别的没有了。
  if (list.some((r) => !single(r))) return { base: null, singles: [] };
  return { base: singles[0] ?? null, singles: singles.slice(1) };
}

/**
 * 最新的整包，再换上之后单独发布的插件。返回 `{release, test, newer, source, known}`，
 * `known` 用来认卡上插件的版本：`[{sha256, tag, stable}]`。
 */
export async function load(web, test) {
  const { releases: all, have, source, index } = await releases.list(web, REPO);
  const mine = all.filter((r) => r.tag_name !== INDEX_TAG);
  const { base, singles } = choose(mine.filter((r) => have.has(r.tag_name)), test);
  const best = choose(mine, test);
  const behind = [best.base, ...best.singles].find((r) => r && !have.has(r.tag_name));
  let release = null;
  if (base) {
    const [main, ...updates] = await Promise.all([
      fetchCatalog(web, base),
      ...singles.map((r) => fetchCatalog(web, r).catch((e) => ({ failed: `${r.tag_name} 没有取到：${e.message}` }))),
    ]);
    release = main;
    for (const update of updates) merge(release, update);
  }
  return {
    release,
    test: mine.find((r) => !releases.isStable(r))?.tag_name ?? null,
    newer: behind ? releases.newerOf(REPO, behind) : null,
    source,
    known: [...(Array.isArray(index.known) ? index.known : []), ...mine.flatMap(digests)],
  };
}

/** 直接附在发布里的 `.wlm` 的摘要。 */
export const digests = (r) =>
  (r.assets ?? []).filter((a) => /\.wlm$/i.test(a.name) && a.digest?.startsWith('sha256:'))
    .map((a) => ({ sha256: a.digest.slice(7).toLowerCase(), tag: r.tag_name, stable: releases.isStable(r) }));

/** 单独发布的插件换掉整包里较旧的同一个；整包里没有的补上。 */
function merge(catalog, update) {
  if (update.failed) {
    catalog.warning = [catalog.warning, update.failed].filter(Boolean).join('。');
    return;
  }
  const is = (a, b) => a.toLowerCase() === b.toLowerCase();
  for (const item of update.plugins) {
    const at = catalog.plugins.findIndex((p) => is(p.stem, item.stem) || is(p.id, item.id));
    if (at < 0) catalog.plugins.push(item);
    else if (newer(item, catalog.plugins[at])) catalog.plugins[at] = item;
  }
  catalog.extras = [...new Set([...catalog.extras, ...update.extras])];
  catalog.warning ??= update.warning;
}

/** 先比版本号的数字；相同或看不懂时，后发布的算新。 */
const newer = (a, b) => (compareNumbers(a.version, b.version) || (a.publishedAt > b.publishedAt ? 1 : -1)) > 0;

/** 压缩包的名字：整包、单个插件，或者唯一的那个 `.zip`。 */
export function zipOf(r) {
  const names = (r.assets ?? []).map((a) => a.name);
  const zips = names.filter((n) => n.endsWith('.zip'));
  const exact = `${REPO}-${r.tag_name}.zip`;
  return zips.find((n) => n === exact) ?? zips.find((n) => n.startsWith('M6GA-Plugin-')) ?? (zips.length === 1 ? zips[0] : exact);
}

async function fetchCatalog(web, r) {
  const tag = r.tag_name;
  const outside = r.assets?.some((a) => a.name === SUMS);
  const [packed, sums, guides] = await Promise.all([
    releases.download(web, REPO, r, zipOf(r)),
    outside ? releases.download(web, REPO, r, SUMS) : null,
    web.file(REPO, tag, 'guides.json').then((d) => JSON.parse(textOf(d))).catch(() => ({})),
  ]);
  const { plugins, extras } = await unpack(packed, sums);
  const missing = plugins.filter((p) => !describe(p, guides?.[p.stem], tag)).map((p) => p.stem);
  const about = {
    tag,
    stable: releases.isStable(r),
    publishedAt: r.published_at ?? null,
  };
  for (const p of plugins) {
    // 单独发布的插件以标签为准：plugin.json 里只写 `0.3.0`，不带 `-beta.1`。
    Object.assign(p, about, { version: splitTag(tag)?.[1] ?? p.version, releasePage: releases.pageOf(REPO, tag) });
  }
  return {
    ...about,
    url: releases.pageOf(REPO, tag),
    notes: r.body ?? '',
    plugins,
    /** 包里的其他文件，安装器不复制。 */
    extras,
    /** 说明没有取到的原因。 */
    warning: missing.length ? `缺少 ${missing.join('、')} 的说明，仍然可以安装` : null,
  };
}

/** 解开发布包。每个 `.wlm` 都必须列在 `SHA256SUMS.txt`（包内的，没有时用发布里单独附的）里并且相符。 */
export async function unpack(data, outside = null) {
  const { found, others } = await extract(data, (name) =>
    name === SUMS ? TEXT_LIMIT : name.toLowerCase().endsWith('.wlm') ? FILE_LIMIT : null,
  );
  const sums = sumsOf(textOf(found.get(SUMS) ?? outside ?? badPackage(`缺少 ${SUMS}`)));
  found.delete(SUMS);
  const plugins = [];
  for (const [path, content] of [...found].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const want = sums.get(path) ?? badPackage(`${SUMS} 没有列出 ${path}`);
    let checked;
    try {
      checked = await modules.checkSource(path.split('/').pop(), content, want, 'exfat');
    } catch (e) {
      throw e instanceof M6Error ? new M6Error(e.code, `${path}：${e.message}`) : e;
    }
    const { stem, sha256 } = checked;
    if (plugins.some((p) => p.stem === stem)) badPackage(`${stem} 重复出现`);
    plugins.push({ stem, name: stem, bytes: content.length, sha256, data: content });
  }
  if (!plugins.length) badPackage('里面没有 .wlm 插件');
  return { plugins, extras: others };
}

/** 补上名称、版本与使用说明。返回说明是否齐全。 */
function describe(plugin, found, tag) {
  const { info, guide } = found ?? {};
  // 源码目录名就是插件编号，可能与卡上的短名不同，例如 nraw_tier 与 nrawtier。
  const id = text(found?.dir) || plugin.stem;
  Object.assign(plugin, {
    id,
    name: text(info?.switch?.name_zh) || text(info?.name_zh) || plugin.stem,
    version: text(info?.version),
    summary: text(info?.switch?.description) || text(info?.description_zh),
    /** 插件自报的分类，例如 `assist`；没有时为空。 */
    group: text(info?.switch?.group) || text(info?.category),
    maintainers: texts(info?.maintainers),
    requires: texts(info?.requires),
    conflicts: texts(info?.conflicts),
    minPortVersion: text(info?.min_port_version) || null,
    /** 插件的 `README.md` 原文。 */
    guide: text(guide),
    /** 同一标签的源码页。 */
    page: `https://github.com/${OWNER}/${REPO}/tree/${tag}/plugins/${id}`,
  });
  return Boolean(info && guide);
}

/** 把目录里的一个插件装到卡上。数据已在内存里，不再联网。 */
export function install(catalog, card, stem) {
  const item = catalog.plugins.find((p) => p.stem === stem) ?? fail('not-found', `${catalog.tag} 里没有插件 ${stem}`);
  return modules.install(card, `${stem}.wlm`, item.data, item.sha256);
}
