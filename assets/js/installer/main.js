// 在线安装器的入口：接上浏览器的能力，画出导航、当前页和浮在下方的消息。

import { browserWeb } from './core/release.js';
import * as webserial from './core/webserial.js';
import { chooseCard, confirmCard, forget, glance, pending, refresh, remembered, resume, setFs } from './ui/card.js';
import { h, patch } from './ui/dom.js';
import { Overlay, listen } from './ui/drop.js';
import { camera, committed, probe, restorePending } from './ui/flash.js';
import * as about from './ui/pages/about.js';
import * as flash from './ui/pages/flash.js';
import * as logs from './ui/pages/logs.js';
import * as make from './ui/pages/make.js';
import { JobBanner } from './ui/pages/operation.js';
import * as plugins from './ui/pages/plugins.js';
import * as recovery from './ui/pages/recovery.js';
import * as state from './ui/pages/status.js';
import * as themes from './ui/pages/themes.js';
import { Banner, Btn, Check, ChooseCard, DESKTOP, Glyph, Note } from './ui/parts.js';
import { onChange } from './ui/signal.js';
import { busy, card, env, go, loadJournal, notice, page, pluginDetail, pluginTab, recall, say, status, themeDetail } from './ui/store.js';
import { Tour, startTour, tourFocus } from './ui/tour.js';
import { M6Error, fail } from './core/util.js';

const root = document.querySelector('#installer');
const PACKAGES = new URL('../../packages/', import.meta.url);

// ── 浏览器的能力 ──────────────────────────────────────

/** 上次用的卡记在 IndexedDB 里；localStorage 存不了文件夹句柄。 */
const handles = (() => {
  const store = (mode, work) => new Promise((done, no) => {
    const open = indexedDB.open('m6ga-installer', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const request = work(open.result.transaction('kv', mode).objectStore('kv'));
      request.onsuccess = () => { done(request.result); open.result.close(); };
      request.onerror = () => { no(request.error); open.result.close(); };
    };
  });
  // 隐私模式下可能用不了，不影响使用。
  return {
    get: () => store('readonly', (s) => s.get('card')).catch(() => null),
    set: (value) => store('readwrite', (s) => (value ? s.put(value, 'card') : s.delete('card'))).catch(() => {}),
  };
})();

Object.assign(env, {
  web: browserWeb(new URL('releases/', PACKAGES)),
  async sapp() {
    const response = await fetch(new URL('sapp/SAPP-Z6III-0.2.1.bin', PACKAGES)).catch(() => null);
    if (!response?.ok) fail('http', '没能取得修复版 SAPP，请检查网络后重试');
    return new Uint8Array(await response.arrayBuffer());
  },
  serial: webserial,
  support: { card: 'showDirectoryPicker' in window, serial: webserial.supported() },
  handles,
  async pickDirectory() {
    try {
      return await window.showDirectoryPicker({ id: 'm6ga-card', mode: 'readwrite' });
    } catch (error) {
      if (error.name === 'AbortError') return null;
      throw new M6Error('denied', `没能打开这张卡：${error.message}`);
    }
  },
  /** 几个网页同时改一张卡或一台相机会互相破坏。 */
  lock: (name, work) => navigator.locks.request(`m6ga-${name}`, { ifAvailable: true }, (lock) =>
    lock ? work() : fail('locked', '另一个网页正在进行同样的操作，请等它完成，或先关掉那个网页')),
  save(name, data) {
    const url = URL.createObjectURL(new Blob([data], { type: name.endsWith('.html') ? 'text/html' : 'application/octet-stream' }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
});

// ── 页面 ──────────────────────────────────────────────

const PAGES = [
  // 前一半按上手的顺序：先刷 Loader，相机才会加载卡上的插件。
  ['status', '状态', state],
  ['card', '制卡', make],
  ['flash', '刷写', flash],
  ['plugins', '插件', plugins],
  ['theme', '主题', themes],
  ['logs', '日志', logs],
  ['recovery', '恢复', recovery],
  ['about', '关于', about],
];
/** 从这一页起是平时维护用的，导航里隔开。 */
const SECOND = 'logs';
const module = (id) => PAGES.find(([p]) => p === id)[2];

/** 网址里的 `#插件页`，可以收藏，也能用浏览器的后退。 */
const address = () =>
  page() === 'theme' && themeDetail() ? `theme/${themeDetail()}` : page() !== 'plugins' ? page() : pluginDetail() ? `plugins/${pluginDetail()}` : pluginTab() === 'mine' ? 'plugins/mine' : 'plugins';
function visit(hash) {
  const [id, rest] = hash.replace('#', '').split('/');
  if (!PAGES.some(([p]) => p === id)) return false;
  if (id === 'plugins') {
    pluginDetail.set(rest && rest !== 'mine' ? decodeURIComponent(rest) : null);
    if (!pluginDetail()) pluginTab.set(rest === 'mine' ? 'mine' : 'market');
  }
  if (id === 'theme') themeDetail.set(rest ? decodeURIComponent(rest) : null);
  go(id);
  return true;
}

function CardPanel() {
  const now = card();
  const wait = Boolean(busy());
  return h('section', { class: tourFocus() === 'volume' ? 'volume ring' : 'volume', 'aria-label': '存储卡' },
    h('h2', {}, '存储卡'),
    now
      ? [
        h('p', { class: 'volume-name' }, now.name),
        Note(busy() ?? (status() ? now.fs === 'fat32' ? 'FAT32' : 'exFAT' : '没有读到')),
        h('div', { class: 'row' },
          Btn({ key: 'refresh', label: '刷新', disabled: wait, onPress: () => void refresh() }),
          Btn({ key: 'swap', label: '换一张', kind: 'quiet', disabled: wait, onPress: () => void chooseCard() }),
          Btn({ key: 'fs', label: now.fs === 'fat32' ? '改为 exFAT' : '改为 FAT32', kind: 'quiet', disabled: wait, onPress: () => void setFs(now.fs === 'fat32' ? 'exfat' : 'fat32') }),
          Btn({ key: 'drop', label: '移除', kind: 'quiet', disabled: wait, onPress: forget })),
      ]
      : !env.support.card
        ? Note('这个浏览器不能读写存储卡')
        : remembered()
          ? [
            Btn({ key: 'resume', label: `继续使用 ${remembered().handle.name || '上次的卡'}`, kind: 'primary', disabled: wait, onPress: () => void resume() }),
            ChooseCard('选别的卡', 'quiet'),
          ]
          : ChooseCard());
}

const Nav = () => [
  h('nav', { 'aria-label': '安装器' }, PAGES.map(([id, label]) =>
    h('a', {
      key: id, href: `#${id}`, class: [tourFocus() === id && 'ring', id === SECOND && 'second'].filter(Boolean).join(' ') || null, 'aria-current': page() === id ? 'page' : null,
      onClick: (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (id === 'plugins') pluginDetail.set(null);
        if (id === 'theme') themeDetail.set(null);
        go(id);
      },
    }, Glyph(id), label, id === 'recovery' && status()?.flag.present && h('i', { class: 'dot', role: 'img', 'aria-label': '有残留的启动标志' })))),
  CardPanel(),
  h('div', { class: 'side-links' }, Btn({ label: '新手教程', kind: 'link', onPress: startTour }), h('a', { class: 'b b-link', href: root.dataset.manual }, '手动安装说明')),
];

/** 确认选中的文件夹确实是存储卡，以及它的文件系统。 */
function Confirm() {
  const now = pending();
  if (!now) return null;
  const set = (more) => pending.set({ ...pending(), ...more });
  return h('dialog', {
    class: 'confirm', key: 'confirm', 'aria-labelledby': 'confirm-title', onMount: (el) => el.showModal(), onCancel: (e) => { e.preventDefault(); pending.set(null); },
  },
  h('h2', { id: 'confirm-title' }, `使用「${now.name}」？`),
  now.doubt && Banner({ tone: 'warn', text: now.doubt }),
  h('fieldset', {},
    h('legend', {}, '这张卡的文件系统'),
    [['exfat', 'exFAT', '大于 32 GB 的卡通常是它'], ['fat32', 'FAT32', '32 GB 或更小的卡通常是它']].map(([id, name, hint]) =>
      h('label', { class: 'check', key: id },
        h('input', { type: 'radio', name: 'fs', checked: now.fs === id, onChange: () => set({ fs: id }) }),
        h('span', {}, name, h('small', {}, hint)))),
    Note('浏览器读不到这一项。它决定停用插件时怎么改文件名，选错了可以随时更改')),
  now.doubt && Check({ label: '我确认这是相机的存储卡', checked: now.sure, onChange: (sure) => set({ sure }) }),
  h('div', { class: 'row' },
    h('span', { class: 'gap' }),
    Btn({ key: 'no', label: '取消', onPress: () => pending.set(null) }),
    Btn({ key: 'yes', label: '使用这张卡', kind: 'primary', disabled: !now.sure, onPress: () => void confirmCard() })));
}

/** 能力不全时一直显示，但不挡住能用的部分。 */
const Unsupported = () => (!env.support.card || !env.support.serial) && Banner({
  key: 'unsupported', tone: 'warn',
  text: '这个浏览器不能直接读写存储卡和连接相机。请在电脑上用 Chrome 或 Edge 打开本页，或者使用桌面版安装器',
  ...DESKTOP,
});

function App() {
  const now = notice();
  return [
    h('aside', { class: 'side', key: 'side' }, Nav()),
    h('div', { class: 'desk', key: 'desk' },
      Unsupported(),
      h('div', { class: 'page', key: page(), id: `page-${page()}` }, module(page()).view()),
      h('div', { class: 'dock', key: 'dock' },
        h('div', { class: 'notices', key: 'notices', role: 'status' },
          now && Banner({ key: now.text, tone: now.tone, text: now.text, action: now.undo && '撤销', onAction: now.undo, onDismiss: () => notice.set(null), live: true }),
          JobBanner()),
        flash.bar())),
    Tour(),
    Confirm(),
    Overlay(),
  ];
}

// ── 重画 ──────────────────────────────────────────────

let shown = null;
let where = null;
/** 市场滚动到了哪里：看完详情回来时还在原处。 */
let left = 0;

function draw() {
  waiting = false;
  if (address() === where) patch(root, App());
  else {
    const old = where;
    where = address();
    if (old === 'plugins' || old === 'theme') left = scrollY;
    if (shown !== page()) {
      if (shown) module(shown).leave?.();
      shown = page();
      void module(shown).enter?.();
    }
    patch(root, App());
    // 窄屏上导航可以横向滚动，把当前页带到看得见的地方。
    const tab = root.querySelector('nav [aria-current]');
    tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;
    if (old !== null && location.hash !== `#${where}`) history.pushState(null, '', `#${where}`);
    // 换页后从头看起；第一次打开时留在原处。
    if (old !== null) scrollTo(0, old.startsWith(`${where}/`) ? left : Math.min(scrollY, root.offsetTop - 80));
  }
  module(page()).tick?.();
}
let waiting = false;
function schedule() {
  if (waiting) return;
  waiting = true;
  // 网页在后台时没有动画帧，任务进度仍要更新。
  if (document.hidden) setTimeout(draw);
  else requestAnimationFrame(draw);
}

// ── 启动 ──────────────────────────────────────────────

/** 看看卡和相机还在不在。只在网页看得见时做。 */
async function look() {
  if (document.hidden) return;
  await glance();
  if (page() === 'flash' || camera()) await probe();
}

loadJournal();
const direct = visit(location.hash);
root.replaceChildren();
root.removeAttribute('aria-busy');
onChange(schedule);
draw();
listen(document.documentElement);
addEventListener('popstate', () => { if (location.hash) visit(location.hash); });
addEventListener('beforeunload', (e) => { if (committed() || busy()) e.preventDefault(); });
addEventListener('focus', () => void look());
(async function watch() {
  try {
    await look();
  } catch (error) {
    console.error(error);
  }
  setTimeout(watch, page() === 'flash' ? 2000 : 3000);
})();
if (env.support.card) void resume(true);
// 别的网页还在写相机时，那份记录归它处理。
if (recall('pending')) {
  env.lock('camera', async () => restorePending()).catch((error) => say('warn', error.message));
} else if (!direct && !recall('tour') && env.support.card) startTour();
