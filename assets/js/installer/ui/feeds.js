// 官方发布。下载与校验在核心里完成，这里保存结果供页面显示。

import * as catalogs from '../core/catalog.js';
import * as loaders from '../core/loader.js';
import * as runtimes from '../core/runtime.js';
import * as themed from '../core/themes.js';
import * as upgrades from '../core/upgrade.js';
import { signal } from './signal.js';
import { env, reason } from './store.js';

/** `anyway`：第一次获取时没有稳定版，就直接取测试版。只用于写存储卡的内容。 */
function feed(load, anyway) {
  /** `{release, test, newer, source}`，见 `release.newest`。 */
  const listing = signal(null);
  const loading = signal(false);
  const failure = signal(null);
  const withTest = signal(false);
  const self = { listing, loading, failure, withTest, onReload: () => {} };
  let first = true;
  async function fetch() {
    loading.set(true);
    self.onReload();
    failure.set(null);
    try {
      let found = await load(env.web, withTest());
      if (anyway && first && !found.release && found.test) {
        withTest.set(true);
        found = await load(env.web, true);
      }
      first = false;
      listing.set(found);
    } catch (error) {
      listing.set(null);
      failure.set(reason(error));
    } finally {
      loading.set(false);
    }
  }
  /** 正在获取时等同一次的结果。 */
  let running = null;
  self.load = () => (running ??= fetch().finally(() => { running = null; }));
  /** 第一次显示时自动获取。 */
  self.want = () => {
    if (!listing() && !failure() && !loading()) queueMicrotask(self.load);
  };
  return self;
}

export const catalog = feed(catalogs.load, true);
export const runtime = feed(runtimes.load, true);
/** Loader 的差分，用来合成升级固件。 */
export const upgrade = feed(upgrades.load, false);
/** 机内 zplugin 升级通道要装的 Loader。 */
export const loader = feed(loaders.load, false);
export const themes = feed(themed.load, true);
