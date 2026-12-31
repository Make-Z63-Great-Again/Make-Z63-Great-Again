// 分析一次启动的相机日志：各阶段的时间、插件有没有加载成功、三个部件的版本。
//
// 只看 Core 和 Port 写的三个文件。日志里没有的不猜：不认识的字段原样列出，
// 版本不是来自日志时写明来源。报告与桌面版 M6GA-Installer 的格式相同，可以互相读取。

import { read, sameName } from './card.js';
import { declaresFpb1, embeddedPort } from './corefile.js';
import { cardLogs } from './logs.js';
import { inventory } from './modules.js';
import { onCard } from './runtime.js';
import { BOOT, PORT, portsOf } from './txn.js';
import { M6Error, bytesOf, fail, find, sha256hex, textOf } from './util.js';

const FILES = ['BOOTREC.TXT', 'BOOTDIAG.TXT', 'LOADTIME.TXT'];
const OPEN = '<script type="application/json" id="report">';
const CLOSE = '</script>';

const MOMENTS = '开机后的时刻';
const STAGES = '各阶段耗时';
const PREPARE = '加载前准备的细分';
const CARD = '启动包、开关与 NVM 的细分';
const FONT = '字体读取';
const CORE = 'Core 读取并装入 Port';
export const GROUPS = [MOMENTS, CORE, STAGES, PREPARE, CARD, FONT];
export const isMoments = (group) => group === MOMENTS;
export const isStages = (group) => group === STAGES;

const OFF = '自动启动已关闭，没有加载插件';
const ABORTED = '启动中途停止，没有加载插件';
const NEVER = '没有开始加载插件';
const SWITCHED_OFF = '在相机里关闭了，没有加载';
const NOT_AT_BOOT = '没有随启动加载。它在相机里的开关是打开的';
/** 备注最多多少个字。 */
const NOTE = 500;
/** 几个不同的 Loader 会写同一个版本号，靠校验码区分。 */
const SUMS = { loader_crc32: 'Loader 校验码', port_crc32: 'Port 校验码' };

/** 字段名、说法、分组。相机没有给出定义，说法只按字段名直译，界面上同时列出字段名。 */
const TIMES = [
  ['core_entry_uptime_ms', 'Core 开始运行', MOMENTS],
  ['install_uptime_ms', 'Port 装入', MOMENTS],
  ['attach_uptime_ms', 'Port 接入系统', MOMENTS],
  ['loader_start_uptime_ms', '开始加载插件', MOMENTS],
  ['core_to_install_ms', 'Core 开始到 Port 装入', CORE],
  ['core_port_file_ms', '读取 Port 文件', CORE],
  ['core_port_before_open_ms', '读取 Port 文件：打开之前', CORE],
  ['core_port_open_ms', '读取 Port 文件：打开', CORE],
  ['core_port_read_ms', '读取 Port 文件：读卡', CORE],
  ['core_port_read_max_ms', '读取 Port 文件：最慢的一次', CORE],
  ['core_port_close_ms', '读取 Port 文件：关闭', CORE],
  ['core_port_file_other_ms', '读取 Port 文件：其他', CORE],
  ['core_port_validate_ms', '校验 Port', CORE],
  ['core_port_memory_ms', '分配内存', CORE],
  ['core_port_relocate_ms', '重定位', CORE],
  ['core_port_imports_ms', '连接 Core 接口', CORE],
  ['core_port_protect_ms', '设置内存权限', CORE],
  ['core_port_runtime_ms', '准备运行环境', CORE],
  ['pre_claim_ms', '接管前的准备', STAGES],
  ['claim_ms', '接管', STAGES],
  ['routes_ms', '安装路由', STAGES],
  ['attach_to_loader_ms', '接入系统到开始加载', STAGES],
  ['gate_ms', '启动开关', STAGES],
  ['nvm_guard_ms', 'NVM 保护', STAGES],
  ['pre_load_ms', '加载插件前的准备', STAGES],
  ['preload_seek_ms', '预读定位', STAGES],
  ['preload_read_ms', '预读启动包', STAGES],
  ['preload_close_ms', '预读关闭', STAGES],
  ['discover_ms', '查找插件', STAGES],
  ['read_ms', '读取插件', STAGES],
  ['preflight_ms', '检查插件', STAGES],
  ['worker_start_ms', '启动插件任务', STAGES],
  ['wait_ms', '等待插件就绪', STAGES],
  ['pkg_dispatch_ms', '启动包：启动插件', STAGES],
  ['pkg_asset_stage_ms', '启动包：准备插件附带的文件', STAGES],
  ['pkg_finish_ms', '启动包：收尾', STAGES],
  ['pkg_load_other_ms', '启动包：其他', STAGES],
  ['load_ms', '加载全部插件', STAGES],
  ['load_finish_after_loader_ms', '开始加载到全部加载完', STAGES],
  ['native_menu_ms', '原生菜单', STAGES],
  ['font_ms', '字体', STAGES],
  ['font_ready_after_loader_ms', '开始加载到字体就绪', STAGES],
  ['finish_ms', '收尾', STAGES],
  ['report_after_load_ms', '全部加载完到写出记录', STAGES],
  ['report_after_loader_ms', '开始加载到写出记录', STAGES],
  ['pre_task_ms', '启动加载任务', PREPARE],
  ['pre_card_ready_ms', '等待存储卡就绪', PREPARE],
  ['pre_gate_ms', '读取启动开关', PREPARE],
  ['pre_slot0_ms', '读取启动设置（第一份）', PREPARE],
  ['pre_slot1_ms', '读取启动设置（第二份）', PREPARE],
  ['pre_other_ms', '其他', PREPARE],
  ['pkg_open_ms', '打开启动包', CARD],
  ['pkg_card_read_ms', '从卡上读取启动包', CARD],
  ['pkg_close_ms', '关闭启动包', CARD],
  ['gate_open_ms', '打开启动开关', CARD],
  ['gate_read_ms', '读取启动开关', CARD],
  ['gate_close_ms', '关闭启动开关', CARD],
  ['gate_parent_ms', '打开启动开关：查找所在目录', CARD],
  ['gate_other_open_ms', '打开启动开关：其他', CARD],
  ['slot0_open_ms', '打开启动设置（第一份）', CARD],
  ['slot1_open_ms', '打开启动设置（第二份）', CARD],
  ['root_io_ms', '根目录：读卡', CARD],
  ['root_other_ms', '根目录：其他', CARD],
  ['nvm_dir_open_ms', 'NVM 保护：打开目录', CARD],
  ['nvm_dir_scan_ms', 'NVM 保护：扫描目录', CARD],
  ['nvm_other_ms', 'NVM 保护：其他', CARD],
  ['font.open_ms', '打开', FONT],
  ['font.seek_ms', '定位', FONT],
  ['font.read_ms', '读取', FONT],
  ['font.font_read_ms', '读取', FONT],
  ['font.close_ms', '关闭', FONT],
  ['font.prepare_ms', '准备', FONT],
  ['font.publish_ms', '启用', FONT],
  ['font.cached_ms', '缓存', FONT],
  ['font.font_verify_ms', '校验', FONT],
  ['font.font_ready_after_loader_ms', '开始加载到字体可用', FONT],
];

const COUNTS = [
  ['enumerated', '找到的插件'],
  ['accepted', '接受的插件'],
  ['bootpkg_bytes', '启动包大小（字节）'],
  ['preload_bytes', '预读启动包大小（字节）'],
  ['replay_pairs', '重放的数据对'],
  ['inspections', '检查启动记录的次数'],
  ['omitted', '没有写进日志的插件'],
  ['pre_slot0_attempts', '启动设置（第一份）读取次数'],
  ['pre_slot1_attempts', '启动设置（第二份）读取次数'],
  ['pkg_open_calls', '启动包打开次数'],
  ['pkg_read_calls', '启动包读取次数'],
  ['pkg_close_calls', '启动包关闭次数'],
  ['wlm_reads', '插件读取次数'],
  ['wlm_seeks', '插件定位次数'],
  ['parent_scans', '扫描所在目录的次数'],
  ['parent_hits', '直接用上次目录结果的次数'],
  ['replay_opens', '重放时打开文件的次数'],
  ['root_reads', '根目录读取次数'],
  ['root_sectors', '根目录读取的扇区'],
  ['root_hits', '根目录缓存命中的扇区'],
  ['root_window_sectors', '根目录每次读取的扇区'],
  ['root_views', '根目录直接借用缓存的次数'],
  ['core_image_bytes', 'Core 大小（字节）'],
  ['core_port_bytes', 'Port 大小（字节）'],
  ['core_port_read_calls', 'Port 读取次数'],
  ['font.font_opens', '字体打开次数'],
  ['font.reads', '字体读取次数'],
  ['font.bytes', '字体大小（字节）'],
  ['font.cached', '字体来自缓存'],
];

const CODES = [
  ['core_port_rc', 'Core 装入 Port'],
  ['loader_rc', '插件加载'],
  ['package_rc', '启动包'],
  ['config_rc', '插件设置'],
  ['journal_rc', '启动记录'],
  ['font_rc', '中文字体'],
];

/** Port 的返回码：名称与说法，位置就是编号。 */
const REASONS = [
  ['ok', '正常'],
  ['argument', '参数不对'],
  ['state', '当前状态不允许'],
  ['capability', '这台相机不支持'],
  ['budget', '内存或名额不够'],
  ['busy', '正忙'],
  ['stale', '内容已经过期'],
  ['timeout', '等待超时'],
  ['io', '读写出错'],
  ['bounds', '超出允许的范围'],
  ['integrity', '内容校验不符'],
  ['close', '关闭文件出错'],
  ['empty', '没有内容'],
  ['interrupted', '被中断'],
];

/** 诊断里只有编号的状态：名称、每个编号的结果。tone：plain 是用户自己关掉的，不是问题。 */
const SWITCH = [['plain', '已关闭'], ['ok', '已打开']];
const STATES = {
  startup: ['启动过程', [
    ['plain', '还没有检查'], ['warn', '已经就绪，没有开始'], ['bad', '读写启动记录出错'],
    ['warn', '已经准备，还没有运行'], ['ok', '正在运行'], ['warn', '已停止'],
  ]],
  auto: ['自动启动', SWITCH],
  master: ['插件总开关', SWITCH],
  setup: ['插件设置菜单', [['warn', '没有接入'], ['ok', '已接入']]],
  font: ['使用中文字体', [['plain', '没有启用'], ['ok', '已启用']]],
  phase: ['加载进度', [['plain', '没有开始'], ['warn', '写日志时还在加载'], ['ok', '已完成'], ['bad', '出错']]],
};
const WORKERS = [
  ['warn', '没有启动'], ['warn', '写日志时还在加载'], ['ok', '已加载，正在运行'], ['warn', '正在停止'],
  ['warn', '已停止'], ['bad', '运行时崩溃'], ['ok', '已加载，运行完毕'],
];
const MENUS = { video: '视频菜单', photo: '照片菜单', i: 'i 菜单', monitor: '监看', ai: 'AI' };
const MENU_ERRORS = { 1: '描述有误，或控件不能放在这个位置', 2: '编号重复', 4: '菜单位置已满', 5: '菜单正忙' };
const SOURCES = {
  directory: '逐个读取插件文件', 'BOOTPKG.BIN': '启动包 BOOTPKG.BIN', disabled: OFF, aborted: ABORTED, not_started: NEVER,
};

const own = (map, key) => (Object.hasOwn(map, key) ? map[key] : undefined);
const number = (text) => (/^\+?\d+$/.test(text ?? '') && Number.isSafeInteger(Number(text)) ? Number(text) : null);
const words = (line) => line.split(/\s+/).filter(Boolean);
const pair = (word) => {
  const at = word.indexOf('=');
  return at < 0 ? [word, ''] : [word.slice(0, at), word.slice(at + 1)];
};
const pairs = (line) => words(line).map(pair);
const value = (line, key) => pairs(line).find(([k]) => k === key)?.[1];
/** `v0.4.0-alpha.5 cold cycle=0 loader_start_uptime_ms=2200 source=BOOTPKG.BIN package_rc=0/ok` */
const isHead = (line) => /^v\d/.test(line);
/** 返回码写作 `0/ok`。 */
const passed = (code) => code.split('/')[0] === '0';

/** `加载失败：等待超时（7/timeout）`。编号和名称对不上时只给原文。 */
function failed(what, code) {
  const [id, ...name] = code.split('/');
  const known = REASONS[number(id) ?? -1];
  return known && known[0] === name.join('/') ? `${what}：${known[1]}（${code}）` : `${what}（${code}）`;
}

/** 一个 `名称=值`。不认识的原样留下。 */
function field(scope, key, text, out) {
  const full = scope + key;
  const n = number(text);
  const time = TIMES.find((t) => t[0] === full);
  const count = COUNTS.find((c) => c[0] === full);
  if (n !== null && time) out.times.push({ key, label: time[1], group: time[2], ms: n });
  else if (n !== null && count) out.counts.push({ key, label: count[1], value: n });
  // 新版本多出来的时间也列出来，只是还没有中文说法。
  else if (n !== null && key.endsWith('_ms')) out.times.push({ key, label: key, group: STAGES, ms: n });
  else if (key.endsWith('_rc') && text) {
    const label = CODES.find((c) => c[0] === key)?.[1] ?? key;
    out.checks.push(passed(text) ? { label, tone: 'ok', text: '正常' } : { label, tone: 'bad', text: failed('失败', text) });
  } else if (own(SUMS, key)) {
    const crc = n !== null && n <= 0xffff_ffff ? `${n.toString(16).toUpperCase().padStart(8, '0')}（CRC-32）` : '没有读到';
    out.checks.push({ label: SUMS[key], tone: 'plain', text: crc });
  } else if (key === 'boot_drive' && text) {
    out.checks.push({ label: '启动用的存储卡', tone: 'plain', text: `${text} 盘` });
  } else if (key === 'core_port_timing' && text === 'unavailable') {
    out.checks.push({ label: 'Core 分段计时', tone: 'plain', text: '这一版 Core 没有提供' });
  } else if ((key === 'early' || key === 'core_port_timing') && text === 'warm') {
    // 休眠后唤醒时没有重新安装，本来就没有前面那几段时间。
  } else if (key === 'early' && text === 'unavailable') {
    out.checks.push({ label: '早期计时', tone: 'warn', text: 'Port 没有记下加载插件之前的时间' });
  } else out.other.push(text ? `${key}=${text}` : key);
}

/**
 * `versions port=v0.4.0 loader=v0.1.7 core=unknown core_headers=1.0.0 core_port_abi_required=3`
 * 先放进报告，`versions` 再补上卡上文件的内容。
 */
function logged(line, out) {
  const get = (name) => {
    const v = value(line, name);
    return v && v !== 'unknown' ? v : null;
  };
  const v = out.versions;
  v.port.text ??= get('port');
  v.loader.text = get('loader');
  v.core.text = get('core');
  const [headers, abi] = [get('core_headers'), get('core_port_abi_required')];
  v.core.detail = [headers && `Port 按 Core ${headers} 编译`, abi && `要求 Core 接口版本 ${abi}`].filter(Boolean).join('，');
}

function head(line, out) {
  let code = null;
  pairs(line).forEach(([key, text], at) => {
    if (at === 0) out.versions.port.text = key;
    else if (at === 1 && !text) out.boot = own({ cold: '冷启动', warm: '休眠后唤醒', resume: '休眠后唤醒' }, key) ?? key;
    else if (key === 'cycle') out.boot += text === '0' ? '' : `，第 ${text} 次循环`;
    else if (key === 'source') out.source = own(SOURCES, text) ?? text;
    else if (key === 'package_rc') code = text;
    else field('', key, text, out);
  });
  if (code === null) return;
  if (out.source === SOURCES.directory && !passed(code)) {
    out.checks.push({ label: '启动包', tone: 'warn', text: failed('没有使用，改为逐个读取插件', code) });
  } else field('', 'package_rc', code, out);
}

function timing(line, out) {
  // 字体那一行的 read_ms 等与前面重名。
  const scope = line.startsWith('font_opens=') ? 'font.' : '';
  // v0.5 起没有 `versions` 那一行，Loader 的版本写在 `boot_drive=A loader=v0.1.5 loader_crc32=…` 里。
  const start = line.startsWith('boot_drive=');
  for (const [key, text] of pairs(line)) {
    if (key === 'loader' && (start || text.startsWith('v'))) {
      if (text.startsWith('v')) out.versions.loader.text = text;
    } else field(scope, key, text, out);
  }
}

function diagnosis(line, out) {
  const [ready, bits] = [number(value(line, 'native_ready_mask')), value(line, 'bits')];
  if (ready === null || bits === undefined) {
    for (const [key, text] of pairs(line)) {
      const [label, states] = own(STATES, key) ?? [];
      const found = states?.[number(text) ?? -1];
      if (found) out.checks.push({ label, tone: found[0], text: found[1] });
      else field('', key, text, out);
    }
    return;
  }
  const pending = number(value(line, 'pending_mask')) ?? 0;
  const [good, late, lost] = [[], [], []];
  for (const item of bits.split(',').filter((b) => b.includes(':'))) {
    const [bit, name] = item.split(/:(.*)/);
    const n = number(bit) ?? 0;
    (ready & n ? good : pending & n ? late : lost).push(own(MENUS, name) ?? name);
  }
  const parts = [['就绪', good], ['还在等待', late], ['没有就绪', lost]].filter(([, l]) => l.length);
  out.checks.push({
    label: '相机菜单入口',
    tone: lost.length ? 'bad' : late.length ? 'warn' : 'ok',
    text: parts.map(([what, list]) => `${what}：${list.join('、')}`).join('；'),
  });
}

/**
 * `#1 cfgmenu load=0/ok worker=2 rc=0/ok rows=2 menu=0/ok dispatch_ms=15`
 * 在相机里关掉的插件写作 `load=12/empty worker=0`；用原生代码常驻的写 `resident=` 而不是 `worker=`。
 */
function plugin(line, names, out) {
  if (line.startsWith('menu:')) return;
  if (!line.startsWith('#')) {
    const count = number(value(line, 'count'));
    if (count !== null) out.counts.push({ key: 'count', label: '记录的插件', value: count });
    else pairs(line).forEach(([k, v]) => field('', k, v, out));
    return;
  }
  const [id, ...rest] = words(line.slice(1));
  if (!rest.length) {
    out.other.push(line);
    return;
  }
  // 没有轮到的插件只有序号，没有名称。
  const stem = rest[0].includes('=') ? `#${id}` : rest.shift();
  let [worker, rows, ms, off] = [null, null, null, false];
  const wrong = [];
  for (const [key, text] of rest.map(pair)) {
    if (key === 'worker' || key === 'resident') worker = number(text);
    else if (key === 'rows') rows = number(text);
    else if (key === 'dispatch_ms') ms = number(text);
    else if (key === 'load') {
      if (text === '12/empty') off = true;
      else if (!passed(text)) wrong.push(failed('加载失败', text));
    } else if (key === 'rc') {
      if (!passed(text)) wrong.push(failed('运行出错', text));
    } else if (key === 'menu') {
      if (!passed(text)) wrong.push(`菜单没有登记：${own(MENU_ERRORS, text.split('/')[0]) ?? '原因未知'}（${text}）`);
    } else out.other.push(`${stem} ${key}=${text}`);
  }
  let [tone, text] = WORKERS[worker ?? -1] ?? ['warn', '状态未知'];
  if (wrong.length) [tone, text] = ['bad', [...(tone === 'bad' ? [text] : []), ...wrong].join('；')];
  else if (off) [tone, text] = ['plain', SWITCHED_OFF];
  out.plugins.push({ stem, name: own(names, stem) ?? stem, tone, text, rows, ms });
}

/** 全部读完以后：排好顺序，算出总时间，列出问题。 */
function tidy(out) {
  const rank = (t) => {
    const at = TIMES.findIndex((k) => k[0].replace(/^font\./, '') === t.key && k[2] === t.group);
    return at < 0 ? TIMES.length : at;
  };
  out.times.sort((a, b) => rank(a) - rank(b));
  const ms = (key) => out.times.find((t) => t.key === key)?.ms;
  const [start, after] = [ms('loader_start_uptime_ms'), ms('report_after_loader_ms')];
  out.totalMs = start === undefined || after === undefined ? null : start + after;

  const count = (key) => out.counts.find((c) => c.key === key)?.value;
  if (count('core_port_read_calls') === 0 && count('core_port_bytes') > 0) {
    out.checks.push({ label: '运行模式', tone: 'ok', text: '组合包（BOOT.BIN 内置 Port）' });
  }
  const { problems } = out;
  if ([ABORTED, NEVER].includes(out.source)) problems.push(out.source);
  const off = out.plugins.filter((p) => p.tone === 'plain').length;
  const [found, taken] = [count('enumerated'), count('accepted')];
  if (taken < found - off) {
    problems.push(`找到 ${found} 个插件${off ? `（其中 ${off} 个已关闭）` : ''}，只接受了 ${taken} 个`);
  }
  const [all, listed] = [count('count'), out.plugins.length];
  if (all !== undefined && all !== listed + (count('omitted') ?? 0)) {
    problems.push(`日志说有 ${all} 个插件，只记录了 ${listed} 个`);
  }
  for (const p of out.plugins) if (p.tone === 'warn' || p.tone === 'bad') problems.push(`${p.name}：${p.text}`);
  for (const c of out.checks) if (c.tone === 'bad') problems.push(`${c.label}：${c.text}`);
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 19);
/** `2026-12-27 18:20:00`，浏览器所在的时区。 */
const local = (ms) => iso(ms - new Date(ms).getTimezoneOffset() * 60_000).replace('T', ' ');

/** `files` 是 `[文件名, 内容]`，`modified` 是相机写下的修改时间。 */
export async function parse(files, modified = null, names = {}) {
  const none = () => ({ text: null, detail: '', sha256: null });
  const out = {
    id: '', atMs: 0, logMs: modified, installer: '', versions: { loader: none(), port: none(), core: none() },
    boot: '', source: '', totalMs: null, times: [], counts: [], plugins: [], checks: [], problems: [], other: [], note: '',
  };
  const sha = await sha256hex(bytesOf(files.map(([, text]) => text).join('')));
  out.id = `${iso(modified ?? 0).replace(/[-:]/g, '').replace('T', '-')}-${sha.slice(0, 8)}`;

  const missing = FILES.filter((f) => !files.some(([name]) => name === f));
  if (missing.length) out.problems.push(`卡上没有 ${missing.join('、')}，这部分内容缺失`);
  const lines = files.map(([name, text]) => [name, text.split('\n').map((l) => l.trim())]);
  const heads = lines.map(([, l]) => l[0]).filter(isHead);
  if (new Set(heads).size > 1) out.problems.push('几个日志文件不是同一次启动写的，下面的内容可能对不上');
  // 时间以 LOADTIME 为准，开头那行也取自它。
  if (heads.length) head(heads.at(-1), out);
  for (const [name, all] of lines) {
    for (const line of all.slice(isHead(all[0]) ? 1 : 0).filter(Boolean)) {
      // 三个文件都有同样的一行。
      if (line.startsWith('versions ')) logged(line.slice(9), out);
      else if (name === 'BOOTREC.TXT') plugin(line, names, out);
      else if (name === 'BOOTDIAG.TXT') diagnosis(line, out);
      else timing(line, out);
    }
  }
  tidy(out);
  return out;
}

/** 用卡上的内容补充日志：已启用却没有记录的插件，以及开着但没有随启动加载的。 */
async function absent(card, names, out) {
  // 这次根本没有加载，不必逐个再说一遍。
  if (!out.plugins.length && [OFF, ABORTED, NEVER].includes(out.source)) return;
  for (const { stem, state, switched } of (await inventory(card)).modules) {
    // 开关开着却没有加载：有的插件由 Port 等到用时才启动，不能说是关掉的。
    if (switched === true) {
      for (const p of out.plugins) if (p.stem === stem && p.text === SWITCHED_OFF) p.text = NOT_AT_BOOT;
    }
    if (state !== 'enabled' || out.plugins.some((p) => sameName(p.stem, stem))) continue;
    const text = '这次启动没有它的记录。可能是启动之后才装的';
    out.plugins.push({ stem, name: own(names, stem) ?? stem, tone: 'warn', text, rows: null, ms: null });
  }
}

/** 只用来找版本文字，所以损坏的 Port 也照读。 */
async function portFile(card) {
  const fenestra = await card.fenestra();
  const boot = await fenestra?.findFile(BOOT);
  if (boot) {
    const data = await read(boot);
    try {
      const port = declaresFpb1(data) && embeddedPort(data);
      if (port) return port;
    } catch (e) {
      if (!(e instanceof M6Error)) throw e;
    }
  }
  const ports = fenestra && (await portsOf(fenestra));
  const entry = await ports?.findFile(PORT);
  return entry ? read(entry) : new Uint8Array();
}

/** 文件里紧跟在 `mark` 后面的一段文字。同样的前缀可能出现几次，取第一个有内容的。 */
function marked(data, mark) {
  const needle = bytesOf(mark);
  for (let at = find(data, needle); at >= 0; at = find(data, needle, at + 1)) {
    const text = /^[!-~]*/.exec(textOf(data.subarray(at + needle.length, at + needle.length + 48)))[0];
    if (text) return text;
  }
  return null;
}

/** `M6GA-Loader-v0.1.7-dev-r7.zplugin` 里的 `v0.1.7-dev-r7`。 */
export const versionIn = (name) => /(?<![0-9a-z])v\d.*/i.exec(name.replace(/\.zplugin$/i, ''))?.[0] ?? null;
/** 日志里的开发版只写 `v0.1.7`，文件名里可能还有 `-dev-r7`。 */
const sameVersion = (inLog, inName) => inName === inLog || !!inName?.startsWith(`${inLog}-`);

async function versions(card, out, loader) {
  const v = out.versions;
  const [present, binary] = [await onCard(card), await portFile(card)];
  const inLog = v.port.text;
  const mark = marked(binary, 'Port: ');
  const stored = mark?.startsWith('v') ? mark : null;
  const swapped = !!inLog && !!stored && inLog !== stored;
  v.port = {
    text: inLog ?? stored,
    detail: swapped
      ? `来自日志。卡上的 Port 现在是 ${stored}`
      : inLog ? '来自日志' : stored ? '日志没有写，取自卡上的 Port 文件' : '日志和卡上的 Port 文件都没有写版本',
    // 换过以后，卡上的文件就不是那次启动用的了。
    sha256: swapped ? null : present.port?.sha256 ?? null,
  };
  const core = present.core?.sha256 ?? null;
  const where = !core
    ? '卡上没有 BOOT.BIN'
    : swapped
      ? '取自卡上现在的文件。Port 在这次启动之后换过，Core 可能也换了'
      : '取自卡上现在的文件，精确到哪一版请比对 SHA-256';
  const version = v.core.text ?? (core && marked(binary, 'Fenestra Version: '));
  v.core = {
    text: version ? `Fenestra ${version}` : null,
    detail: [(v.core.text ? '版本来自日志，文件' : '') + where, v.core.detail].filter(Boolean).join('。'),
    sha256: core,
  };
  const found = loader?.name && versionIn(loader.name);
  if (v.loader.text) {
    v.loader.detail = !loader?.name
      ? '来自日志'
      : sameVersion(v.loader.text, found)
        ? `来自日志。相机里的文件是 ${loader.name}`
        : `来自日志。${local(loader.ms)} 相机里是 ${loader.name}`;
  } else if (!loader) {
    v.loader.detail = '日志里没有 Loader 版本。在「刷写」页连接一次相机，再重新分析就会补上';
  } else if (loader.name) {
    v.loader = { text: found || loader.name, detail: `日志里没有，取自 ${local(loader.ms)} 相机里的 ${loader.name}`, sha256: null };
  } else v.loader.detail = `${local(loader.ms)} 读取相机时，机内没有安装 Loader`;
}

/**
 * 分析这张卡上的日志。卡只读。`loader` 是最近一次读到的机内 Loader `{name, ms}`，
 * 旧版 Port 的日志里没有它的版本。
 */
export async function analyze(card, { loader = null, names = {}, installer = '' } = {}) {
  const logs = (await cardLogs(card)).filter((l) => FILES.some((f) => sameName(f, l.name)));
  if (!logs.length) fail('no-logs', '这张卡上没有启动日志。请先用它在相机上启动一次，再插到电脑上');
  const files = FILES.flatMap((f) => logs.filter((l) => sameName(l.name, f)).map((l) => [f, l.text]));
  const out = await parse(files, Math.max(...logs.map((l) => l.modifiedMs)), names);
  if (files[0][0] === 'BOOTREC.TXT') await absent(card, names, out);
  out.atMs = Date.now();
  out.installer = installer;
  await versions(card, out, loader);
  return out;
}

const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const STYLE = `:root{color-scheme:light dark;--line:#8884;--dim:#777;--ok:#1a7f4b;--warn:#a86400;--bad:#c62f3b;--bar:#7d8ca3}
body{font:15px/1.6 system-ui,'Microsoft YaHei','PingFang SC',sans-serif;max-width:820px;margin:40px auto;padding:0 20px}
h1{font-size:26px;margin:0}h2{font-size:17px;margin:34px 0 8px}p{margin:4px 0}.dim{color:var(--dim)}
table{width:100%;border-collapse:collapse}td,th{padding:7px 10px 7px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{font-weight:500;font-size:13px;color:var(--dim)}td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
code{font:12px ui-monospace,Consolas,monospace;color:var(--dim);word-break:break-all}
.ok{color:var(--ok)}.warn{color:var(--warn)}.bad{color:var(--bad)}
.bar{height:8px;border-radius:4px;background:var(--bar);min-width:2px}td.b{width:34%;padding-top:15px}`;

/** 存成一个独立网页，里面带着同样内容的 JSON，供以后读回。 */
export function html(r) {
  const when = r.logMs === null ? '时间未知' : local(r.logMs);
  const tones = { plain: 'dim', ok: 'ok', warn: 'warn', bad: 'bad' };
  const table = (title, rows) => (rows.length ? `<h2>${title}</h2><table>${rows.join('')}</table>` : '');
  const count = (tone) => r.plugins.filter((p) => p.tone === tone).length;
  const off = count('plain');
  const names = { loader: 'Loader', port: 'Port', core: 'Core' };
  const version = Object.entries(names).map(([key, name]) => {
    const v = r.versions[key];
    const sha = v.sha256 ? `<br><code>SHA-256 ${escape(v.sha256)}</code>` : '';
    return `<tr><td>${name}<td><b>${escape(v.text ?? '未知')}</b><br><span class=dim>${escape(v.detail)}</span>${sha}`;
  });
  const plugins = r.plugins.map((p) =>
    `<tr><td>${escape(p.name)} <code>${escape(p.stem)}</code><td class=${tones[p.tone]}>${escape(p.text)}` +
    `<td class=n>${p.rows ?? ''}<td class=n>${p.ms === null ? '' : `${p.ms} ms`}`);
  const times = GROUPS.map((group) => {
    const list = r.times.filter((t) => t.group === group);
    const most = Math.max(1, ...list.map((t) => t.ms));
    const note = group === STAGES ? '<p class=dim>有些阶段包含在别的阶段里，不能直接相加</p>' : '';
    return table(group, list.map((t) => {
      // 时刻不画长短。
      const bar = group === MOMENTS || !t.ms ? '' : `<div class=bar style="width:${((t.ms / most) * 100).toFixed(1)}%"></div>`;
      return `<tr><td>${escape(t.label)} <code>${escape(t.key)}</code><td class=b>${bar}<td class=n>${t.ms} ms`;
    })).replace('</h2>', `</h2>${note}`);
  });
  return [
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Z6III 启动报告 ${when}</title>`,
    `<meta name="viewport" content="width=device-width"><style>${STYLE}</style><h1>Z6III 启动报告</h1>`,
    `<p>${escape([r.boot, r.source].filter(Boolean).join('，'))}${r.totalMs === null ? '' : `，开机到写出记录 ${r.totalMs} ms`}</p>`,
    `<p class=dim>日志时间 ${when}（相机时钟），分析于 ${local(r.atMs)}，${escape(r.installer)}</p>`,
    r.note ? `<p>备注：${escape(r.note)}</p>` : '',
    table('版本', version),
    '<h2>需要留意</h2>',
    ...(r.problems.length ? r.problems.map((p) => `<p class=bad>${escape(p)}</p>`) : ['<p class=ok>日志里没有发现问题</p>']),
    table(
      `插件（${count('ok')} / ${r.plugins.length - off} 正常${off ? `，${off} 个已关闭` : ''}）`,
      plugins.length ? ['<tr><th>插件<th>结果<th>菜单项<th>启动', ...plugins] : [],
    ),
    ...times,
    table('系统检查', r.checks.map((c) => `<tr><td>${escape(c.label)}<td class=${tones[c.tone]}>${escape(c.text)}`)),
    table('数量', r.counts.map((c) => `<tr><td>${escape(c.label)} <code>${escape(c.key)}</code><td class=n>${c.value}`)),
    r.other.length ? `<h2>其他字段</h2><p><code>${escape(r.other.join('  '))}</code></p>` : '',
    // 日志里的文字不能提前结束这个标签。
    OPEN, JSON.stringify(r).replaceAll('<', '\\u003c'), CLOSE, '</html>',
  ].join('');
}

export const reportName = (r) => `z6iii-report-${r.id}.html`;

/** 换上新的备注，留空就是去掉。 */
export const annotate = (report, note) => ({ ...report, note: [...note.trim()].slice(0, NOTE).join('') });

const START = 'loader_start_uptime_ms';
function median(all) {
  const sorted = all.filter((v) => v != null).sort((a, b) => a - b);
  const half = sorted.length >> 1;
  if (!sorted.length) return null;
  return sorted.length % 2 ? sorted[half] : Math.round((sorted[half - 1] + sorted[half]) / 2);
}
/** 同一个 Loader 的几次启动放在一起取中位数；冷启动和唤醒分开算。 */
export function byLoader(reports) {
  const groups = new Map();
  for (const r of reports) {
    const loader = r.versions.loader.text ?? '版本未知';
    // 「冷启动，第 2 次循环」只看前半句。
    const boot = r.boot.split('，')[0] || '启动方式未知';
    const key = `${loader} ${boot}`;
    if (!groups.has(key)) groups.set(key, { key, loader, boot, all: [] });
    groups.get(key).all.push(r);
  }
  return [...groups.values()].map(({ all, ...group }) => ({
    ...group,
    count: all.length,
    start: median(all.map((r) => r.times.find((t) => t.key === START)?.ms)),
    total: median(all.map((r) => r.totalMs)),
  }));
}
