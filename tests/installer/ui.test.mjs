// 页面背后的流程：真实的站内镜像、假的存储卡和假的相机。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { beforeEach, test } from 'node:test';
import * as cards from '../../assets/js/installer/ui/card.js';
import { route } from '../../assets/js/installer/ui/drop.js';
import { catalog, loader, themes } from '../../assets/js/installer/ui/feeds.js';
import * as flash from '../../assets/js/installer/ui/flash.js';
import { LoaderChoice, openLoader } from '../../assets/js/installer/ui/pages/loader.js';
import * as make from '../../assets/js/installer/ui/pages/make.js';
import { chapters } from '../../assets/js/installer/ui/pages/market.js';
import * as themePage from '../../assets/js/installer/ui/pages/themes.js';
import * as plugins from '../../assets/js/installer/ui/plugins.js';
import { busy, cameraBusy, card, env, keep, notice, recall, status } from '../../assets/js/installer/ui/store.js';
import { Camera } from './fake-camera.mjs';
import { FakeDir } from './fake-card.mjs';

const PACKAGES = new URL('../../assets/packages/', import.meta.url);
const file = async (path) => new Uint8Array(await readFile(new URL(path, PACKAGES)));
const memory = new Map();
let camera = null;
const port = {};

flash.PACE.settle = 5;
Object.assign(env, {
  web: {
    mirror: async () => JSON.parse(await readFile(new URL('releases/releases.json', PACKAGES), 'utf8')),
    // 不是 M6Error：例如读到一半超时，或返回的不是 JSON。
    json: async () => { throw new SyntaxError('断网'); },
    text: async () => { throw new Error('断网'); },
    file: (...path) => file(`releases/${path.join('/')}`),
  },
  sapp: () => file('sapp/SAPP-Z6III-0.2.1.bin'),
  serial: { ports: async () => (camera && !camera.gone ? [port] : []), ask: async () => null, open: async () => camera },
  lock: (_, work) => work(),
  storage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) },
});

beforeEach(() => {
  camera = null;
  flash.finish();
  cards.forget();
  notice.set(null);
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
  const item = catalog.listing().release.plugins.find((p) => p.stem === 'shutter');
  await plugins.install(item);
  assert.equal(notice().tone, 'ok', notice().text);
  assert.ok(root.bytes('FENESTRA/BOOT.BIN') && root.bytes('FENESTRA/BOOTPKG.BIN'));
  assert.equal(plugins.standing(item), 'latest');
  await plugins.toggle(plugins.onCard('shutter'));
  assert.equal(plugins.onCard('shutter').state, 'disabled');
  await undo();
  assert.equal(plugins.onCard('shutter').state, 'enabled');
  await plugins.uninstall(plugins.onCard('shutter'));
  assert.equal(plugins.onCard('shutter'), undefined);
  await undo();
  assert.equal(plugins.onCard('shutter').state, 'enabled');
});

/** 连上相机，选好 Loader 并检查通过。 */
async function prepare(change, mode) {
  camera = new Camera(change);
  await flash.probe();
  assert.ok(flash.camera(), notice()?.text);
  await loader.load();
  assert.ok(loader.listing()?.release, loader.failure());
  flash.setMode(mode);
  flash.preselect();
  await flash.makePlan(mode);
  assert.ok(flash.plan()?.ready, notice()?.text);
}

test('安装 Loader：写一次，记住装了什么', async () => {
  await prepare({ archive: 1 }, 'loader');
  await flash.execute();
  assert.equal(flash.job().end.state, 'done');
  assert.equal(camera.writes, 1);
  assert.equal(recall('pending'), null);
  assert.ok(flash.lastLoader().name);
});

test('更换 Loader：旧的卸干净才装新的', async () => {
  await prepare({ archive: 2, installed: 'M6GA-Loader v0.1.4' }, 'replace');
  const running = flash.execute();
  while (!camera.seen.some(([op]) => op === 0x16)) await new Promise((r) => setTimeout(r));
  Object.assign(camera, { archive: 1, installed: '' });
  await running;
  assert.equal(flash.job().end.state, 'done');
  assert.equal(camera.writes, 2);
});

test('更换 Loader：相机仍报告旧存档时不写第二段', async () => {
  await prepare({ archive: 2, installed: 'M6GA-Loader v0.1.4' }, 'replace');
  await flash.execute();
  assert.equal(camera.writes, 1);
  assert.equal(notice().tone, 'warn');
  assert.equal(flash.flashMode(), 'loader');
});

test('写入时断线：刷新网页后仍能读取结果，且不再写第二次', async () => {
  await prepare({ archive: 1, job: { unplug: true } }, 'loader');
  await flash.execute();
  assert.equal(flash.job().end.state, 'unknown');
  assert.ok(flash.unsettled());
  const kept = recall('pending');
  assert.ok(kept);
  flash.finish();
  keep('pending', kept);
  flash.restorePending();
  assert.equal(flash.job().end.state, 'unknown');
  Object.assign(camera, { gone: false });
  await flash.aftermath();
  assert.equal(flash.job().end.state, 'done', notice()?.text);
  assert.equal(camera.writes, 1);
  assert.equal(recall('pending'), null);
});

test('拖入文件：按类型去到该去的地方，用不上时说明原因', () => {
  const refuse = (...names) => typeof route(names.map((name) => ({ name }))) === 'string';
  assert.ok(!refuse('a.zplugin') && !refuse('BOOT.BIN') && !refuse('pack.zip'));
  assert.ok(refuse('a.txt') && refuse('a.zplugin', 'b.zplugin') && refuse());
  assert.ok(refuse('a.wlm'), '没有选卡');
  cameraBusy.set('读取相机');
  assert.ok(!refuse('a.zplugin'), '换 Loader 只读文件，读取相机时也可以');
  cameraBusy.set('读取结果');
  assert.ok(refuse('a.zplugin'));
  cameraBusy.set(null);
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

test('Loader 页：官方与本地并排列出；换了要写的内容，旧的检查作废', async () => {
  await loader.load();
  const { release } = loader.listing();
  const text = () => textIn(LoaderChoice());
  assert.match(text(), /GitHub 官方版本/);
  assert.match(text(), /本地文件/);
  const data = await file(`releases/M6GA-Loader/${release.tag}/${release.name}`);
  const local = (name) => ({ name, size: data.length, arrayBuffer: async () => data.slice().buffer });
  // 自动读取相机时也能选；连着打开几个时，以最后一个为准。
  cameraBusy.set('读取相机');
  await Promise.all([openLoader(local('a.zplugin')), openLoader(local('b.zplugin'))]);
  assert.equal(flash.selected()?.name, 'b.zplugin', notice()?.text);
  assert.match(text(), /b\.zplugin/);
  // 相机正在写入时不能换。
  cameraBusy.set('读取结果');
  await openLoader(local('c.zplugin'));
  assert.equal(flash.selected().name, 'b.zplugin');
  assert.equal(notice().tone, 'bad');
  cameraBusy.set(null);
});

test('卡上装的版本写明在制卡页；主题页没有发布时说明原因', async () => {
  await choose();
  await cards.makeCard();
  assert.equal(notice().tone, 'ok', notice().text);
  assert.match(cards.installedText(), /^已安装 v\d/);
  assert.match(textIn(make.view()), /与 GitHub 上的版本相同/);
  await themes.load();
  assert.match(textIn(themePage.view()), /官方仓库还没有发布主题/);
});
