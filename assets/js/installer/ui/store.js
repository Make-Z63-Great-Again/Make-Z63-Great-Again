// 各页面共用的状态。对应桌面版的 store.ts；核心每次都会重新检查，这里只用来显示。

import { FIRMWARE, MODEL } from '../core/profile.js';
import { wrap } from '../core/util.js';
import { signal } from './signal.js';

/** 写进报告和日志包，说明是谁生成的。 */
export const APP = 'M6GA 在线安装器';
export const TARGET = `${MODEL} ${FIRMWARE}`;

/** 与浏览器打交道的部分，由 main.js 填入，测试用假的代替。 */
export const env = {
  /** 官方发布，见 core/release.js 的 `browserWeb`。 */
  web: null,
  /** 站内的修复版 SAPP。 */
  sapp: async () => { throw new Error('没有 SAPP'); },
  /** 相机的端口：`ports()`、`ask()`、`open(port)`。 */
  serial: null,
  /** 把文件交给用户下载。 */
  save: () => {},
  /** 浏览器能不能读写存储卡、连接相机。 */
  support: { card: true, serial: true },
  storage: typeof localStorage === 'undefined' ? null : localStorage,
};

/** 记在这个浏览器里的东西。隐私模式下可能存不了，不影响使用。 */
export function recall(key, fallback = null) {
  try {
    return JSON.parse(env.storage?.getItem(`m6ga.${key}`)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function keep(key, value) {
  try {
    if (value == null) env.storage?.removeItem(`m6ga.${key}`);
    else env.storage?.setItem(`m6ga.${key}`, JSON.stringify(value));
  } catch {
    // 存满或不允许存储。
  }
}

export const page = signal('status');
/** 刷写向导停在哪一步：`start`、`file` 或 `write`。换页后仍然保留。 */
export const flashStep = signal('start');
/** 插件页在看市场 `market`、卡上的插件 `mine`，还是某个插件的详情。 */
export const pluginTab = signal('market');
export const pluginDetail = signal(null);
/** 主题页正在看哪一个。 */
export const themeDetail = signal(null);

/** 换页。已经成功的提示不跟过去；警告和失败留着。 */
export function go(to) {
  if (to !== page() && notice()?.tone === 'ok') notice.set(null);
  page.set(to);
}
export function openFlash(step) {
  flashStep.set(step);
  go('flash');
}
export function openPlugins(tab) {
  pluginTab.set(tab);
  pluginDetail.set(null);
  go('plugins');
}

/** 选中的卡 `core/card.js` 的 `Card`，另带 `name`。 */
export const card = signal(null);
/** 读到的内容 `{boot, plugins, fenestra, flag}`；没有读到时为空。 */
export const status = signal(null);
/** `{tone, text, undo}`，浮在页面下方。 */
export const notice = signal(null);
/** 正在对存储卡做的操作；同一时刻只做一件事。 */
export const busy = signal(null);
/** 正在对相机做的操作，与存储卡互不影响。 */
export const cameraBusy = signal(null);

export const say = (tone, text, undo) => notice.set({ tone, text, undo });
export const reason = (error) => wrap(error).message;

/** 操作记录，新的在前。 */
export const journal = signal([]);
const JOURNAL_LIMIT = 300;
export const loadJournal = () => journal.set(recall('journal', []));
export function record(level, action, message) {
  // 可能同时开着几个网页，以存着的那份为准。
  const list = [{ ms: Date.now(), level, action, message }, ...recall('journal', journal())].slice(0, JOURNAL_LIMIT);
  keep('journal', list);
  journal.set(list);
}

/** 做一件要留下记录的事。`describe` 把结果写成一句话。 */
export async function logged(action, work, describe = () => '完成') {
  try {
    const done = await work();
    record('info', action, describe(done));
    return done;
  } catch (error) {
    record('error', action, reason(error));
    throw error;
  }
}

/**
 * 运行一个操作，失败时把原因显示在页面下方。返回是否成功。
 * `quiet`：不是用户点的，留着已有的消息。
 */
export async function act(name, work, quiet = false, lane = busy) {
  if (lane()) return false;
  lane.set(name);
  if (!quiet) notice.set(null);
  try {
    await work();
    return true;
  } catch (error) {
    if (error?.name !== 'M6Error') console.error(error);
    say('bad', reason(error));
    return false;
  } finally {
    lane.set(null);
  }
}
export const actCamera = (name, work, quiet = false) => act(name, work, quiet, cameraBusy);
