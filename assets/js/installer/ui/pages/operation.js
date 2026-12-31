// 刷写任务的进度、流程与结果。

import { h } from '../dom.js';
import {
  aftermath, camera, cancel, cancellable, finish, flowOf, idle, job, jobMode, plan, port, ports, reached, replacing, unsettled, usePort,
} from '../flash.js';
import { bytes } from '../format.js';
import { Banner, Body, Btn, Fact, Mark, Note, Spinner } from '../parts.js';
import { signal } from '../signal.js';
import { cameraBusy } from '../store.js';

export const WORDS = {
  images: { title: '还原原厂固件', action: '还原', text: '用选好的原厂镜像覆盖相机固件' },
  loader: { title: '安装 Loader', action: '安装', text: '把下面这个 Loader 写进相机，相机靠它加载存储卡上的插件' },
  revert: { title: '卸载 Loader', action: '卸载', text: '用相机里的存档，把 Loader 改动过的地方恢复原样' },
  replace: { title: '更换 Loader', action: '更换', text: '先卸载机内旧的，再接着安装新的，中间不用操作' },
};

const ACTIVITY = {
  plan: '准备', consent: '等待相机确认', recheck: '复查', archive: '保存存档', target: '写入', verify: '校验', transfer: '传输',
  cleanup: '收尾', stopping: '正在停止', idle: '等待', unknown: '处理中',
};

/** 正在处理的文件叫什么。 */
const fileNoun = () => (jobMode() === 'loader' ? 'Loader ' : '镜像');

function endText(state) {
  if (state === 'done' && jobMode() === 'loader') {
    return 'Loader 写入完成，相机回读校验一致。关机，取出启动卡（或换上装有 FENESTRA 的卡），然后正常开机';
  }
  if (state === 'done' && jobMode() === 'revert') return 'Loader 已卸载，相机回读校验一致。现在可以关机';
  return {
    checked: `演练通过。${fileNoun()}已在卡上，相机检查无误，没有写入 Flash`,
    done: '写入完成，相机回读校验一致。现在可以关机',
    notWritten: '没有写入 Flash',
    interrupted: '写入中断，Flash 可能已被改动。不要关机，不要拔卡',
    unknown: '与相机失去联系，结果未知。不要关机，重新插好数据线后读取结果',
  }[state];
}
const good = (now) => ['done', 'checked'].includes(now.end?.state);

const legText = (name, leg) => leg && (leg.total ? `${name} ${Math.floor((leg.done / leg.total) * 100)}%` : `${name} ${leg.done}`);
function progressText({ progress: p }) {
  if (!p) return '正在连接相机';
  if (p.stage === 'upload') return `正在上传${fileNoun()}，${bytes(p.done)} / ${bytes(p.total)}`;
  if (p.stage === 'check') return `相机正在检查${fileNoun()}`;
  const legs = [legText('EG', p.eg), legText('LI', p.li)].filter(Boolean).join('，');
  return `相机正在处理：${ACTIVITY[p.activity] ?? p.activity}${legs ? `，${legs}` : ''}`;
}

export function JobBanner() {
  const now = job();
  if (!now) return null;
  const { end } = now;
  const text = () => {
    if (replacing() && end?.state === 'done') return '旧的 Loader 已卸载，正在准备安装新的。不要断电、拔线或开卡仓盖';
    if (!end) return `${progressText(now)}${now.writes ? '。不要断电、拔线或开卡仓盖' : ''}`;
    return [endText(end.state), end.message].filter(Boolean).join('。');
  };
  // 结果未知或写入中断时不能关掉提示，只能去读取结果。
  const [action, onAction] = cancellable()
    ? ['取消操作', cancel]
    : unsettled() ? [cameraBusy() ? null : '读取结果', () => void aftermath()] : [];
  return Banner({
    key: 'job', tone: !end || replacing() ? 'warn' : good(now) ? 'ok' : 'bad', text: text(), action, onAction,
    onDismiss: end && !unsettled() && !replacing() ? () => (now.writes ? finish() : job.set(null)) : undefined,
  });
}

/** 还没连上相机时的识别状态，固定占一行，紧跟在画面下面。 */
export function CameraSearch() {
  const found = ports();
  const [tone, text] = !found
    ? ['plain', '还没有连接相机。接好数据线后点「读取相机」，在弹出的窗口里选中它']
    : !found.length
      ? ['warn', '没有选中相机。确认背面指示灯在闪、数据线能传数据，再点一次「读取相机」']
      : found.length > 1 && !port()
        ? ['warn', '找到多台相机，请选择要用的那一台']
        : cameraBusy()
          ? ['plain', '找到相机，正在读取']
          : ['bad', '找到了相机，但没有读成。重新插拔数据线，或再点一次「读取相机」'];
  return h('div', { class: 'inset row', role: 'status' }, Mark(tone), Body(text),
    found?.length > 1 && found.map((one, i) =>
      Btn({ key: `port-${i}`, label: `相机 ${i + 1}`, kind: port() === one ? 'primary' : 'plain', disabled: !idle(), onPress: () => void usePort(one) })));
}

/** 展开了全部检查项。 */
const allChecks = signal(false);
/** 检查的结果。全部通过时只说一句，想看再展开；没有通过的直接列出来。 */
export function PlanChecks() {
  const made = plan();
  if (!made) return h('div', { class: 'inset row', key: 'checks' }, cameraBusy() && Spinner(), Note(cameraBusy() ? '正在检查相机和文件…' : '还没有检查'));
  return h('div', { class: 'inset stack', key: 'checks' },
    h('div', { class: 'row' }, Mark(made.ready ? 'ok' : 'bad'),
      Body(made.ready ? '相机和文件都检查过了，可以开始' : '有问题需要先处理，再点「重新检查」'), h('span', { class: 'gap' }),
      Btn({ label: allChecks() ? '收起' : '查看检查项', kind: 'link', 'aria-expanded': String(allChecks()), onPress: () => allChecks.set(!allChecks()) })),
    made.checks.filter((c) => allChecks() || !c.passed).map((c) => Fact(c.label, c.passed ? 'ok' : 'bad', Body(c.detail))),
    made.notes.map((n) => Note(n)));
}

// ── 流程：从上到下列出每一步，做完一步标记一步 ────────

/** 相邻两步至少隔这么久才标记，相机一口气做完几步时也看得清先后。 */
const BEAT = 280;
const shown = signal(0);
/** 相机做到了第几步。全部做完时等于步数。 */
function target() {
  const steps = flowOf(job().writes).length;
  return good(job()) ? steps : Math.min(reached(), steps - 1);
}
let timer = null;
/** 界面跟在后面，一次只推进一步。 */
export function tickFlow() {
  if (!job()) return;
  const to = target();
  if (shown() > to) return shown.set(to);
  if (shown() === to || timer) return;
  timer = setTimeout(() => {
    timer = null;
    if (job() && shown() < target()) shown.set(shown() + 1);
  }, BEAT);
}

const STATE = { done: '已完成', now: '正在进行', failed: '没有完成', unsure: '结果未知', wait: '等待' };
const MARKS = { done: 'ok', failed: 'bad', unsure: 'warn' };

/** 正在做的这一步做了多少：右边的文字，和进度条的比例。相机没有报告时都没有。 */
function amount(id, { progress: p }) {
  if (id === 'upload' && p?.stage === 'upload') {
    return { text: `${bytes(p.done)} / ${bytes(p.total)}`, part: p.total ? p.done / p.total : null };
  }
  if (id !== 'write' || p?.stage !== 'write') return null;
  const legs = [['EG', p.eg], ['LI', p.li]].filter(([, leg]) => leg?.total).map(([name, leg]) => [name, Math.min(1, leg.done / leg.total)]);
  if (!legs.length) return null;
  return {
    text: legs.map(([name, part]) => `${name} ${Math.floor(part * 100)}%`).join('，'),
    part: legs.reduce((sum, [, part]) => sum + part, 0) / legs.length,
  };
}

export function Flow() {
  const now = job();
  const stateOf = (index) => {
    if (index < shown()) return 'done';
    if (index > shown()) return 'wait';
    // 还在追赶的时候，停下来的不是这一步。
    if (!now.end || good(now) || shown() < target()) return 'now';
    return now.end.state === 'unknown' ? 'unsure' : 'failed';
  };
  return h('ol', { class: 'flow', key: 'flow', 'aria-label': '流程' }, flowOf(now.writes).map(({ id, label }, index) => {
    const state = stateOf(index);
    const much = state === 'now' && !now.end ? amount(id, now) : null;
    return h('li', { key: id, class: `flow-${state}`, 'aria-current': state === 'now' ? 'step' : null },
      h('span', { class: 'flow-dot', key: state }, state === 'now' ? Spinner() : MARKS[state] && Mark(MARKS[state])),
      h('div', {}, h('span', {}, label, h('span', { class: 'sr' }, `，${STATE[state]}`)), much && h('span', { class: 'flow-much' }, much.text),
        much?.part != null && h('i', { class: 'meter' }, h('i', { style: `width:${Math.round(much.part * 100)}%` }))));
  }));
}

/** 任务面板是否要占用页面：写入和演练的结果都在这里看。 */
export const cameraLine = () => {
  const c = camera();
  return [c.model, c.info.firmware ?? '没有报告固件版本', c.info.cardReady ? '存储卡正常' : '读不到存储卡'].join('，');
};
