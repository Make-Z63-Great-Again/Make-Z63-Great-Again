import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as firmware from '../../assets/js/installer/core/firmware.js';
import { Plan, aftermath, execute, readCamera, rehearse } from '../../assets/js/installer/core/flash.js';
import { Broker, TTL } from '../../assets/js/installer/core/gate.js';
import * as loaders from '../../assets/js/installer/core/loader.js';
import { EG_BYTES, EG_LIMIT } from '../../assets/js/installer/core/profile.js';
import { Session } from '../../assets/js/installer/core/session.js';
import { concat, crc32, sha256hex, textOf } from '../../assets/js/installer/core/util.js';
import * as zplugin from '../../assets/js/installer/core/zplugin.js';
import { Camera, never, quiet } from './fake-camera.mjs';
import { Site, code, eg, li, member, v6, v7 } from './fakes.mjs';

const ACK = { power: true, risk: true, unknownFirmware: false };
const SMALL = { egTag: '', egBytes: 6000, eg: 8192, li: 8192 };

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

test('镜像：裸镜像与固件成员都能通过，不需要用户提供摘要', async () => {
  const raw = eg();
  for (const data of [raw, member(raw)]) {
    const r = await firmware.check('eg', 'x', data, SMALL);
    assert.ok(firmware.flashable(r), r.problems.join());
    assert.deepEqual([r.payloadBytes, r.version, r.crc32], [6000, 'Ver.02.01.00', crc32(data)]);
  }
  const r = await firmware.check('li', 'x', member(li()), SMALL);
  assert.deepEqual([firmware.flashable(r), r.form], [true, 'member']);
  assert.equal(r.verdict, '文件完整，尾部校验正确');
  const bare = await firmware.check('li', 'x', li(), SMALL);
  assert.deepEqual([firmware.flashable(bare), bare.warnings.length], [true, 1], '没有尾部校验时放行但提醒');
});

test('镜像：说得出错在哪里', async () => {
  const check = async (role, data, want) => {
    const r = await firmware.check(role, 'x', data, SMALL);
    assert.ok(!firmware.flashable(r));
    assert.ok(r.problems.some((p) => p.includes(want)), `${want}：${r.problems}`);
  };
  await check('eg', eg(6000, 'Ver.02.00.00'), '不是 C2.01');
  await check('eg', eg(6001), '应为 6000 字节');
  await check('eg', li(), '放错了位置');
  await check('li', eg(4096), 'NISI');
  await check('li', li().slice(0, 5000), '2048');
  const sealed = eg();
  sealed.set(firmware.ENCRYPTED);
  await check('eg', sealed, '加密更新包');
  await check('eg', concat(new Uint8Array(4), new Uint8Array(5996).fill(1)), 'AArch64');
  const broken = eg();
  broken.set(new TextEncoder().encode('Ver.02.01.00\0'), 5985);
  await check('eg', broken, '成员已损坏');
  const other = await firmware.check('eg', 'x', eg(), { ...SMALL, egTag: '236BBD' });
  assert.match(other.problems.join(), /与原厂 C2.01 不同/);
  assert.equal(other.verdict, '不是原厂 C2.01');
  await assert.rejects(firmware.check('eg', 'x', new Uint8Array(9000), SMALL), code('bad-size'));
  assert.ok(EG_BYTES < EG_LIMIT && EG_LIMIT === 0x05820000);
});

test('授权只能用一次，且绑定内容与时间', () => {
  const b = new Broker();
  const old = b.issue('a');
  const token = b.issue('a');
  assert.throws(() => b.confirm(old, 'a'), code('not-authorized'));
  assert.throws(() => b.confirm(token, 'a'), code('not-authorized'), '失败后也作废');
  assert.throws(() => b.confirm(b.issue('a'), 'b'), code('not-authorized'));
  assert.throws(() => b.confirm(b.issue('a', 0), 'a', TTL + 1), code('not-authorized'));
  assert.ok(b.confirm(b.issue('a'), 'a'));
});

async function image(role, bytes) {
  const data = Uint8Array.from({ length: bytes }, (_, i) => i % 251);
  const sha256 = await sha256hex(data);
  return {
    role, name: role, fileBytes: bytes, payloadBytes: bytes, form: 'raw', sha256, payloadSha256: sha256,
    crc32: crc32(data), version: null, verdict: '', problems: [], warnings: [], data,
  };
}

async function rig(setup) {
  const camera = new Camera(setup);
  const r = { camera, session: await Session.connect(camera) };
  r.plan = async (action, ack = ACK) => new Plan(action, await readCamera(r.session), ack);
  r.flash = async (both, ack) =>
    r.plan({ kind: 'flash', images: [await image('eg', 70_000), ...(both ? [await image('li', 4096)] : [])] }, ack);
  r.loader = async () => r.plan({ kind: 'loader', loader: await loaders.make('x.zplugin', await v6()) });
  r.revert = () => r.plan({ kind: 'revert' });
  r.execute = async (plan) => {
    const broker = new Broker();
    const auth = broker.confirm(broker.issue(plan.subject), plan.subject);
    return execute(r.session, plan, auth, never, quiet);
  };
  r.run = async (plan) => (await r.execute(plan)).outcome.state;
  r.reconnect = async (record) => {
    camera.gone = false;
    r.session = await Session.connect(camera);
    return (await aftermath(r.session, record))?.state;
  };
  return r;
}

const count = (camera, op) => camera.seen.filter(([o]) => o === op).length;

test('先检查后写；卡上已有相同文件时不再上传', async () => {
  const r = await rig();
  const plan = await r.flash(true);
  assert.ok(plan.ready);
  assert.equal(await r.run(plan), 'done');
  assert.deepEqual(r.camera.seen.filter(([op]) => op === 0x17).map(([, a]) => a[0]), [9, 6]);
  assert.equal(count(r.camera, 0x25), 2);
  assert.equal(await r.run(plan), 'done');
  assert.equal(count(r.camera, 0x25), 2);
});

test('演练从不写入', async () => {
  const r = await rig();
  await rehearse(r.session, await r.flash(true), never, quiet);
  await rehearse(r.session, await r.loader(), never, quiet);
  assert.equal(r.camera.writes, 0);
});

test('任何一道门没过都不会写', async () => {
  for (const [label, setup, ack] of [
    ['机型', { model: 'Z8' }, ACK],
    ['相机固件', { firmware: 'Ver.02.00.00' }, ACK],
    ['相机固件', { firmware: null }, ACK],
    ['相机空闲', { busy: true }, ACK],
    ['存储卡', { cardReady: false }, ACK],
    ['供电', {}, { ...ACK, power: false }],
    ['风险', {}, { ...ACK, risk: false }],
  ]) {
    const r = await rig(setup);
    const plan = await r.flash(false, ack);
    assert.deepEqual(plan.checks.filter((c) => !c.passed).map((c) => c.label), [label]);
    assert.equal(await r.run(plan), 'notWritten', label);
    assert.equal(r.camera.writes, 0, label);
  }
  const r = await rig({ firmware: null });
  assert.ok((await r.flash(false, { ...ACK, unknownFirmware: true })).ready, '救砖时可以在明确确认后继续');
  const wrong = { ...(await image('li', 4096)), problems: ['不是原厂'] };
  const s = await rig();
  assert.equal(await s.run(await s.plan({ kind: 'flash', images: [wrong] })), 'notWritten');
  assert.equal(s.camera.writes, 0);
});

test('授权不能挪给别的计划，也不能用两次', async () => {
  const r = await rig();
  const [one, two] = [await r.flash(false), await r.flash(true)];
  const broker = new Broker();
  const auth = broker.confirm(broker.issue(one.subject), one.subject);
  for (const plan of [two, one]) {
    const { outcome, record } = await execute(r.session, plan, auth, never, quiet);
    assert.deepEqual([outcome.state, record], ['notWritten', null]);
  }
  await assert.doesNotReject(execute(r.session, one, {}, never, quiet));
  assert.equal(r.camera.writes, 0);
});

test('确认之后的变化会中止写入', async () => {
  const r = await rig();
  const plan = await r.flash(false);
  r.camera.archive = 2;
  assert.equal(await r.run(plan), 'notWritten');
  const s = await rig({ checkCode: 4 });
  assert.equal(await s.run(await s.flash(false)), 'notWritten');
  assert.equal(r.camera.writes + s.camera.writes, 0);
});

test('失败会分类，绝不重试', async () => {
  for (const [job, want] of [
    [{ code: 4, phase: 3, touched: false }, 'notWritten'],
    [{ code: 4, phase: 7, touched: false }, 'interrupted'],
    [{ code: 4, phase: 3, touched: true }, 'interrupted'],
    [{ unplug: true }, 'unknown'],
  ]) {
    for (const kind of ['flash', 'loader']) {
      const r = await rig({ job });
      assert.equal(await r.run(await r[kind]()), want);
      assert.equal(r.camera.writes, 1);
    }
  }
});

test('还原需要存档', async () => {
  assert.equal((await (await rig()).revert()).ready, false);
  const r = await rig({ archive: 2 });
  assert.equal(await r.run(await r.revert()), 'done');
});

test('Loader：上传、检查，然后才安装', async () => {
  const r = await rig();
  const plan = await r.loader();
  assert.ok(plan.ready && plan.notes.some((n) => n.includes('没有核实')));
  assert.equal(await r.run(plan), 'done');
  assert.deepEqual(r.camera.seen.map(([op]) => op).filter((op) => op !== 2), [0x13, 0x14, 0x15]);
  assert.equal(textOf(r.camera.seen.find(([op]) => op === 0x15)[1]), 'm6ga-loader-local.zplugin');
});

test('Loader：已装旧版或存档不明时先还原', async () => {
  const r = await rig({ archive: 2, installed: 'm6ga-loader-v0.1.4.zplugin' });
  const failed = (await r.loader()).checks.filter((c) => !c.passed);
  assert.equal(failed.length, 1);
  assert.match(failed[0].detail, /v0\.1\.4/);
  for (const setup of [{ archive: 0 }, { storage: 1 }, { archive: 4 }, { checkCode: 4 }, { corruptUpload: true }]) {
    const s = await rig(setup);
    assert.equal(await s.run(await s.loader()), 'notWritten');
    assert.equal(s.camera.writes, 0);
  }
});

test('失联的任务按编号找回结果', async () => {
  const r = await rig({ job: { unplug: true } });
  const { outcome, record } = await r.execute(await r.loader());
  assert.equal(outcome.state, 'unknown');
  assert.equal(await r.reconnect(record), 'done');
  assert.equal(await r.reconnect(null), 'unknown');
  r.camera.last[1] = 4;
  assert.equal(await r.reconnect(record), 'interrupted');
  // 说成功却没有写过，不可信。
  r.camera.last[1] = 1;
  r.camera.job.touched = false;
  assert.equal(await r.reconnect(record), 'unknown');
  r.camera.busy = true;
  assert.equal(await r.reconnect(record), undefined);
});

test('旧任务的成功不能算到新任务头上', async () => {
  const r = await rig();
  assert.equal(await r.run(await r.loader()), 'done');
  Object.assign(r.camera, { archive: 2, refuseRevert: true });
  const plan = await r.revert();
  assert.equal(await r.run(plan), 'notWritten');
  r.camera.dropRevert = true;
  const { outcome, record } = await r.execute(plan);
  assert.equal(outcome.state, 'unknown');
  assert.equal(await r.reconnect(record), 'unknown');
});

test('Loader 发布：取最新稳定版并核对摘要', async () => {
  const [site, data] = [new Site(), await v6()];
  const name = 'M6GA_C201_Loader_v0.1.8.zplugin';
  await site.publish(loaders.REPO, [
    { tag: 'v0.1.5', at: '2026-01', name, data },
    { tag: 'v0.2.0-beta.1', prerelease: true, at: '2026-02', name, data },
    { tag: 'v0.1.6', at: '2026-03', name, data, mirrored: false },
  ]);
  const got = await loaders.load(site, false);
  assert.deepEqual([got.release.tag, got.newer.tag, got.test, got.source], ['v0.1.5', 'v0.1.6', 'v0.2.0-beta.1', 'github']);
  assert.equal(loaders.cardName(got.release), 'm6ga-loader-v0.1.5.zplugin');
  assert.equal((await loaders.load(site, true)).release.tag, 'v0.2.0-beta.1');
  site.live = false;
  const off = await loaders.load(site, false);
  assert.deepEqual([off.release.tag, off.newer, off.source], ['v0.1.5', null, 'site']);
  site.live = true;
  site.files.set(`${loaders.REPO}/v0.1.5/${name}`, await v6('Z8'));
  await assert.rejects(loaders.load(site, false), code('sha-mismatch'));
  site.github[loaders.REPO][0].assets[0].digest = null;
  await assert.rejects(loaders.load(site, false), code('no-digest'));
  for (const tag of ['../../x', 'v1?x=1', 'v1/../..', '', 'v1..2']) {
    await site.publish(loaders.REPO, [{ tag, name, data }]);
    assert.equal((await loaders.load(site, true)).release, null, tag);
  }
});

test('不是 Loader 的插件', async () => {
  const make = async (data) => loaders.make('x', await data);
  await assert.rejects(make(v6('Z6III', 0x20001, 2)), code('not-loader'));
  await assert.rejects(make(v7([[1, await v6()], [2, await v6('Z6III', 0x20001, 2)]])), code('not-loader'));
});
