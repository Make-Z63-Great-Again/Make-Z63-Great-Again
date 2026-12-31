// 说明文字来自网络，所以只认识常用的 Markdown，其余一律当作文字：不渲染 HTML 和图片，
// 只打开 https 链接。

import { h } from './dom.js';

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|!?\[([^\]]*)\]\(([^)\s]+)[^)]*\)|<(https:\/\/[^>\s]+)>|(https:\/\/[^\s<>()，。；、）]+)/g;

const link = (url, ...kids) =>
  url.startsWith('https://') ? h('a', { href: url, target: '_blank', rel: 'noopener' }, kids) : kids;

function inline(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(at, m.index));
    const [all, code, bold, label, url, wrapped, bare] = m;
    if (code) out.push(h('code', {}, code));
    else if (bold) out.push(h('strong', {}, inline(bold)));
    // 图片只留下它的说明文字。
    else if (url) out.push(all.startsWith('!') ? label : link(url, inline(label)));
    else out.push(link(wrapped ?? bare, wrapped ?? bare));
    at = m.index + all.length;
  }
  return [...out, text.slice(at)];
}

const ITEM = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'));
/** 中文换行不需要空格。 */
const join = (lines) => lines.map((l) => l.trim()).join('\n').replace(/([\u3000-\u9fff\uff00-\uffef])\n(?=[\u3000-\u9fff\uff00-\uffef])/g, '$1').replaceAll('\n', ' ');

/** 从 `at` 开始、缩进不少于 `indent` 的列表。 */
function list(lines, at, indent) {
  const ordered = Boolean(ITEM.exec(lines[at])[2]);
  const items = [];
  while (at < lines.length) {
    const m = ITEM.exec(lines[at]);
    if (m && m[1].length > indent && items.length) {
      const [nested, next] = list(lines, at, m[1].length);
      items.at(-1).nested.push(nested);
      at = next;
    } else if (m && m[1].length === indent) {
      items.push({ text: [m[3]], nested: [] });
      at += 1;
    } else if (!m && lines[at].trim() && /^\s/.test(lines[at]) && items.length) {
      items.at(-1).text.push(lines[at]);
      at += 1;
    } else if (!lines[at].trim() && (ITEM.exec(lines[at + 1] ?? '')?.[1].length ?? -1) >= indent) at += 1;
    else break;
  }
  return [h(ordered ? 'ol' : 'ul', {}, items.map((i) => h('li', {}, inline(join(i.text)), i.nested))), at];
}

export function parse(markdown) {
  const lines = markdown.replaceAll('\r', '').split('\n');
  const out = [];
  let at = 0;
  let para = [];
  const flush = () => {
    if (para.length) out.push(h('p', {}, inline(join(para))));
    para = [];
  };
  while (at < lines.length) {
    const line = lines[at];
    const fence = /^\s*(```+|~~~+)/.exec(line);
    const heading = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (fence) {
      flush();
      const body = [];
      for (at += 1; at < lines.length && !lines[at].trim().startsWith(fence[1]); at += 1) body.push(lines[at]);
      at += 1;
      out.push(h('pre', {}, h('code', {}, body.join('\n'))));
    } else if (heading) {
      flush();
      out.push(h(heading[1].length < 3 ? 'h4' : 'h5', {}, inline(heading[2])));
      at += 1;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      out.push(h('hr', {}));
      at += 1;
    } else if (ITEM.test(line) && !para.length) {
      const [node, next] = list(lines, at, ITEM.exec(line)[1].length);
      out.push(node);
      at = next;
    } else if (/^\s*>/.test(line)) {
      flush();
      const body = [];
      for (; at < lines.length && /^\s*>/.test(lines[at]); at += 1) body.push(lines[at].replace(/^\s*>\s?/, ''));
      out.push(h('blockquote', {}, parse(body.join('\n'))));
    } else if (line.includes('|') && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[at + 1] ?? '') && lines[at + 1].includes('|')) {
      flush();
      const head = cells(line);
      const rows = [];
      for (at += 2; at < lines.length && lines[at].includes('|'); at += 1) rows.push(cells(lines[at]));
      out.push(h('div', { class: 'scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, inline(c))))),
        h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, inline(c)))))))));
    } else {
      if (!line.trim()) flush();
      // 列表紧跟在一段文字后面时也算列表。
      else if (ITEM.test(line)) { flush(); continue; }
      else para.push(line);
      at += 1;
    }
  }
  flush();
  return out;
}

export const Guide = (markdown) => h('div', { class: 'guide' }, parse(markdown));
