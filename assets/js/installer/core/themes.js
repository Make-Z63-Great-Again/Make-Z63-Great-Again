// 主题：每个主题在 M6GA-Themes 仓库单独发布，标签是 `<编号>-v1.0.0`，附件是
// `info.json`、`THEME.Z6T` 和 720×480 的机身截图。
//
// 这里不自己画预览，只显示随主题发布的截图。`info.json` 写明截图拍的是哪个 `THEME.Z6T`
//（SHA-256），与发布的文件对不上就不列出，免得看到的和装上的不是同一个。

import { FILE_LIMIT, read, sameName } from './card.js';
import { backedUp } from './modules.js';
import * as releases from './release.js';
import { OWNER } from './release.js';
import * as txn from './txn.js';
import { THEMES, isTheme } from './txn.js';
import { M6Error, bytesOf, cstr, fail, find, sha256hex, textOf, u32 } from './util.js';
import { splitTag } from './version.js';

export const REPO = 'M6GA-Themes';
export const INFO = 'info.json';
export const FILE = 'THEME.Z6T';
const SHOTS = 8;
const SHOT_LIMIT = 4 * 1024 * 1024;
/** 相机最多列出这么多个。 */
const ON_CARD = 32;
/** 图标表的特征，相机与 Port 都会核对。只有 C2.01 是这个值。 */
const ICONS = [0xaa8c3d5b, 6626];

const bad = (why) => fail('bad-theme', why);

export const validId = (id) => /^[A-Za-z0-9_-]{1,24}$/.test(id) && !/^(con|aux|nul|prn|com\d|lpt\d)$/i.test(id);

/** 按相机的规则检查文件头，返回相机菜单里显示的名称。其余内容由相机在应用前逐段核对。 */
export function check(d) {
  if (d.length <= 128 || String.fromCharCode(...d.subarray(0, 4)) !== 'Z6T1') bad('不是相机主题文件');
  const word = (at) => u32(d, at);
  if (word(4) < 1 || word(4) > 5 || word(8) !== 128) bad('这个主题的格式版本不受支持');
  if (word(16) !== ICONS[0] || word(20) !== ICONS[1]) bad('这个主题不适用于 Z6III C2.01');
  if (word(12) > ICONS[1] || word(24) < 128 + 16 * word(12) || word(24) + word(28) > d.length) bad('主题文件不完整');
  return textOf(cstr(d.subarray(48, 88))).trim();
}

/** 必须是相机屏幕原始大小的静态 PNG，横拍或竖拍。返回 `[宽, 高]`。 */
export function sizeOf(d) {
  if (d.length > SHOT_LIMIT) bad('截图过大');
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (d.length < 57 || png.some((b, i) => d[i] !== b)) bad('截图不是可用的 PNG');
  const view = new DataView(d.buffer, d.byteOffset);
  const size = [view.getUint32(16), view.getUint32(20)];
  const body = find(d, bytesOf('IDAT'));
  const moving = find(d.subarray(0, Math.max(body, 0)), bytesOf('acTL')) >= 0;
  if (!['720x480', '480x720'].includes(size.join('x')) || moving || body < 0) bad('截图不是 720×480 的静态截图');
  return size;
}

const id = (r) => splitTag(r.tag_name)?.[0].toLowerCase() ?? null;

/** 每个主题只取最新的一次发布；`test` 为真时也考虑测试版。 */
export function choose(list, test) {
  const seen = new Set();
  return list.filter((r) => (test || releases.isStable(r)) && id(r) && !seen.has(id(r)) && seen.add(id(r)));
}

/** 返回 `{release, test, newer, source}`，`release` 是 `{url, themes, warning}`，还没有发布时为空。 */
export async function load(web, test) {
  const { releases: all, have, source } = await releases.list(web, REPO);
  const picked = choose(all.filter((r) => have.has(r.tag_name)), test);
  const behind = choose(all, test).find((r) => !have.has(r.tag_name));
  const found = await Promise.all(picked.map((r) => fetchTheme(web, r).catch((e) => ({ tag: r.tag_name, failed: e }))));
  const themes = found.filter((t) => !t.failed);
  const lost = found.filter((t) => t.failed);
  if (lost.length && !themes.length) throw lost[0].failed;
  return {
    release: themes.length ? {
      url: `https://github.com/${OWNER}/${REPO}`,
      themes,
      warning: lost.map((t) => `${t.tag} 没有列出：${t.failed.message}`).join('。') || null,
    } : null,
    test: all.find((r) => !releases.isStable(r))?.tag_name ?? null,
    newer: behind ? releases.newerOf(REPO, behind) : null,
    source,
  };
}

/** 核对一次发布的说明与摘要，截图一并取到。也供同步脚本使用。 */
export async function fetchTheme(web, r) {
  const [wanted, version] = splitTag(r.tag_name) ?? bad('标签里没有主题编号');
  let info;
  try {
    info = JSON.parse(textOf(await releases.download(web, REPO, r, INFO)));
  } catch (e) {
    if (e instanceof M6Error) throw e;
    bad(`${INFO} 有误：${e.message}`);
  }
  if (info?.schema !== 1) bad('这个主题需要更新的安装器');
  if (typeof info.id !== 'string' || !validId(info.id)) bad('主题编号不合法');
  if (info.id !== wanted) bad(`${INFO} 里的编号 ${info.id} 与标签不一致`);
  const published = r.assets?.find((a) => a.name === FILE)?.digest?.replace(/^sha256:/, '').toLowerCase();
  if (!published) bad(`没有附带 ${FILE}`);
  if (published !== String(info.theme_sha256).toLowerCase()) bad(`截图对应的不是这次发布的 ${FILE}`);
  const shots = Array.isArray(info.previews) ? info.previews : [];
  if (!shots.length || shots.length > SHOTS) bad(`需要 1–${SHOTS} 张机身截图`);
  const line = (v, max) => (typeof v === 'string' ? [...v.trim().replace(/\s+/g, ' ')].slice(0, max).join('') : '');
  return {
    id: info.id,
    name: line(info.name, 40) || info.id,
    author: line(info.author, 40),
    summary: line(info.summary, 300),
    version,
    tag: r.tag_name,
    stable: releases.isStable(r),
    publishedAt: r.published_at ?? null,
    url: releases.pageOf(REPO, r.tag_name),
    notes: r.body ?? '',
    sha256: published,
    previews: await Promise.all(shots.map(async (shot) => {
      const data = await releases.download(web, REPO, r, String(shot?.file));
      const [width, height] = sizeOf(data);
      return { title: line(shot.title, 20), width, height, data };
    })),
    release: r,
  };
}

/** `Carbon/THEME.Z6T` 或旧的放法 `OLD.Z6T`，拆成 `[文件夹或空, 文件名]`。 */
function place(path) {
  const parts = path.split('/');
  const ok = parts.length === 2 ? validId(parts[0]) && sameName(parts[1], FILE) : parts.length === 1 && isTheme(path);
  if (!ok) fail('bad-name', `主题路径不可用：${path}`);
  return parts.length === 2 ? parts : [null, path];
}

const folderOf = async (card) => (await card.fenestra())?.findDir(THEMES) ?? null;

/** 卡上的主题 `[{path, name, sha256, bytes}]`，只列出相机会读的位置。文件不能用时 `name` 为空。 */
export async function inventory(card) {
  const root = await folderOf(card);
  const [nested, flat] = [[], []];
  for (const entry of (await root?.list()) ?? []) {
    if (entry.isDir) {
      const file = validId(entry.name) && (await (await root.findDir(entry.name)).findFile(FILE));
      if (file) nested.push([`${entry.name}/${file.name}`, file]);
    } else if (isTheme(entry.name)) flat.push([entry.name, entry]);
  }
  return Promise.all([...nested, ...flat].map(async ([path, file]) => {
    const data = await read(file);
    let name = null;
    try {
      name = check(data);
    } catch (e) {
      if (!(e instanceof M6Error)) throw e;
    }
    return { path, name, sha256: await sha256hex(data), bytes: data.length };
  }));
}

export async function install(web, card, theme) {
  return put(card, `${theme.id}/${FILE}`, await releases.download(web, REPO, theme.release, FILE));
}

async function put(card, path, data) {
  const [folder, name] = place(path);
  const shown = check(data);
  if (data.length > FILE_LIMIT) bad('主题文件过大');
  await card.requireFenestra();
  const mine = await inventory(card);
  if (mine.length >= ON_CARD && !mine.some((m) => sameName(m.path, path))) {
    fail('too-many', `相机最多列出 ${ON_CARD} 个主题，请先删掉不用的`);
  }
  const { receipt } = await txn.run(card, 'theme', async (t) => {
    let dir = await t.themes();
    if (folder) dir = await t.folder(dir, folder);
    await t.put(dir, name, data);
  });
  return { path, name: shown, receipt };
}

/** 备份后删除。 */
export async function remove(card, path) {
  const [folder, name] = place(path);
  const root = await folderOf(card);
  const dir = folder ? await root?.findDir(folder) : root;
  if (!dir) fail('not-found', `卡上没有主题 ${path}`);
  const { receipt } = await txn.run(card, 'theme-remove', (t) => t.remove(dir, name));
  // 只删得掉空文件夹，里面有用户自己的东西就留着。
  if (folder) await root.delete(folder).catch(() => {});
  return { path, name: null, receipt };
}

/** 从安装器的备份里放回原处，供「撤销」使用。 */
export const restore = async (card, backup, path) => put(card, path, await backedUp(card, backup, place(path)[1]));
