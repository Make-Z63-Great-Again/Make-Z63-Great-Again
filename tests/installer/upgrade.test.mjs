// 官方升级通道：差分的解析与合成、发布的挑选、写卡。固件全部是合成数据。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PACKAGE } from '../../assets/js/installer/core/profile.js';
import * as upgrade from '../../assets/js/installer/core/upgrade.js';
import { bytesOf, concat, le32, sha256, sha256hex } from '../../assets/js/installer/core/util.js';
import { fakeCard } from './fake-card.mjs';
import { Site, code } from './fakes.mjs';

const header = async (before, after) =>
  concat(bytesOf('Z63D'), [1, 0, 0, 0], le32(before.length, after.length), await sha256(before), await sha256(after));
const sealed = async (...parts) => { const body = concat(...parts); return concat(body, await sha256(body)); };
const record = (start, ...delta) => concat(le32(start, delta.length), delta);
/** 跨三块，改两处。 */
const before = Uint8Array.from({ length: 150_000 }, (_, n) => n % 251);
const after = before.slice();
[[10, 0x55], [12, 0x0f], [140_000, 1]].forEach(([at, x]) => { after[at] ^= x; });
const patch = await sealed(await header(before, after), record(10, 0x55, 0, 0x0f), record(140_000, 1));
const stock = { bytes: before.length, sha256: await sha256hex(before) };
const file = (data) => ({ name: '下载 (1).bin', size: data.length, arrayBuffer: async () => data.slice().buffer });

test('按差分逐字节合成，变长变短都行', async () => {
  assert.deepEqual(await upgrade.apply(before, patch), after);
  const long = concat(before, [0, 7]);
  assert.deepEqual(await upgrade.apply(before, await sealed(await header(before, long), record(150_001, 7))), long);
  assert.deepEqual(await upgrade.apply(before, await sealed(await header(before, before.slice(0, 9)))), before.slice(0, 9));
  await assert.rejects(upgrade.apply(after, patch), code('bad-diff'));
});

test('差分有一处不对就不给结果', async () => {
  const made = async (...records) => sealed(await header(before, after), ...records);
  const flipped = patch.slice();
  flipped[90] ^= 1;
  const magic = patch.slice(0, -32);
  magic[4] = 2;
  const cases = {
    空: new Uint8Array(), 校验和: flipped, 截断: patch.slice(0, -1), 版本: await sealed(magic), 没有记录: await made(),
    记录头不完整: await made([1, 2, 3]), 记录正文不完整: await made(record(10, 1, 1).slice(0, 9)), 零长度: await made(record(10)),
    首尾有零: await made(record(10, 0, 1)), 跨块: await made(record(65535, 1, 1)), 倒序: await made(record(140_000, 1), record(10, 1)),
    越界: await made(record(150_000, 1)), 溢出: await made(record(0xffffffff, 1)), 前后相同: await sealed(await header(before, before)),
  };
  for (const [name, data] of Object.entries(cases)) await assert.rejects(upgrade.apply(before, data), code('bad-diff'), name);
});

const publish = async (live = true) => {
  const site = new Site();
  site.live = live;
  await site.publish(upgrade.REPO, [
    { tag: 'v0.1.9', prerelease: true, at: '2026-12-31', name: upgrade.ASSET, data: patch },
    { tag: 'v0.1.8', at: '2026-12-30', name: 'other.zplugin', data: bytesOf('x') },
    { tag: 'v0.1.7', at: '2026-12-29', name: upgrade.ASSET, data: patch },
  ]);
  return site;
};

test('取最新的、附带差分的稳定版，并核对摘要', async () => {
  const site = await publish();
  const found = await upgrade.load(site, false, stock);
  assert.deepEqual([found.release.tag, found.test, found.source, found.release.sha256], ['v0.1.7', 'v0.1.9', 'github', await sha256hex(after)]);
  assert.equal((await upgrade.load(site, true, stock)).release.tag, 'v0.1.9');
  assert.deepEqual((await upgrade.load(await publish(false), false, stock)).source, 'site');
  await assert.rejects(upgrade.load(site, false), code('bad-diff'), '为别的固件做的差分不能用');
  const asset = site.github[upgrade.REPO][2].assets[0];
  site.files.set(`${upgrade.REPO}/v0.1.7/${upgrade.ASSET}`, before);
  await assert.rejects(upgrade.load(site, false, stock), code('sha-mismatch'));
  asset.digest = null;
  await assert.rejects(upgrade.load(site, false, stock), code('no-digest'));
  for (const tag of ['../../x', 'v1?x=1', 'v1/../..', '', 'v1..2']) {
    await site.publish(upgrade.REPO, [{ tag, name: upgrade.ASSET, data: patch }]);
    assert.equal((await upgrade.load(site, true, stock)).release, null, tag);
  }
});

test('写到卡的根目录：原厂的直接换掉，不认识的改名留着，选错文件什么都不变', async () => {
  const { release } = await upgrade.load(await publish(), false, stock);
  const { root, card } = fakeCard({ 'mine.txt': 'keep' });
  const names = async () => (await card.root.list()).map((e) => e.name).sort();
  const state = () => upgrade.inspect(card, release, stock);
  assert.equal(await state(), null);
  await upgrade.make(card, file(before), release, stock);
  assert.deepEqual(root.bytes(PACKAGE), after);
  assert.deepEqual(await names(), [PACKAGE, 'mine.txt']);
  assert.equal(await state(), 'made');
  assert.equal(await upgrade.inspect(card, null, stock), 'other');

  root.put(PACKAGE, before);
  assert.equal(await state(), 'stock');
  await upgrade.make(card, file(before), release, stock);
  assert.deepEqual([root.bytes(PACKAGE), await names()], [after, [PACKAGE, 'mine.txt']]);

  for (const [text, kept] of [['one', 'Z6_3_0201.OLD'], ['two', 'Z6_3_0201.OLD1']]) {
    root.put(PACKAGE, text);
    assert.equal(await state(), 'other');
    await upgrade.make(card, file(before), release, stock);
    assert.equal(root.text(kept), text);
  }

  const had = await names();
  const refused = (data, why) => assert.rejects(upgrade.make(card, file(data), release, stock), (e) => e.code === 'not-stock' && why.test(e.message));
  await refused(after, /已经合成好/);
  await refused(before.map((x) => x ^ 1), /没有下载完整/);
  await refused(bytesOf('x'), /不是原厂/);
  assert.deepEqual(await names(), had);
});

test('写到一半失败：原来的文件还在', async () => {
  const { release } = await upgrade.load(await publish(), false, stock);
  for (const old of [null, before, bytesOf('unknown')]) {
    const { root, card } = fakeCard(old ? { [PACKAGE]: old } : {});
    const { write } = card.root;
    let once = true;
    card.root.write = async function (name, data) {
      await write.call(this, name, data);
      if (once) { once = false; throw new Error('拔卡'); }
    };
    await assert.rejects(upgrade.make(card, file(before), release, stock));
    const left = (await card.root.list()).map((e) => e.name);
    assert.deepEqual(left, old ? [PACKAGE] : []);
    if (old) assert.deepEqual(root.bytes(PACKAGE), old);
  }
});
