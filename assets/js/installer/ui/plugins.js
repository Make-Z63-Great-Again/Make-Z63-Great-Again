// 插件的操作与文案：市场、详情和「卡上的插件」共用。

import * as modules from '../core/modules.js';
import { fail, parseSha } from '../core/util.js';
import { splitTag } from '../core/version.js';
import { changeCard, ensureRuntime, ops } from './card.js';
import { catalog } from './feeds.js';
import { changeText } from './format.js';
import { signal } from './signal.js';
import { act, card, reason, status } from './store.js';

export const same = (a, b) => a.toLowerCase() === b.toLowerCase();
export const installed = () => status()?.plugins?.modules ?? [];

/** 发布的文件以编号命名，启动包里用短名。只列两者不同的，取自 Port 里的表。 */
const SHORT = {
  ai_model_switch: 'aimodels',
  af_subject_overlay: 'afoverly',
  battery_guard: 'batguard',
  blacklevel: 'blklvl',
  debug_bridge: 'dbgbrdg',
  desqueeze: 'desq',
  grid_unlock: 'gridunlk',
  gyro_sidecar: 'gyroside',
  lang_switch: 'langsw',
  nraw_tier: 'nrawtier',
  photo_enhance: 'photenh',
  photo_look: 'photlook',
  photo_tools: 'phottool',
  pixel_shift: 'pixshift',
  raw_precapture: 'rawprec',
  safe_format: 'safefmt',
  video_color_lut: 'videocol',
};
/** 插件只在启动包里，由安装器直接改包。 */
export const packaged = () => status()?.plugins?.package.state === 'static';
const short = (stem) => SHORT[stem.toLowerCase()] ?? stem;
/** 单独的 .wlm 按文件名区分；启动包里两种名字是同一个插件。 */
const alike = (a, b) => same(a, b) || (packaged() && same(short(a), short(b)));
export const onCard = (stem) => installed().find((m) => alike(m.stem, stem));

/** 改动会丢掉启动包里的插件，所以这张卡只能看。核心也会拒绝。 */
export const sealed = () => ['packed', 'newer'].includes(status()?.plugins?.package.state);
export const SEALED = '安装器重建启动包会丢掉里面的插件，所以不能在这里改动。请用制作这张卡的工具更新';
/** 读到了卡就能装；缺 Core 与 Port 时会一并装好。 */
export const ready = () => Boolean(status()) && !sealed();
export function countText(all) {
  const count = (state) => all.filter((m) => m.state === state).length;
  const packed = count('packed');
  if (!packed) return `${all.length} 个，已启用 ${count('enabled')} 个`;
  return packed === all.length ? `启动包里有 ${packed} 个插件` : `${all.length} 个，其中 ${packed} 个只在启动包里`;
}

/** 正在从市场安装哪一个。 */
export const installing = signal(null);
/** 选好、还没有装的本地插件 `{name, data, stem, sha256, bytes}`，与发布者公布的摘要。 */
export const picked = signal(null);
export const expected = signal('');

const ART = {
  grid_unlock: 'plugin-grid',
  gridunlk: 'plugin-grid',
  lang_switch: 'plugin-language',
  langsw: 'plugin-language',
  shutter: 'plugin-shutter',
  vorient: 'plugin-video',
};
export const artOf = (stem) => ART[stem.toLowerCase()] ?? 'plugin';

/** 已静态同步到 assets/icons/plugins/<id>.svg 的 31 个原创插件图标。 */
export const PLUGIN_ICONS = new Set([
  'af_overlay', 'ai_model_switch', 'battery_guard', 'burst_c40', 'cfgmenu', 'compose',
  'debug_bridge', 'desqueeze', 'facereg', 'fn3', 'grid_unlock', 'guide', 'gyro_sidecar',
  'hlrange', 'lang_switch', 'nlog_nr', 'nraw_tier', 'opengate', 'photo_enhance',
  'photo_look', 'photo_tools', 'pixel_shift', 'r3d_ne', 'raw_precapture', 'recfx',
  'safe_format', 'shutter', 'theme', 'video_color_lut', 'vidrate', 'vorient',
]);
const LONG = {
  ...Object.fromEntries(Object.entries(SHORT).map(([long, shortStem]) => [shortStem, long])),
  afoverly: 'af_overlay',
  burstc40: 'burst_c40',
  phototoo: 'photo_tools',
  pxshift: 'pixel_shift',
  wavshut: 'shutter',
  zhfont: 'theme',
};
const ICON_BASE = new URL('../../../icons/plugins/', import.meta.url);
/** 按插件 id 或卡上短名返回站内静态 SVG 图标 URL；没有匹配时返回 null。 */
export function iconUrlOf(stem) {
  const key = String(stem ?? '').toLowerCase();
  const id = PLUGIN_ICONS.has(key) ? key : LONG[key];
  return id && PLUGIN_ICONS.has(id) ? new URL(`${id}.svg`, ICON_BASE).href : null;
}

/** 相机菜单的分类，按菜单里的顺序。 */
const GROUPS = ['照片功能', '视频功能', '通用功能', '对焦与识别', '其他功能', '系统设置'];

/** plugin.json 里的 `group` 属于哪一类；没写或不认识的归「其他功能」。 */
const GROUP = {
  photo: '照片功能',
  capture: '照片功能',
  video: '视频功能',
  assist: '通用功能',
  controls: '通用功能',
  af: '对焦与识别',
  focus: '对焦与识别',
  system: '系统设置',
  debug: '系统设置',
};
const groupNamed = (group) => GROUP[group] ?? '其他功能';
export const groupOf = (item) => groupNamed(item.group);

/**
 * 市场里还没有、或者没有取到时，卡上的插件靠它得到中文名和分类。
 * 键是卡上的文件名（plugin.json 的 `card_stem`），值取自同一文件的 `name_zh` 和 `group`。
 */
const KNOWN = {
  afoverly: ['单点 AF 主体叠加', 'af'],
  aimodels: ['AI 模型切换', 'af'],
  batguard: ['电池防护', 'system'],
  blklvl: ['黑电平序列', 'video'],
  burstc40: ['C40 连拍', 'capture'],
  cfgmenu: ['配置菜单', 'system'],
  compose: ['构图辅助', 'video'],
  dbgbrdg: ['调试桥', 'debug'],
  desq: ['变形反挤压监看', 'video'],
  facereg: ['人脸登记', 'focus'],
  fn3: ['Fn3 自定义控制', 'controls'],
  grid_unlock: ['参考线解锁', 'assist'],
  gridunlk: ['参考线解锁', 'assist'],
  guide: ['手持辅助', 'assist'],
  gyroside: ['动作数据导出', 'video'],
  h265q: ['H.265 画质', 'video'],
  hlrange: ['高光测光扩展', 'photo'],
  lang_switch: ['语言切换', 'system'],
  langsw: ['语言切换', 'system'],
  nlog_nr: ['N-Log 高 ISO 降噪', 'video'],
  nrawtier: ['N-RAW 档位', 'video'],
  opengate: ['N-RAW/H.265 开放式画幅', 'video'],
  photenh: ['照片增强', 'photo'],
  photlook: ['照片风格', 'photo'],
  phototoo: ['照片画幅与格式', 'photo'],
  phottool: ['照片画幅与格式', 'photo'],
  pixshift: ['像素变化合成', 'photo'],
  prorctl: ['ProRes 档位控制', 'video'],
  pxshift: ['像素变化合成', 'photo'],
  r3d_ne: ['R3D NE', 'video'],
  rawprec: ['高速连拍 RAW', 'capture'],
  recfx: ['录音处理', 'video'],
  safefmt: ['格卡保护', 'system'],
  shutter: ['快门声', 'assist'],
  theme: ['显示风格与中文字体', 'system'],
  videocol: ['视频色彩 LUT', 'video'],
  vidrate: ['录像码率', 'video'],
  vorient: ['视频方向数据', 'video'],
  wavshut: ['自定义快门声', 'system'],
  zhfont: ['MiSans 中文字体', 'system'],
};
const known = (stem) => KNOWN[stem.toLowerCase()];

/** 市场里的同名插件，优先用它的中文名、分类和详情。 */
export const named = (stem) => catalog.listing()?.release?.plugins.find((p) => alike(p.stem, stem));
export function groupOnCard({ stem }) {
  const item = named(stem);
  return item ? groupOf(item) : groupNamed(known(stem)?.[1]);
}
/** 卡上的插件显示什么名字；不认识的用文件名。 */
export const nameOnCard = (stem) => named(stem)?.name ?? known(stem)?.[0] ?? stem;

/** 单个插件的标签 `<编号>-v0.3.0-beta.1`；整包的标签只有版本。 */
const ownVersion = (tag) => splitTag(tag)?.[1];

/**
 * 卡上的插件是哪个版本。只按文件内容和官方发布比对，不看文件名猜。
 * 还没有取到官方发布时为空；取到了却对不上时 `stable` 为空。
 */
export function versionOnCard(plugin) {
  const listing = catalog.listing();
  if (!listing?.known) return null;
  const item = listing.release?.plugins.find((p) => same(p.sha256, plugin.sha256));
  if (item?.version) return { text: `v${item.version}`, stable: item.stable };
  const hits = listing.known.filter((k) => same(k.sha256, plugin.sha256));
  // 同一个文件可能先作为测试版、后作为稳定版发布。
  const hit = hits.find((k) => k.stable) ?? hits[0];
  if (hit) return { text: ownVersion(hit.tag) ? `v${ownVersion(hit.tag)}` : `来自插件包 ${hit.tag}`, stable: hit.stable };
  return { text: '版本未知', stable: null };
}

/** 按菜单的顺序分组，空的分类不列出。 */
export const grouped = (items, of) =>
  GROUPS.map((name) => ({ name, items: items.filter((it) => of(it) === name) })).filter((g) => g.items.length);

/** 市场里的插件和卡上的那一个相比：`none`、`latest` 或 `other`。 */
export function standing(item) {
  const found = onCard(item.stem);
  if (!found) return 'none';
  return same(found.sha256, item.sha256) ? 'latest' : 'other';
}

export const clashes = (item) =>
  installed().filter((m) => m.state === 'enabled' && item.conflicts.some((c) => alike(c, m.stem)));

/** 发布包里这个插件会用到的其他文件：使用说明提到了它们所在的目录。 */
export const companions = (item, release) =>
  release.extras.filter((path) => {
    const dir = path.split('/').at(-2);
    return dir && item.guide.includes(dir);
  });

/**
 * 卡上有、而且和市场里不同的插件。插件只在启动包里的卡是整套做好的，常比市场新，
 * 又看不出版本，所以不说「可更新」，只能在市场里逐个更换。
 */
export const updates = () =>
  (packaged() ? [] : catalog.listing()?.release?.plugins ?? []).filter(
    (p) => standing(p) === 'other' && !['conflict', 'packed'].includes(onCard(p.stem).state),
  );

/** 停用与它冲突的插件。 */
async function yieldTo(now, item, undo) {
  const off = item ? clashes(item) : [];
  let last = null;
  for (const { stem } of off) {
    last = await ops.enable(now, stem, false);
    undo.unshift((c) => ops.enable(c, stem, true));
  }
  return { last, text: off.length ? `，并停用了与它冲突的 ${off.map((m) => nameOnCard(m.stem)).join('、')}` : '' };
}

/** 装上或更新一个插件；更新时保持原来的启用状态。 */
async function put(now, item, undo) {
  const { stem } = item;
  const old = onCard(stem);
  let change = await ops.install(now, `${stem}.wlm`, item.data, item.sha256);
  const id = change.receipt.backup;
  if (old && id) undo.unshift((c) => ops.restore(c, id));
  if (!old) undo.unshift((c) => ops.uninstall(c, stem));
  if (old?.state === 'disabled') change = await ops.enable(now, stem, false);
  const others = old ? null : await yieldTo(now, item, undo);
  return { change: others?.last ?? change, text: others?.text ?? '' };
}

export async function install(item) {
  installing.set(item.stem);
  await changeCard('安装插件', async (now) => {
    const undo = [];
    // 卡上已有 FENESTRA 时，取不到 Core 与 Port 不妨碍先装插件。
    let extra = '';
    try {
      const added = await ensureRuntime(now);
      if (added) extra = `，并装上了 ${added}`;
    } catch (error) {
      if (!status()?.plugins) throw error;
      extra = '，但卡上还缺 Core 与 Port，相机不会加载插件';
    }
    const did = onCard(item.stem) ? '已更新' : '已安装';
    const { change, text } = await put(now, item, undo);
    return { text: changeText(`${did}「${item.name}」${text}${extra}`, change), undo };
  });
  installing.set(null);
}

export const UPDATE = '全部更新';
export const updateAll = () =>
  changeCard(UPDATE, async (now) => {
    const undo = [];
    const done = [];
    let last;
    for (const item of updates()) {
      try {
        last = (await put(now, item, undo)).change;
      } catch (error) {
        fail('update', `「${item.name}」没有更新成功：${reason(error)}${done.length ? `。已更新 ${done.join('、')}` : ''}`);
      }
      done.push(item.name);
    }
    return { text: changeText(`已更新 ${done.join('、')}`, last), undo };
  });

export function toggle({ stem, state }) {
  const on = state !== 'enabled';
  return changeCard(on ? '启用插件' : '停用插件', async (now) => {
    const change = await ops.enable(now, stem, on);
    const undo = [(c) => ops.enable(c, stem, !on)];
    const others = on ? await yieldTo(now, named(stem), undo) : null;
    const what = `${on ? '已启用' : '已停用'} ${nameOnCard(stem)}${others?.text ?? ''}`;
    return { text: changeText(what, others?.last ?? change), undo };
  });
}

export const uninstall = ({ stem }) =>
  changeCard('卸载插件', async (now) => {
    const change = await ops.uninstall(now, stem);
    const id = change.receipt.backup;
    return {
      text: changeText(`已卸载 ${nameOnCard(stem)}`, change),
      undo: id ? [(c) => ops.restore(c, id)] : [],
    };
  });

/** 检查一个本地 `.wlm`，通过后等用户点「安装」。 */
export const openWlm = (file) =>
  act('检查插件', async () => {
    picked.set(null);
    expected.set('');
    const data = new Uint8Array(await file.arrayBuffer());
    const found = card() && status()?.plugins
      ? await modules.checkFor(card(), file.name, data)
      : await modules.checkSource(file.name, data, null, card()?.fs ?? 'exfat');
    picked.set({ name: file.name, data, stem: found.stem, sha256: found.sha256, bytes: data.length });
  });

export async function installPicked() {
  const file = picked();
  const ok = await changeCard('安装插件', async (now) => {
    const old = onCard(file.stem);
    const added = status()?.plugins ? null : await ensureRuntime(now);
    const change = await ops.install(now, file.name, file.data, expected().trim() ? parseSha(expected()) : null);
    const id = change.receipt.backup;
    const text = `${old ? '已替换' : '已安装'} ${nameOnCard(file.stem)}${added ? `，并装上了 ${added}` : ''}`;
    return {
      text: changeText(text, change),
      undo: !old ? [(c) => ops.uninstall(c, change.stem)] : id ? [(c) => ops.restore(c, id)] : [],
    };
  });
  if (ok) picked.set(null);
}
