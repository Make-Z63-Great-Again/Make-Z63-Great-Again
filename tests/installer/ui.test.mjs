// 页面背后的流程：真实的站内镜像和假的存储卡。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { beforeEach, test } from 'node:test';
import * as cards from '../../assets/js/installer/ui/card.js';
import { route } from '../../assets/js/installer/ui/drop.js';
import { catalog, themes, upgrade } from '../../assets/js/installer/ui/feeds.js';
import * as sapp from '../../assets/js/installer/core/sapp.js';
import { bytesOf, sha256hex } from '../../assets/js/installer/core/util.js';
import { stepAt } from '../../assets/js/installer/ui/pages/make.js';
import * as page from '../../assets/js/installer/ui/pages/loader.js';
import { chapters } from '../../assets/js/installer/ui/pages/market.js';
import * as pluginsPage from '../../assets/js/installer/ui/pages/plugins.js';
import { PluginIcon } from '../../assets/js/installer/ui/parts.js';
import * as themePage from '../../assets/js/installer/ui/pages/themes.js';
import * as statusPage from '../../assets/js/installer/ui/pages/status.js';
import * as plugins from '../../assets/js/installer/ui/plugins.js';
import { busy, card, env, notice, pluginTab, status } from '../../assets/js/installer/ui/store.js';
import { channel, onCard, openStock, stock } from '../../assets/js/installer/ui/upgrade.js';
import { FakeDir } from './fake-card.mjs';

const PACKAGES = new URL('../../assets/packages/', import.meta.url);
const file = async (path) => new Uint8Array(await readFile(new URL(path, PACKAGES)));
const memory = new Map();
const SAPP = bytesOf('sapp');

Object.assign(env, {
  web: {
    mirror: async () => JSON.parse(await readFile(new URL('releases/releases.json', PACKAGES), 'utf8')),
    // 不是 M6Error：例如读到一半超时，或返回的不是 JSON。
    json: async () => { throw new SyntaxError('断网'); },
    text: async () => { throw new Error('断网'); },
    file: (...path) => file(`releases/${path.join('/')}`),
  },
  sapp: async () => SAPP,
  lock: (_, work) => work(),
  storage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) },
});

beforeEach(() => {
  cards.forget();
  notice.set(null);
  channel.set('official');
  stock.set(null);
  pluginTab.set('market');
  pluginsPage.leave();
  Object.assign(sapp.BUNDLED, { file: '', sha256: '' });
});

/** 选好一张空卡。 */
async function choose() {
  const root = new FakeDir('Z6III');
  root.put('DCIM/');
  await cards.dropCard(root);
  if (cards.pending()) await cards.confirmCard();
  assert.equal(card()?.name, 'Z6III', notice()?.text);
  return root;
}
/** 点「撤销」，等它做完。 */
const undo = async () => {
  notice().undo();
  while (busy()) await new Promise((r) => setTimeout(r));
};

test('空卡：装插件会一并装好 Core 与 Port，停用、撤销、卸载都能完成', async () => {
  const root = await choose();
  await catalog.load();
  const item = catalog.listing().release.plugins.find((p) => p.stem === 'vorient');
  await plugins.install(item);
  assert.equal(notice().tone, 'ok', notice().text);
  assert.ok(root.bytes('FENESTRA/BOOT.BIN') && root.bytes('FENESTRA/BOOTPKG.BIN'));
  assert.equal(plugins.standing(item), 'latest');
  await plugins.toggle(plugins.onCard('vorient'));
  assert.equal(plugins.onCard('vorient').state, 'disabled');
  await undo();
  assert.equal(plugins.onCard('vorient').state, 'enabled');
  await plugins.uninstall(plugins.onCard('vorient'));
  assert.equal(plugins.onCard('vorient'), undefined);
  await undo();
  assert.equal(plugins.onCard('vorient').state, 'enabled');
});

test('拖入文件：按类型去到该去的地方，用不上时说明原因', async () => {
  const to = (...names) => route(names.map((name) => ({ name, size: 1, arrayBuffer: async () => new ArrayBuffer(1) })));
  const refuse = (...names) => typeof to(...names) === 'string';
  assert.ok(!refuse('a.zplugin') && !refuse('BOOT.BIN') && !refuse('pack.zip'));
  assert.ok(refuse('a.txt') && refuse('a.zplugin', 'b.zplugin') && refuse());
  assert.ok(refuse('a.wlm'), '没有选卡');
  // 官方固件去制卡页的官方通道，并当场核对。
  channel.set('zplugin');
  await to('Z6_3_0201 (1).bin')();
  assert.equal(channel(), 'official');
  assert.equal(stock(), null);
  assert.match(notice().text, /不是原厂 C2\.01 固件/);
});

test('使用说明按二级标题分开，代码块里的不算', () => {
  assert.deepEqual(chapters('# 名称\n开头\n## 使用\n```\n## 注释\n```\n## 空\n'), [
    { title: '', body: '开头' }, { title: '使用', body: '```\n## 注释\n```' },
  ]);
  assert.equal(status(), null);
});

/** 把画出来的内容连成文字，顺便确认每一页都画得出来。 */
const textIn = (node) => Array.isArray(node) ? node.map(textIn).join(' ')
  : node && typeof node === 'object' ? textIn(node.kids ?? node.children ?? []) : typeof node === 'string' || typeof node === 'number' ? String(node) : '';

test('官方通道：选好固件才能制作；差分来自本站镜像', async () => {
  const root = await choose();
  await upgrade.load();
  const { release } = upgrade.listing();
  assert.match(textIn(page.view()), new RegExp(`${release.tag}，差分文件已下载并校验`.replaceAll('.', '\\.')));
  assert.match(textIn(page.view()), /选择官方 C2\.01 固件/);
  await openStock({ name: 'a.bin', size: 3, arrayBuffer: async () => new ArrayBuffer(3) });
  assert.equal(notice().tone, 'bad');
  root.put('Z6_3_0201.bin', 'x');
  await cards.refresh();
  page.tick();
  while (!onCard()) await new Promise((r) => setTimeout(r));
  assert.equal(onCard(), 'other');
  assert.match(textIn(page.view()), /不认识的 Z6_3_0201\.bin/);
});

test('zplugin 通道：还没有 SAPP 时说明原因；有了就一键做好', async () => {
  const root = await choose();
  channel.set('zplugin');
  assert.match(textIn(page.view()), /还没有附带新版 SAPP/);
  await cards.makeCard();
  assert.equal(notice().tone, 'bad');
  assert.equal(root.get('SAPPM6GAPBC.bin'), undefined);
  sapp.BUNDLED.sha256 = await sha256hex(SAPP);
  stepAt.set(2);
  assert.match(textIn(page.view()), /还没有做好/);
  stepAt.set(null);
  await cards.makeCard();
  assert.equal(notice().tone, 'ok', notice().text);
  assert.deepEqual(root.bytes('SAPPM6GAPBC.bin'), SAPP);
  stepAt.set(1);
  assert.match(textIn(page.view()), /校验一致/);
  stepAt.set(null);
  // SAPP 只列出根目录里的 .zplugin，所以 Loader 也要放好。
  const [loader] = status().loaders;
  assert.match(loader.name, /^M6GA-Loader-v[\d.]+\.zplugin$/);
  stepAt.set(1);
  assert.match(textIn(page.view()), /与官方的 v[\d.]+ 一致/);
  stepAt.set(null);
  await root.delete?.(loader.name) ?? root.removeEntry(loader.name);
  await cards.refresh();
  stepAt.set(2);
  assert.match(textIn(page.view()), /还没有做好/);
  stepAt.set(null);
  await cards.makeCard();
  assert.match(notice().text, /放入了 Loader v/);
  stepAt.set(2);
  assert.doesNotMatch(textIn(page.view()), /还没有做好/);
  stepAt.set(null);
  assert.match(textIn(statusPage.view()), /SAPP 校验一致/);
});

test('Loader 按通道把相机上的每一步单独排出来，不提数据线', () => {
  const rail = () => textIn(page.view());
  const titles = ['插入启动卡', '按住三键开机', '点「确定」', '点「安装 loader」', '选中 Loader', '点「开始刷写」', '安装完成'];
  channel.set('official');
  assert.match(rail(), /装回存储卡.*在相机上更新.*等它做完.*装插件/);
  channel.set('zplugin');
  assert.match(rail(), new RegExp(titles.join('.*')));
  titles.forEach((title, i) => {
    stepAt.set(i + 2);
    // 一次只显示一步：右边只有这一步的说明。
    assert.match(textIn(page.view()), new RegExp(`第 ${i + 2} 步，共 9 步`));
    assert.doesNotMatch(rail(), /数据线|USB/);
    assert.equal(/没有反应/.test(rail()), i > 0 && i < titles.length - 1);
    assert.equal(/下一步/.test(rail()), true);
  });
  stepAt.set(9);
  assert.match(rail(), /去装插件/);
  assert.doesNotMatch(rail(), /下一步/);
  stepAt.set(null);
  assert.match(textIn(statusPage.view()), /存储卡/);
});

test('卡上装的版本写明在插件页；主题页没有发布时说明原因', async () => {
  await choose();
  sapp.BUNDLED.sha256 = await sha256hex(SAPP);
  await cards.makeCard();
  assert.equal(notice().tone, 'ok', notice().text);
  assert.match(cards.installedText(), /^已安装 v\d/);
  pluginTab.set('mine');
  const pluginsText = textIn(pluginsPage.view());
  assert.match(pluginsText, /框架（Core 与 Port）/);
  assert.match(pluginsText, /与 GitHub 上的版本相同/);
  pluginTab.set('market');
  await themes.load();
  assert.match(textIn(themePage.view()), /官方仓库还没有发布主题/);
});

test('插件页：未选卡可看市场；卡缺框架时强制跳到卡上的插件并禁用市场与弹窗', async () => {
  const findTab = (node, label) => {
    if (Array.isArray(node)) {
      for (const item of node) {
        const hit = findTab(item, label);
        if (hit) return hit;
      }
      return null;
    }
    if (!node || typeof node !== 'object') return null;
    if (node.props?.role === 'tab' && textIn(node).includes(label)) return node;
    return findTab(node.kids ?? node.children ?? [], label);
  };
  // 未选卡：可停留在市场，不弹窗、不禁用。
  pluginsPage.enter();
  assert.equal(pluginTab(), 'market');
  assert.doesNotMatch(textIn(pluginsPage.view()), /当前框架非最新版，请更新！/);
  assert.equal(Boolean(findTab(pluginsPage.view(), '插件市场')?.props?.disabled), false);
  // 选空卡（缺少 Core 与 Port）：强制切到「卡上的插件」，禁用市场，并弹窗提醒。
  await choose();
  pluginsPage.enter();
  assert.equal(pluginTab(), 'mine');
  const lockedView = pluginsPage.view();
  assert.match(textIn(lockedView), /当前框架非最新版，请更新！/);
  assert.equal(findTab(lockedView, '插件市场')?.props?.disabled, true);
  // 离开再点进插件页（此时已在「卡上的插件」），仍会再次弹窗。
  pluginsPage.leave();
  assert.doesNotMatch(textIn(pluginsPage.view()), /当前框架非最新版，请更新！/);
  pluginsPage.enter();
  assert.equal(pluginTab(), 'mine');
  assert.match(textIn(pluginsPage.view()), /当前框架非最新版，请更新！/);
  // 装好框架后解除锁定与弹窗。
  sapp.BUNDLED.sha256 = await sha256hex(SAPP);
  await cards.makeCard();
  pluginsPage.tick();
  const unlockedView = pluginsPage.view();
  assert.doesNotMatch(textIn(unlockedView), /当前框架非最新版，请更新！/);
  assert.equal(Boolean(findTab(unlockedView, '插件市场')?.props?.disabled), false);
});

test('插件图标：31 个原创 SVG 安全可用，覆盖 v0.4.1-beta.1 短名且未知插件回退默认图', async () => {
  assert.equal(plugins.PLUGIN_ICONS.size, 31);
  for (const id of plugins.PLUGIN_ICONS) {
    const url = plugins.iconUrlOf(id);
    assert.ok(url?.endsWith(`/assets/icons/plugins/${id}.svg`), id);
    const svg = await readFile(new URL(url), 'utf8');
    assert.match(svg.trim(), /^<svg\b[\s\S]*<\/svg>$/);
    assert.match(svg, /viewBox="0 0 64 64"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|<image\b|javascript:|data:|on[a-z]+\s*=/i);
    assert.equal(svg.includes('\r'), false, `${id}.svg 含 CRLF`);
    const urls = (svg.match(/https?:\/\/[^\s"']+/gi) ?? []).filter((u) => u !== 'http://www.w3.org/2000/svg');
    assert.deepEqual(urls, [], `${id}.svg 含外链`);
  }
  const stems = ['cfgmenu', 'dbgbrdg', 'gyroside', 'langsw', 'nlog_nr', 'nrawtier', 'phottool', 'rawprec', 'safefmt', 'videocol', 'vidrate', 'vorient'];
  for (const stem of stems) {
    const url = plugins.iconUrlOf(stem);
    assert.ok(url, `${stem} 缺少图标映射`);
    assert.equal(PluginIcon(url, 'plugin').tag, 'img');
  }
  assert.equal(plugins.iconUrlOf('unknown_plugin_xyz'), null);
  assert.equal(PluginIcon(null, 'plugin').tag, 'svg');
});
