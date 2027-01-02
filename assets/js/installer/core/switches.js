// 带开关目录的启动包 `FXBPKG02`：插件只在包里，每个插件附一行菜单说明，开不开由相机按 `GATE.CFG` 决定。
//
// 相机对它很严格：有一处不对就一个插件都不加载，也不会退回去读单独的文件。
// 所以这里只改一件事（条目的增减与替换），其余字节照抄；`parse` 要求原包拆开再装回去
// 逐字节不变，否则当作不认识，只能查看。

import { validStem } from './names.js';
import { bytesOf, crc32, cstr, fail, find, put32, same, sha256, textOf, u32, u64 } from './util.js';

export const MAGIC = bytesOf('FXBPKG02');
const MENU_MAGIC = bytesOf('FXMC02\0\0');
const HEADER = 128;
const ENTRY = 128;
const NAME = 32;
const MAX_ENTRIES = 64;
const MENU_HEADER = 24;
const ROW = 384;
/** 相机的上限，比 `FXBPKG01` 小。 */
const LIMIT = 4 * 1024 * 1024;
const FLAG_MENU = 4;
const FLAG_FONT = 8;
/** 行末的启动方式。0 总是可用；其余的只有带字库的那一系列 Port 认识。 */
const MODE = 380;
/** 认识字库和启动方式的 Port 里才有的日志字段。 */
const RICH = bytesOf('font_ready_after_loader_ms=');

const bad = (reason) => fail('bad-bootpkg', reason);
const unfit = (reason) => fail('port-unfit', reason);
const align = (n) => (n + 3) & ~3;
const word = (d, at) => (at >= 0 && at + 4 <= d.length ? u32(d, at) : -1);
const contains = (data, what) => find(data, what) >= 0;
/** 出界或不是文本时为 `null`。 */
function textAt(d, at, length) {
  if (at < 0 || at + length > d.length) return null;
  try {
    return textOf(cstr(d.subarray(at, at + length)));
  } catch {
    return null;
  }
}

/** 先是菜单和调试桥，其余按名字。 */
const FIRST = ['cfgmenu', 'dbgbrdg'];
function after(a, b) {
  const rank = (s) => (FIRST.includes(s) ? FIRST.indexOf(s) : FIRST.length);
  return rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);
}

export class Package {
  /** `plugins` 是 `[{stem, data, row}]`，`font` 是附在末尾的中文字库，没有时为空。 */
  constructor(identity, plugins = [], font = new Uint8Array()) {
    Object.assign(this, { identity, plugins, font });
  }

  /** 拆开。装回去与原来有任何不同都不接受。 */
  static async parse(data) {
    if (data.length < HEADER || !same(data.subarray(0, 8), MAGIC)) bad('不是 FXBPKG02 文件');
    const found = take(data);
    if (!found) bad('结构不完整');
    if (!same(await found.build(), data)) bad('有安装器不认识的内容，或者已经损坏');
    return found;
  }

  async build() {
    const { plugins, font } = this;
    const count = plugins.length;
    if (!count || count > MAX_ENTRIES) bad(`启动包里要有 1 到 ${MAX_ENTRIES} 个插件`);
    const menuAt = HEADER + count * ENTRY;
    const menuBytes = MENU_HEADER + count * ROW;
    // 字库的 SHA-256 紧跟在菜单后面，和菜单一起由头部的摘要覆盖。
    const start = menuAt + menuBytes + (font.length ? 32 : 0);
    const total = plugins.reduce((n, p) => n + align(p.data.length), start) + font.length;
    if (total > LIMIT) fail('too-large', '启动包会超过相机的 4 MiB 上限，请先卸载或停用一些插件');
    const out = new Uint8Array(total);
    const seen = new Set();
    let offset = start;
    for (const [i, { stem, data, row }] of plugins.entries()) {
      if (seen.has(stem) || !validStem(stem) || textAt(row, 0, 16) !== stem) bad(`条目不合法：${stem}`);
      seen.add(stem);
      const at = HEADER + i * ENTRY;
      out.set(bytesOf(stem), at);
      put32(out, at + 32, offset);
      put32(out, at + 36, data.length);
      out.set(await sha256(data), at + 64);
      out.set(row, menuAt + MENU_HEADER + i * ROW);
      out.set(data, offset);
      offset += align(data.length);
    }
    out.set(MENU_MAGIC, menuAt);
    const rows = out.subarray(menuAt + MENU_HEADER, menuAt + menuBytes);
    [2, count, 0, crc32(rows)].forEach((v, i) => put32(out, menuAt + 8 + i * 4, v));
    if (font.length) {
      out.set(await sha256(font), menuAt + menuBytes);
      out.set(font, offset);
    }
    out.set(MAGIC);
    const flags = font.length ? FLAG_MENU | FLAG_FONT : FLAG_MENU;
    [2, HEADER, count, ENTRY, count * ENTRY, total, flags, 0].forEach((v, i) => put32(out, 8 + i * 4, v));
    out.set(this.identity, 40);
    out.set(await sha256(out.subarray(HEADER, start)), 72);
    [menuAt, menuBytes, font.length].forEach((v, i) => put32(out, 116 + i * 4, v));
    return out;
  }

  find(stem) {
    return this.plugins.find((p) => p.stem === stem) ?? null;
  }

  remove(stem) {
    const found = this.find(stem);
    this.plugins = this.plugins.filter((p) => p !== found);
    return found;
  }

  /** 是否用到了只有一部分 Port 认识的内容。 */
  get rich() {
    return this.font.length > 0 || this.plugins.some((p) => u32(p.row, MODE) !== 0);
  }

  /**
   * 新加的插件用什么方式启动。上游有三种打包方式：全部开机启动、按需（1、2）和分层（3 至 5），
   * 跟包里现有的插件保持一致。
   */
  modeFor(known) {
    const modes = this.plugins.filter((p) => KNOWN.some((k) => k.stem === p.stem && k.mode)).map((p) => u32(p.row, MODE));
    // 剩下的插件看不出来。带字库的包通常是分层的。
    if (!modes.length) return this.font.length ? known.mode : 0;
    const most = Math.max(...modes);
    if (most >= 3) return known.mode;
    // 按需的包里只有这两种，其余开机启动。
    return most && known.mode >= 2 && known.mode - 2 < 3 ? known.mode - 2 : 0;
  }

  /** 加入或替换一个插件。替换时保留原来那一行菜单说明。 */
  put(slot, data) {
    checkModule(data);
    const old = this.find(slot.stem);
    if (old) old.data = data;
    else {
      const known = knownAs(slot.stem, slot.id);
      this.#insert({ stem: slot.stem, data, row: rowOf(known, this.modeFor(known)) });
    }
  }

  /** 连同原来的菜单说明放回去。 */
  putBack(plugin) {
    const at = this.plugins.findIndex((p) => p.stem === plugin.stem);
    if (at >= 0) this.plugins[at] = plugin;
    else this.#insert(plugin);
  }

  #insert(plugin) {
    const at = this.plugins.findIndex((p) => after(p.stem, plugin.stem) > 0);
    this.plugins.splice(at < 0 ? this.plugins.length : at, 0, plugin);
  }

  /** 拿掉以后还能不能再加回来。 */
  checkKnown(stem) {
    const plugin = this.find(stem);
    knownAs(stem, (plugin && textAt(plugin.row, 48, 32)) ?? '');
  }

  /** 这个 Port 会不会采用这个包。 */
  checkPort(port) {
    if (!contains(port, MAGIC)) unfit('这个 Port 不认识 FXBPKG02 格式的启动包');
    if (!same(port.subarray(16, 48), this.identity)) unfit('启动包和 Port 对应的固件不同');
    const table = slots(port);
    // 找不到表时不下结论：可能只是换了写法。
    if (!table.length) return;
    const odd = this.plugins.filter(
      (p) => !table.some((s) => s.stem === p.stem && s.id === textAt(p.row, 48, 32))
        && !DYNAMIC_KNOWN.some((d) => d.stem === p.stem && d.id === textAt(p.row, 48, 32)),
    );
    if (odd.length) unfit(`这个 Port 不认识启动包里的 ${odd.map((p) => p.stem).join('、')}`);
  }

  /** 能不能把 `old` 换成 `next`。 */
  checkNewPort(old, next) {
    this.checkPort(next);
    if (this.rich && (!old || contains(old, RICH)) && !contains(next, RICH)) {
      unfit('启动包里附带的中文字库和启动方式，这个 Port 不认识');
    }
  }
}

/** 只管取出来，对不对由 `Package.parse` 重建后比较。 */
function take(d) {
  const count = u32(d, 16);
  if (count < 1 || count > MAX_ENTRIES) return null;
  const rows = HEADER + count * ENTRY + MENU_HEADER;
  const font = u32(d, 124);
  if (rows + count * ROW > d.length || font > d.length) return null;
  const plugins = [];
  for (let i = 0; i < count; i += 1) {
    const at = HEADER + i * ENTRY;
    const [offset, bytes] = [u32(d, at + 32), u32(d, at + 36)];
    const stem = textAt(d, at, NAME);
    if (stem === null || offset + bytes > d.length) return null;
    plugins.push({ stem, data: d.slice(offset, offset + bytes), row: d.slice(rows + i * ROW, rows + (i + 1) * ROW) });
  }
  return new Package(d.slice(40, 72), plugins, d.slice(d.length - font));
}

function knownAs(stem, id) {
  return [...KNOWN, ...DYNAMIC_KNOWN].find((k) => k.stem === stem && k.id === id)
    ?? fail('unknown-plugin', `安装器还没有 ${stem} 的菜单说明，不能把它加进这种启动包，也不能停用后再启用`);
}

/** 不限机型的插件共用的身份。 */
export const PORTABLE = Uint8Array.from([
  0x29, 0x19, 0x35, 0x34, 0x06, 0x88, 0xd8, 0x4a, 0xd8, 0x05, 0xad, 0xe4, 0x15, 0xed, 0x1e, 0x13,
  0xc1, 0x8f, 0x76, 0x01, 0x29, 0xbf, 0x3d, 0x2f, 0x22, 0x8a, 0x91, 0x18, 0x3d, 0x42, 0x81, 0xc7,
]);

/** 相机装入之前对每个模块头的检查（`fx_module_preflight_header`）。 */
export function checkModule(d) {
  const refuse = (why) => fail('bad-wlm', `相机不会接受这个插件：${why}`);
  if (d.length <= 128 || !same(d.subarray(0, 8), bytesOf('FENESTRA'))) refuse('不是 Fenestra 插件');
  if (word(d, 88) !== d.length) refuse('文件长度与头部不符，可能没有下载完整');
  const [version, header] = [word(d, 8), word(d, 12)];
  const extended = header >= 144 && header <= 256 && header % 8 === 0 && header < d.length;
  const format = version === 3 || (version === 2 && d.subarray(120, 128).every((b) => b === 0));
  if (!format || !(header === 128 || extended)) refuse('插件格式的版本不支持');
  if (!same(d.subarray(24, 56), PORTABLE) || word(d, 116) !== 1) refuse('这种卡只能用不限机型的插件');
  if (word(d, 16) !== 1 || word(d, 20) !== 1 || word(d, 112) !== 0 || word(d, 108) & 0x80000) {
    refuse('它需要的权限不在允许范围内');
  }
}

const SLOT = 31;
const ANCHOR = bytesOf('cfgmenu\0\0cfgmenu\0');

function slotAt(port, at) {
  if (at < 0 || at + SLOT > port.length) return null;
  const raw = port.subarray(at, at + SLOT);
  const part = (from, to) => /^([a-z0-9_]+)\0+$/.exec(String.fromCharCode(...raw.subarray(from, to)))?.[1];
  const [stem, id, bit] = [part(0, 9), part(9, 30), raw[30]];
  return stem && id && bit < 64 ? { stem, id, bit } : null;
}

/**
 * 从 Port 里取出它认识的插件：文件名、编号，以及在 `GATE.CFG` 里的位置。
 * 相机遇到表外的插件会拒绝整个启动包，所以以这张表为准。找不到时为空。
 */
export function slots(port) {
  for (let start = find(port, ANCHOR); start >= 0; start = find(port, ANCHOR, start + 1)) {
    let first = start;
    while (slotAt(port, first - SLOT)) first -= SLOT;
    const found = [];
    for (let slot; found.length < MAX_ENTRIES && (slot = slotAt(port, first + found.length * SLOT));) found.push(slot);
    if (found.length > 1) return found;
  }
  return [];
}

/** 发布的文件名可能是编号而不是卡上的短名，例如 `grid_unlock` 与 `gridunlk`。 */
export const slotOf = (table, name) => {
  const hit = table.find((s) => s.stem === name) ?? table.find((s) => s.id === name);
  if (hit) return hit;
  if (!table.length) return null;
  const dyn = DYNAMIC_KNOWN.find((d) => d.stem === name || d.id === name);
  return dyn ? { stem: dyn.stem, id: dyn.id, bit: null } : null;
};

/** `GATE.CFG` 里打开了哪些开关（BigInt 位图）；总开关关着时为 0。读不懂时为 `null`。 */
export function switchedOn(gate) {
  if (gate.length !== 24 || !/^FXGT[456]\0\0\0$/.test(String.fromCharCode(...gate.subarray(0, 8)))) return null;
  if (u32(gate, 20) !== crc32(gate.subarray(0, 20))) return null;
  return u32(gate, 8) === 0 ? 0n : u64(gate, 12);
}

/** 一个插件在相机菜单里的那一行。 */
function rowOf(known, mode) {
  const row = new Uint8Array(ROW);
  row.set(bytesOf(known.stem));
  // 唯一一个没有前缀的，Port 里也是这样写的。
  row.set(bytesOf(`${known.stem === 'afoverly' ? '' : 'org.m6ga.'}${known.id}`), 16);
  row.set(bytesOf(known.id), 48);
  put32(row, 80, known.place);
  put32(row, 84, known.order);
  put32(row, 88, known.always ? 3 : 1);
  [92, 140, 188, 284].forEach((at, i) => {
    [...Array(known.texts[i].length).keys()].forEach((n) => {
      const unit = known.texts[i].charCodeAt(n);
      row[at + n * 2] = unit & 0xff;
      row[at + n * 2 + 1] = unit >>> 8;
    });
  });
  put32(row, MODE, mode);
  return row;
}

/** 取自各插件的 `plugin.json`：短名、编号、菜单位置、次序、总是显示、启动方式、中英文名、中英文说明。 */
export const KNOWN = [
  ['afoverly', 'af_subject_overlay', 3, 20, false, 5, '单点 AF 主体叠加', 'AF subject box', '单点对焦时显示主体识别框，看清认出的目标。', 'Show AF subject boxes.'],
  ['aimodels', 'ai_model_switch', 3, 30, false, 5, 'AI 对焦模型', 'AI AF model', '切换主体识别模型，按拍摄题材选识别效果。', 'Switch AF detection model.'],
  ['batguard', 'battery_guard', 4, 40, false, 0, '电池防护', 'Battery guard', '电量低时暂停写入插件文件，不影响正常拍摄。', 'Pause files when battery low.'],
  ['blklvl', 'blacklevel', 1, 40, false, 0, '静态照片黑电平', 'Black level', '开关静态照片暗部基准校正，排查暗部偏色。', 'Toggle stills black level.'],
  ['cfgmenu', 'cfgmenu', 4, 120, true, 0, 'Z63 配置菜单', 'Z63 Config Menu', '开关扩展配置菜单，并记住此项选择。', 'Remember config menu setting.'],
  ['compose', 'compose', 18, 25, true, 5, '构图辅助', 'Frame guide', '在取景画面显示比例框线，方便构图与裁剪。', 'Show frame guides on view.'],
  ['dbgbrdg', 'debug_bridge', 19, 10, false, 4, '调试桥', 'Debug bridge', '连接电脑调试查看日志，平时拍摄保持关闭。', 'PC debug link; keep off.'],
  ['desq', 'desqueeze', 2, 30, true, 5, '变形反挤压', 'Desqueeze', '后屏实时取景按倍率还原变形画面比例。', 'LCD live view desqueeze only.'],
  ['facereg', 'facereg', 3, 60, false, 5, '人脸登记', 'Face registration', '先登记人脸, 再开启优先对焦。', 'Register, then enable face AF.'],
  ['fn3', 'fn3', 18, 50, false, 0, 'Fn3 自定义控制', 'Fn3 combo key', '同时按 Fn1 和 Fn2 使用 Fn3。', 'Fn1+Fn2 combo as Fn3 key.'],
  ['gridunlk', 'grid_unlock', 18, 100, false, 0, '参考线解锁', 'Framing grid', '解锁更多取景网格线，方便对齐水平与比例。', 'Extra framing grid styles.'],
  ['guide', 'guide', 18, 100, false, 5, '手持辅助', 'Handheld guide', '显示手持抖动与方向提示，帮助端稳相机。', 'Handheld stability prompts.'],
  ['gyroside', 'gyro_sidecar', 2, 10, false, 5, '动作数据导出', 'Gyro sidecar', '录像时记录机身抖动数据，便于后期增稳。', 'Save gyro data for video.'],
  ['hlrange', 'hlrange', 1, 100, false, 0, '高光测光扩展', 'Highlight metering', '微调高光重点测光范围，减少过曝或偏暗。', 'Tune highlight metering.'],
  ['langsw', 'lang_switch', 4, 100, false, 0, '语言解锁', 'Language', '开启后在原厂菜单选择 36 种语言。', 'Unlock 36 stock languages.'],
  ['nlog_nr', 'nlog_nr', 2, 20, false, 5, 'N-Log 降噪', 'N-Log NR', '调节 N-Log 视频高感降噪强度。', 'Adjust N-Log high ISO NR.'],
  ['nrawtier', 'nraw_tier', 2, 15, true, 5, 'N-RAW 档位', 'N-RAW tier', '在视频品质（N-RAW）中选择压缩档位。', 'Pick N-RAW quality tier.'],
  ['opengate', 'opengate', 2, 60, false, 5, 'Open Gate 3:2', 'Open Gate 3:2', '选 N-RAW 的 Fine 或 Basic，再选 3:2。', 'N-RAW Fine/Basic, then 3:2.'],
  ['photenh', 'photo_enhance', 1, 30, false, 5, '照片增强', 'Photo enhance', '优化延时曝光过渡与长曝降噪结束估算。', 'Smooth timelapse & NR ETA.'],
  ['photlook', 'photo_look', 1, 100, false, 5, '照片风格', 'Photo look', '套用预设色调、3D LUT 与柔焦照片风格。', 'Apply 3D LUT & film looks.'],
  ['phottool', 'photo_tools', 1, 10, false, 5, '照片画幅工具', 'Photo tools', '扩展照片画幅裁剪比例与色调设置。', 'Extra photo crops and tone.'],
  ['pixshift', 'pixel_shift', 1, 40, false, 3, '像素位移合成', 'Pixel shift', '在润饰菜单选择照片，合成为DNG。', 'Merge HE photos in Retouch.'],
  ['r3d_ne', 'r3d_ne', 2, 50, true, 5, 'R3D NE', 'R3D NE', '开启 R3D NE 视频格式，扩大调色空间。', 'Enable R3D NE recording.'],
  ['rawprec', 'raw_precapture', 1, 5, false, 5, 'RAW 预拍摄', 'RAW Pre-Capture', '半按快门提前缓存 RAW，留住按下前瞬间。', 'Buffer RAW pre-capture.'],
  ['recfx', 'recfx', 2, 100, false, 5, '录音处理', 'Recorded sound', '调整录音的声道、低切降噪与音量增益。', 'Adjust audio filter & gain.'],
  ['safefmt', 'safe_format', 4, 30, false, 0, '格卡保护', 'Safe format', '开启后保护插件目录，格卡仍会删除照片和视频。', 'Keep plugins. Erases media.'],
  ['shutter', 'shutter', 18, 100, false, 5, '快门声', 'Shutter sound', '更换自定义快门声音与播放方式。', 'Custom shutter sound mode.'],
  ['theme', 'theme', 4, 100, false, 0, '显示风格', 'Display style', '切换菜单配色主题与自定义中文字体。', 'Switch theme & CJK font.'],
  ['videocol', 'video_color_lut', 2, 40, true, 5, 'Log 格式', 'Log format', '选视频 Log 曲线并开启预览还原效果。', 'Video Log curve & LUT view.'],
  ['vidrate', 'vidrate', 2, 100, false, 5, '录像码率', 'Movie data rate', '在视频文件类型中调 H.265 和 ProRes 422。', 'Set H.265 or ProRes 422 rate.'],
  ['vorient', 'vorient', 2, 100, false, 5, '视频方向数据', 'Video direction', '给竖拍视频写入方向标记，导入自动竖放。', 'Tag vertical video orient.'],
].map(([stem, id, place, order, always, mode, ...texts]) => ({ stem, id, place, order, always, mode, texts }));

/** 通过 Port 动态 portable 槽位（`Z63_PORTABLE_FIRST`）支持的插件。 */
export const DYNAMIC_KNOWN = [
  ['luotian', 'luotianyi', 2, 100, false, 0, 'Project LuoTianyi', 'Project LuoTianyi', '底噪滤波与电平表独立开关', 'Filter and meter switches'],
].map(([stem, id, place, order, always, mode, ...texts]) => ({ stem, id, place, order, always, mode, texts }));
