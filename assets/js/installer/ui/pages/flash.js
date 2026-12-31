// 刷写向导：连上相机后选要做的事，下一屏自动检查，点一下就写。只有还原原厂固件要先选文件。

import { ROLES as LABELS } from '../../core/firmware.js';
import { h } from '../dom.js';
import { loader } from '../feeds.js';
import {
  CHECK, READ, ROLES, camera, chosen, execute, findCamera, finish, firmware, fit, flashMode, idle, included, invalidate, job, jobMode, knownFirmware,
  makePlan, obstacle, openImages, plan, preselect, rehearse, rehearsed, replacing, selected, setMode, unsettled, unsupported, usable,
} from '../flash.js';
import { bytes } from '../format.js';
import { Banner, Body, Btn, Check, Code, Fact, Glyph, Heading, Mark, Note, pickFiles } from '../parts.js';
import { signal } from '../signal.js';
import { cameraBusy, env, flashStep, openPlugins, page } from '../store.js';
import { Connect } from './connect.js';
import { LoaderChoice } from './loader.js';
import { Flow, PlanChecks, WORDS, cameraLine, tickFlow } from './operation.js';
import { CameraFacts } from './status.js';

// ── 原厂镜像 ──────────────────────────────────────────

const NAME = { eg: 'EG（NOR 主固件）', li: 'LI（NAND）' };

/** 镜像按文件名认，例如 EG_C201.bin。 */
export const roleOf = (name) => (/\.bin$/i.test(name) && /(?:^|[^a-z])(eg|li)(?:[^a-z]|$)/i.exec(name)?.[1].toLowerCase()) || null;

const chooseImage = async (role) => {
  const [file] = await pickFiles('.bin');
  if (file) await openImages({ [role]: file });
};

function Image(role) {
  const image = firmware()[role];
  const ready = image && !image.problems.length;
  return h('div', { class: 'inset stack', key: role },
    h('div', { class: 'row spread' },
      Check({
        label: NAME[role], checked: usable(role), disabled: !ready || !idle(),
        onChange: (on) => {
          included.set({ ...included(), [role]: on });
          invalidate();
        },
      }),
      Btn({ label: chosen()[role] ? '换一个文件…' : '选择文件…', disabled: !idle(), onPress: () => void chooseImage(role) })),
    image
      ? [
        Body(`${image.name}，${bytes(image.fileBytes)}${image.version ? `，${image.version}` : ''}`),
        Code(`SHA-256 ${image.payloadSha256}`),
        h('div', { class: 'row line' }, Mark(image.problems.length ? 'bad' : image.warnings.length ? 'warn' : 'ok'), Body(image.verdict)),
        [...image.problems, ...image.warnings].map((t) => Note(t)),
      ]
      : Note(`还没有选择 ${LABELS[role]} 镜像`));
}

const Images = () => h('div', { class: 'stack', key: 'images' },
  Note('也可以把 EG、LI 两个文件一起拖进网页。文件只在这台电脑上读取，不会上传'),
  ROLES.map(Image),
  Note('安装器不提供尼康固件，请准备自己合法持有的文件。是不是原厂 C2.01 由程序自动核对'));

// ── 第一步 ────────────────────────────────────────────

const MODES = [
  { id: 'loader', icon: 'install', label: '安装 Loader', hint: '把 M6GA 的 Loader 写进相机，相机靠它加载存储卡上的插件', tip: '第一次使用选这个。装好后再去「插件」页挑选插件' },
  { id: 'replace', icon: 'install', label: '更换 Loader', hint: '先卸载机内旧的，再接着安装新的，一次做完', tip: '升级，或换成自己的 .zplugin 时选这个' },
  { id: 'images', icon: 'factory', label: '还原原厂固件', hint: '用尼康原厂的 C2.01 镜像（EG / LI）覆盖相机固件', tip: '需要自备镜像文件。还原 EG 后，已安装的 Loader 也会去掉' },
  { id: 'revert', icon: 'uninstall', label: '卸载 Loader', hint: '用相机里的存档，把 Loader 改动过的地方恢复原样', tip: '不再使用插件时选这个。不需要准备文件' },
];

/** 安装和更换只会有一个用得上，不同时列出。 */
const choices = () => {
  const install = fit('loader', camera()?.archive);
  return MODES.filter((m) => m.id === install || m.id === 'images' || m.id === 'revert');
};

/** 机内装了什么，接下来能做什么。 */
function verdict(c) {
  if (unsupported()) return '这台相机的机型或固件不受支持，不能刷写';
  if (c.archive === 'empty') return '机内没有安装过 Loader，可以直接安装';
  if (c.archive === 'unknown') return '读不到机内的插件存档，存储区可能已损坏。先重新读取一次；仍然读不到，就还原原厂固件';
  if (c.archive === 'legacy' || c.archive === 'orphan') return '机内的存档不能用来卸载，只能还原原厂固件';
  return `${c.installed ? `机内已安装 ${c.installed}` : '机内已有插件存档'}。继续使用不需要再刷`;
}

function pick(mode) {
  // 上一次的结果已经看过了。
  if (job()?.writes) job.set(null);
  // 又点了同一件事时，做过的检查仍然有效。
  if (mode !== flashMode()) setMode(mode);
  enterStep(mode === 'images' ? 'file' : 'write');
}

const Choice = (item) => {
  const why = obstacle(item.id, camera().archive);
  return h('button', {
    key: item.id, type: 'button', class: 'choice', disabled: Boolean(why) || !idle(), 'aria-pressed': String(flashMode() === item.id), onClick: () => pick(item.id),
  }, Glyph(item.icon), h('span', {}, h('strong', {}, item.label), h('span', {}, item.hint), h('small', {}, why ?? item.tip)));
};

const Start = () => !camera() ? Connect() : h('div', { class: 'stack', key: 'start' },
  h('details', { class: 'more', onMount: (el) => { el.open = unsupported(); } }, h('summary', {}, '相机信息', h('small', {}, cameraLine())), CameraFacts(camera())),
  !unsupported() && h('div', { class: 'choices' }, choices().map(Choice)));

// ── 最后一步 ──────────────────────────────────────────

const installs = () => flashMode() === 'loader' || flashMode() === 'replace';
const ready = () => flashMode() === 'revert' || (installs() ? Boolean(selected()) : ROLES.some(usable));
const needsVersion = () => camera() && !camera().info.firmware;
/** 更换要连写两段，第二段会用到的条件在动手之前就要满足。 */
const unsafe = () => flashMode() === 'replace' && camera()?.info.storageReady === false;
const checkable = () =>
  Boolean(camera()) && ready() && (knownFirmware() || !needsVersion()) && !unsafe() && idle() && !job()?.writes;

/** 写入之前：要写的内容、检查结果和注意事项都在这一屏。 */
const Ready = () => h('div', { class: 'stack', key: 'ready' },
  installs() && LoaderChoice(),
  flashMode() === 'images' && ROLES.filter(usable).map((role) => Fact(LABELS[role], null, Code(firmware()[role].name))),
  needsVersion() && Check({
    label: '相机没有报告固件版本，我确认机身原本是 C2.01', checked: knownFirmware(), disabled: !idle(),
    onChange: (on) => {
      knownFirmware.set(on);
      invalidate();
    },
  }),
  unsafe() && Banner({ key: 'unsafe', tone: 'bad', text: '相机的存储区还没有就绪，卸载后可能装不上新的，所以现在不能更换。重启相机再试' }),
  ready() && PlanChecks(),
  Banner({
    key: 'risk', tone: 'warn',
    text: `电池要充足。点「${WORDS[flashMode()].action}」后立即开始，完成之前不要断电、拔线、开卡仓盖或关闭网页；写入失败可能使相机无法启动`,
  }));

function Write() {
  // 演练的结果只对那一次检查有效。
  const now = job();
  const show = now && (now.writes || now.running || (plan() && rehearsed() === plan()));
  return [!now?.writes && !now?.running && Ready(), show && Flow()];
}

/** 上次没有查成的内容。同样的内容由用户决定何时再查。 */
let unchecked = '';
let sources = [];
/** 每次重画之后：选好默认的 Loader，内容一有变化就自动检查。 */
export function tick() {
  tickFlow();
  preselect();
  if (plan() || currentStep() !== 'write' || !checkable()) return;
  const now = [flashMode(), selected(), firmware().eg, firmware().li, included(), knownFirmware(), camera()];
  if (unchecked && now.every((x, i) => x === sources[i])) return;
  [unchecked, sources] = ['yes', now];
  queueMicrotask(async () => {
    if (await makePlan(flashMode(), true)) unchecked = '';
  });
}

/** 「继续」「重新检查」和写入按钮在同一个位置：写入按钮刚出现时先不能点，免得双击直接开始写。 */
const settled = signal(true);
function guard() {
  settled.set(false);
  setTimeout(() => settled.set(true), 800);
}
function enterStep(id) {
  if (id === 'write') guard();
  flashStep.set(id);
}

function writeStep() {
  const now = job();
  const running = Boolean(now?.running || replacing());
  const words = WORDS[flashMode()];
  const base = { id: 'write', view: Write, locked: running };
  if (now?.writes) {
    const stage = replacing();
    const loaded = jobMode() === 'loader' && now.end?.state === 'done' && !running;
    const done = { label: '完成', disabled: running || unsettled(), onPress: finish };
    const [title, text] = running
      ? [stage ? `更换 Loader：${stage === 1 ? '正在卸载旧的' : '正在安装新的'}` : '请等待，不要动相机', '完成之前不要断电、拔线、开卡仓盖或关闭网页']
      : unsettled()
        ? ['还没有结束', '先按下方的提示读取结果']
        : loaded ? ['Loader 装好了', '接下来把插件装到存储卡上'] : ['已结束', '点「完成」回到第一步'];
    return {
      ...base, title, text, other: loaded ? done : null,
      next: !loaded ? done : {
        label: '去装插件',
        onPress: () => {
          finish();
          openPlugins('market');
        },
      },
    };
  }
  const head = {
    title: now?.running ? '正在演练' : words.title,
    text: now?.running
      ? '只上传和检查，不写 Flash。完成之前不要断电、拔线或开卡仓盖'
      : installs() && !selected() ? '选好 Loader 后就可以开始' : words.text,
  };
  // 检查没有通过，或没有查成：主要按钮换成重新检查。
  if (!plan()?.ready && checkable()) {
    return { ...base, ...head, next: { label: '重新检查', onPress: () => {
      settled.set(false);
      void makePlan(flashMode()).then(guard);
    } } };
  }
  return {
    ...base, ...head,
    next: { kind: 'danger', label: words.action, disabled: !plan()?.ready || !idle() || !settled(), busy: cameraBusy() === CHECK, onPress: () => void execute() },
    // 卸载和更换没有可以演练的内容。
    other: ['loader', 'images'].includes(flashMode()) ? { label: '先演练', disabled: !plan()?.ready || !idle(), onPress: () => void rehearse() } : null,
  };
}

function steps() {
  const c = camera();
  const read = { disabled: !env.support.serial || !idle(), busy: cameraBusy() === READ, onPress: () => void findCamera() };
  return [
    {
      id: 'start', view: Start,
      title: !c ? '先连接相机' : unsupported() ? '这台相机不能刷写' : '要对相机做什么？',
      text: c ? verdict(c) : '按下面四步让相机进入 SAPP 并连上电脑',
      next: !c ? { label: READ, ...read } : null,
      other: c ? { label: '重新读取', ...read } : null,
    },
    flashMode() === 'images' && {
      id: 'file', view: Images, title: '选择原厂镜像', text: '勾选要还原的镜像，可以只选一个', next: { label: '继续', disabled: !ready() || !idle(), onPress: () => enterStep('write') },
    },
    writeStep(),
  ].filter(Boolean);
}

function currentStep() {
  const at = flashStep();
  if (job()?.running || replacing() || unsettled() || (at === 'write' && job())) return 'write';
  // 相机没有连上，后面的步骤都不能用；连上后回到原来那一步。
  if (!camera() || unsupported()) return 'start';
  return at === 'file' && flashMode() !== 'images' ? 'write' : at;
}

function where() {
  const all = steps();
  const at = Math.max(0, all.findIndex((s) => s.id === currentStep()));
  return { all, at, step: all[at] };
}

export function view() {
  loader.want();
  const { all, at, step } = where();
  return [
    h('p', { class: 'step-count', key: 'count' }, `第 ${at + 1} 步，共 ${all.length} 步`),
    h('div', { class: 'stack', key: step.id }, Heading(step.title, step.text), step.view()),
  ];
}

/** 固定在底部的一排按钮。 */
export function bar() {
  if (page() !== 'flash') return null;
  const { all, at, step } = where();
  return h('div', { class: 'wizard-bar row', key: 'bar' },
    at > 0 && Btn({ key: 'back', label: '返回', disabled: step.locked, onPress: () => enterStep(all[at - 1].id) }),
    h('span', { class: 'gap' }),
    step.other && Btn({ key: 'other', ...step.other }),
    step.next && Btn({ key: 'next', kind: 'primary', ...step.next }));
}
