// Loader：写进相机 EG 区的卡载引导器，格式是 `.zplugin`。
//
// 这里只负责取得和检查文件；写入相机要经过 flash.js 的全部门禁。

import * as releases from './release.js';
import { fail } from './util.js';
import * as zplugin from './zplugin.js';

export const REPO = 'M6GA-Loader';
const ASSET = 'z63-ultra-c201-loader.zplugin';
/** 发布里的 Loader。文件名随版本变过，认不出旧名字时取唯一的那个 `.zplugin`。 */
export function assetOf(r) {
  const names = (r.assets ?? []).map((a) => a.name).filter((n) => n.endsWith('.zplugin'));
  return names.includes(ASSET) || names.length !== 1 ? ASSET : names[0];
}

/** 检查文件并取得 Loader。`extra` 是发布信息；没有就是本地文件。 */
export async function make(name, data, extra = {}) {
  if (data.length > zplugin.LIMIT) fail('bad-zplugin', '插件超过 128 MiB 上限');
  const plugin = await zplugin.parse(data);
  // Loader 只改 EG。改 LI 或同时改两处的插件不在本程序的范围内。
  if (plugin.members.length !== 1) fail('not-loader', '这个插件会改动多个区域，不是 Loader');
  const [one] = plugin.members;
  if (one.region !== 'EG') fail('not-loader', `这个插件改动 ${one.region}，不是 Loader`);
  return {
    source: 'local',
    name,
    tag: null,
    stable: false,
    publishedAt: null,
    url: null,
    notes: '',
    ...extra,
    bytes: data.length,
    sha256: plugin.sha256,
    changedBytes: one.changedBytes,
    data,
  };
}

/** 上传到卡、也是相机存档里记录的文件名，带上版本以便日后辨认。 */
export const cardName = (loader) => `m6ga-loader-${loader.tag ?? 'local'}.zplugin`;

export const load = (web, test) =>
  releases.newest(web, REPO, test, async (r) =>
    make(assetOf(r), await releases.download(web, REPO, r, assetOf(r)), {
      source: 'github',
      tag: r.tag_name,
      stable: releases.isStable(r),
      publishedAt: r.published_at ?? null,
      url: releases.pageOf(REPO, r.tag_name),
      notes: r.body ?? '',
    }),
  );
