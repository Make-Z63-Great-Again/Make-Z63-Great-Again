// 带开关目录的启动包、组合包与主题。固件内容全部合成；最后一项用本站镜像里的官方发布包核对。

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as bootpkg from '../../assets/js/installer/core/bootpkg.js';
import * as catalog from '../../assets/js/installer/core/catalog.js';
import { embeddedPort, versionIn } from '../../assets/js/installer/core/corefile.js';
import * as modules from '../../assets/js/installer/core/modules.js';
import { isStable } from '../../assets/js/installer/core/release.js';
import * as runtime from '../../assets/js/installer/core/runtime.js';
import * as sapp from '../../assets/js/installer/core/sapp.js';
import * as switches from '../../assets/js/installer/core/switches.js';
import * as themes from '../../assets/js/installer/core/themes.js';
import * as upgrade from '../../assets/js/installer/core/upgrade.js';
import { bytesOf, concat, crc32, le32, put32, sha256hex, textOf } from '../../assets/js/installer/core/util.js';
import { compareVersions, splitTag } from '../../assets/js/installer/core/version.js';
import { archive } from '../../assets/js/installer/core/zip.js';
import { fakeCard } from './fake-card.mjs';
import { Site, code } from './fakes.mjs';

test('站内的 SAPP 与登记的 SHA-256 一致', async () => {
  const image = new Uint8Array(readFileSync(new URL(`../../assets/packages/sapp/${sapp.BUNDLED.file}`, import.meta.url)));
  assert.equal(await sha256hex(image), sapp.BUNDLED.sha256);
});

const BOOT = 'FENESTRA/BOOT.BIN';
const PORT = 'FENESTRA/PORTS/P_236BBD.BIN';
const PKG = 'FENESTRA/BOOTPKG.BIN';
const TAG = [0x23, 0x6b, 0xbd];
const seal = (data, at) => {
  put32(data, at, crc32(concat(data.subarray(0, at), data.subarray(at + 4))));
  return data;
};
const fixed = (text, n) => concat(bytesOf(text), new Uint8Array(n - text.length));
const slotBytes = switches.KNOWN.map((k, i) => concat(fixed(k.stem, 9), fixed(k.id, 21), [i]));
const IDENTITY = concat(TAG, new Uint8Array(29).fill(5));
const port = (...extra) =>
  seal(concat(bytesOf('FNP1'), new Uint8Array(12), IDENTITY, new Uint8Array(100), bytesOf('FXBPKG02'), ...slotBytes, ...extra), 12);
const VERSIONED = port(bytesOf('\0Port: v0.5.2-beta.3\0font_ready_after_loader_ms='));
const wlm = (body) => {
  const d = concat(bytesOf('FENESTRA'), new Uint8Array(120), bytesOf(body));
  [[8, 2], [12, 128], [16, 1], [20, 1], [88, d.length], [108, 0x310000], [116, 1]].forEach(([at, v]) => put32(d, at, v));
  d.set(switches.PORTABLE, 24);
  return d;
};
const core = (extra = []) => seal(concat(bytesOf('FNB3'), le32(24 + extra.length, 4096, 0, extra.length ? 1 : 0, 0), extra, new Uint8Array(4096)), 20);
/** 把 Port 装进 Core 的组合包。 */
function combined(inner = VERSIONED) {
  const image = concat(new Uint8Array(4096), inner);
  const extra = concat(bytesOf('FPI1'), le32(4096, inner.length, inner.length, image.length, 0), bytesOf('FPB1'));
  return seal(concat(bytesOf('FNB3'), le32(24 + extra.length, image.length, 0, 1, 0), extra, image), 20);
}
const slot = (stem) => ({ stem, id: switches.KNOWN.find((k) => k.stem === stem).id });
function sample(font = new Uint8Array()) {
  const p = new switches.Package(IDENTITY, [], font);
  for (const stem of ['vidrate', 'dbgbrdg', 'aimodels', 'cfgmenu']) p.put(slot(stem), wlm(stem));
  return p;
}
const gate = (mask) => {
  const d = concat(bytesOf('FXGT6\0\0\0'), le32(1, mask, 0, 0));
  put32(d, 20, crc32(d.subarray(0, 20)));
  return d;
};
const staticCard = async (files = {}) =>
  fakeCard({ [PORT]: VERSIONED, [PKG]: await sample(new Uint8Array(61).fill(9)).build(), ...files });

test('FXBPKG02：拆开再装回去逐字节不变，坏一个字节就不认', async () => {
  for (const font of [new Uint8Array(), new Uint8Array(61).fill(9)]) {
    const p = sample(font);
    assert.deepEqual(p.plugins.map((x) => x.stem), ['cfgmenu', 'dbgbrdg', 'aimodels', 'vidrate']);
    const image = await p.build();
    assert.deepEqual(await switches.Package.parse(image), p);
    assert.equal(image[32], font.length ? 12 : 4);
    // 启动方式只有带字库的那一系列才写。
    assert.equal(p.plugins[1].row[380], font.length ? 4 : 0);
  }
  const image = await sample(new Uint8Array(60).fill(9)).build();
  for (let at = 0; at < image.length; at += 7) {
    const broken = image.slice();
    broken[at] ^= 1;
    const ok = await switches.Package.parse(broken).then(() => true, () => false);
    assert.equal(ok, at >= 40 && at < 72, `字节 ${at}`);
  }
  for (const cut of [0, 8, 127, 600, image.length - 1]) await assert.rejects(switches.Package.parse(image.slice(0, cut)));
});

test('FXBPKG02：新加的插件跟包里现有的启动方式一致', async () => {
  for (const modes of [[4, 5, 5, 3], [2, 0, 0, 1], [0, 0, 0, 0]]) {
    const p = sample(new Uint8Array(61).fill(9));
    p.put(slot('pixshift'), wlm('pixshift'));
    ['dbgbrdg', 'aimodels', 'vidrate', 'pixshift'].forEach((s, i) => { p.find(s).row[380] = modes[i]; });
    const image = await p.build();
    for (const stem of ['cfgmenu', 'dbgbrdg', 'aimodels', 'vidrate', 'pixshift']) {
      p.put(slot(stem), p.remove(stem).data);
      assert.deepEqual(await p.build(), image, `${stem} ${modes}`);
    }
  }
});

test('FXBPKG02：菜单说明放得下，开关读得出', () => {
  for (const k of switches.KNOWN) {
    assert.ok(k.texts.every((t, i) => t.length > 0 && t.length <= [23, 23, 30, 30][i]), k.stem);
  }
  assert.equal(switches.KNOWN.length, 31);
  assert.equal(switches.switchedOn(gate(5)), 5n);
  const broken = gate(5);
  broken[12] = 1;
  assert.equal(switches.switchedOn(broken), null);
  assert.equal(switches.slots(VERSIONED).length, 31);
});

test('插件只在启动包里的卡：列出、停用、启用、安装、卸载', async () => {
  const mask = 1 << switches.KNOWN.findIndex((k) => k.stem === 'vidrate');
  const { root, card } = await staticCard({ 'FENESTRA/GATE.CFG': gate(mask), 'FENESTRA/GRIDUNLK.OFF': wlm('grid') });
  const list = async () => Object.fromEntries((await modules.inventory(card)).modules.map((m) => [m.stem, [m.state, m.switched]]));
  assert.deepEqual(await list(), {
    aimodels: ['enabled', false], cfgmenu: ['enabled', false], dbgbrdg: ['enabled', false], gridunlk: ['disabled', null], vidrate: ['enabled', true],
  });
  const about = await modules.inventory(card);
  assert.deepEqual([about.package.state, about.packageVersion, about.packageModules, about.packageHasFont], ['static', 2, 4, true]);
  const first = root.bytes(PKG);

  await modules.setEnabled(card, 'aimodels', false);
  assert.deepEqual((await list()).aimodels, ['disabled', null]);
  assert.deepEqual(root.bytes('FENESTRA/aimodels.off'), wlm('aimodels'));
  assert.match((await modules.setEnabled(card, 'aimodels', true)).warning, /开关还是关着/);
  assert.deepEqual(root.bytes(PKG), first, '停用再启用应当与原来逐字节相同');

  // 发布的文件以编号命名，装进包里用卡上的短名。
  const done = await modules.install(card, 'grid_unlock.wlm', wlm('grid 2'));
  assert.deepEqual([done.stem, done.packaged], ['gridunlk', 5]);
  assert.deepEqual((await list()).gridunlk, ['enabled', false]);
  const { receipt } = await modules.uninstall(card, 'gridunlk');
  assert.deepEqual(root.bytes(PKG), first);
  await modules.restore(card, receipt.backup);
  assert.ok((await list()).gridunlk, '备份里的启动包可以还原');

  await assert.rejects(modules.install(card, 'unknown.wlm', wlm('x')), code('unknown-plugin'));
  await assert.rejects(modules.install(card, 'fn3.wlm', new Uint8Array(200)), code('bad-wlm'));
  for (const stem of ['gridunlk', 'aimodels', 'cfgmenu', 'dbgbrdg']) await modules.uninstall(card, stem);
  await assert.rejects(modules.uninstall(card, 'vidrate'), code('last-plugin'));
});

test('重建会丢掉插件的启动包一律不动', async () => {
  const old = await bootpkg.build([['a', new Uint8Array(64)]], IDENTITY);
  const odd = await sample().build();
  odd[600] ^= 1;
  for (const [image, state, why] of [[old, 'packed', 'package-only'], [odd, 'newer', 'package-newer']]) {
    const { root, card } = fakeCard({ [PORT]: VERSIONED, [PKG]: image });
    assert.equal((await bootpkg.check(card)).state, state);
    const bundle = await runtime.open('x', VERSIONED);
    for (const work of [() => modules.install(card, 'b.wlm', wlm('b')), () => modules.rebuild(card), () => runtime.install(card, bundle)]) {
      await assert.rejects(work, code(why));
    }
    assert.deepEqual(root.bytes(PKG), image);
  }
  const { card } = fakeCard({ [PKG]: old });
  assert.deepEqual((await modules.inventory(card)).modules.map((m) => [m.stem, m.state]), [['a', 'packed']]);
});

test('组合包：认得出内置的 Port，安装后去掉外置的那份', async () => {
  const boot = combined();
  assert.deepEqual(embeddedPort(boot).slice(), VERSIONED);
  assert.equal(embeddedPort(core()), null);
  assert.deepEqual([versionIn(boot), versionIn(core())], ['v0.5.2-beta.3', null]);
  const bundle = await runtime.open('BOOT.BIN', boot);
  assert.deepEqual([bundle.bundled, bundle.port.version], [true, 'v0.5.2-beta.3']);
  const { root, card } = await staticCard({ [BOOT]: core() });
  await runtime.install(card, bundle);
  assert.equal(root.get(PORT), undefined);
  let now = await runtime.onCard(card);
  assert.deepEqual([now.bundled, now.staleExternalPort, now.core.version, now.problem], [true, false, 'v0.5.2-beta.3', null]);
  assert.match((await runtime.install(card, await runtime.open('p', VERSIONED))).warning, /会忽略外置/);
  now = await runtime.onCard(card);
  assert.equal(now.staleExternalPort, true);
  const other = VERSIONED.slice();
  other[16] = 1;
  await assert.rejects(runtime.open('x', combined(seal(other, 12))), code('wrong-firmware'));
  const damaged = VERSIONED.slice();
  damaged[150] ^= 1;
  await assert.rejects(runtime.open('x', combined(damaged)), code('bad-core'));
});

test('换上不认识启动包的 Port 会被拒绝', async () => {
  const { root, card } = await staticCard();
  const plain = port();
  await assert.rejects(runtime.install(card, await runtime.open('p', plain)), code('port-unfit'));
  const none = seal(concat(bytesOf('FNP1'), new Uint8Array(12), IDENTITY, new Uint8Array(100)), 12);
  await assert.rejects(runtime.install(card, await runtime.open('p', none)), code('port-unfit'));
  assert.deepEqual(root.bytes(PORT), VERSIONED);
});

test('版本号与标签', () => {
  assert.deepEqual(splitTag('nraw_tier-v0.3.0-beta.1'), ['nraw_tier', '0.3.0-beta.1']);
  assert.deepEqual(splitTag('shutter@v0.3.0'), ['shutter', '0.3.0']);
  assert.equal(splitTag('v0.4.0-beta.1'), null);
  const stable = (tag_name, prerelease = false) => isStable({ tag_name, prerelease });
  assert.ok(stable('v1.0.0') && stable('my-theme-v1.0.0') && stable('a@v1.0.0'));
  assert.ok(!stable('v1.0.0-beta.1') && !stable('a-v0.3.0-beta.1') && !stable('a-v0.3.0', true));
  const order = ['v0.4.0-alpha.3', 'v0.4.0-beta.2', '0.4.0-beta.10', 'v0.4.0', 'v0.4.1'];
  order.slice(1).forEach((b, i) => assert.equal(compareVersions(order[i], b), -1, b));
  assert.deepEqual([compareVersions('v1.0.0', '1.0.0'), compareVersions('x', 'v1.0.0')], [0, null]);
});

test('插件目录：单独发布的插件换掉整包里较旧的', async () => {
  const site = new Site();
  const pack = async (stem, body) => {
    const path = `FENESTRA/PLUGINS/${stem}.wlm`;
    return archive([[path, wlm(body)], ['SHA256SUMS.txt', bytesOf(`${await sha256hex(wlm(body))}  ${path}`)]]);
  };
  const guide = (version, dir) => bytesOf(JSON.stringify({ nrawtier: { dir, info: { version }, guide: '#' } }));
  await site.publish(catalog.REPO, [
    { tag: 'nraw_tier-v0.3.0-beta.1', prerelease: true, at: '2026-12-29T00:00:00Z', name: 'M6GA-Plugin-nraw_tier-v0.3.0-beta.1.zip', data: await pack('nrawtier', 'new') },
    { tag: 'v0.2.0', at: '2026-12-20T00:00:00Z', name: 'M6GA-Plugins-v0.2.0.zip', data: await pack('nrawtier', 'old') },
  ]);
  site.files.set('M6GA-Plugins/v0.2.0/guides.json', guide('0.2.0', 'nraw_tier'));
  site.files.set('M6GA-Plugins/nraw_tier-v0.3.0-beta.1/guides.json', guide('0.3.0', 'nraw_tier'));
  const only = async (test) => {
    const { release } = await catalog.load(site, test);
    return release.plugins.map((p) => [p.id, p.stem, p.version, p.stable]);
  };
  assert.deepEqual(await only(false), [['nraw_tier', 'nrawtier', '0.2.0', true]]);
  assert.deepEqual(await only(true), [['nraw_tier', 'nrawtier', '0.3.0-beta.1', false]]);
});

// ---- 主题

const theme = (name = 'Carbon') => {
  const d = new Uint8Array(200);
  d.set(bytesOf('Z6T1'));
  [[4, 1], [8, 128], [16, 0xaa8c3d5b], [20, 6626], [24, 128], [28, 16]].forEach(([at, v]) => put32(d, at, v));
  d.set(bytesOf(name), 48);
  return d;
};
const png = (w, h) => {
  const d = concat([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], bytesOf('IHDR'), new Uint8Array(17), [0, 0, 0, 0], bytesOf('IDAT'), new Uint8Array(20));
  new DataView(d.buffer).setUint32(16, w);
  new DataView(d.buffer).setUint32(20, h);
  return d;
};
async function shop(change = {}) {
  const site = new Site();
  const info = {
    schema: 1, id: 'Carbon', name: '碳黑', author: 'someone', summary: '深色', theme_sha256: await sha256hex(theme()),
    previews: [{ file: 'menu.png', title: '菜单' }], ...change,
  };
  await site.publish(themes.REPO, [{
    tag: 'Carbon-v1.0.0', files: { 'info.json': bytesOf(JSON.stringify(info)), 'THEME.Z6T': theme(), 'menu.png': change.shot ?? png(720, 480) },
  }]);
  return site;
}

test('主题：只列出与截图对得上的，装上、删除、撤销', async () => {
  const site = await shop();
  const { release } = await themes.load(site, false);
  const [it] = release.themes;
  assert.deepEqual([it.name, it.version, it.previews[0].width], ['碳黑', '1.0.0', 720]);
  const { root, card } = fakeCard({ [PORT]: VERSIONED });
  assert.equal((await themes.install(site, card, it)).name, 'Carbon');
  const path = 'FENESTRA/THEMES/Carbon/THEME.Z6T';
  assert.deepEqual(root.bytes(path), theme());
  root.put('FENESTRA/THEMES/OLD.Z6T', bytesOf('junk'));
  assert.deepEqual((await themes.inventory(card)).map((t) => [t.path, t.name]), [['Carbon/THEME.Z6T', 'Carbon'], ['OLD.Z6T', null]]);
  const { receipt } = await themes.remove(card, 'Carbon/THEME.Z6T');
  assert.equal(root.get('FENESTRA/THEMES/Carbon'), undefined, '空文件夹一并删除');
  await themes.restore(card, receipt.backup, 'Carbon/THEME.Z6T');
  assert.deepEqual(root.bytes(path), theme());
  for (const p of ['../GATE.CFG', 'a/b.txt', 'CON/THEME.Z6T', 'x/y/THEME.Z6T']) await assert.rejects(themes.remove(card, p), code('bad-name'));
  assert.equal((await themes.load(new Site(), true)).release, null, '还没有发布时不算出错');
});

test('主题：说明、摘要、截图有一样不对就不列', async () => {
  const wrong = [{ schema: 2 }, { id: 'Other' }, { theme_sha256: '0'.repeat(64) }, { previews: [] }, { shot: png(640, 480) }, { previews: [{ file: 'no.png' }] }];
  for (const change of wrong) await assert.rejects(themes.load(await shop(change), false), JSON.stringify(change).slice(0, 40));
  const foreign = theme();
  put32(foreign, 16, 1);
  assert.throws(() => themes.check(foreign), code('bad-theme'));
});

// ---- 官方发布包

test('改了名、只发组合包的 Core 与 Port 也认得', async () => {
  const tag = 'v0.5.4-beta.1';
  const old = `M6GA-Fenestra-z63-c201-${tag}`;
  const pick = (...names) => runtime.assetsOf({ tag_name: tag, assets: names.map((name) => ({ name })) });
  assert.deepEqual(pick(`${old}-fpb1.zip`, `${old}.zip`, 'SHA256SUMS.txt'), [`${old}.zip`, `${old}-fpb1.zip`], '普通包在前');
  assert.deepEqual(pick(`M6GA-Z63-C201-Port-${tag}.zip`, 'SHA256SUMS.txt'), [`M6GA-Z63-C201-Port-${tag}.zip`]);
  assert.deepEqual(pick('renamed-again.zip'), ['renamed-again.zip']);
  assert.deepEqual(pick('a.zip', 'b.zip'), [], '分不清时不猜');
});

test('本站镜像里的官方发布包都能用', async () => {
  const base = new URL('../../assets/packages/releases/', import.meta.url);
  const at = (...path) => new Uint8Array(readFileSync(new URL(path.join('/'), base)));
  const web = {
    mirror: async () => JSON.parse(textOf(at('releases.json'))),
    json: async () => { throw new Error('断网'); },
    file: async (...path) => at(...path),
  };
  const { release } = await runtime.load(web, true);
  assert.equal(release.port.version, release.tag);
  assert.ok(release.combined === null || release.combined.bundled);
  const table = switches.slots(release.port.data);
  assert.ok(table.length >= switches.KNOWN.length);
  assert.ok(switches.KNOWN.every((k) => table.some((s) => s.stem === k.stem && s.id === k.id)));
  const shelf = await catalog.load(web, true);
  assert.equal(shelf.release.warning, null);
  assert.ok(shelf.known.length > 0);
  // Loader 的差分是为原厂 C2.01 做的。
  assert.ok((await upgrade.load(web, false)).release);
  // 官方插件可以装进启动包。
  const p = new switches.Package(release.port.data.slice(16, 48));
  for (const item of shelf.release.plugins) p.put(switches.slotOf(table, item.stem), item.data);
  p.checkPort(release.port.data);
  await switches.Package.parse(await p.build());
});

test('网站上写的版本和插件与本站镜像一致', () => {
  const text = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const { repos } = JSON.parse(text('assets/packages/releases/releases.json'));
  const one = (source, key) => source.match(new RegExp(`^${key}: "(.+)"$`, 'm'))?.[1];
  const loader = text('content/_loader/README.md');
  const m6ga = text('content/_M6GA/README.md');
  assert.equal(one(loader, 'version'), repos['M6GA-Loader'].find((r) => !r.prerelease).tag_name);
  assert.equal(one(m6ga, 'version') ?? one(m6ga, 'beta_version'), repos['M6GA-Fenestra'][0].tag_name);
  const stems = repos['M6GA-Plugins'].flatMap((r) => Object.keys(JSON.parse(text(`assets/packages/releases/M6GA-Plugins/${r.tag_name}/guides.json`))));
  const listed = [...m6ga.matchAll(/^    file: (.+)\.wlm$/gm)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), [...new Set(stems)].sort());
});
