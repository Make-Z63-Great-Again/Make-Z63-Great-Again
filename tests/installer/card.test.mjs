import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as bootpkg from '../../assets/js/installer/core/bootpkg.js';
import { inspectRoot } from '../../assets/js/installer/core/card.js';
import * as catalog from '../../assets/js/installer/core/catalog.js';
import * as modules from '../../assets/js/installer/core/modules.js';
import { checkStem, parseName } from '../../assets/js/installer/core/names.js';
import * as recovery from '../../assets/js/installer/core/recovery.js';
import * as runtime from '../../assets/js/installer/core/runtime.js';
import * as sapp from '../../assets/js/installer/core/sapp.js';
import * as txn from '../../assets/js/installer/core/txn.js';
import { M6Error, bytesOf, concat, crc32, le32, put32, sha256, sha256hex, u32 } from '../../assets/js/installer/core/util.js';
import { archive, extract } from '../../assets/js/installer/core/zip.js';
import { FakeDir, fakeCard } from './fake-card.mjs';
import { Site, code } from './fakes.mjs';

/** 合成的启动文件，登记成站内附带的那一份。 */
const SAPP = bytesOf('new sapp');
sapp.BUNDLED.sha256 = await sha256hex(SAPP);
const TAG = [0x23, 0x6b, 0xbd];
const seal = (data, at) => {
  put32(data, at, crc32(concat(data.subarray(0, at), data.subarray(at + 4))));
  return data;
};
const fakeCore = (fill) => seal(concat(bytesOf('FNB3'), le32(24, 40, 0, 0, 0), new Uint8Array(40).fill(fill)), 20);
const fakePort = (fill, tag = TAG) => seal(concat(bytesOf('FNP1'), new Uint8Array(12), tag, new Uint8Array(181).fill(fill)), 12);
const wlm = (fill) => new Uint8Array(64).fill(fill);
const sums = async (files) => (await Promise.all(files.map(async ([p, d]) => `${await sha256hex(d)}  ${p}\n`))).join('');
const pack = async (files) => archive([...files, ['SHA256SUMS.txt', bytesOf(await sums(files))]]);
const CORE = 'FENESTRA/BOOT.BIN';
const PORT = 'FENESTRA/PORTS/P_236BBD.BIN';
const bundle = async (fill) => runtime.open('a.zip', await pack([[CORE, fakeCore(fill)], [PORT, fakePort(fill)]]));

// ---- 启动包

const sample = () => [['rawprec', new Uint8Array(61).fill(1)], ['a-b_1', new Uint8Array(64).fill(2)], ['z.9', new Uint8Array(1).fill(3)]];
const ID = new Uint8Array(32).fill(7);

test('启动包：布局与往返', async () => {
  const image = await bootpkg.build(sample(), ID);
  assert.equal(image.length, 128 + 3 * 128 + 64 + 64 + 4);
  assert.equal(u32(image, 28), image.length);
  const p = await bootpkg.parse(image);
  assert.deepEqual(p.identity, ID);
  assert.deepEqual(p.entries.map((e) => [e.name, e.offset, e.bytes]), [['rawprec', 512, 61], ['a-b_1', 576, 64], ['z.9', 640, 1]]);
});

test('启动包：每一位都受保护', async () => {
  const image = await bootpkg.build(sample(), ID);
  for (let at = 0; at < image.length; at += 1) {
    const broken = image.slice();
    broken[at] ^= 1;
    // 身份字段由调用方比较，其余任何一位翻转都必须被拒绝。
    const ok = await bootpkg.parse(broken).then(() => true, () => false);
    assert.equal(ok, at >= 40 && at < 72, `字节 ${at}`);
  }
  for (const cut of [0, 127, 128, 400, image.length - 1]) await assert.rejects(bootpkg.parse(image.slice(0, cut)));
});

test('启动包：接受菜单缓存', async () => {
  const base = await bootpkg.build(sample(), ID);
  const image = concat(base, bytesOf('FXMC01\0\0'), new Uint8Array(16));
  put32(image, 28, image.length);
  put32(image, 32, 4);
  put32(image, 116, base.length);
  put32(image, 120, 24);
  image.set(await sha256(image.subarray(128)), 72);
  assert.equal((await bootpkg.parse(image)).entries.length, 3);
  image[116] ^= 4;
  await assert.rejects(bootpkg.parse(image));
});

test('启动包：拒绝不合法的输入，顺序固定', async () => {
  const one = new Uint8Array(1);
  const many = Array.from({ length: 65 }, (_, i) => [`m${i}`, one]);
  for (const files of [[], [['A', one]], [['a', new Uint8Array()]], [['a', one], ['a', one]], [['x'.repeat(32), one]], many]) {
    await assert.rejects(bootpkg.build(files, ID), code('bad-bootpkg'));
  }
  await bootpkg.build(many.slice(1), ID);
  assert.deepEqual(bootpkg.order(['zz', 'dbgbrdg', 'aa', 'rawprec']), ['rawprec', 'dbgbrdg', 'aa', 'zz']);
});

// ---- 名字与 ZIP

test('插件文件名', () => {
  assert.deepEqual(parseName('DbgBrdg.WLM'), { stem: 'dbgbrdg', enabled: true });
  assert.deepEqual(parseName('a.wlm.disabled'), { stem: 'a', enabled: false });
  assert.deepEqual(parseName('A.OFF'), { stem: 'a', enabled: false });
  for (const n of ['._a.wlm', '.wlm', 'GATE.CFG', 'a.nor', 'a/b.wlm', '插件.wlm', '../a.wlm']) assert.equal(parseName(n), null, n);
  checkStem('debug_bridge', 'exfat');
  assert.throws(() => checkStem('debug_bridge', 'fat32'));
  for (const s of ['con', 'nul.x', 'a..b', 'a.', 'A', '', 'a b']) assert.throws(() => checkStem(s, 'exfat'), code('bad-name'), s);
});

test('ZIP：往返、压缩与限制', async () => {
  const data = archive([['a.txt', bytesOf('甲')], ['目录/b', wlm(1)]]);
  const { found, others } = await extract(data, (n) => (n === 'a.txt' ? 10 : null));
  assert.deepEqual([[...found.keys()], others], [['a.txt'], ['目录/b']]);
  await assert.rejects(extract(data, () => 3), code('bad-package'));
  await assert.rejects(extract(bytesOf('not a zip at all, really not'), () => 9), code('bad-package'));
  const broken = data.slice();
  broken[36] ^= 1;
  await assert.rejects(extract(broken, () => 99), code('bad-package'));
});

// ---- 事务

test('受保护的文件无法改动', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/GATE.CFG': 'gate', 'FENESTRA/PORTS/': '' });
  await txn.run(card, 'test', async (t) => {
    const dir = await card.fenestra();
    const no = (p, what) => assert.rejects(p, code('protected'), what);
    for (const n of ['GATE.CFG', 'gate.cfg', 'AUDIT.LOG', 'S_236BBD.0', 'B_606D61.FLG', '../x.wlm']) {
      await no(t.put(dir, n, bytesOf('x')), n);
      await no(t.remove(dir, n), n);
      await no(t.rename(dir, n, 'a.wlm'), n);
    }
    // 启动标志只能删除，不能伪造；BOOT.BIN 只能写入。
    await no(t.put(dir, txn.BOOT_FLAG, bytesOf('x')));
    await no(t.remove(dir, txn.BOOT));
    await no(t.rename(dir, txn.BOOT, 'a.wlm'));
    const ports = await t.ports();
    for (const n of ['a.wlm', 'P_606D61.BIN', txn.BOOT]) await no(t.put(ports, n, bytesOf('x')), n);
    await no(t.rename(ports, txn.PORT, 'a.wlm'));
    // 卡根目录的启动文件只能挪走，不能删除。
    await no(t.remove(card.root, txn.SAPP_FILE));
  });
  assert.equal(root.text('FENESTRA/GATE.CFG'), 'gate');
});

test('失败时每一步都还原', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/a.wlm': 'old a', 'FENESTRA/b.wlm': 'old b', 'FENESTRA/c.wlm': 'old c' });
  const work = async (t) => {
    const dir = await card.fenestra();
    await t.put(dir, 'a.wlm', bytesOf('new a'));
    await t.remove(dir, 'b.wlm');
    await t.rename(dir, 'c.wlm', 'c.off');
    await t.put(dir, 'd.wlm', bytesOf('new d'));
    throw new M6Error('boom', '故障');
  };
  await assert.rejects(txn.run(card, 'test', work), (e) => e.code === 'boom' && e.message.includes('已恢复'));
  assert.deepEqual(root.names('FENESTRA'), ['BACKUP', 'a.wlm', 'b.wlm', 'c.wlm']);
  assert.deepEqual(['a', 'b', 'c'].map((n) => root.text(`FENESTRA/${n}.wlm`)), ['old a', 'old b', 'old c']);
});

test('写坏的文件会被发现并撤销', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/a.wlm': 'old' });
  root.disk.corrupt = (name, d) => (name === 'a.wlm' && d[0] === 9 ? d.slice(1) : null);
  await assert.rejects(modules.install(card, 'a.wlm', wlm(9)), (e) => e.code === 'verify-failed' && e.message.includes('已恢复'));
  assert.equal(root.text('FENESTRA/a.wlm'), 'old');
});

test('回滚也失败时说明备份在哪里', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/a.wlm': 'old' });
  let writes = 0;
  root.disk.fault = (op, name) => {
    if (op === 'write' && name === 'a.wlm' && root.get('FENESTRA/BACKUP')) {
      writes += 1;
      if (writes > 1) throw Object.assign(new Error('gone'), { name: 'NotFoundError' });
    }
  };
  await assert.rejects(modules.install(card, 'a.wlm', wlm(9)), (e) => e.code === 'rollback-failed' && e.message.includes('FENESTRA/BACKUP/M6GA/'));
});

test('只清理 macOS 的 AppleDouble 副本', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/._a.wlm': Uint8Array.of(0, 5, 22, 7, 0), 'FENESTRA/._b.wlm': 'mine' });
  await modules.install(card, 'a.wlm', wlm(1));
  await modules.install(card, 'b.wlm', wlm(1));
  assert.deepEqual([root.get('FENESTRA/._a.wlm'), root.text('FENESTRA/._b.wlm')], [undefined, 'mine']);
});

// ---- 选卡

test('选错文件夹会被拦下', async () => {
  await assert.rejects(inspectRoot(new FakeDir('FENESTRA')), code('not-root'));
  await assert.rejects(inspectRoot(new FakeDir('100NZ6_3')), code('not-root'));
  await assert.rejects(inspectRoot(new FakeDir('C').put('Windows/')), code('system-volume'));
  assert.ok((await inspectRoot(new FakeDir('文稿').put('报告.doc'))).doubt);
  assert.deepEqual(await inspectRoot(new FakeDir().put('DCIM/')), { fs: null, doubt: null });
  assert.equal((await inspectRoot(new FakeDir())).doubt, null);
  assert.equal((await inspectRoot(new FakeDir().put('FENESTRA/a.off'))).fs, 'fat32');
  assert.equal((await inspectRoot(new FakeDir().put('FENESTRA/a.wlm.disabled'))).fs, 'exfat');
});

// ---- SAPP

test('SAPP：没附带时说明原因，内容不符时不用', async () => {
  await sapp.verify(SAPP);
  await assert.rejects(sapp.verify(bytesOf('old')), code('sapp-damaged'));
  const { sha256 } = sapp.BUNDLED;
  sapp.BUNDLED.sha256 = '';
  await assert.rejects(sapp.verify(SAPP), code('sapp-missing'));
  sapp.BUNDLED.sha256 = sha256;
});

test('制卡：其他启动文件改名保留', async () => {
  const { root, card } = fakeCard({ 'sappled.bin': 'old', 'SAPPLED-ZFLASHCORE-M3.BIN': 'other', 'PARK.BIN': 'keep' });
  assert.equal((await sapp.makeCard(card, SAPP)).changed.length, 3);
  assert.ok((await sapp.inspect(card)).ready);
  assert.equal(root.text('PARK.BIN'), 'keep');
  assert.deepEqual([root.text('PARK1.BIN'), root.text('PARK2.BIN')].sort(), ['old', 'other']);
  assert.deepEqual((await sapp.makeCard(card, SAPP)).changed, []);
});

test('制卡失败会还原旧文件', async () => {
  const { root, card } = fakeCard({ 'SAPPLED-A.BIN': 'old', 'SAPPM6GAPBC.bin/': '' });
  await assert.rejects(sapp.makeCard(card, SAPP));
  assert.equal(root.text('SAPPLED-A.BIN'), 'old');
  assert.equal(root.get('PARK.BIN'), undefined);
});

// ---- 插件

test('插件：安装、停用、启用、卸载，启动包始终跟上', async () => {
  for (const [fs, off] of [['exfat', 'demo.wlm.disabled'], ['fat32', 'demo.off']]) {
    const { root, card } = fakeCard({ [PORT]: fakePort(1), 'FENESTRA/GATE.CFG': 'gate' }, fs);
    const state = async () => {
      const i = await modules.inventory(card);
      return [i.modules[0]?.state, i.package.state];
    };
    assert.equal((await modules.install(card, 'DEMO.wlm', wlm(1))).packaged, 1);
    assert.deepEqual(await state(), ['enabled', 'fresh']);
    assert.equal((await modules.setEnabled(card, 'demo', false)).packaged, 0);
    assert.ok(root.get(`FENESTRA/${off}`));
    assert.deepEqual(await state(), ['disabled', 'empty']);
    await modules.setEnabled(card, 'demo', true);
    assert.deepEqual(await state(), ['enabled', 'fresh']);
    const { receipt } = await modules.uninstall(card, 'demo');
    assert.deepEqual(await state(), [undefined, 'empty']);
    await modules.restore(card, receipt.backup);
    assert.deepEqual(await state(), ['enabled', 'fresh']);
    assert.deepEqual(root.bytes('FENESTRA/demo.wlm'), wlm(1));
    assert.equal(root.text('FENESTRA/GATE.CFG'), 'gate');
  }
});

test('插件：有 PLUGINS 就只用它', async () => {
  const { root, card } = fakeCard({ [PORT]: fakePort(1), 'FENESTRA/plugins/': '', 'FENESTRA/old.wlm': wlm(3) });
  await modules.install(card, 'demo.wlm', wlm(1));
  assert.ok(root.get('FENESTRA/PLUGINS/demo.wlm'));
  const i = await modules.inventory(card);
  assert.deepEqual([i.dir, i.ignored, i.modules.length], ['FENESTRA/PLUGINS', ['old.wlm'], 1]);
});

test('插件：副本并存算冲突，重新安装可以清掉', async () => {
  const { card } = fakeCard({ [PORT]: fakePort(1), 'FENESTRA/a.wlm': wlm(1), 'FENESTRA/a.off': wlm(2) });
  assert.equal((await modules.inventory(card)).modules[0].state, 'conflict');
  await assert.rejects(modules.setEnabled(card, 'a', true), code('conflict'));
  await modules.install(card, 'a.wlm', wlm(3));
  assert.equal((await modules.inventory(card)).modules[0].state, 'enabled');
});

test('插件：没有 Port 时，安装要求身份一致，卸载不受阻', async () => {
  const { card } = fakeCard({ 'FENESTRA/a.wlm': wlm(1), 'FENESTRA/b.wlm': wlm(2), 'FENESTRA/BOOTPKG.BIN': 'x', 'FENESTRA/c.wlm': wlm(1) });
  assert.equal((await modules.inventory(card)).package.state, 'corrupt');
  await assert.rejects(modules.install(card, 'd.wlm', wlm(3)), code('no-identity'));
  assert.match((await modules.uninstall(card, 'c')).warning, /逐个加载/);
  assert.equal((await modules.inventory(card)).package.state, 'missing');
});

test('插件：安装前检查来源', async () => {
  const check = (name, data, sha) => modules.checkSource(name, data, sha, 'exfat');
  await assert.rejects(check('a.bin', wlm(1)), code('not-wlm'));
  await assert.rejects(check('a.wlm', new Uint8Array(55)), code('bad-wlm'));
  await assert.rejects(check('a.wlm', concat(bytesOf('FNB3'), wlm(1))), code('bad-wlm'));
  await assert.rejects(check('a.wlm', wlm(1), '0'.repeat(64)), code('sha-mismatch'));
  assert.equal((await check('A.WLM', wlm(1), await sha256hex(wlm(1)))).stem, 'a');
});

test('备份：损坏或编造的备份不能还原', async () => {
  const { root, card } = fakeCard({ [PORT]: fakePort(1), 'FENESTRA/a.wlm': wlm(1) });
  const { receipt } = await modules.uninstall(card, 'a');
  root.put(`FENESTRA/BACKUP/M6GA/${receipt.backup}/a.wlm`, 'broken');
  await assert.rejects(modules.restore(card, receipt.backup), code('backup-damaged'));
  await assert.rejects(modules.restore(card, '../..'), code('not-found'));
  root.put('FENESTRA/BACKUP/M6GA/junk/manifest.json', '{');
  assert.equal((await modules.backups(card)).length, 1);
});

// ---- Core 与 Port

test('Fenestra：空卡一次装齐，重复安装不改动', async () => {
  const [site, { root, card }] = [new Site(), fakeCard()];
  const data = await pack([[CORE, fakeCore(5)], [PORT, fakePort(5)]]);
  await site.publish(runtime.REPO, [{ tag: 'v1.0.0-beta.1', prerelease: true, name: 'M6GA-Fenestra-z63-c201-v1.0.0-beta.1.zip', data }]);
  const listing = await runtime.load(site, false);
  assert.deepEqual([listing.release, listing.test], [null, 'v1.0.0-beta.1']);
  const { release } = await runtime.load(site, true);
  const change = await runtime.install(card, release);
  assert.deepEqual([change.packaged, change.warning, change.receipt.backup], [0, null, null]);
  assert.deepEqual([root.bytes(CORE), root.bytes(PORT)], [fakeCore(5), fakePort(5)]);
  assert.deepEqual((await runtime.install(card, release)).receipt.changed, []);
});

test('Fenestra：升级留下可还原的备份，启动包跟随新 Port', async () => {
  const { root, card } = fakeCard();
  await runtime.install(card, await bundle(1));
  await modules.install(card, 'demo.wlm', wlm(7));
  const { packaged, receipt } = await runtime.install(card, await bundle(2));
  assert.equal(packaged, 1);
  assert.equal((await modules.inventory(card)).package.state, 'fresh');
  assert.ok((await modules.backups(card)).find((b) => b.id === receipt.backup).restorable);
  await modules.restore(card, receipt.backup);
  assert.deepEqual([root.bytes(CORE), root.bytes(PORT)], [fakeCore(1), fakePort(1)]);
  assert.equal((await modules.inventory(card)).package.state, 'fresh');
});

test('Fenestra：单个本地文件，以及损坏或不匹配的文件', async () => {
  const { card } = fakeCard();
  assert.match((await runtime.install(card, await runtime.open('随便.bin', fakePort(3)))).warning, /BOOT\.BIN/);
  assert.equal((await runtime.install(card, await runtime.open('BOOT.BIN', fakeCore(3)))).warning, null);
  const flip = (d, at) => { d[at] ^= 1; return d; };
  await assert.rejects(runtime.open('x', flip(fakeCore(1), 30)), code('bad-core'));
  await assert.rejects(runtime.open('x', fakeCore(1).slice(0, 50)), code('bad-core'));
  await assert.rejects(runtime.open('x', flip(fakePort(1), 150)), code('bad-port'));
  await assert.rejects(runtime.open('x', fakePort(1, [0xd7, 0x8e, 0x4d])), code('wrong-firmware'));
  await assert.rejects(runtime.open('x', bytesOf('something')), code('bad-runtime'));
  await assert.rejects(runtime.open('x', archive([['x', bytesOf('y')]])), code('bad-package'));
  const wrong = archive([[CORE, fakeCore(1)], ['SHA256SUMS.txt', bytesOf(`${'0'.repeat(64)}  ${CORE}`)]]);
  await assert.rejects(runtime.open('x', wrong), code('sha-mismatch'));
  const bare = archive([[CORE, fakeCore(1)], [PORT, fakePort(1)]]);
  await assert.rejects(runtime.unpack(bare, true), code('bad-package'));
  await runtime.unpack(bare, false);
  const damaged = fakeCard({ [CORE]: 'junk', [PORT]: fakePort(1) });
  const now = await runtime.onCard(damaged.card);
  assert.deepEqual([now.core.bytes, /FNB3/.test(now.problem)], [4, true]);
});

// ---- 插件目录

test('插件目录：说明、安装与缺少说明', async () => {
  const site = new Site();
  const path = 'FENESTRA/PLUGINS/demo.wlm';
  const data = archive([
    [path, wlm(1)], ['FENESTRA/SHUTTER_SOUND/A.WAV', bytesOf('wav')],
    ['SHA256SUMS.txt', bytesOf(await sums([[path, wlm(1)]]))],
  ]);
  await site.publish(catalog.REPO, [{ tag: 'v1.1.0', name: 'M6GA-Plugins-v1.1.0.zip', data }]);
  const info = { version: '1.2.0', conflicts: ['other'], switch: { name_zh: '演示', description: '合成', group: 'assist' } };
  site.files.set('M6GA-Plugins/v1.1.0/guides.json', bytesOf(JSON.stringify({ demo: { info, guide: '# 用法' } })));
  const { release } = await catalog.load(site, false);
  const [item] = release.plugins;
  assert.deepEqual([item.name, item.version, item.group, item.conflicts, item.guide, release.warning], ['演示', '1.2.0', 'assist', ['other'], '# 用法', null]);
  assert.deepEqual(release.extras, ['FENESTRA/SHUTTER_SOUND/A.WAV']);
  const { root, card } = fakeCard({ [PORT]: fakePort(1) });
  assert.equal((await catalog.install(release, card, 'demo')).packaged, 1);
  assert.deepEqual(root.bytes('FENESTRA/demo.wlm'), wlm(1));
  await assert.rejects(async () => catalog.install(release, card, 'nope'), code('not-found'));
  site.files.delete('M6GA-Plugins/v1.1.0/guides.json');
  assert.match((await catalog.load(site, false)).release.warning, /仍然可以安装/);
});

test('插件目录：每个插件都要与清单相符', async () => {
  const path = 'FENESTRA/PLUGINS/demo.wlm';
  const file = [path, wlm(1)];
  await assert.rejects(catalog.unpack(archive([file])), code('bad-package'));
  await assert.rejects(catalog.unpack(archive([file, ['SHA256SUMS.txt', bytesOf('')]])), code('bad-package'));
  await assert.rejects(catalog.unpack(archive([file, ['SHA256SUMS.txt', bytesOf(`${'0'.repeat(64)}  ${path}`)]])), code('sha-mismatch'));
  await assert.rejects(catalog.unpack(archive([['SHA256SUMS.txt', new Uint8Array(256 * 1024 + 1)]])), code('bad-package'));
});

// ---- 启动标志

test('启动标志：备份后清除，其他文件不动', async () => {
  const others = ['B_606D61.FLG', 'S_236BBD.0', 'GATE.CFG', 'BOOTPKG.BIN', 'a.wlm'];
  const { root, card } = fakeCard(Object.fromEntries(others.map((n) => [`FENESTRA/${n}`, n])));
  assert.equal((await recovery.bootFlag(card)).present, false);
  root.put('FENESTRA/b_236bbd.flg', 'FXBOOT1\0data');
  const flag = await recovery.bootFlag(card);
  assert.deepEqual([flag.recognized, flag.bytes, flag.modifiedMs], [true, 12, 1_798_272_000_000]);
  const { backup } = await recovery.clearBootFlag(card);
  assert.equal(root.text(`FENESTRA/BACKUP/M6GA/${backup}/b_236bbd.flg`), 'FXBOOT1\0data');
  for (const n of others) assert.equal(root.text(`FENESTRA/${n}`), n);
  await assert.rejects(recovery.clearBootFlag(card), code('no-flag'));
  assert.equal((await modules.backups(card))[0].restorable, false);
});

test('启动标志：残缺的可以清除，过大的不碰，备份失败就不删', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/B_236BBD.FLG': '' });
  await recovery.clearBootFlag(card);
  root.put('FENESTRA/B_236BBD.FLG', new Uint8Array(65_537));
  await assert.rejects(recovery.clearBootFlag(card), code('bad-flag'));
  const blocked = fakeCard({ 'FENESTRA/B_236BBD.FLG': 'FXBOOT1', 'FENESTRA/BACKUP': 'a file' });
  await assert.rejects(recovery.clearBootFlag(blocked.card));
  assert.equal(blocked.root.text('FENESTRA/B_236BBD.FLG'), 'FXBOOT1');
});
