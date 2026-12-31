// 放到卡根目录、由 SAPP 安装的 Loader。内容全部合成。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as loader from '../../assets/js/installer/core/loader.js';
import { bytesOf } from '../../assets/js/installer/core/util.js';
import { fakeCard } from './fake-card.mjs';
import { Site, code, v6, v7 } from './fakes.mjs';

test('取最新的稳定版，附件叫什么都行；没有 .zplugin 的发布跳过', async () => {
  const [site, data] = [new Site(), await v6()];
  await site.publish(loader.REPO, [
    { tag: 'v0.1.8', prerelease: true, at: '2026-12-31T02:00:00Z', name: 'M6GA_C201_Loader_v0.1.8.zplugin', data },
    { tag: 'v0.1.7', at: '2026-12-30T00:00:00Z', files: { 'z63-ultra-c201-loader.zplugin': data, 'z63-c201.z63diff': bytesOf('x') } },
    { tag: 'v0.1.6', at: '2026-12-31T00:00:00Z', name: 'z63-c201.z63diff', data },
  ]);
  assert.equal((await loader.load(site, false)).release.tag, 'v0.1.7');
  assert.equal((await loader.load(site, true)).release.tag, 'v0.1.8');
});

test('只认 Z6III C2.01 的 EG 插件', async () => {
  await loader.check(await v6());
  await assert.rejects(loader.check(await v6('Z6III', undefined, 2)), code('not-loader'));
  await assert.rejects(loader.check(await v7([[1, await v6()], [2, await v6('Z6III', undefined, 2)]])), code('not-loader'));
  await assert.rejects(loader.check(await v6('Z8')), code('wrong-model'));
});

test('放到根目录，只换掉以前放的，用户自己的不动', async () => {
  const data = await v6();
  const { root, card } = fakeCard({
    'm6ga-loader-V0.1.5.ZPLUGIN': data, 'my-loader.zplugin': data, 'other.zplugin': data, 'broken-loader.zplugin': 'x',
  });
  const release = { tag: 'v0.1.7', data };
  assert.deepEqual((await loader.install(card, release)).changed, ['写入 M6GA-Loader-v0.1.7.zplugin']);
  assert.equal(root.get('m6ga-loader-V0.1.5.ZPLUGIN'), undefined);
  assert.ok(root.get('other.zplugin') && root.get('broken-loader.zplugin'));
  assert.deepEqual((await loader.inspect(card)).map((l) => l.name).sort(), ['M6GA-Loader-v0.1.7.zplugin', 'my-loader.zplugin']);
  assert.deepEqual((await loader.install(card, release)).changed, []);
});
