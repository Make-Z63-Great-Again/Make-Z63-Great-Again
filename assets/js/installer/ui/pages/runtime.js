// 框架（Core 与 Port）：查看卡上的版本、从 GitHub 安装或更新，也可以使用本地文件。

import * as runtimes from '../../core/runtime.js';
import { UPDATE, changeCard, installedText, newerRuntime, ops, runtimeAge, runtimeReady, updateRuntime } from '../card.js';
import { h } from '../dom.js';
import { runtime } from '../feeds.js';
import { bytes, changeText } from '../format.js';
import { Banner, Body, Btn, Code, Fact, FileBtn, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { act, busy, openPlugins, say, status } from '../store.js';
import { ReleaseSection } from './releases.js';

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
  openPlugins('mine');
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
  if (!on?.core || !on.port || on.problem) return `GitHub 上是 ${name}`;
  const age = runtimeAge();
  if (age === 0) return '与 GitHub 上的版本相同';
  return age !== null && age < 0 ? `GitHub 上有新版 ${name}` : `GitHub 上是 ${name}`;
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

export function RuntimePanel() {
  if (!status() && !runtimeOpen()) return null;
  runtime.want();
  const { core, port, problem } = status()?.fenestra ?? {};
  const found = runtime.listing()?.release;
  const newer = newerRuntime();
  return [
    Section({ title: '框架（Core 与 Port）', key: 'runtime' },
      Fact('Core 与 Port', problem ? 'bad' : core && port ? 'ok' : 'plain',
        status() && Body(installedText()), officialText() && Note(officialText()),
        status() && !runtimeReady() && found && Btn({
          key: 'install', label: `安装 ${found.tag}`, kind: 'primary', disabled: busy(), busy: busy() === INSTALL,
          onPress: () => void installPack(found, PARTS.filter(([key]) => found[key])),
        }),
        newer && Btn({ key: 'newer', label: `更新到 ${newer.tag}`, disabled: busy(), busy: busy() === UPDATE, onPress: () => void updateRuntime() }),
        Btn({
          key: 'toggle', label: runtimeOpen() ? '收起 Core 与 Port 的版本' : '更换 Core 与 Port，或使用本地文件', kind: 'link',
          'aria-expanded': String(runtimeOpen()), onPress: () => runtimeOpen.set(!runtimeOpen()),
        }))),
    runtimeOpen() && Runtimes(),
  ];
}
