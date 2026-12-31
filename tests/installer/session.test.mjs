import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { Decoder, encode, flashOperand } from '../../assets/js/installer/core/sap1.js';
import { LOST, Session } from '../../assets/js/installer/core/session.js';
import * as util from '../../assets/js/installer/core/util.js';
import { Camera, never, quiet } from './fake-camera.mjs';

const code = (code) => (e) => e.code === code;

test('摘要与标准向量一致', async () => {
  const check = util.bytesOf('123456789');
  assert.equal(util.crc32(check), 0xcbf43926);
  assert.equal(util.crc32(check.subarray(4), util.crc32(check.subarray(0, 4))), 0xcbf43926);
  assert.equal(util.crc16(check), 0x31c3);
  assert.equal(await util.sha256hex(check), createHash('sha256').update(check).digest('hex'));
  assert.equal(util.parseSha(` ${'AB'.repeat(32)}\n`), 'ab'.repeat(32));
  assert.throws(() => util.parseSha('ab'), code('bad-digest'));
  assert.equal(util.find(util.bytesOf('aab'), util.bytesOf('ab')), 1);
  assert.equal(util.find(util.bytesOf('aa'), util.bytesOf('ab')), -1);
});

test('解码器接受切碎的帧，拒绝任何损坏', () => {
  const raw = encode(0x80, 3, 0x1234, util.bytesOf('hi'));
  const d = new Decoder();
  for (const b of raw.subarray(0, -1)) {
    d.push([b]);
    assert.equal(d.frame(), null);
  }
  d.push(raw.subarray(-1));
  assert.deepEqual(d.frame(), { kind: 0x80, code: 3, id: 0x1234, payload: util.bytesOf('hi') });
  for (let i = 0; i < raw.length; i += 1) {
    const broken = raw.slice();
    broken[i] ^= 1;
    const bad = new Decoder();
    bad.push(broken);
    assert.throws(() => bad.frame(), code('protocol'), `字节 ${i}`);
  }
});

test('刷写操作数只有检查与正常写入两类', () => {
  assert.deepEqual(['eg', 'li', 'both'].map((t) => [flashOperand(t, true)[0], flashOperand(t, false)[0]]),
    [[4, 7], [5, 8], [6, 9]]);
  assert.equal(util.textOf(flashOperand('both', true).subarray(1)), '\x0bEGFLASH.BINLIFLASH.BIN');
});

test('握手与状态视图', async () => {
  const s = await Session.connect(new Camera());
  assert.deepEqual([s.hello.model, s.hello.build], ['Z6III', 'build']);
  const info = await s.info();
  assert.deepEqual([info.isTarget, info.cardReady, info.serial], [true, true, null]);
  assert.equal((await s.summary()).busy, false);
  assert.equal((await s.flashView()).job, 0);
});

test('上传由相机核对', async () => {
  const camera = new Camera();
  const s = await Session.connect(camera);
  const data = new Uint8Array(200_000).fill(9);
  let sent = 0;
  assert.equal(await s.cardHash('A.BIN'), null);
  await s.upload('A.BIN', data, never, (e) => { sent = e.sent ?? sent; });
  assert.equal(sent, 200_000);
  assert.deepEqual(await s.cardHash('A.BIN'), { bytes: 200_000, crc32: util.crc32(data) });
  camera.corruptUpload = true;
  await assert.rejects(s.upload('A.BIN', data, never, quiet), code('upload-mismatch'));
});

test('插件上传用 SHA-256 核对，检查会带回相机的错误文字', async () => {
  const camera = new Camera();
  const s = await Session.connect(camera);
  const data = new Uint8Array(300).fill(7);
  await s.uploadPlugin('a.zplugin', data, never, quiet);
  const [op, arg] = camera.seen.at(-1);
  assert.deepEqual([op, util.u32(arg, 0), util.textOf(arg.subarray(36))], [0x13, 300, 'a.zplugin']);
  assert.deepEqual(arg.slice(4, 36), await util.sha256(data));
  Object.assign(camera, { corruptUpload: true, checkCode: 4 });
  await assert.rejects(s.uploadPlugin('a.zplugin', data, never, quiet), code('upload-mismatch'));
  const { fin, said } = await s.pluginCheck('a.zplugin');
  assert.deepEqual([fin.ok, said], [false, 'ERR PLUGIN record preimage']);
});

test('上传中途取消会停止发送', async () => {
  const s = await Session.connect(new Camera());
  const stop = new AbortController();
  await assert.rejects(s.upload('A.BIN', new Uint8Array(200_000), stop.signal, () => stop.abort()), code('cancelled'));
});

test('取消沿用任务自己的请求号，只发一次', async () => {
  const camera = new Camera({ job: { polls: 100 } });
  const s = await Session.connect(camera);
  const { fin } = await s.runJob({ revert: true }, AbortSignal.abort(), quiet);
  assert.equal(fin.code, 5);
  assert.equal(camera.seen.filter(([op]) => op === 3).length, 1);
});

test('拔线按「不确定」报告', async () => {
  const s = await Session.connect(new Camera({ job: { unplug: true } }));
  const { sent, error } = await s.runJob({ revert: true }, never, quiet);
  assert.deepEqual([sent, error.code], [true, LOST]);
});
