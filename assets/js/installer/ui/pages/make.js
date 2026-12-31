// 制卡：先选升级通道，再把要用的东西写到卡上。两个通道只差升级文件，Core 与 Port、插件都一样。

import { BOOT_SLOT, PACKAGE } from '../../core/profile.js';
import * as runtimes from '../../core/runtime.js';
import * as sapp from '../../core/sapp.js';
import { MAKE, PUT, UPDATE, cardReady, changeCard, installedText, makeCard, newerLoader, newerRuntime, ops, runtimeAge, runtimeReady, updateLoader, updateRuntime } from '../card.js';
import { h } from '../dom.js';
import { loader, runtime, upgrade } from '../feeds.js';
import { bytes, changeText } from '../format.js';
import { Banner, Body, Btn, ChooseCard, Code, Empty, Fact, FileBtn, Heading, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { act, busy, card, env, go, openPlugins, say, status } from '../store.js';
import { PICK, WRITE, channel, inspectCard, makeUpgrade, onCard, openStock, stock } from '../upgrade.js';
import { Channels } from './channels.js';
import { ReleaseSection, nothing } from './releases.js';

const FIRMWARE = {
  made: ['ok', '升级固件已经在卡上，校验一致'],
  stock: ['warn', '卡上是原厂固件，里面没有 Loader。制作时会换掉它'],
  other: ['warn', `卡上有一个不认识的 ${PACKAGE}。制作时会把它改名留着`],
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
  const on = status()?.fenestra;
  if (!on?.core || !on.port || on.problem) return `GitHub 上是 ${name}，制卡时会装上`;
  const age = runtimeAge();
  if (age === 0) return '与 GitHub 上的版本相同';
  return age !== null && age < 0 ? `GitHub 上有新版 ${name}` : `GitHub 上是 ${name}`;
}

/** 官方通道：原厂固件加上 Loader 的差分，合成以后放到卡的根目录。 */
function Official() {
  upgrade.want();
  const [file, using] = [stock(), upgrade.loading() ? null : upgrade.listing()?.release];
  const done = onCard() === 'made' && runtimeReady();
  const pick = FileBtn({ label: file ? '换一个文件…' : '选择官方 C2.01 固件…', kind: file ? 'plain' : 'primary', accept: '.bin', disabled: busy(), busy: busy() === PICK, onFile: openStock });
  return Section({ title: '制作升级固件', key: 'official' },
    Fact('官方固件', file ? 'ok' : 'plain',
      Body(file ? `${file.name}，${bytes(file.size)}，已确认是原厂 C2.01` : `从尼康官网下载 C2.01 固件 ${PACKAGE}，在这里选择它`), pick),
    Fact('Loader', using ? 'ok' : upgrade.failure() ? 'bad' : 'plain',
      Body(using ? `${using.tag}，差分文件已下载并校验` : upgrade.failure() ?? (upgrade.listing() ? nothing(upgrade.listing().test, '带差分的 Loader') : '正在获取…')),
      !using && !upgrade.loading() && Btn({ label: '重新获取', onPress: () => void upgrade.load() })),
    onCard() && Fact('卡上的固件', FIRMWARE[onCard()][0], Body(FIRMWARE[onCard()][1])),
    Note(done
      ? '这张卡已经做好。先在电脑上推出，再装进相机更新，步骤在「刷写」页'
      : '在电脑上合成带 Loader 的升级固件，写到卡的根目录，并一并装好 Core 与 Port。照片和插件不受影响，固件不会上传'),
    Note('合成的固件还没有在真机上验证过。它的版本号仍是 C2.01，相机可能拒绝同版本升级'),
    h('div', { class: 'row' },
      Btn({ key: 'write', label: WRITE, kind: done ? 'plain' : 'primary', disabled: !status() || !file || !using || busy(), busy: busy() === WRITE, onPress: () => void makeUpgrade() }),
      done && Next()));
}

/** 卡上的 Loader，以及官方的版本。 */
function loaderText(on) {
  const found = loader.listing()?.release;
  if (on.length) {
    const names = on.map((l) => l.name).join('、');
    return found && !newerLoader() ? `${names}，与官方的 ${found.tag} 一致` : names;
  }
  if (found) return `还没有。制卡时会放入 ${found.tag}`;
  return `还没有。${loader.failure() ?? (loader.listing() ? nothing(loader.listing().test, 'Loader') : '正在获取…')}`;
}

/** zplugin 通道：从 CFexpress 卡启动 SAPP，由它安装卡上的 Loader。 */
function Zplugin() {
  loader.want();
  const loaders = status()?.loaders ?? [];
  const newer = loaders.length ? newerLoader() : null;
  const files = status()?.boot.files ?? [];
  return Section({ title: '制作 SAPP 启动卡', key: 'zplugin' },
    files.map(({ name, current }) => Fact('SAPP', current ? 'ok' : 'warn', Body(`${name}，${current ? '校验一致' : '不是本站附带的 SAPP。制卡时会把它改名留着'}`))),
    !files.length && Fact('SAPP', 'plain', Body('还没有。制卡时会放入 SAPPLED.BIN')),
    Fact('Loader', loaders.length ? 'ok' : loader.failure() ? 'bad' : 'plain', Body(loaderText(loaders)),
      newer && Btn({ key: 'put', label: `更新到 ${newer.tag}`, disabled: busy(), busy: busy() === PUT, onPress: () => void updateLoader() }),
      loader.failure() && Btn({ key: 'again', label: '重新获取', onPress: () => void loader.load() })),
    sapp.missing() && Banner({ tone: 'warn', text: sapp.missing() }),
    Note(cardReady()
      ? '这张卡已经做好。先在电脑上推出，再取下来装进相机'
      : '写入 SAPP、Loader、Core 与 Port，较旧的会一并更新。照片和插件不受影响，原有的文件会先备份'),
    h('div', { class: 'row' }, cardReady()
      ? Next()
      : Btn({ key: 'make', label: MAKE, kind: 'primary', disabled: !status() || sapp.missing() || busy(), busy: busy() === MAKE, onPress: () => void makeCard() })));
}

const Next = () => Btn({ key: 'next', label: '下一步：刷写', kind: 'primary', onPress: () => go('flash') });

/** 两个通道都一样的部分。 */
function Contents() {
  const { core, port, problem } = status()?.fenestra ?? {};
  const newer = newerRuntime();
  return Section({ title: '卡上的内容' },
    Fact('Core 与 Port', problem ? 'bad' : core && port ? 'ok' : 'plain',
      status() && Body(installedText()), officialText() && Note(officialText()),
      newer && Btn({ key: 'newer', label: `更新到 ${newer.tag}`, disabled: busy(), busy: busy() === UPDATE, onPress: () => void updateRuntime() }),
      Btn({
        key: 'toggle', label: runtimeOpen() ? '收起 Core 与 Port 的版本' : '更换 Core 与 Port，或使用本地文件', kind: 'link',
        'aria-expanded': String(runtimeOpen()), onPress: () => runtimeOpen.set(!runtimeOpen()),
      })),
    Fact('插件', null, Btn({ label: '下载插件', kind: 'link', onPress: () => openPlugins('market') })));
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
export const tick = inspectCard;

export const view = () => [
  Heading('制卡', '先选升级通道，再把要用的东西写到存储卡'),
  h('div', { key: 'channels' }, Channels()),
  !status() && Section({ title: '存储卡', key: 'card' }, busy() ? Note('正在读取…')
    : [
      Empty('no-card', `用读卡器接上要装进 Z6III 的 ${channel() === 'zplugin' ? BOOT_SLOT : `${BOOT_SLOT} 或 SD`} 卡，再选中它`),
      env.support.card && h('div', { class: 'row' }, ChooseCard('选择存储卡', card() ? 'plain' : 'primary')),
    ]),
  channel() === 'official' ? Official() : Zplugin(),
  Contents(),
  runtimeOpen() && Runtimes(),
];
