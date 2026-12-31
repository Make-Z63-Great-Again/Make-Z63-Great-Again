// EG / LI 刷写、Loader 安装与还原（REVERT）的门禁和流程。
//
// 顺序固定，任何一步不通过就停下：
//
// 1. 离线检查镜像（firmware.js，摘要必须与用户提供的 C2.01 摘要一致）
//    或 Loader（loader.js，必须是只改 Z6III C2.01 EG 的插件）；
// 2. 读取相机：机型 Z6III、固件 C2.01、空闲、卡就绪；
// 3. 用户确认断电风险等事项，再开始写入（gate.js）；
// 4. 执行前重新读取相机，与确认时不同就作废；
// 5. 上传到卡，相机端 CHECK 通过；
// 6. 才发出写命令。失联后**绝不**自动重试，只读取相机记录的结果。

import { ROLES, flashable } from './firmware.js';
import { spend } from './gate.js';
import { cardName } from './loader.js';
import { MODEL } from './profile.js';
import { EG_NAME, LI_NAME, OP, resultText } from './sap1.js';
import { activity, mayHaveWritten } from './status.js';
import { M6Error, fail } from './util.js';

const hasArchive = (archive) => archive === 'present' || archive === 'degraded';

/** 某一时刻的相机。 */
export async function readCamera(session) {
  const summary = await session.summary();
  const info = await session.info();
  return {
    model: session.hello.model,
    build: session.hello.build,
    info,
    archive: summary.archive,
    /** 存档里记录的插件文件名，例如已安装的 Loader。 */
    installed: hasArchive(summary.archive) ? await session.installed() : null,
    activity: summary.activity,
  };
}

function targetOf(images) {
  const target = { eg: 'eg', li: 'li', 'eg,li': 'both' }[images.map((i) => i.role).join()];
  return target ?? fail('bad-plan', '请选择一个 EG、一个 LI，或两者各一个');
}

/**
 * 一次写入的计划。
 *
 * `action` 是 `{kind: 'flash', images}`、`{kind: 'loader', loader}` 或 `{kind: 'revert'}`；
 * `acknowledged` 是用户逐项勾选的 `{power, risk, unknownFirmware}`。
 */
export class Plan {
  constructor(action, camera, acknowledged) {
    Object.assign(this, { action, camera, acknowledged, checks: [], notes: [] });
    const check = (label, passed, detail) => this.checks.push({ label, passed: Boolean(passed), detail });
    const { archive, info, installed } = camera;
    if (action.kind === 'flash') {
      targetOf(action.images);
      for (const image of action.images) {
        const detail = image.problems.length
          ? image.problems.join('；')
          : `${image.verdict}，${image.payloadBytes} 字节`;
        check(`${ROLES[image.role]} 镜像`, flashable(image), detail);
      }
      if (action.images.some((i) => i.role === 'eg')) {
        this.notes.push('还原 EG 会一并去掉已安装的 Loader，需要时请重新安装');
      }
      if (archive !== 'empty') this.notes.push('相机里有插件存档，刷写成功后相机会清除这份记录');
    } else if (action.kind === 'loader') {
      const { loader } = action;
      check('Loader 文件', true, `${loader.tag ?? '本地文件'}，将改动 EG 的 ${loader.changedBytes} 字节`);
      // 相机只保存一份存档；已有存档时它会拒绝安装。
      check(
        '旧版 Loader',
        archive === 'empty',
        archive === 'empty'
          ? '相机里没有旧的存档'
          : archive === 'unknown'
            ? '相机还没有读完存档，请稍后重新检查'
            : hasArchive(archive) && installed
              ? `已安装 ${installed}，请先卸载再安装新版`
              : '相机里已有存档，请先卸载再安装',
      );
      check(
        '相机存储区',
        info.storageReady,
        info.storageReady ? '可以保存用于卸载的存档' : '相机的存储区还没有就绪，无法保存用于卸载的存档',
      );
      if (loader.source === 'local') this.notes.push(`这是本地文件，来源没有核实。SHA-256：${loader.sha256}`);
      else if (!loader.stable) this.notes.push('这是测试版 Loader');
    } else {
      const has = hasArchive(archive);
      check('卸载存档', has, has ? '相机里有可用于卸载的存档' : '相机里没有可用于卸载的存档');
    }
    check('机型', camera.model === MODEL, `相机报告 ${camera.model}`);
    if (info.isTarget === null) {
      check('相机固件', acknowledged.unknownFirmware, '读不到版本；只有确知机身是 C2.01 时才能继续');
    } else {
      check('相机固件', info.isTarget, info.firmware);
    }
    check('相机空闲', camera.activity === 'idle', '没有正在运行的任务');
    check('存储卡', info.cardReady, '相机能读写卡');
    check('供电', acknowledged.power, '电池充足，全程不断电、不拔线');
    check('风险', acknowledged.risk, '已知晓失败可能导致相机无法启动');
  }

  get ready() {
    return this.checks.every((c) => c.passed);
  }

  /** 确认所绑定的内容：动作、镜像、相机和勾选项。任何一项变化都要重新确认。 */
  get subject() {
    return JSON.stringify([this.action, this.camera, this.acknowledged], (key, value) =>
      key === 'data' ? undefined : value,
    );
  }

  requireReady() {
    const failed = this.checks.find((c) => !c.passed);
    if (failed) fail('gate', `${failed.label}未通过：${failed.detail}`);
  }
}

/**
 * 演练：上传文件并让相机检查，不写 Flash。
 * 会覆盖卡上的 `EGFLASH.BIN` / `LIFLASH.BIN` 或同名 Loader。
 */
export async function rehearse(session, plan, signal, progress) {
  plan.requireReady();
  await sameCamera(session, plan);
  if (plan.action.kind === 'flash') await stage(session, plan.action.images, signal, progress);
  else if (plan.action.kind === 'loader') await stageLoader(session, plan.action.loader, signal, progress);
  else fail('bad-plan', '卸载没有演练步骤');
}

/**
 * 执行写入。一次确认只能执行一次。返回 `{outcome, record}`。
 *
 * `outcome.state`：
 * - `done` 相机报告写入并回读校验完成；
 * - `notWritten` 确定没有改动 Flash；
 * - `interrupted` Flash 可能已被改动，相机需要恢复，不要关机；
 * - `unknown` 命令已发出但失联，不要关机，重新连接后读取结果。
 *
 * `record` 是写命令发出后这次任务的编号，供 `aftermath` 使用；即将发出写命令时也会先
 * 交给 `began`，网页中途关闭后还能凭它读取结果。
 */
export async function execute(session, plan, authorization, signal, progress, began = () => {}) {
  let job;
  let record;
  try {
    spend(authorization, plan.subject);
    plan.requireReady();
    await sameCamera(session, plan);
    const { kind, images, loader } = plan.action;
    if (kind === 'flash') job = { flash: await stage(session, images, signal, progress) };
    else if (kind === 'loader') job = { apply: await stageLoader(session, loader, signal, progress) };
    else job = { revert: true };
    if (signal?.aborted) fail('cancelled', '已取消');
    record = {
      op: { flash: OP.FLASH, loader: OP.PATCH_APPLY, revert: OP.REVERT }[kind],
      // 相机的每个任务依次递增，用来确认读到的记录属于这一次。
      before: (await session.summary()).job,
    };
  } catch (error) {
    if (!(error instanceof M6Error)) throw error;
    return { outcome: { state: 'notWritten', message: error.message }, record: null };
  }
  began(record);
  return { outcome: await write(session, job, record, signal, progress), record };
}

async function write(session, job, record, signal, progress) {
  let touched = false;
  let said = '';
  const { fin, sent, error } = await session.runJob(job, signal, ({ view, text }) => {
    if (view) {
      touched ||= view.touched;
      progress({ stage: 'write', ...view });
    }
    if (text) said += text;
  });
  if (error) return { state: sent ? 'unknown' : 'notWritten', message: error.message };
  if (fin.ok) return { state: 'done' };
  const last = said.split(/\r?\n/).filter((l) => l.startsWith('ERR')).pop() ?? '';
  const message = `${resultText(fin.code)}（${fin.detail}）${last}`;
  // 编号没有变：相机在开始任务之前就拒绝了，它的记录还是上一个任务的。
  if (fin.job === 0 || fin.job === record.before) return { state: 'notWritten', message };
  touched ||= said.includes('changed_possible=1') || mayHaveWritten(activity(fin.phase));
  let view;
  try {
    view = await session.flashView();
  } catch {
    return { state: touched ? 'interrupted' : 'unknown', message };
  }
  const clean = !touched && !view.touched && view.result !== 'recovery';
  return { state: clean ? 'notWritten' : 'interrupted', message };
}

/**
 * 失联后重新连接时，读取相机对 `record` 这次写入的记录。`null` 表示任务仍在运行。
 * 记录属于别的任务时只能回答未知。
 */
export async function aftermath(session, record) {
  const summary = await session.summary();
  if (summary.busy) return null;
  // 上传、检查等操作也会占用这份记录，它们成功不代表写入成功。
  const none = { state: 'unknown', message: '相机没有留下这次写入的记录（可能没有收到命令，或已经重启）' };
  // 编号跳过 0，见相机端 `whiteboard_begin`。
  const job = record && (record.before === 0xffffffff ? 1 : record.before + 1);
  if (!record || summary.job !== job || summary.operation !== record.op) return none;
  const { touched } = await session.flashView();
  const message = `相机记录的错误代码 ${summary.error}`;
  switch (summary.result) {
    // 刷写前的只读检查与刷写是同一个操作码，只有真正写过才算完成。
    case 'success':
      return touched ? { state: 'done' } : none;
    case 'recovery':
      return { state: 'interrupted', message };
    case 'failed':
    case 'cancelled':
      return { state: touched ? 'interrupted' : 'notWritten', message };
    default:
      return none;
  }
}

async function sameCamera(session, plan) {
  if (JSON.stringify(await readCamera(session)) !== JSON.stringify(plan.camera)) {
    fail('changed', '相机状态与确认时不同，请重新检查');
  }
}

/** 上传（卡上已有相同文件则跳过），再让相机检查。 */
async function stage(session, images, signal, progress) {
  const target = targetOf(images);
  const total = images.reduce((n, i) => n + i.fileBytes, 0);
  let sent = 0;
  for (const image of images) {
    progress({ stage: 'upload', done: sent, total });
    const name = image.role === 'eg' ? EG_NAME : LI_NAME;
    const there = await session.cardHash(name);
    if (there?.bytes !== image.fileBytes || there.crc32 !== image.crc32) {
      await session.upload(name, image.data, signal, (event) => {
        if (event.sent) progress({ stage: 'upload', done: sent + event.sent, total });
      });
    }
    sent += image.fileBytes;
  }
  progress({ stage: 'upload', done: total, total });
  progress({ stage: 'check' });
  const fin = await session.flashCheck(target);
  if (!fin.ok) fail('camera-refused', `相机检查没有通过（${resultText(fin.code)}），没有开始刷写`);
  return target;
}

/** 上传 Loader 并让相机核对 EG 里的原内容，返回卡上的文件名。 */
async function stageLoader(session, loader, signal, progress) {
  const [name, total] = [cardName(loader), loader.data.length];
  progress({ stage: 'upload', done: 0, total });
  await session.uploadPlugin(name, loader.data, signal, (event) => {
    if (event.sent) progress({ stage: 'upload', done: event.sent, total });
  });
  progress({ stage: 'check' });
  const { fin, said } = await session.pluginCheck(name);
  if (fin.ok) return name;
  const hint = said.includes('preimage') ? '：相机里的 EG 不是未改动的 C2.01，可能已经装过 Loader' : '';
  return fail('camera-refused', `相机检查没有通过（${resultText(fin.code)}）${said}${hint}。没有开始安装`);
}
