// 根据 releases.json 的同步结果，自动更新门户文档里的版本号与发布链接。
// 只改 front-matter 版本字段（以及 Loader 正文中与旧稳定版一致的稳定版链接），
// 完整保留原有注释、缩进、features 列表、风险提示与历史版本说明。

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OWNER, isStable } from '../assets/js/installer/core/release.js';
import * as runtime from '../assets/js/installer/core/runtime.js';
import * as upgrade from '../assets/js/installer/core/upgrade.js';

const FRONT_MATTER = /^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))([\s\S]*)$/;
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const releaseUrlOf = (repo, tag) => `https://github.com/${OWNER}/${repo}/releases/tag/${tag}`;

function splitDoc(source) {
  const match = source.match(FRONT_MATTER);
  if (!match) throw new Error('文档缺少有效的 YAML front-matter');
  const [, open, fm, close, body] = match;
  const eol = open.endsWith('\r\n') ? '\r\n' : '\n';
  return { open, fm, close, body, eol };
}

function getKey(fm, key) {
  const match = fm.match(new RegExp(`^${escapeRegExp(key)}:\\s*"([^"]*)"\\s*$`, 'm'));
  return match ? match[1] : null;
}

function removeKey(fm, key, eol) {
  const lines = fm.split(eol);
  const pattern = new RegExp(`^${escapeRegExp(key)}:\\s*`);
  return lines.filter((line) => !pattern.test(line)).join(eol);
}

function setKey(fm, key, value, eol, anchor = null) {
  const entry = `${key}: "${value}"`;
  const lines = fm.split(eol);
  const pattern = new RegExp(`^${escapeRegExp(key)}:\\s*`);
  const existing = lines.findIndex((line) => pattern.test(line));
  if (existing !== -1) {
    lines[existing] = entry;
    return lines.join(eol);
  }
  if (anchor?.before) {
    const idx = lines.findIndex((line) => new RegExp(`^${escapeRegExp(anchor.before)}:\\s*`).test(line));
    if (idx !== -1) {
      lines.splice(idx, 0, entry);
      return lines.join(eol);
    }
  }
  if (anchor?.after) {
    const idx = lines.findIndex((line) => new RegExp(`^${escapeRegExp(anchor.after)}:\\s*`).test(line));
    if (idx !== -1) {
      lines.splice(idx + 1, 0, entry);
      return lines.join(eol);
    }
  }
  lines.push(entry);
  return lines.join(eol);
}

function sortByPublishedDesc(releases = []) {
  return [...releases].sort((a, b) => (a.published_at < b.published_at ? 1 : a.published_at > b.published_at ? -1 : 0));
}

/**
 * 更新 content/_M6GA/README.md 的 front-matter：
 * - 若最新稳定版存在且不旧于最新测试版，写入 version / release_url 并移除 beta_version / beta_release_url；
 * - 否则保持公测版结构，更新 beta_version / beta_release_url 并移除 version / release_url。
 */
export function syncM6gaDoc(source, fenestraReleases = []) {
  const sorted = sortByPublishedDesc(fenestraReleases);
  const stable = sorted.find(isStable) ?? null;
  const beta = sorted.find((r) => !isStable(r)) ?? null;
  if (!stable && !beta) return source;

  const { open, fm, close, body, eol } = splitDoc(source);
  const useStable = Boolean(stable && (!beta || stable.published_at >= beta.published_at));
  let nextFm = fm;

  if (useStable) {
    const tag = stable.tag_name;
    const url = releaseUrlOf(runtime.REPO, tag);
    nextFm = setKey(nextFm, 'version', tag, eol, { before: 'beta_version', after: 'plain' });
    nextFm = setKey(nextFm, 'release_url', url, eol, { after: 'version' });
    nextFm = removeKey(nextFm, 'beta_version', eol);
    nextFm = removeKey(nextFm, 'beta_release_url', eol);
  } else {
    const tag = beta.tag_name;
    const url = releaseUrlOf(runtime.REPO, tag);
    nextFm = setKey(nextFm, 'beta_version', tag, eol, { before: 'beta_plugins_url', after: 'version' });
    nextFm = setKey(nextFm, 'beta_release_url', url, eol, { after: 'beta_version' });
    nextFm = removeKey(nextFm, 'version', eol);
    nextFm = removeKey(nextFm, 'release_url', eol);
  }

  return `${open}${nextFm}${close}${body}`;
}

/**
 * 更新 content/_loader/README.md 的 front-matter 中的稳定版 version / release_url；
 * 如正文中存在与旧稳定版完全一致的 Markdown 链接 `[oldVersion](oldReleaseUrl)`，则一并更新。
 */
export function syncLoaderDoc(source, loaderReleases = []) {
  const sorted = sortByPublishedDesc(loaderReleases);
  const stable = sorted.find(isStable) ?? null;
  if (!stable) return source;

  const { open, fm, close, body, eol } = splitDoc(source);
  const oldVersion = getKey(fm, 'version');
  const oldUrl = getKey(fm, 'release_url') ?? (oldVersion ? releaseUrlOf(upgrade.REPO, oldVersion) : null);
  const newVersion = stable.tag_name;
  const newUrl = releaseUrlOf(upgrade.REPO, newVersion);

  let nextFm = setKey(fm, 'version', newVersion, eol, { after: 'plain' });
  nextFm = setKey(nextFm, 'release_url', newUrl, eol, { after: 'version' });

  let nextBody = body;
  if (oldVersion && oldVersion !== newVersion && oldUrl) {
    const oldLink = `[${oldVersion}](${oldUrl})`;
    const newLink = `[${newVersion}](${newUrl})`;
    nextBody = body.replaceAll(oldLink, newLink);
  }

  return `${open}${nextFm}${close}${nextBody}`;
}

/** 将 releases.json 的版本结果同步回门户文档文件。 */
export async function syncDocs(index, rootDir) {
  const targets = [
    { rel: join('content', '_M6GA', 'README.md'), fn: (src) => syncM6gaDoc(src, index.repos?.[runtime.REPO] ?? []) },
    { rel: join('content', '_loader', 'README.md'), fn: (src) => syncLoaderDoc(src, index.repos?.[upgrade.REPO] ?? []) },
  ];
  const updated = [];
  for (const { rel, fn } of targets) {
    const path = join(rootDir, rel);
    const before = await readFile(path, 'utf8');
    const after = fn(before);
    if (after !== before) {
      await writeFile(path, after, 'utf8');
      updated.push(rel);
      console.log(`已同步文档版本：${rel}`);
    }
  }
  return updated;
}
