// 日志：分析启动日志、提取相机日志，以及安装器做过的每一步。

import { cardLogs, exportLogs } from '../../core/logs.js';
import * as reports from '../../core/report.js';
import { h } from '../dom.js';
import { lastLoader } from '../flash.js';
import { bytes, time } from '../format.js';
import { Body, Btn, Code, Heading, Mark, NoCard, Note, Section } from '../parts.js';
import { installed, nameOnCard } from '../plugins.js';
import { signal } from '../signal.js';
import { APP, act, busy, card, env, journal, keep, reason, recall, say, status } from '../store.js';
import { Report } from './report.js';

const EXTRACT = '提取相机日志';
const ANALYZE = '分析日志';
/** 启动日志，分析只看这三个文件。 */
const BOOT = /^(bootrec|bootdiag|loadtime)\.txt$/i;
/** 记着最近这么多份报告，用来对比。 */
const HISTORY = 12;

const logs = signal([]);
const report = signal(null);
const base = signal(null);
const history = () => recall('reports', []).filter((r) => r.id !== report()?.id);

let shown = null;
let from = null;
/** 换卡、重新读取卡之后，日志也重新读取。 */
export function tick() {
  const now = status();
  if (now === shown) return;
  shown = now;
  if (from !== card()) {
    from = card();
    logs.set([]);
    report.set(null);
  }
  if (!now) return logs.set([]);
  cardLogs(card()).then(
    (list) => { if (status() === now) logs.set(list); },
    (error) => { if (status() === now) say('bad', reason(error)); },
  );
}

/** 一次点击：打包成 zip，交给浏览器下载。 */
const extract = () =>
  act(EXTRACT, async () => {
    const done = await exportLogs(card(), APP);
    env.save(done.name, done.data);
    const missed = done.skipped.length ? `。没能读出 ${done.skipped.join('；')}` : '';
    say(missed ? 'warn' : 'ok', `已提取 ${done.files.length} 个文件，正在下载 ${done.name}${missed}`);
  });

/** 日志和卡上出现过的插件都带上中文名，报告里才认得出。 */
function names() {
  const text = logs().filter((l) => BOOT.test(l.name)).map((l) => l.text).join('\n');
  const stems = [...text.matchAll(/^#\d+\s+(\S+)/gm)].map((m) => m[1]);
  return Object.fromEntries([...stems, ...installed().map((m) => m.stem)].map((s) => [s, nameOnCard(s)]));
}
const analyze = () =>
  act(ANALYZE, async () => {
    const now = card();
    // 重新读一遍，相机可能刚写过新的日志。
    logs.set(await cardLogs(now));
    let done = await reports.analyze(now, { loader: lastLoader(), names: names(), installer: APP });
    if (card() !== now) return;
    const kept = recall('reports', []);
    // 重新分析同一次启动时，写过的备注还在。
    const old = kept.find((r) => r.id === done.id);
    if (old?.note) done = reports.annotate(done, old.note);
    const older = kept.filter((r) => r.id !== done.id);
    keep('reports', [done, ...older].slice(0, HISTORY));
    // 默认和上一次启动对比。
    base.set(older[0]?.id ?? null);
    report.set(done);
  });

const Log = (log) => h('details', { class: 'more', key: log.name },
  h('summary', {}, log.name, h('small', {}, `${bytes(log.bytes)}，${time(log.modifiedMs)}`)),
  h('pre', {}, log.text || '（空）'));

export const view = () => [
  Heading('日志'),
  Section({ title: '相机日志' },
    status()
      ? [
        h('div', { class: 'row' },
          Btn({ label: ANALYZE, kind: 'primary', busy: busy() === ANALYZE, disabled: busy() || !logs().some((l) => BOOT.test(l.name)), onPress: () => void analyze() }),
          Btn({ label: EXTRACT, busy: busy() === EXTRACT, disabled: busy() || !logs().length, onPress: () => void extract() })),
        Note('分析：列出这次启动的时间、插件加载结果和各部分版本。提取：把全部日志打包成 zip，方便发给别人。都不会改动卡，内容也不会上传。'),
        report()
          ? h('div', { class: 'row', key: 'raw' }, Btn({ label: '查看日志原文', kind: 'link', onPress: () => report.set(null) }))
          : logs().length ? logs().map(Log) : Note('这张卡上还没有相机日志'),
      ]
      : [Note('日志保存在相机的存储卡上'), NoCard()]),
  report() && Report({
    report: report(), history: history(), base: base(), onBase: base.set,
    onNote: (note) => {
      const done = reports.annotate(report(), note);
      keep('reports', recall('reports', []).map((r) => (r.id === done.id ? done : r)));
      report.set(done);
      say('ok', done.note ? '备注已保存，下载的报告里也会有' : '备注已去掉');
    },
    onForget: (id) => {
      keep('reports', recall('reports', []).filter((r) => r.id !== id));
      base.set(null);
      say('ok', '已删除这份记录');
    },
    onSave: () => env.save(reports.reportName(report()), reports.html(report())),
  }),
  Section({
    title: '操作记录', meta: '只保存在这个浏览器里',
    side: journal().length > 0 && Btn({
      label: '清空', kind: 'quiet',
      onPress: () => {
        keep('journal', null);
        journal.set([]);
      },
    }),
  }, journal().length
    ? h('ul', { class: 'lines journal' }, journal().slice(0, 100).map((r, i) =>
      h('li', { key: `${r.ms}-${i}` }, Mark(r.level === 'error' ? 'bad' : 'ok'),
        h('div', {}, Body(r.action), r.message && Code(r.message)), Note(time(r.ms)))))
    : Note('还没有记录')),
];
