// 相机状态视图（STATUS view 0–3）的解码，布局见 `client_whiteboard.c`。

import { isTargetFirmware } from './profile.js';
import { cstr, fail, textOf, u16, u32 } from './util.js';

/** HISTORY 是插件存档的摘要。只读，不会像 HISTORY 操作那样覆盖上一个任务的记录。 */
export const VIEW = { SUMMARY: 0, HISTORY: 1, INFO: 2, FLASH: 3 };
export const VIEW_BYTES = [48, 416, 200, 96];
const UNKNOWN = 0xffffffff;

const ACTIVITY = [
  'idle', 'discovery', 'mount', 'plan', 'consent', 'recheck',
  'archive', 'target', 'verify', 'transfer', 'cleanup', 'stopping',
];
const RESULT = ['running', 'success', 'failed', 'cancelled', 'recovery'];
const ARCHIVE = ['unknown', 'empty', 'present', 'degraded', 'legacy', 'orphan'];

export const activity = (code) => ACTIVITY[code] ?? 'unknown';
/** 相机停在这些阶段时，Flash 可能已被改动。认不出的阶段按最坏情况处理。 */
export const mayHaveWritten = (name) => ['target', 'verify', 'cleanup', 'unknown'].includes(name);

function sized(view, p) {
  if (p.length !== VIEW_BYTES[view]) fail('protocol', `状态视图 ${view} 的长度不对`);
}

export function parseSummary(p) {
  sized(VIEW.SUMMARY, p);
  const total = u32(p, 40);
  return {
    /** 当前或上一个任务的操作码。 */
    operation: p[2],
    activity: activity(p[3]),
    busy: p[3] !== 0,
    job: u32(p, 12),
    archive: ARCHIVE[p[18]] ?? 'unknown',
    result: RESULT[p[20]] ?? 'unknown',
    error: u32(p, 24) | 0,
    done: u32(p, 36),
    total: total === UNKNOWN ? null : total,
    /** NAND 历史区（插件存储区）是否已挂载。 */
    storageReady: p[22] >> 4 === 2,
  };
}

export function parseInfo(p) {
  sized(VIEW.INFO, p);
  const text = (bit, from, to) => {
    const s = cstr(p.subarray(from, to));
    return p[1] & bit && !(p[2] & bit) && s.length ? textOf(s) : null;
  };
  const firmware = text(1, 8, 21);
  return {
    cardReady: p[3] === 4,
    /** 从 NOR 读出的固件版本串；读不到时为空，不等于版本正确。 */
    firmware,
    isTarget: firmware === null ? null : isTargetFirmware(firmware),
    serial: text(2, 21, 30),
    storageReady: p[30] === 2,
  };
}

/** 存档里记录的插件文件名。 */
export function installedName(p) {
  sized(VIEW.HISTORY, p);
  return textOf(cstr(p.subarray(160, 288))) || null;
}

/** 没有参与本次任务的区域返回 `null`。 */
function leg(p) {
  const total = u32(p, 4);
  if (!p[37] && !total) return null;
  return {
    done: u32(p, 0),
    total: total === UNKNOWN || total === 0 ? null : total,
    failures: u32(p, 24),
    touched: p[38] !== 0,
  };
}

export function parseFlashView(p) {
  sized(VIEW.FLASH, p);
  const [eg, li] = [leg(p.subarray(56, 96)), leg(p.subarray(16, 56))];
  return {
    job: u32(p, 4),
    request: u16(p, 12),
    activity: activity(p[14]),
    result: RESULT[p[15]] ?? 'unknown',
    /** 相机自己记录的「Flash 已被改动」。 */
    touched: (p[3] & 2) !== 0 || Boolean(eg?.touched || li?.touched),
    eg,
    li,
  };
}
