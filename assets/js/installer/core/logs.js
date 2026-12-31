// 卡上相机日志的只读查看与提取。

import { read, sameName, stat } from './card.js';
import { bytesOf, fail, sha256hex, textOf } from './util.js';
import { archive } from './zip.js';

const TAIL = 256 * 1024;
/** 提取时单个日志的上限。正常的日志只有几 KB。 */
const LIMIT = 64 * 1024 * 1024;
/** 不是文本、但对排查有用的文件：相机的日志表和启动标志。 */
const EXTRAS = ['NLOGTBL.BIN', 'B_236BBD.FLG'];

/**
 * 相机把日志直接写在 `FENESTRA` 下：模块写 `*.LOG`，Core 和 Port 写 `*.TXT`
 * （`BOOTREC.TXT`、`BOOTDIAG.TXT`、`LOADTIME.TXT` 等）。
 */
const isLog = (e) => !e.isDir && /^[^.].*\.(log|txt)$/i.test(e.name);

/** 相机日志的尾部。 */
export async function cardLogs(card) {
  const dir = await card.fenestra();
  if (!dir) return [];
  const out = [];
  for (const entry of (await dir.list()).filter(isLog)) {
    const { name, bytes, modifiedMs } = await stat(entry);
    const file = await entry.handle.getFile();
    const data = new Uint8Array(await file.slice(Math.max(0, bytes - TAIL)).arrayBuffer());
    // 只留换行和制表符，其他控制字符去掉。
    out.push({ name, bytes, modifiedMs, text: textOf(data).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '') });
  }
  return out;
}

const iso = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;

/** 把相机日志完整地打包成一个 zip。卡只读。 */
export async function exportLogs(card, installer) {
  const none = '这张卡上没有相机日志。请把相机里用过的那张卡插到电脑上';
  const dir = (await card.fenestra()) ?? fail('no-logs', none);
  const entries = (await dir.list()).filter((e) => isLog(e) || (!e.isDir && EXTRAS.some((x) => sameName(x, e.name))));
  if (!entries.some(isLog)) fail('no-logs', none);

  const now = Date.now();
  let about = `${installer}\n提取时间 ${iso(now)}\n\n`;
  const [files, skipped] = [[], []];
  for (const entry of entries) {
    try {
      const [data, { modifiedMs }] = [await read(entry, LIMIT), await stat(entry)];
      about += `${entry.name}  ${data.length} 字节  ${iso(modifiedMs)}  ${await sha256hex(data)}\n`;
      files.push([`FENESTRA/${entry.name}`, data]);
    } catch (e) {
      about += `${entry.name}  没有提取：${e.message}\n`;
      skipped.push(`${entry.name}：${e.message}`);
    }
  }
  if (!files.length) fail('unreadable', `日志都读不出来。${skipped.join('；')}`);
  return {
    name: `z6iii-logs-${iso(now).replace(/[-:]/g, '').replace('T', '-')}.zip`,
    data: archive([...files, ['说明.txt', bytesOf(about)]]),
    files: files.map(([path]) => path.slice(9)),
    skipped,
  };
}
