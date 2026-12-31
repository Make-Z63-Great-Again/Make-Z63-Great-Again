// 一次启动的分析报告：版本、插件加载结果、各阶段时间，可以和以前的某一次对比。

import { byLoader, isMoments } from '../../core/report.js';
import { h } from '../dom.js';
import { signal } from '../signal.js';
import { time } from '../format.js';
import { Body, Btn, Code, Fact, Field, Mark, Note, Section } from '../parts.js';

const PARTS = [['loader', 'Loader'], ['port', 'Port'], ['core', 'Core']];
const line = (tone, text) => h('div', { class: 'row line' }, Mark(tone), Body(text));

function against(now, old) {
  if (!now.text || !old.text) return `对比：${old.text ?? '未知'}`;
  if (now.text !== old.text) return `对比：${old.text}`;
  if (now.sha256 && old.sha256 && now.sha256 !== old.sha256) return `对比：版本号相同，但文件不同（${old.sha256.slice(0, 12)}）`;
  return '对比：相同';
}
const Versions = (report, base) => Section({ title: '版本' }, PARTS.map(([key, name]) => {
  const now = report.versions[key];
  return Fact(name, now.text ? 'ok' : 'warn',
    h('strong', {}, now.text ?? '未知'),
    base && Body(against(now, base.versions[key])),
    Note(now.detail),
    now.sha256 && Code(`SHA-256 ${now.sha256}`));
}));

function Plugins(report, base) {
  const count = (tone) => report.plugins.filter((p) => p.tone === tone).length;
  const off = count('plain');
  const change = (p) => {
    if (!base) return '';
    const old = base.plugins.find((q) => q.stem === p.stem);
    return !old ? '对比的那次没有它' : old.text === p.text ? '' : `对比：${old.text}`;
  };
  const gone = base?.plugins.filter((p) => !report.plugins.some((q) => q.stem === p.stem)) ?? [];
  return Section({ title: '插件', meta: `${count('ok')} / ${report.plugins.length - off} 正常${off ? `，${off} 个已关闭` : ''}` },
    report.plugins.length
      ? h('div', { class: 'scroll' }, h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, ['插件', '结果', '菜单项', '启动（毫秒）'].map((t) => h('th', {}, t)))),
        h('tbody', {}, report.plugins.map((p) => h('tr', { key: p.stem },
          h('td', {}, Mark(p.tone), p.name, p.name !== p.stem && Code(p.stem)),
          h('td', {}, p.text, change(p) && Note(change(p))),
          h('td', { class: 'n' }, p.tone === 'plain' ? '' : p.rows ?? ''),
          h('td', { class: 'n' }, p.tone === 'plain' ? '' : p.ms ?? ''))))))
      : Note('日志里没有插件的记录'),
    gone.length > 0 && Note(`只在对比的那次出现：${gone.map((p) => p.name).join('、')}`));
}

function Times(report, base) {
  const old = (t) => base?.times.find((o) => o.key === t.key && o.group === t.group)?.ms ?? null;
  const difference = (now, was) => {
    if (was === null) return '没有记录';
    const d = now - was;
    return d ? `${d > 0 ? '+' : '−'}${Math.abs(d)}` : '相同';
  };
  const each = report.plugins.some((p) => p.ms != null);
  const groups = [...new Set(report.times.map((t) => t.group))].map((name) => {
    const all = report.times.filter((t) => t.group === name).map((t) => ({ ...t, old: old(t) }));
    const rows = all.filter((t) => t.ms || t.old);
    // 时刻不比长短。
    return { name, rows, most: isMoments(name) ? 0 : Math.max(1, ...rows.map((t) => t.ms)), zero: all.filter((t) => !t.ms && !t.old) };
  });
  return Section({ title: '启动时间', meta: '单位：毫秒' },
    Note(`有些阶段包含在别的阶段里，不能直接相加。${each ? '每个插件的用时见下面的插件列表。' : '这份日志没有单独记录每个插件的用时。'}`),
    groups.map((g) => h('div', { class: 'stack', key: g.name },
      h('h4', {}, g.name),
      h('div', { class: 'scroll' }, h('table', { class: 'data' }, h('tbody', {}, g.rows.map((t) => h('tr', { key: t.key },
        h('td', {}, t.label, Code(t.key)),
        h('td', { class: 'bar' }, g.most > 0 && t.ms > 0 && h('i', { style: `width:${Math.max(1, (t.ms / g.most) * 100)}%` })),
        h('td', { class: 'n' }, t.ms),
        base && h('td', { class: 'n' }, difference(t.ms, t.old))))))),
      g.zero.length > 0 && Note(`0 毫秒：${g.zero.map((t) => t.label).join('、')}`))));
}

const total = ({ totalMs }, base) =>
  totalMs === null ? '' : `开机到写出启动记录 ${totalMs} 毫秒${base?.totalMs == null ? '' : `，对比的那次是 ${base.totalMs} 毫秒`}`;

/** 按 Loader 版本比较几次启动。 */
const Summary = (reports) => Section({ title: '按 Loader 版本统计', meta: '中位数，单位：毫秒' },
  h('div', { class: 'scroll' }, h('table', { class: 'data' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Loader'), h('th', { class: 'n' }, '开始加载插件'), h('th', { class: 'n' }, '写出启动记录'))),
    h('tbody', {}, byLoader(reports).map((g) => h('tr', { key: g.key },
      h('td', {}, g.loader, Note(`${g.boot}，${g.count} 次`)),
      h('td', { class: 'n' }, g.start ?? '—'),
      h('td', { class: 'n' }, g.total ?? '—')))))),
  Note('都从开机算起。对比不同版本时，卡、插件和相机设置要保持一致，并在备注里写下测试条件。'));

/** 正在写的备注 `[报告编号, 文字]`。 */
const draft = signal(null);
function Remark(report, onNote) {
  const saved = report.note ?? '';
  const text = draft()?.[0] === report.id ? draft()[1] : saved;
  return h('div', { class: 'row remark', key: 'remark' },
    Field({ label: '备注', value: text, placeholder: '例如这次的测试条件', maxlength: 500, onChange: (v) => draft.set([report.id, v]) }),
    Btn({ label: '保存备注', disabled: text.trim() === saved, onPress: () => {
      draft.set(null);
      onNote(text);
    } }));
}

export function Report({ report, history, base: id, onBase, onSave, onNote, onForget }) {
  const base = history.find((r) => r.id === id) ?? null;
  return [
    Section({ title: '分析结果', meta: `日志时间 ${time(report.logMs)}`, side: Btn({ label: '下载报告', onPress: onSave }) },
      Body([report.boot, report.source, total(report, base)].filter(Boolean).join('，')),
      report.problems.length ? report.problems.map((text) => line('bad', text)) : line('ok', '日志里没有发现问题'),
      history.length
        ? h('label', { class: 'field' }, h('span', {}, '和以前的哪一次对比'),
          h('select', { value: base?.id ?? '', onChange: (e) => onBase(e.target.value || null) },
            h('option', { value: '' }, '不对比'),
            history.map((r) => h('option', { key: r.id, value: r.id }, `${time(r.logMs)}，${r.versions.port.text ?? 'Port 未知'}`))))
        : Note('以后再分析别的启动日志，就可以在这里和这一次对比'),
      base && h('div', { class: 'row', key: 'base' },
        base.note && Note(`那次的备注：${base.note}`),
        Btn({ label: '删除对比的这份记录', kind: 'link', onPress: () => onForget(base.id) })),
      Remark(report, onNote)),
    history.length > 0 && Summary([report, ...history]),
    Versions(report, base),
    Times(report, base),
    Plugins(report, base),
    Section({ title: '系统检查' },
      report.checks.map((c) => Fact(c.label, c.tone, Body(c.text))),
      report.counts.map((c) => Fact(c.label, null, Body(String(c.value)))),
      report.other.length > 0 && Fact('其他字段', null, Code(report.other.join('  ')))),
  ];
}
