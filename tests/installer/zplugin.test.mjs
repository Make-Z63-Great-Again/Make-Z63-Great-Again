// 基础函数，以及 `.zplugin` 的离线检查。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as util from '../../assets/js/installer/core/util.js';
import * as zplugin from '../../assets/js/installer/core/zplugin.js';
import { code, v6, v7 } from './fakes.mjs';

test('摘要与标准向量一致', async () => {
  const check = util.bytesOf('123456789');
  assert.equal(util.crc32(check), 0xcbf43926);
  assert.equal(util.crc32(check.subarray(4), util.crc32(check.subarray(0, 4))), 0xcbf43926);
  assert.equal(await util.sha256hex(check), createHash('sha256').update(check).digest('hex'));
  assert.equal(util.parseSha(` ${'AB'.repeat(32)}\n`), 'ab'.repeat(32));
  assert.throws(() => util.parseSha('ab'), code('bad-digest'));
  assert.equal(util.find(util.bytesOf('aab'), util.bytesOf('ab')), 1);
  assert.equal(util.find(util.bytesOf('aa'), util.bytesOf('ab')), -1);
});

test('只接受 Z6III C2.01 的插件', async () => {
  const p = await zplugin.parse(await v6());
  assert.deepEqual([p.firmware, p.members], ['2.01', [{ region: 'EG', records: 1, changedBytes: 8 }]]);
  await assert.rejects(zplugin.parse(await v6('Z6III', 0x20000)), code('wrong-firmware'));
  for (const model of ['Z8', 'Z50II', 'ZR', 'Z6III ']) {
    await assert.rejects(zplugin.parse(await v6(model)), code('wrong-model'));
  }
  await assert.rejects(zplugin.parse(await v6('Z6III', 0x20001, 3)));
});

test('组合包', async () => {
  const [a, b] = [await v6(), await v6('Z6III', 0x20001, 2)];
  assert.deepEqual((await zplugin.parse(await v7([[1, a], [2, b]]))).members.map((m) => m.region), ['EG', 'LI']);
  await assert.rejects(zplugin.parse(await v7([[2, b], [1, a]])));
  await assert.rejects(zplugin.parse(await v7([[1, await v6('Z6III', 0x20000)]])), code('wrong-firmware'));
  await assert.rejects(zplugin.parse(await v7([[2, a]])));
});

test('插件的任何翻转或截断都被拒绝', async () => {
  const good = await v6();
  // 128..224 是原厂镜像与改动前后的摘要，只有相机对照 Flash 才能核实；96..104 是区域长度。
  for (let at = 0; at < good.length; at += 1) {
    if (at >= 96 && at < 104) continue;
    if (at >= 128 && at < 224) continue;
    const broken = good.slice();
    broken[at] ^= 1;
    await assert.rejects(zplugin.parse(broken), undefined, `字节 ${at}`);
  }
  for (let cut = 0; cut < good.length; cut += 1) await assert.rejects(zplugin.parse(good.slice(0, cut)));
});
