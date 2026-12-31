import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cardLogs, exportLogs } from '../../assets/js/installer/core/logs.js';
import { GROUPS, analyze, annotate, byLoader, html, parse, versionIn } from '../../assets/js/installer/core/report.js';
import { bytesOf, sha256hex } from '../../assets/js/installer/core/util.js';
import { extract } from '../../assets/js/installer/core/zip.js';
import { fakeCard } from './fake-card.mjs';
import { code } from './fakes.mjs';

const FILES = ['BOOTREC.TXT', 'BOOTDIAG.TXT', 'LOADTIME.TXT'];
const load = (dir) => FILES.map((f) => readFileSync(new URL(`logs/${dir}/${f}`, import.meta.url), 'utf8'));
// package、directory 与 static 是真机记录；switches 与 versions 由 Port 的日志代码写出，数值是设定的。
const [PACKAGE, DIRECTORY, SWITCHES, VERSIONS, STATIC] = ['package', 'directory', 'switches', 'versions', 'static'].map(load);
const [MOMENTS, CORE, STAGES, PREPARE, CARD, FONT] = GROUPS;
const go = (texts) => parse(FILES.map((f, i) => [f, texts[i]]), 1_798_272_000_000);
const ms = (r, group, key) => r.times.find((t) => t.group === group && t.key === key).ms;

test('从启动包启动', async () => {
  const r = await go(PACKAGE);
  assert.deepEqual([r.versions.port.text, r.boot, r.source, r.totalMs], ['v0.4.0-alpha.5', '冷启动', '启动包 BOOTPKG.BIN', 4272]);
  assert.deepEqual([ms(r, STAGES, 'load_ms'), ms(r, STAGES, 'pre_load_ms'), ms(r, STAGES, 'read_ms'), ms(r, FONT, 'read_ms')], [1117, 648, 1, 6]);
  assert.equal(r.plugins.length, 11);
  assert.ok([...r.plugins, ...r.checks].every((p) => p.tone === 'ok'));
  assert.deepEqual([r.plugins[5].stem, r.plugins[5].rows, r.checks.length], ['videocol', 9, 12]);
  assert.deepEqual([r.problems, r.other], [[], []]);
  assert.match(r.id, /^20261226-080000-[0-9a-f]{8}$/);
});

test('没有用启动包', async () => {
  const r = await go(DIRECTORY);
  assert.deepEqual([r.source, r.totalMs, r.plugins.length, r.problems], ['逐个读取插件文件', 1839, 5, []]);
  const pkg = r.checks.find((c) => c.label === '启动包');
  assert.equal(pkg.tone, 'warn');
  assert.match(pkg.text, /12\/empty/);
});

test('失败与不认识的字段都会列出', async () => {
  const swap = (text, ...list) => list.reduce((t, [a, b]) => (assert.ok(t.includes(a), a), t.replace(a, b)), text);
  const r = await go([
    swap(PACKAGE[0], ['#2 nrawtier load=0/ok', '#2 nrawtier load=7/bad'], ['#3 opengate load=0/ok worker=2', '#3 opengate load=0/ok worker=5'],
      ['#8 afoverly load=0/ok worker=2 rc=0/ok rows=1 menu=0/ok', '#8 afoverly load=0/ok worker=2 rc=0/ok rows=1 menu=4/full'], ['count=11', 'count=12']),
    swap(PACKAGE[1], ['font_rc=0/ok', 'font_rc=3/missing'], ['mask=31', 'mask=27']),
    swap(PACKAGE[2], ['accepted=11', 'accepted=10 warp_ms=9 odd=<b>']),
  ]);
  assert.deepEqual(r.plugins.filter((p) => p.tone === 'bad').map((p) => p.text), ['加载失败（7/bad）', '运行时崩溃', '菜单没有登记：菜单位置已满（4/full）']);
  for (const text of ['只接受了 10 个', '日志说有 12 个', '中文字体：失败（3/missing）', '没有就绪：照片菜单']) {
    assert.ok(r.problems.some((p) => p.includes(text)), text);
  }
  assert.equal(ms(r, STAGES, 'warp_ms'), 9);
  assert.ok(r.other.includes('odd=<b>'));
});

test('在相机里关掉的插件不算问题', async () => {
  for (const texts of [SWITCHES, VERSIONS]) {
    const r = await go(texts);
    assert.deepEqual(r.plugins.map((p) => p.tone), ['ok', 'ok', 'plain', 'ok', 'bad']);
    assert.deepEqual(r.problems, ['找到 5 个插件（其中 1 个已关闭），只接受了 3 个', 'fn3：加载失败：内存或名额不够（4/budget）']);
    assert.deepEqual(r.other, []);
    assert.ok(html(r).includes('插件（3 / 4 正常，1 个已关闭）'));
  }
});

test('细分计时与版本行', async () => {
  const r = await go(VERSIONS);
  assert.deepEqual([ms(r, PREPARE, 'pre_gate_ms'), ms(r, PREPARE, 'pre_slot1_ms'), ms(r, CARD, 'pkg_card_read_ms'), ms(r, CARD, 'nvm_dir_scan_ms')], [25, 20, 15, 9]);
  assert.ok(r.times.every((t) => t.label !== t.key && GROUPS.includes(t.group)));
  assert.deepEqual(r.plugins.map((p) => p.ms), [15, 5, 0, 0, 0]);
  assert.deepEqual([r.versions.loader.text, r.versions.core.text], ['v0.1.7', null]);
  assert.equal(r.versions.core.detail, 'Port 按 Core 1.0.0 编译，要求 Core 接口版本 3');
});

test('没有加载插件的启动会说明原因', async () => {
  const boot = (source) => {
    const head = `v0.4.0 warm cycle=2 loader_start_uptime_ms=9 source=${source}\r\n`;
    return go([`${head}count=0`, `${head}auto=0 master=1`, `${head}early=warm\r\nreport_after_loader_ms=5`]);
  };
  const off = await boot('disabled');
  assert.deepEqual([off.source, off.boot, off.problems, off.other], ['自动启动已关闭，没有加载插件', '休眠后唤醒，第 2 次循环', [], []]);
  assert.deepEqual([off.checks[0].label, off.checks[0].tone], ['自动启动', 'plain']);
  assert.deepEqual((await boot('aborted')).problems, ['启动中途停止，没有加载插件']);
  assert.deepEqual((await boot('not_started')).problems, ['没有开始加载插件']);
});

test('少见的行，以及不是同一次启动的日志', async () => {
  const r = await go(['count=67\n#1  load=0/ok worker=0 rows=0 menu=0/ok\n#2 a load=0/ok resident=5 rc=7/timeout rows=0 menu=0/ok\nomitted=65', '', 'early=unavailable']);
  assert.deepEqual([r.plugins[0].stem, r.plugins[0].text], ['#1', '没有启动']);
  assert.equal(r.plugins[1].text, '运行时崩溃；运行出错：等待超时（7/timeout）');
  assert.deepEqual([r.checks[0].label, r.problems.length], ['早期计时', 2]);
  assert.match((await go([PACKAGE[0], DIRECTORY[1], PACKAGE[2]])).problems[0], /不是同一次启动/);
  assert.deepEqual((await go(['', 'stage=9\napp_ready=1', 't_menu=12'])).other, ['stage=9', 'app_ready=1', 't_menu=12']);
  assert.equal(versionIn('M6GA-Loader-v0.1.7-dev-r7.zplugin'), 'v0.1.7-dev-r7');
  assert.equal(versionIn('m6ga-loader-v0.1.4.ZPLUGIN'), 'v0.1.4');
  assert.deepEqual([versionIn('我的.zplugin'), versionIn('dev2.zplugin')], [null, null]);
});

test('分析卡上的日志，版本注明来源', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/PORTS/': '' });
  await assert.rejects(analyze(card), code('no-logs'));
  FILES.forEach((f, i) => root.put(`FENESTRA/${f}`, PACKAGE[i].replace('phase=2', 'phase=</script>')));
  root.put('FENESTRA/BOOT.BIN', 'core').put('FENESTRA/late.wlm', new Uint8Array(64));
  root.put('FENESTRA/PORTS/P_236BBD.BIN', '\0Port: \0Port: v0.4.0-alpha.6\0Fenestra Version: 1.0.0\0');
  const first = await analyze(card);
  assert.equal(first.versions.loader.text, null);
  assert.match(first.versions.port.detail, /现在是 v0\.4\.0-alpha\.6/);
  assert.deepEqual([first.versions.port.sha256, first.versions.core.text], [null, 'Fenestra 1.0.0']);
  assert.equal(first.versions.core.sha256, await sha256hex(bytesOf('core')));
  assert.equal(first.plugins.at(-1).tone, 'warn');
  assert.equal(html(first).split('</script>').length, 2);
  const second = await analyze(card, { loader: { name: 'M6GA-Loader-v0.1.7.zplugin', ms: 0 } });
  assert.deepEqual([second.id, second.versions.loader.text], [first.id, 'v0.1.7']);

  FILES.forEach((f, i) => root.put(`FENESTRA/${f}`, VERSIONS[i]));
  const loaderOf = async (v) => (await analyze(card, { loader: { name: `M6GA-Loader-${v}.zplugin`, ms: 0 } })).versions.loader.detail;
  assert.match(await loaderOf('v0.1.7-dev-r7'), /相机里的文件是/);
  assert.match(await loaderOf('v0.1.70'), /相机里是/);
});

test('Port 0.5 的 Loader 与 Core 计时', async () => {
  const plain = await go(STATIC);
  assert.deepEqual([plain.totalMs, plain.plugins.length, plain.plugins.filter((p) => p.tone === 'ok').length], [1_489_658, 31, 11]);
  assert.deepEqual([plain.problems, plain.other, plain.times.filter((t) => t.label === t.key)], [[], [], []]);
  const more = (text) => go([STATIC[0], STATIC[1], `${STATIC[2].trimEnd()}\r\n${text}\r\n`]);
  const text = (r, label) => r.checks.find((c) => c.label === label)?.text;
  const start = 'boot_drive=A loader=v0.1.5 loader_crc32=48879';
  const old = await more(`${start}\r\ncore_port_timing=unavailable`);
  assert.equal(old.versions.loader.text, 'v0.1.5');
  assert.deepEqual(['启动用的存储卡', 'Loader 校验码', 'Core 分段计时'].map((l) => text(old, l)), ['A 盘', '0000BEEF（CRC-32）', '这一版 Core 没有提供']);
  const core = 'core_entry_uptime_ms=900 core_port_rc=0/ok core_port_read_ms=30 core_port_bytes=626592';
  const split = await more(`${start}\r\n${core} core_port_read_calls=20 port_crc32=1`);
  assert.deepEqual([ms(split, MOMENTS, 'core_entry_uptime_ms'), ms(split, CORE, 'core_port_read_ms'), text(split, '运行模式')], [900, 30, undefined]);
  const combined = await more(`${start}\r\n${core} core_port_read_calls=0`);
  assert.equal(text(combined, '运行模式'), '组合包（BOOT.BIN 内置 Port）');
  const none = await more('boot_drive=A loader=unknown loader_crc32=unavailable');
  assert.deepEqual([none.versions.loader.text, text(none, 'Loader 校验码'), none.other], [null, '没有读到', []]);
});

test('备注与按 Loader 统计', async () => {
  const r = annotate(await go(VERSIONS), `  同一张卡 <b> ${'长'.repeat(600)}`);
  assert.equal([...r.note].length, 500);
  assert.ok(html(r).includes('<p>备注：同一张卡 &lt;b&gt;'));
  assert.equal(annotate(r, ' ').note, '');
  const at = (loader, boot, totalMs) => ({ versions: { loader: { text: loader } }, boot, totalMs, times: [] });
  const rows = byLoader([at('v1', '冷启动', 10), at('v1', '冷启动，第 2 次循环', 21), at('v1', '休眠后唤醒', 5), at(null, '', null)]);
  assert.deepEqual(rows.map((g) => [g.loader, g.boot, g.count, g.total]), [['v1', '冷启动', 2, 16], ['v1', '休眠后唤醒', 1, 5], ['版本未知', '启动方式未知', 1, null]]);
});

test('查看与提取日志，卡只读', async () => {
  const { root, card } = fakeCard({ 'FENESTRA/BOOTREC.TXT': 'a\0b\r\n', 'FENESTRA/x.LOG': 'log', 'FENESTRA/._x.LOG': '', 'FENESTRA/nlogtbl.bin': 'n', 'FENESTRA/a.wlm': 'w' });
  root.disk.fault = () => assert.fail('不能写卡');
  assert.deepEqual((await cardLogs(card)).map((l) => [l.name, l.text]), [['BOOTREC.TXT', 'ab\n'], ['x.LOG', 'log']]);
  const { data, files, skipped } = await exportLogs(card, 'web');
  assert.deepEqual([files, skipped], [['BOOTREC.TXT', 'nlogtbl.bin', 'x.LOG'], []]);
  assert.equal((await extract(data, () => 9999)).found.size, 4);
  await assert.rejects(exportLogs(fakeCard({ 'FENESTRA/nlogtbl.bin': 'n' }).card, ''), code('no-logs'));
});
