// 主题：从主题仓库下载。预览只用主题作者在相机上截的图，按屏幕原始大小显示，安装器不自己模拟。

import { h } from '../dom.js';
import { themes } from '../feeds.js';
import { bytes } from '../format.js';
import { Banner, Body, Btn, Code, Empty, Fact, Heading, Link, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { busy, openPlugins, reason, say, status, themeDetail } from '../store.js';
import { install, installing, loadMine, missing, named, onCard, ready, remove, standing, titleOf } from '../themes.js';
import { Channel, Fetching, Freshness, Links, TestToggle, Version, nothing } from './releases.js';

const LABEL = { none: '安装', latest: '已安装', other: '更新' };

function Install(theme) {
  const state = standing(theme);
  return Btn({
    label: LABEL[state], kind: state === 'latest' ? 'plain' : 'primary', disabled: !ready() || state === 'latest' || busy(),
    busy: installing() === theme.id, onPress: () => void install(theme), 'aria-label': `${LABEL[state]}「${theme.name}」`,
  });
}

/** 截图在内存里，每张只建一个网址。重新获取后旧的随数据一起回收。 */
const urls = new WeakMap();
function urlOf({ data }) {
  if (!urls.has(data)) urls.set(data, URL.createObjectURL(new Blob([data], { type: 'image/png' })));
  return urls.get(data);
}
const Shot = (shot, alt) => h('img', { src: urlOf(shot), alt, width: shot.width, height: shot.height, decoding: 'async' });
const by = (t) => h('p', { class: 'item-by' }, Channel(t.stable), [`v${t.version}`, t.author].filter(Boolean).join('，'));

const Card = (t) => h('li', { key: t.id },
  h('div', { class: 'theme-shot' }, Shot(t.previews[0], '')),
  h('div', { class: 'row' },
    h('div', { class: 'item-text' },
      h('button', { type: 'button', class: 'item-open', onClick: () => themeDetail.set(t.id) }, t.name),
      by(t),
      Note(t.summary || '这个主题没有简介')),
    Install(t)));

function Before() {
  const lack = busy() ? null : missing();
  if (!lack) return null;
  return lack.plugins
    ? Banner({ key: 'before', tone: 'warn', text: lack.text, action: '去插件页', onAction: () => openPlugins('market') })
    : Note(lack.text);
}

/** 正在看第几张截图 `[主题, 序号]`。 */
const picked = signal(null);

function Detail(t) {
  const at = picked()?.[0] === t.id ? picked()[1] : 0;
  const shot = t.previews[at] ?? t.previews[0];
  return h('article', { class: 'stack detail', key: t.id },
    h('header', { class: 'detail-head' }, h('div', {}, h('h2', {}, t.name), by(t)), Install(t)),
    Before(),
    h('figure', { class: 'theme-screen' },
      // 一个图像像素对应一个网页像素；窗口放不下时才缩小。
      h('div', { key: at }, Shot(shot, `${t.name}，${shot.title || '预览'}`)),
      h('figcaption', {}, `相机截图，${shot.width}×${shot.height}。窗口放得下时按 1:1 显示`)),
    t.previews.length > 1 && h('div', { class: 'chips', role: 'group', 'aria-label': '画面' }, t.previews.map((s, i) =>
      h('button', { key: i, type: 'button', 'aria-pressed': String(i === at), onClick: () => picked.set([t.id, i]) }, s.title || `画面 ${i + 1}`))),
    t.summary && Body(t.summary),
    Section({ title: '版本信息' }, Version(t), Links(t), Fact('文件', null, Body(`FENESTRA/THEMES/${t.id}/THEME.Z6T`), Code(t.sha256))));
}

const Mine = (list) => Section({ title: '卡上的主题', meta: 'FENESTRA/THEMES' },
  h('ul', { class: 'lines' }, list.map((m) => h('li', { key: m.path },
    h('div', {}, h('strong', {}, titleOf(m)), Note(m.name === null
      ? '文件已损坏，或者不适用于这台相机'
      : [m.path, bytes(m.bytes), !named(m) && themes.listing()?.release && '不在主题仓库里'].filter(Boolean).join('，'))),
    Btn({ label: '删除', kind: 'quiet', disabled: busy(), onPress: () => void remove(m), 'aria-label': `删除「${titleOf(m)}」` })))));

let shown = null;
/** 每次读过卡以后重新列出卡上的主题。 */
export function tick() {
  const now = status();
  if (now === shown) return;
  shown = now;
  loadMine().catch((error) => { if (status() === now) say('bad', reason(error)); });
}

export function view() {
  themes.want();
  const listing = themes.loading() ? null : themes.listing();
  const release = listing?.release;
  /** 列表重新获取后，正在看的主题可能已经不在了。 */
  const theme = release?.themes.find((t) => t.id === themeDetail());
  if (theme) {
    return [h('div', { class: 'row', key: 'back' }, Btn({ label: '返回', onPress: () => themeDetail.set(null) })), Detail(theme)];
  }
  return [
    h('div', { class: 'row spread', key: 'head' },
      Heading('主题', '从主题仓库下载，装到存储卡，在相机上切换'),
      Btn({ label: '重新获取', disabled: themes.loading() || busy(), onPress: () => void themes.load() })),
    Before(),
    Fetching(themes, '主题与预览图'),
    listing && !release && Empty('no-plugins', listing.test ? nothing(listing.test, '主题') : '官方仓库还没有发布主题。发布后会出现在这里'),
    release?.warning && Note(release.warning),
    release && h('ul', { class: 'themes', key: 'themes' }, release.themes.map(Card)),
    onCard()?.length > 0 && Mine(onCard()),
    (release || listing?.test) && Section({ title: '主题仓库', side: release && Link('在 GitHub 上查看', release.url) },
      Freshness(listing), TestToggle(themes, Boolean(busy()))),
  ];
}
