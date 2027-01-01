#!/usr/bin/env node
// 把 GitHub 上的官方发布同步到 assets/packages/releases/，供网页安装器下载。
//
// GitHub 不允许网页直接下载发布附件，所以要在本站放一份。官方仓库发布新版本后运行：
//
//     node scripts/sync-releases.mjs
//
// Loader 与 Fenestra 只留最新的稳定版和最新的测试版（比稳定版新才留）；插件留整包和之后
// 单独发布的插件；主题每个留最新的一次。附件必须与 GitHub 公布的 SHA-256 一致，
// 安装器使用时还会再核对一次。设置环境变量 GITHUB_TOKEN 可以提高查询额度；
// 需要走代理时设置 HTTPS_PROXY 和 NODE_USE_ENV_PROXY=1。

import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as catalog from '../assets/js/installer/core/catalog.js';
import { OWNER, SUMS, TEXT_LIMIT, apiOf, isStable, sumsOf } from '../assets/js/installer/core/release.js';
import * as loader from '../assets/js/installer/core/loader.js';
import * as runtime from '../assets/js/installer/core/runtime.js';
import * as themes from '../assets/js/installer/core/themes.js';
import * as upgrade from '../assets/js/installer/core/upgrade.js';
import { parseSha, sha256hex, sleep, textOf } from '../assets/js/installer/core/util.js';
import { extract } from '../assets/js/installer/core/zip.js';
import { syncDocs } from './sync-docs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'packages', 'releases');

async function get(url) {
  const token = process.env.GITHUB_TOKEN;
  const api = url.startsWith('https://api.github.com/');
  let response;
  // GitHub 偶尔返回 5xx 或断线，隔一会儿再试。
  for (let i = 0; i < 6 && !(response?.status < 500); i += 1) {
    if (i) await sleep(i * 2000);
    response = await fetch(url, {
      headers: token && api ? { authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(120_000),
    }).catch((e) => ({ status: 599, reason: e.message }));
  }
  if (!response.ok) throw new Error(`${url} 返回 ${response.reason ?? response.status}`);
  return api ? response.json() : new Uint8Array(await response.arrayBuffer());
}

const has = (r, name) => r.assets.some((a) => a.name === name);

/** 最新的测试版（比稳定版新才留）和最新的稳定版。 */
function newest(list) {
  const stable = list.find(isStable);
  const test = list.find((r) => !isStable(r));
  return [test && (!stable || test.published_at > stable.published_at) ? test : null, stable].filter(Boolean);
}
const union = (...lists) => [...new Set(lists.flat())].filter(Boolean);
const all = ({ base, singles }) => [base, ...singles];

/** 每个仓库留哪些发布、每次发布留哪些附件。 */
const REPOS = {
  [upgrade.REPO]: {
    // 差分给官方通道，`.zplugin` 给 SAPP。不是每个版本两样都有。
    keep: (list) => union(newest(list.filter((r) => has(r, upgrade.ASSET))), newest(list.filter(loader.assetOf))),
    names: (r) => [has(r, upgrade.ASSET) && upgrade.ASSET, loader.assetOf(r)].filter(Boolean),
  },
  [catalog.REPO]: {
    keep: (list) => {
      const usable = list.filter((r) => has(r, catalog.zipOf(r)));
      return union(all(catalog.choose(usable, true)), all(catalog.choose(usable, false)));
    },
    names: (r) => [catalog.zipOf(r), SUMS].filter((n) => has(r, n)),
  },
  [runtime.REPO]: {
    keep: (list) => newest(list.filter((r) => runtime.assetsOf(r).length)),
    names: runtime.assetsOf,
  },
  [themes.REPO]: {
    keep: (list) => union(themes.choose(list, true), themes.choose(list, false)),
    names: (r) => r.assets.map((a) => a.name),
  },
};

/** 每个插件的 `plugin.json` 与 `README.md`，取自同一个标签的源码。目录名可能与卡上的短名不同。 */
async function guides(tag, plugins) {
  const source = await get(`https://codeload.github.com/${OWNER}/${catalog.REPO}/zip/refs/tags/${tag}`);
  const { found } = await extract(source, (name) => (/^[^/]+\/plugins\/[^/]+\/(plugin\.json|README\.md)$/.test(name) ? TEXT_LIMIT : null));
  const dirs = new Map();
  for (const [path, data] of found) {
    const [, , dir, file] = path.split('/');
    dirs.set(dir, { ...dirs.get(dir), dir, ...(file === 'README.md' ? { guide: textOf(data) } : { info: JSON.parse(textOf(data)) }) });
  }
  const lower = (v) => String(v ?? '').toLowerCase();
  return Object.fromEntries(plugins.map(({ stem }) => {
    const names = ({ dir, info }) => [dir, info?.id, info?.card_stem, info?.switch?.card_stem].map(lower);
    const it = dirs.get(stem) ?? [...dirs.values()].find((d) => names(d).includes(stem)) ?? {};
    if (!it.info || !it.guide) console.warn(`  ${tag} 的 ${stem} 缺少${it.info ? '' : ' plugin.json'}${it.guide ? '' : ' README.md'}`);
    return [stem, { dir: it.dir ?? stem, info: it.info ?? null, guide: it.guide ?? '' }];
  }));
}

const files = new Map();

async function download(repo, r, name) {
  const asset = r.assets.find((a) => a.name === name);
  const data = await get(asset.browser_download_url);
  if (!asset.digest?.startsWith('sha256:') || (await sha256hex(data)) !== parseSha(asset.digest.slice(7))) {
    throw new Error(`${repo} ${r.tag_name} 的 ${name} 与公布的 SHA-256 不符`);
  }
  return data;
}

/** 近期发布过的每个插件的摘要，用来认出卡上插件的版本。 */
async function known(list) {
  const found = await Promise.all(list.slice(0, 30).map(async (r) => {
    const own = catalog.digests(r);
    if (!has(r, SUMS)) return own;
    const sums = sumsOf(textOf(await download(catalog.REPO, r, SUMS)));
    const listed = [...sums].filter(([path]) => /\.wlm$/i.test(path));
    return [...own, ...listed.map(([, sha256]) => ({ sha256, tag: r.tag_name, stable: isStable(r) }))];
  }));
  return [...new Map(found.flat().map((k) => [`${k.sha256} ${k.tag}`, k])).values()];
}

async function sync(repo) {
  const { keep, names } = REPOS[repo];
  const list = (await get(apiOf(repo))).filter((r) => !r.draft).sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
  if (repo === catalog.REPO) index.known = await known(list);
  return Promise.all(keep(list).map(async (r) => {
    const put = (name, data) => files.set(`${repo}/${r.tag_name}/${name}`, data);
    const got = new Map(await Promise.all(names(r).map(async (name) => [name, await download(repo, r, name)])));
    for (const [name, data] of got) {
      put(name, data);
      console.log(`${repo} ${r.tag_name}  ${name}  ${data.length} 字节`);
    }
    if (repo === catalog.REPO) {
      const { plugins } = await catalog.unpack(got.get(catalog.zipOf(r)), got.get(SUMS));
      put('guides.json', JSON.stringify(await guides(r.tag_name, plugins), null, 1));
    }
    return {
      tag_name: r.tag_name,
      prerelease: r.prerelease,
      published_at: r.published_at,
      body: r.body,
      assets: r.assets.filter((a) => got.has(a.name)).map(({ name, digest }) => ({ name, digest })),
    };
  }));
}

const index = { repos: {}, known: [] };
const repos = Object.keys(REPOS);
const found = await Promise.all(repos.map(sync));
repos.forEach((name, i) => { index.repos[name] = found[i]; });

// 全部下载并校验之后才替换旧的。
await mkdir(OUT, { recursive: true });
for (const name of await readdir(OUT)) if (name in REPOS) await rm(join(OUT, name), { recursive: true });
for (const [path, data] of files) {
  await mkdir(dirname(join(OUT, path)), { recursive: true });
  await writeFile(join(OUT, path), data);
}
await writeFile(join(OUT, 'releases.json'), `${JSON.stringify(index, null, 1)}\n`);
await syncDocs(index, ROOT);
