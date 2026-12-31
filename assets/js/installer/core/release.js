// 从官方发布取文件：选版本、下载、校验。
//
// GitHub 不允许网页直接下载发布附件，所以附件在本站有一份镜像
// （`assets/packages/releases/`，由 scripts/sync-releases.mjs 同步）。版本列表与摘要
// 仍向 GitHub 实时查询：镜像文件必须与 GitHub 公布的 SHA-256 一致才会使用。
// 查不到 GitHub 时退回随镜像保存的版本列表，并在 `source` 里说明。

import { fail, parseSha, sha256hex, wrap } from './util.js';
import { splitTag } from './version.js';

export const OWNER = 'Make-Z63-Great-Again';
export const SUMS = 'SHA256SUMS.txt';
/** 单个下载的上限。 */
export const PACKAGE_LIMIT = 64 * 1024 * 1024;
export const TEXT_LIMIT = 256 * 1024;

const SAFE_TAG = /^[A-Za-z0-9_@-]+(\.[A-Za-z0-9_@-]+)*$/;
/** 标签会拼进网址，只接受普通的版本号字符。 */
const usable = (r) => !r.draft && SAFE_TAG.test(r.tag_name ?? '');
/** 稳定版：没有标为预发布，版本号也不带 `-beta` 之类的后缀。编号里的 `-` 不算。 */
export const isStable = (r) => !r.prerelease && !(splitTag(r.tag_name)?.[1] ?? r.tag_name).includes('-');
export const pageOf = (repo, tag) => `https://github.com/${OWNER}/${repo}/releases/tag/${tag}`;
export const apiOf = (repo) => `https://api.github.com/repos/${OWNER}/${repo}/releases?per_page=50`;

/** 浏览器里的网络来源。测试用合成数据代替。`base` 是镜像目录，以 `/` 结尾。 */
export function browserWeb(base) {
  const get = async (url, options) => {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(60_000), credentials: 'omit', ...options });
    } catch (e) {
      throw wrap(e, '下载失败');
    }
    if (!response.ok) fail('http', `下载失败：服务器返回 ${response.status}`);
    return response;
  };
  return {
    mirror: async () => (await get(new URL('releases.json', base), { cache: 'no-cache' })).json(),
    json: async (url) => (await get(url, { signal: AbortSignal.timeout(10_000) })).json(),
    text: async (url) => (await get(url, { signal: AbortSignal.timeout(10_000) })).text(),
    file: async (repo, tag, name) =>
      new Uint8Array(await (await get(new URL(`${repo}/${tag}/${name}`, base))).arrayBuffer()),
  };
}

/** 下载一个附件，并核对公布的 SHA-256。`name` 可以是文件名或匹配函数。 */
export async function download(web, repo, release, name) {
  const asset = release.assets?.find((a) => (typeof name === 'function' ? name(a.name) : a.name === name));
  if (!asset) fail('no-package', `${release.tag_name} 没有附带${typeof name === 'function' ? '需要的文件' : ` ${name}`}`);
  if (!asset.digest?.startsWith('sha256:')) {
    fail('no-digest', `GitHub 没有公布 ${asset.name} 的 SHA-256，无法校验`);
  }
  const want = parseSha(asset.digest.slice(7));
  const data = await web.file(repo, release.tag_name, asset.name);
  if (data.length > PACKAGE_LIMIT || (await sha256hex(data)) !== want) {
    fail('sha-mismatch', `${asset.name} 与公布的 SHA-256 不符，没有使用`);
  }
  return data;
}

/**
 * 列出发布，新的在前：`{releases, have, source}`。`have` 是本站有镜像的标签；
 * `source` 为 `github` 或 `site`。
 */
export async function list(web, repo) {
  const index = await web.mirror();
  const mirrored = index.repos?.[repo] ?? [];
  let found = mirrored;
  let source = 'site';
  try {
    const live = await web.json(apiOf(repo));
    if (Array.isArray(live)) [found, source] = [live, 'github'];
  } catch {
    // 查不到、中途超时或返回的不是 JSON，都改用站内的清单。
  }
  // ISO 8601 时间可以直接按文字比较。
  const releases = found.filter(usable).sort((a, b) => ((a.published_at ?? '') < (b.published_at ?? '') ? 1 : -1));
  return { releases, have: new Set(mirrored.map((r) => r.tag_name)), source, index };
}
export const newerOf = (repo, release) => ({ tag: release.tag_name, url: pageOf(repo, release.tag_name) });

/**
 * 取最新的稳定版并交给 `fetchOne`；`test` 为真时也考虑测试版。`fits` 可以只看其中一部分发布。
 *
 * 返回 `{release, test, newer, source}`：`test` 是最新的测试版标签；`newer` 是 GitHub
 * 上已发布、但本站还没有同步的版本；`source` 为 `github` 或 `site`。
 */
export async function newest(web, repo, test, fetchOne, fits = () => true) {
  const { releases: all, have, source } = await list(web, repo);
  const releases = all.filter(fits);
  const wanted = releases.filter((r) => test || isStable(r));
  const at = wanted.findIndex((r) => have.has(r.tag_name));
  const picked = wanted[at];
  return {
    release: picked ? await fetchOne(picked) : null,
    test: releases.find((r) => !isStable(r))?.tag_name ?? null,
    newer: wanted.length && at !== 0 ? newerOf(repo, wanted[0]) : null,
    source,
  };
}

/** `<sha256>  <路径>`，每行一个。 */
export function sumsOf(text) {
  const out = new Map();
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const [, sha, path] = /^(\S+)\s+\*?(.+)$/.exec(line) ?? badPackage(`${SUMS} 格式不对`);
    if (out.has(path)) badPackage(`${SUMS} 重复列出 ${path}`);
    out.set(path, parseSha(sha));
  }
  return out;
}

export const badPackage = (reason) => fail('bad-package', `压缩包不可用：${reason}`);
