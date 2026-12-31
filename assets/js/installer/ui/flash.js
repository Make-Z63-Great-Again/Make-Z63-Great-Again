// 刷写与还原共用的状态和流程，对应桌面版的 flash.ts。写入中的任务不属于某个页面，
// 切换页面后继续显示。

import * as firmwares from '../core/firmware.js';
import * as flashing from '../core/flash.js';
import { Broker } from '../core/gate.js';
import { MODEL } from '../core/profile.js';
import * as loaders from '../core/loader.js';
import { Session } from '../core/session.js';
import { M6Error, fail, sleep } from '../core/util.js';
import { loader } from './feeds.js';
import { signal } from './signal.js';
import { actCamera, cameraBusy, env, flashStep, keep, logged, notice, openFlash, reason, recall, record, say } from './store.js';

export const ROLES = ['eg', 'li'];
/** 用户选的镜像文件 `{eg, li}`、检查结果，以及要不要写。 */
export const chosen = signal({});
export const firmware = signal({});
export const included = signal({ eg: false, li: false });

/**
 * 这次要做什么：`images` 还原原厂镜像、`loader` 安装、`revert` 卸载，
 * `replace` 先卸载机内的再接着安装新的。
 */
export const flashMode = signal('loader');
/** 要写进相机的那一个 Loader。 */
export const selected = signal(null);
/** 当前任务在做什么，只用于措辞。 */
export const jobMode = signal(null);

/** 找到的端口；没有找过时为空。 */
export const ports = signal(null);
export const port = signal(null);
export const camera = signal(null);
/** 相机没有报告固件版本时，用户确认过机身是 C2.01。 */
export const knownFirmware = signal(false);

/** 做好的检查（`core/flash.js` 的 `Plan`，另带 `mode`）。 */
export const plan = signal(null);
/** `{writes, running, progress, end}`。 */
export const job = signal(null);
/** 更换做到了第几段：1 卸载旧的，2 安装新的。两段之间不能关机，也不算结束。 */
export const replacing = signal(null);
/** 演练用的那次检查。检查换了，之前的演练就不再说明什么。 */
export const rehearsed = signal(null);

/** 等待相机存档更新的间隔，测试里会缩短。 */
export const PACE = { settle: 1000 };

const AFTERMATH = '读取结果';
const writing = () => job()?.running && job().writes;
/** 没有别的操作，也没有正在进行的任务。 */
export const idle = () => !cameraBusy() && !job()?.running && !replacing();
/** 相机报告了固件，而且不是能刷写的那一版。没有报告时由用户在最后一步核对。 */
export const unsupported = () => {
  const c = camera();
  return Boolean(c) && (c.model !== MODEL || (Boolean(c.info.firmware) && c.info.isTarget === false));
};
/** 写入中断或与相机失联：还不能当作已经结束。 */
export const unsettled = () => ['unknown', 'interrupted'].includes(job()?.end?.state);
/** 相机正在写或两段之间，这时不能关网页。 */
export const committed = () => Boolean(writing() || replacing());
/** 已经交给相机去写或演练，要写的内容不能再换。自动读取和检查不算。 */
export const held = () => Boolean(job()?.running || replacing() || cameraBusy() === AFTERMATH);
/** 正在打开几个本地的 Loader 文件。只读文件，不占用相机。 */
export const opening = signal(0);

// ── 流程 ──────────────────────────────────────────────

/** 当前任务从头到尾的步骤，与相机实际执行的顺序一致。镜像是写一块、校验一块，所以合成一步。 */
export function flowOf(writes) {
  const mode = jobMode();
  const steps = (...list) => list.map(([id, label]) => ({ id, label }));
  const connect = ['connect', '连接相机，核对机内状态'];
  const what = mode === 'loader' ? ' Loader' : '镜像';
  const send = [
    connect,
    ['upload', `把${what}${mode === 'loader' ? ' ' : ''}上传到相机的存储卡`],
    ['check', `相机检查${what}`],
  ];
  if (!writes) return steps(...send);
  if (mode === 'images') return steps(...send, ['write', '写入镜像，逐块校验'], ['cleanup', '清理机内的旧存档']);
  if (mode === 'revert') {
    return steps(connect, ['check', '检查机内的存档'], ['write', '恢复原来的内容'], ['verify', '回读校验'], ['cleanup', '清理存档']);
  }
  return steps(...send, ['backup', '备份机内原来的内容'], ['write', '写入 Loader'], ['verify', '回读校验']);
}

/** 进度属于哪一步。说不清的阶段返回空，停在原来那一步。 */
function flowAt(progress) {
  if (!progress) return 'connect';
  if (progress.stage !== 'write') return progress.stage;
  const mode = jobMode();
  return {
    plan: 'check',
    consent: 'check',
    recheck: 'check',
    // 卸载在这里只是登记，还没有开始写。
    archive: mode === 'loader' ? 'backup' : 'check',
    target: 'write',
    verify: mode === 'images' ? 'write' : 'verify',
    // 安装会留着存档，这里只是收尾。
    cleanup: mode === 'loader' ? 'verify' : 'cleanup',
  }[progress.activity] ?? null;
}

/** 当前任务做到了第几步，只进不退。 */
export const reached = signal(0);
function advance() {
  const at = flowAt(job().progress);
  reached.set(Math.max(reached(), flowOf(job().writes).findIndex((s) => s.id === at)));
}

// ── 选择 ──────────────────────────────────────────────

/** 输入有任何变化，之前的检查不再有效。 */
export const invalidate = () => plan.set(null);

/** 从别的页面点「去卸载」过来：读到相机后突出卸载，而不是更换。 */
let wish = null;

export function setMode(mode) {
  if (mode !== wish) wish = null;
  flashMode.set(mode);
  invalidate();
}
export function select(it) {
  selected.set(it);
  invalidate();
}
loader.onReload = () => {
  if (selected()?.source === 'github') select(null);
};
/** 没有选过时，用官方最新的稳定版。 */
export function preselect() {
  const latest = loader.listing()?.release;
  if (latest && !loader.loading() && !selected()) select(latest);
}

/** 检查一个镜像。大小不对的先拒绝，免得读上很久。 */
async function checkImage(role) {
  const file = chosen()[role];
  if (!file) return null;
  firmwares.checkSize(role, file.size);
  const data = new Uint8Array(await file.arrayBuffer());
  return firmwares.check(role, file.name, data);
}
export const loadFirmware = () =>
  actCamera('检查镜像', async () => {
    invalidate();
    const found = {};
    const wrong = [];
    for (const role of ROLES) {
      try {
        found[role] = await checkImage(role);
      } catch (error) {
        found[role] = null;
        wrong.push(reason(error));
      }
    }
    firmware.set(found);
    if (wrong.length) fail('bad-image', wrong.join('；'));
  });
/** 选用这些镜像；能刷写的自动勾上。 */
export function openImages(files) {
  chosen.set({ ...chosen(), ...files });
  included.set({ ...included(), ...Object.fromEntries(Object.keys(files).map((role) => [role, true])) });
  return loadFirmware();
}
export const usable = (role) => included()[role] && firmware()[role] && firmwares.flashable(firmware()[role]);

/** 机内有存档就更换；没有就安装；存档损坏或读不到时，两样都做不了，只能还原原厂固件。 */
const removable = (archive) => archive === 'present' || archive === 'degraded';
export const suggested = (archive) => (removable(archive) ? 'replace' : archive === 'empty' ? 'loader' : 'images');

/** 按机内的情况，这件事现在做不了的原因。 */
export function obstacle(mode, archive) {
  if (!archive || mode === 'images') return null;
  if (mode === 'loader' && removable(archive)) return '机内已经装过，请用「更换 Loader」';
  if (mode !== 'loader' && archive === 'empty') return '机内没有安装 Loader';
  if (archive === 'empty' || removable(archive)) return null;
  return archive === 'unknown'
    ? '读不到机内的存档，存储区可能已损坏，只能还原原厂固件。也可以重新读取一次'
    : '机内的存档已损坏或版本太旧，不能安装或卸载，只能还原原厂固件';
}
/** 装 Loader 时机内已有一个，就是更换；反过来也一样。 */
export function fit(mode, archive) {
  if (mode !== 'loader' && mode !== 'replace') return mode;
  return removable(archive) ? 'replace' : 'loader';
}
export function openUninstall() {
  wish = 'revert';
  if (camera() && !obstacle('revert', camera().archive)) setMode('revert');
  openFlash('start');
}

// ── 相机 ──────────────────────────────────────────────

/** 打开端口、建立会话，做完一定关上。 */
async function withSession(work) {
  const link = await env.serial.open(port() ?? fail('no-camera', '没有连接相机'));
  try {
    return await work(await Session.connect(link));
  } finally {
    await link.close();
  }
}

const loaderName = (name) => keep('loader', { name, ms: Date.now() });
/** 最近一次读到的机内 Loader，分析日志时用。 */
export const lastLoader = () => recall('loader');

async function fetchCamera() {
  const found = await logged('读取相机', () => withSession(flashing.readCamera), (c) =>
    [c.model, c.info.firmware ?? '没有报告固件', `存档 ${c.archive}`, c.installed].filter(Boolean).join('，'));
  if (found.installed) loaderName(found.installed);
  else if (found.archive === 'empty') loaderName(null);
  return found;
}

/** 每次读到相机都按机内的情况预选要做的事，用户之后仍可改选。 */
async function readCamera() {
  invalidate();
  camera.set(null);
  const found = await fetchCamera();
  // 已经选了要做什么的（例如先拖入了文件，或中途重新插线），接着做。
  const mode = fit(flashMode(), found.archive);
  if (flashStep() === 'start' || obstacle(mode, found.archive)) {
    setMode(wish && !obstacle(wish, found.archive) ? wish : suggested(found.archive));
    flashStep.set('start');
  } else setMode(mode);
  camera.set(found);
}

/** 找到相机的端口；还没有得到许可时弹出浏览器的设备列表。只能在点击之后调用。 */
async function locate() {
  let found = await env.serial.ports();
  if (!found.length) {
    const asked = await env.serial.ask();
    if (asked) found = [asked];
  }
  ports.set(found);
  if (!found.includes(port())) port.set(found.length === 1 ? found[0] : null);
}

export const READ = '读取相机';
export const findCamera = () =>
  actCamera(READ, async () => {
    invalidate();
    camera.set(null);
    failed = null;
    await locate();
    if (port()) await readCamera();
  });
export const usePort = (which, quiet = false) =>
  actCamera(READ, async () => {
    port.set(which);
    await readCamera();
  }, quiet);

/** 自动读取过、但没有读成的端口。拔掉重插之前不再自动重试。 */
let failed = null;

/** 看看相机还在不在；刚接上的直接读取。找不到时不打扰用户。 */
export async function probe() {
  const free = () => !cameraBusy() && !job();
  if (!free()) return;
  const found = await env.serial.ports().catch(() => null);
  if (!found || !free()) return;
  if (failed && !found.includes(failed)) failed = null;
  if (camera()) {
    if (found.includes(port())) return;
    invalidate();
    camera.set(null);
    ports.set(null);
    port.set(null);
  }
  if (found.length > 1) ports.set(found);
  // 刚拔掉：回到等待，不再说没有读成。
  if (!found.length && ports()?.length) ports.set(null);
  if (found.length !== 1 || found[0] === failed) return;
  ports.set(found);
  if (!(await usePort(found[0], true))) failed = found[0];
}

/** 任务结束后回到开头。机内已经变了，相机要重新读取。 */
export function finish() {
  wish = null;
  job.set(null);
  keep('pending', null);
  invalidate();
  camera.set(null);
  ports.set(null);
  flashStep.set('start');
}

// ── 检查与写入 ────────────────────────────────────────

const actionOf = (mode) => {
  if (mode === 'loader') return { kind: 'loader', loader: selected() ?? fail('no-loader', '请先选择 Loader') };
  // 更换的第一段就是卸载。
  if (mode !== 'images') return { kind: 'revert' };
  return { kind: 'flash', images: ROLES.filter(usable).map((role) => firmware()[role]) };
};

export const CHECK = '刷写前检查';
/** `stale`：等结果时换了要写的内容，这次检查就作废。 */
async function check(mode, stale = () => false) {
  const action = actionOf(mode);
  const made = await logged(CHECK, async () =>
    // 供电和风险写在「安装」按钮旁边，点了就是同意。
    new flashing.Plan(action, await withSession(flashing.readCamera), {
      power: true, risk: true, unknownFirmware: knownFirmware(),
    }), (p) => (p.ready ? '全部通过' : p.checks.filter((c) => !c.passed).map((c) => `${c.label}：${c.detail}`).join('；')));
  made.mode = mode;
  if (!stale()) plan.set(made);
}
export const makePlan = (mode, quiet = false) =>
  actCamera(CHECK, async () => {
    invalidate();
    const it = selected();
    await check(mode, () => flashMode() !== mode || selected() !== it);
  }, quiet);

let control = null;
/** 上一次发出的写命令，供 `aftermath` 使用。 */
let last = null;

function begin(writes, mode) {
  control = new AbortController();
  jobMode.set(mode);
  reached.set(0);
  job.set({ writes, running: true, progress: null, end: null });
}
const onProgress = (progress) => {
  job.set({ ...job(), progress });
  advance();
};
function end(outcome) {
  job.set({ ...job(), running: false, end: outcome });
}
const STATE = { checked: '演练通过', done: '完成', notWritten: '没有写入', interrupted: '写入中断', unknown: '结果未知' };
const describe = ({ state, message }) => [STATE[state], message].filter(Boolean).join('：');

export async function rehearse() {
  const made = plan();
  begin(false, made.mode);
  rehearsed.set(made);
  try {
    await logged('演练', () => withSession((s) => flashing.rehearse(s, made, control.signal, onProgress)));
    end({ state: 'checked' });
  } catch (error) {
    end({ state: 'notWritten', message: reason(error) });
  }
}

/** 按 `made` 这次检查写入，返回结果。检查只能用一次。 */
async function fire(made, mode) {
  const broker = new Broker();
  const authorization = broker.confirm(broker.issue(made.subject), made.subject);
  const { loader: it } = made.action;
  begin(true, mode);
  invalidate();
  last = null;
  let outcome;
  try {
    ({ outcome } = await env.lock('camera', () => withSession((s) =>
      flashing.execute(s, made, authorization, control.signal, onProgress, (sent) => {
        last = { record: sent, mode, loader: it && loaders.cardName(it) };
        // 网页中途关掉或刷新，回来还能读取结果。
        keep('pending', last);
      }))));
  } catch (error) {
    if (!(error instanceof M6Error)) console.error(error);
    outcome = { state: last ? 'unknown' : 'notWritten', message: reason(error) };
  }
  settle(outcome);
  record(outcome.state === 'done' ? 'info' : 'error', { images: '刷写镜像', loader: '安装 Loader', revert: '卸载 Loader' }[mode], describe(outcome));
  end(outcome);
  return outcome;
}

/** 结果明确以后收尾。 */
function settle({ state }) {
  if (state === 'done' && last) {
    if (last.mode === 'loader') loaderName(last.loader);
    if (last.mode === 'revert') loaderName(null);
  }
  if (state === 'done' || state === 'notWritten') keep('pending', null);
}

export async function execute() {
  const made = plan();
  if (!made?.ready || !idle()) return;
  notice.set(null);
  const { mode } = made;
  if (mode !== 'replace') return void (await fire(made, mode));
  replacing.set(1);
  const { state } = await fire(made, 'revert');
  if (state === 'done') await installNext();
  else replacing.set(null);
}

/** 更换的第二段。旧的确实卸载干净、检查也全部通过才写；否则停下来，由用户点「安装」继续。 */
async function installNext() {
  replacing.set(2);
  let made;
  const ok = await actCamera('安装新的 Loader', async () => {
    let now = null;
    // 相机刚写完时，存档和状态可能还没有更新。
    for (let i = 0; i < 6 && !(now?.archive === 'empty' && now.activity === 'idle'); i += 1) {
      if (i) await sleep(PACE.settle);
      now = await fetchCamera();
    }
    camera.set(now);
    if (now.archive !== 'empty') fail('changed', '相机仍然报告有旧的存档');
    await check('loader');
    made = plan();
    made.requireReady();
  });
  if (ok) {
    await fire(made, 'loader');
    return replacing.set(null);
  }
  const why = notice()?.text ?? '';
  replacing.set(null);
  job.set(null);
  camera.set(null);
  setMode('loader');
  flashStep.set('write');
  return say('warn', `旧的 Loader 已经卸载，新的还没有装：${why}。相机重新连上后，点「安装」继续`);
}

/** 写命令发出之后不能取消：中途停下比写完更危险。 */
export const cancellable = () => job()?.running && job().progress?.stage !== 'write' && !control?.signal.aborted;
export function cancel() {
  if (!cancellable()) return;
  record('info', '取消任务', '');
  control.abort();
}

/** 网页在写入期间关闭过：回来时接着处理那一次。 */
export function restorePending() {
  last = recall('pending');
  if (!last || job()) return;
  jobMode.set(last.mode);
  reached.set(0);
  job.set({ writes: true, running: false, progress: null, end: { state: 'unknown', message: '网页在写入期间关闭或刷新过' } });
  openFlash('write');
}

/** 失联之后重新连接，读取相机自己的记录，绝不自动重试写入。 */
export const aftermath = () =>
  actCamera(AFTERMATH, async () => {
    await locate();
    if (!port()) fail('no-camera', '没有找到相机。不要关机，重新插好数据线后再试');
    const outcome = await logged('读取刷写结果', () => withSession((s) => flashing.aftermath(s, last?.record)), (o) => (o ? describe(o) : '相机仍在写入'));
    if (!outcome) return say('warn', '相机仍在写入。不要关机，稍后再读取结果');
    settle(outcome);
    return job.set({ writes: true, running: false, progress: null, end: outcome });
  });
