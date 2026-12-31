// 制卡：选好卡，点一下就写入启动文件、Core 与 Port。之后的开机和接线在刷写页的第一步。

import { BOOT_SLOT } from '../../core/profile.js';
import * as runtimes from '../../core/runtime.js';
import { MAKE, UPDATE, cardReady, changeCard, installedText, makeCard, newerRuntime, ops, runtimeAge, updateRuntime } from '../card.js';
import { h } from '../dom.js';
import { runtime } from '../feeds.js';
import { camera } from '../flash.js';
import { bytes, changeText } from '../format.js';
import { Banner, Body, Btn, ChooseCard, Code, Empty, Fact, FileBtn, Heading, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { act, busy, card, env, openFlash, say, status } from '../store.js';
import { ReleaseSection } from './releases.js';

const VERDICT = {
  fixed: ['ok', '修复版 0.2.1'],
  original: ['bad', '未修复的原版，部分 C2.01 插件会报「插件存储区不可用」'],
  unknown: ['warn', '未知文件'],
};
const PARTS = [['core', 'Core'], ['port', 'Port']];

/** 展开了 Core 与 Port 的版本和本地文件。 */
export const runtimeOpen = signal(false);
const local = signal(null);

/** 用本地的发布包、BOOT.BIN 或 Port。 */
export const openRuntime = (file) =>
  act('检查文件', async () => {
    local.set(null);
    local.set(await runtimes.open(file.name, new Uint8Array(await file.arrayBuffer())));
  });
export async function dropRuntime(file) {
  runtimeOpen.set(true);
  if (await openRuntime(file)) say('ok', `${file.name} 可以使用，在「本地文件」里点「安装到卡」`);
}

/** GitHub 上的版本，与卡上的比较。 */
function officialText() {
  if (runtime.loading()) return '正在查询 GitHub 上的版本…';
  if (runtime.failure()) return '没能查询 GitHub 上的版本';
  const found = runtime.listing()?.release;
  if (!found) return '';
  const name = `${found.tag}${found.stable ? '' : '（测试版）'}`;
  const on = status().fenestra;
  if (!on.core || !on.port || on.problem) return `GitHub 上是 ${name}，制卡时会装上`;
  const age = runtimeAge();
  if (age === 0) return '与 GitHub 上的版本相同';
  return age !== null && age < 0 ? `GitHub 上有新版 ${name}` : `GitHub 上是 ${name}`;
}

function Contents({ boot, fenestra: { core, port, problem } }) {
  const newer = newerRuntime();
  return [
    boot.files.map(({ name, verdict }) => Fact(name, VERDICT[verdict][0], Body(VERDICT[verdict][1]))),
    !boot.files.length && Fact('启动文件', 'plain', Body('还没有')),
    Fact('Core 与 Port', problem ? 'bad' : core && port ? 'ok' : 'plain', Body(installedText()), officialText() && Note(officialText()),
      newer && Btn({ label: `更新到 ${newer.tag}`, disabled: busy(), busy: busy() === UPDATE, onPress: () => void updateRuntime() })),
  ];
}

const short = ({ sha256 }) => `SHA-256 ${sha256.slice(0, 12)}`;
/** 单独的 Core 文件里没有版本号，与 GitHub 上的一致时才知道。 */
function versionText(part) {
  const found = runtime.listing()?.release;
  return part.version ?? [found?.core, found?.port].find((p) => p?.sha256 === part.sha256)?.version ?? '文件里没有版本号';
}
const Bundled = () => Fact('形态', 'ok', Body('组合包（Core 内置 Port）'));

/** 只含一个部分的本地文件。 */
function partial(pack) {
  if (pack.bundled || (pack.core && pack.port)) return null;
  const [has, other] = pack.core ? ['Core', 'Port'] : ['Port', 'Core'];
  return `这个文件只含 ${has}。卡上的 ${other} 保持不变，两者版本必须匹配。`;
}

const INSTALL = '安装 Core 与 Port';
function installPack(pack, parts) {
  const onCard = (key) => status().fenestra[key]?.sha256;
  // 原来就有的才能靠备份换回去。
  const had = parts.every(([key]) => onCard(key));
  return changeCard(INSTALL, async (now) => {
    const change = await ops.installRuntime(now, pack);
    const done = `已安装 ${parts.map(([, name]) => name).join(' 与 ')}`;
    const id = change.receipt.backup;
    return {
      text: change.packaged ? changeText(done, change) : [done, change.warning].filter(Boolean).join('。'),
      undo: had && id ? [(c) => ops.restore(c, id)] : [],
    };
  });
}

function Package(pack) {
  const parts = PARTS.filter(([key]) => pack[key]);
  const latest = Boolean(status()) && parts.every(([key]) => status().fenestra[key]?.sha256 === pack[key].sha256);
  return h('div', { class: 'stack', key: pack.name },
    h('div', { class: 'row spread' },
      h('strong', {}, pack.name),
      Btn({
        label: latest ? '已是这个版本' : '安装到卡', kind: 'primary', disabled: !status() || latest || busy(), busy: busy() === INSTALL,
        onPress: () => void installPack(pack, parts),
      })),
    parts.map(([key, name]) => Fact(name, null, Body(`${versionText(pack[key])}，${bytes(pack[key].bytes)}`), Code(short(pack[key])))),
    pack.bundled && Bundled(),
    pack.source === 'local' && Note('本地文件，安装器没有校验它的来源'),
    partial(pack) && Note(partial(pack)));
}

const Runtimes = () => {
  const on = status()?.fenestra;
  return [
    on && Section({ title: '存储卡上' },
      PARTS.map(([key, name]) => Fact(name, on[key] ? 'ok' : 'plain', ...(on[key] ? [Body(versionText(on[key])), Code(short(on[key]))] : [Body('还没有安装')]))),
      on.bundled && Bundled(),
      on.staleExternalPort && Note('卡上仍残留旧的外置 P_236BBD.BIN（组合模式会忽略它）；重新安装组合包会自动备份并清理'),
      on.problem && Banner({ tone: 'bad', text: `${on.problem}。重新安装可以替换它` })),
    ReleaseSection({ feed: runtime, what: ' Core 与 Port', locked: Boolean(busy()) }, (release) => [Package(release), release.combined && Package(release.combined)]),
    Section({
      title: '本地文件',
      side: FileBtn({ label: '选择本地文件…', accept: '.zip,.bin', disabled: busy(), onFile: openRuntime }),
    },
    local()
      ? [Package(local()), h('div', { class: 'row' }, Btn({ label: '移除本地文件', kind: 'link', disabled: busy(), onPress: () => local.set(null) }))]
      : Note('把发布包 .zip 或 BOOT.BIN 拖进网页也可以')),
  ];
};

export const enter = () => runtime.want();

export const view = () => [
  Heading('制卡', '把存储卡做成启动卡。每张卡只需要做一次'),
  Section({ title: card() ? `存储卡 ${card().name}` : '存储卡' },
    status() ? Contents(status()) : !busy() && Empty('no-card', `用读卡器接上要装进 Z6III 的 ${BOOT_SLOT} 卡，再选中它`),
    Note(cardReady()
      ? '这张卡已经做好。先在电脑上推出，再取下来装进相机'
      : '写入修复版 SAPP、Core 与 Port，较旧的 Core 与 Port 会一并更新。照片和插件不受影响，原有的文件会先备份'),
    h('div', { class: 'row' },
      !status()
        ? [env.support.card && ChooseCard(), Btn({ key: 'skip', label: '卡已经做好，去连接相机', kind: 'link', onPress: () => openFlash('start') })]
        : cardReady()
          ? Btn({ key: 'next', label: camera() ? '下一步：刷写' : '下一步：连接相机', kind: 'primary', onPress: () => openFlash('start') })
          : Btn({ key: 'make', label: MAKE, kind: 'primary', disabled: busy(), busy: busy() === MAKE, onPress: () => void makeCard() }))),
  h('div', { class: 'row', key: 'toggle' },
    Btn({
      label: runtimeOpen() ? '收起 Core 与 Port 的版本' : '更换 Core 与 Port，或使用本地文件', kind: 'link',
      'aria-expanded': String(runtimeOpen()), onPress: () => runtimeOpen.set(!runtimeOpen()),
    })),
  runtimeOpen() && Runtimes(),
];
