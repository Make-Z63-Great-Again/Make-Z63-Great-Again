// 各页共用的小部件。

import { h } from './dom.js';
import { chooseCard } from './card.js';
import { busy, env, go } from './store.js';

const SPRITE = new URL('../../../images/installer/art.svg', import.meta.url).href;
/** 插图的原尺寸，与 art.svg 里的画幅一致。 */
const SIZES = {
  camera: [168, 118],
  'card-door': [33, 72],
  'card-inside': [33, 72],
  'card-card': [54, 42],
  'power-collar': [30, 30],
};
const sizeOf = (name) =>
  SIZES[name]
  ?? (name.startsWith('no-') ? [120, 84] : name.startsWith('plugin') ? [56, 56] : name.startsWith('icon-') ? [20, 20] : [440, 270]);

/** 装饰用的插图，意思由旁边的文字说明。 */
export function Art(name, scale = 1) {
  const [width, height] = sizeOf(name).map((n) => n * scale);
  return h('svg', { class: 'art', width, height, 'aria-hidden': 'true' }, h('use', { href: `${SPRITE}#${name}` }));
}
/** 插件原创静态 SVG 图标（非内联 img，避免 XSS）；缺失时回退到 art.svg 占位图。 */
export function PluginIcon(url, fallback = 'plugin', scale = 1) {
  if (!url) return Art(fallback, scale);
  const size = Math.round(56 * scale);
  return h('img', {
    class: 'art plugin-icon', src: url, width: size, height: size, alt: '', 'aria-hidden': 'true', decoding: 'async', loading: 'lazy',
  });
}
export const Glyph = (name) => Art(`icon-${name}`);

export const Spinner = () => h('span', { class: 'spin', 'aria-hidden': 'true' });

/** `kind`：`primary`、`danger`、`plain`、`quiet` 或 `link`。 */
export const Btn = ({ label, kind = 'plain', disabled, busy: working, onPress, key, ...rest }) =>
  h('button', {
    key, type: 'button', class: `b b-${kind}`, disabled: Boolean(disabled || working), 'aria-busy': working ? 'true' : null, onClick: onPress, ...rest,
  }, working && Spinner(), label);

export const Link = (label, href, kind = 'link') =>
  h('a', { class: `b b-${kind}`, href, target: '_blank', rel: 'noopener' }, label);

export const Body = (...kids) => h('p', { class: 'body' }, kids);
export const Note = (...kids) => h('p', { class: 'note' }, kids);
export const Code = (text) => h('code', { class: 'mono' }, text);

/** 桌面版能不能下载，由「关于」页查了再说。 */
export const DESKTOP = { action: '桌面版', onAction: () => go('about') };

const TONE = { ok: '正常', warn: '注意', bad: '有问题' };
const MARK = {
  ok: 'M3.5 8.5l3 3 6-7',
  warn: 'M8 3.5v5.5M8 12v.5',
  bad: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
};
/** 状态不只靠颜色区分，形状也不同。 */
export const Mark = (tone = 'plain') =>
  h('span', { class: `mark mark-${tone}`, role: TONE[tone] ? 'img' : null, 'aria-label': TONE[tone] ?? null },
    MARK[tone] && h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': 'true' }, h('path', { d: MARK[tone] })));

/** 一项事实：标记、名称、内容。`tone` 为空时不画标记。 */
export const Fact = (label, tone, ...kids) =>
  h('div', { class: 'fact', key: label },
    h('div', { class: 'fact-name' }, tone ? Mark(tone) : h('span', { class: 'mark' }), label),
    h('div', { class: 'fact-text' }, kids));

export const Section = ({ title, meta, side, key, id }, ...kids) =>
  h('section', { class: 'part', key: key ?? title, id },
    (title || side) && h('header', { class: 'part-head' }, h('div', {}, title && h('h3', {}, title), meta && Note(meta)), side && h('div', { class: 'row' }, side)),
    kids);

export const Tag = (label, tone = 'plain') => h('span', { class: `tag tag-${tone}` }, label);
export const Heading = (title, text) => h('header', { class: 'page-title' }, h('h2', {}, title), text && Note(text));

export const Banner = ({ tone = 'plain', text, action, onAction, onDismiss, key, live }) =>
  h('div', { class: `banner banner-${tone}`, key, role: live && tone === 'bad' ? 'alert' : null },
    Mark(tone),
    h('p', {}, text),
    action && (typeof onAction === 'string' ? Link(action, onAction) : Btn({ label: action, onPress: onAction })),
    onDismiss && h('button', { type: 'button', class: 'x', 'aria-label': '关闭提示', onClick: onDismiss },
      h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': 'true' }, h('path', { d: MARK.bad }))));

export const Empty = (art, text, ...kids) => h('div', { class: 'empty' }, Art(art, 1.6), Note(text), kids);

export const Check = ({ label, checked, disabled, onChange, hint }) =>
  h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: Boolean(checked), disabled: Boolean(disabled), onChange: (e) => onChange(e.target.checked) }),
    h('span', {}, label, hint && h('small', {}, hint)));

export const Field = ({ label, hint, value, disabled, onChange, ...rest }) =>
  h('label', { class: 'field' },
    h('span', {}, label),
    h('input', {
      type: 'text', value, disabled: Boolean(disabled), spellcheck: 'false', autocomplete: 'off', onInput: (e) => onChange(e.target.value), ...rest,
    }),
    hint && h('small', {}, hint));

/** 一组页签，方向键可以切换。`items` 是 `[id, 名称, 选项?]`，`kind` 是另加的样式。 */
export function Tabs({ label, items, value, onPick, numbered, kind }) {
  const move = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = items.findIndex(([id]) => id === value);
    for (let i = 1; i < items.length; i += 1) {
      const next = (at + step * i + items.length) % items.length;
      if (!items[next][2]?.disabled) {
        onPick(items[next][0]);
        event.currentTarget.children[next].focus();
        return;
      }
    }
  };
  return h('div', { class: ['tabs', numbered && 'tabs-steps', kind].filter(Boolean).join(' '), role: 'tablist', 'aria-label': label, onKeydown: move },
    items.map(([id, name, opts], index) =>
      h('button', {
        key: id, type: 'button', role: 'tab', 'aria-selected': String(id === value), tabindex: id === value ? 0 : -1,
        disabled: Boolean(opts?.disabled), title: opts?.title ?? null,
        onClick: () => { if (!opts?.disabled) onPick(id); },
      }, numbered && h('b', {}, index + 1), name)));
}

/** 请用户选文件，返回 `File[]`；取消时为空数组。 */
export const pickFiles = (accept, multiple = false) =>
  new Promise((done) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept, multiple });
    input.onchange = () => done([...input.files]);
    input.oncancel = () => done([]);
    input.click();
  });
export const FileBtn = ({ accept, onFile, ...props }) =>
  Btn({ ...props, onPress: async () => {
    const [file] = await pickFiles(accept);
    if (file) await onFile(file);
  } });

/** 选卡的按钮；浏览器做不到时说明该怎么办。 */
export const ChooseCard = (label = '选择存储卡', kind = 'primary') =>
  Btn({ label, kind, disabled: !env.support.card || busy(), onPress: () => void chooseCard() });
export const NoCard = () =>
  h('div', { class: 'row' }, Note(env.support.card ? '还没有加载存储卡' : '这个浏览器不能读写存储卡'), env.support.card && Btn({ label: '去加载存储卡', onPress: () => go('status') }));
