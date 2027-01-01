// Loader 的第一步（制卡）：先选升级通道，再把要用的东西写到卡上。两个通道只差升级文件，Core 与 Port、插件都一样。

import { PACKAGE } from '../../core/profile.js';
import * as sapp from '../../core/sapp.js';
import { MAKE, PUT, cardReady, makeCard, newerLoader, runtimeReady, updateLoader } from '../card.js';
import { h } from '../dom.js';
import { loader, runtime, upgrade } from '../feeds.js';
import { bytes } from '../format.js';
import { Banner, Body, Btn, Fact, FileBtn, Note, Section } from '../parts.js';
import { signal } from '../signal.js';
import { busy, keep, recall, status } from '../store.js';
import { PICK, WRITE, channel, inspectCard, makeUpgrade, onCard, openStock, stock } from '../upgrade.js';
import { Channels } from './channels.js';
import { nothing } from './releases.js';

const FIRMWARE = {
  made: ['ok', '升级固件已经在卡上，校验一致'],
  stock: ['warn', '卡上是原厂固件，里面没有 Loader。制作时会换掉它'],
  other: ['warn', `卡上有一个不认识的 ${PACKAGE}。制作时会把它改名留着`],
};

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
      ? '这张卡已经做好。先在电脑上推出，再装进相机更新，步骤在第 2 步起'
      : '在电脑上合成带 Loader 的升级固件，写到卡的根目录，并一并装好 Core 与 Port。照片和插件不受影响，固件不会上传'),
    h('div', { class: 'row' },
      Btn({ key: 'write', label: WRITE, kind: done ? 'plain' : 'primary', disabled: !status() || !file || !using || busy(), busy: busy() === WRITE, onPress: () => void makeUpgrade() })));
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
    !files.length && Fact('SAPP', 'plain', Body('还没有。制卡时会放入 SAPPM6GAPBC.bin')),
    Fact('Loader', loaders.length ? 'ok' : loader.failure() ? 'bad' : 'plain', Body(loaderText(loaders)),
      newer && Btn({ key: 'put', label: `更新到 ${newer.tag}`, disabled: busy(), busy: busy() === PUT, onPress: () => void updateLoader() }),
      loader.failure() && Btn({ key: 'again', label: '重新获取', onPress: () => void loader.load() })),
    sapp.missing() && Banner({ tone: 'warn', text: sapp.missing() }),
    Note(cardReady()
      ? '这张卡已经做好。先在电脑上推出，再取下来装进相机'
      : '写入并更新 SAPP、Loader(.zplugin)，卡内其余照片和插件不受影响'),
    h('div', { class: 'row' }, !cardReady()
      && Btn({ key: 'make', label: MAKE, kind: 'primary', disabled: !status() || sapp.missing() || busy(), busy: busy() === MAKE, onPress: () => void makeCard() })));
}

/** 正在看 Loader 页的第几步；null 表示自动跟着进度走。 */
export const stepAt = signal(Number.isInteger(recall('loaderStep3')) ? recall('loaderStep3') : null);
/** 点了哪一步就记住，刷新后还在这一步。 */
export const toStep = (n) => { stepAt.set(n); keep('loaderStep3', n); };

export const enter = () => runtime.want();
export const tick = inspectCard;

/** 页面顶上的通道选择，不算在步骤里。 */
export const PickChannel = () => [
  h('div', { key: 'channels' }, Channels()),
];

/** 第 1 步：把 Loader、Core 与 Port 写到卡上。 */
export const Build = () => [
  channel() === 'official' ? Official() : Zplugin(),
];

// 兼容浏览器缓存的旧版 drop.js。
export { dropRuntime, openRuntime, runtimeOpen } from './runtime.js';
