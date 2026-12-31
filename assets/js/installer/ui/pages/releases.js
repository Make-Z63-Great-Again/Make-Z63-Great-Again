// 官方发布的共同部分：插件、Core 与 Port、Loader 用同一套获取、开关和说明。

import { h } from '../dom.js';
import { Guide } from '../markdown.js';
import { Banner, Btn, Check, Link, Note, Section, Spinner, Tag } from '../parts.js';

/** 「没有可用的发布」时怎么说。 */
export const nothing = (test, what) =>
  test ? `官方仓库还没有发布稳定版，最新的是测试版 ${test}` : `官方仓库还没有发布${what}`;

/** 正在获取、获取失败。 */
export const Fetching = (feed, what) => [
  feed.loading() && h('div', { class: 'row', key: 'loading' }, Spinner(), Note(`正在获取并校验${what}`)),
  feed.failure() && Banner({ key: 'failure', tone: 'bad', text: feed.failure() }),
];

/** 稳定版还是测试版。 */
export const Channel = (stable) => Tag(stable ? '稳定版' : '测试版', stable ? 'ok' : 'warn');

/** 版本、日期和校验结果。 */
export const Version = (r) => h('div', { class: 'row version' },
  Channel(r.stable),
  Note(`${r.tag}，${r.publishedAt?.slice(0, 10) ?? '时间未知'} 发布，SHA-256 已校验`));

/** 官方仓库有更新、但本站没有同步；或者没能向 GitHub 核对。 */
export const Freshness = ({ newer, source }) => [
  newer && Banner({ key: 'newer', text: `GitHub 上已经有 ${newer.tag}，本站还没有同步。可以下载后用本地文件安装`, action: '打开发布页', onAction: newer.url }),
  source === 'site' && Note('现在查不到 GitHub，这里是本站上次同步的版本'),
];

export const TestToggle = (feed, locked) => Check({
  label: '显示测试版',
  hint: '测试版可能不稳定，默认只显示稳定版',
  checked: feed.withTest(),
  disabled: feed.loading() || locked,
  onChange: (on) => {
    feed.withTest.set(on);
    void feed.load();
  },
});

/** 发布说明和发布页。 */
export const Links = (r) => [
  r.notes && h('details', { class: 'more', key: `notes-${r.tag}` }, h('summary', {}, '发布说明'), Guide(r.notes)),
  r.url && h('div', { class: 'row', key: 'page' }, Link('在 GitHub 上查看', r.url)),
];

export function ReleaseSection({ feed, what, locked, title = '官方版本' }, show) {
  feed.want();
  const listing = feed.loading() ? null : feed.listing();
  const release = listing?.release;
  return Section({
    title,
    side: Btn({ label: '重新获取', disabled: feed.loading() || locked, onPress: () => void feed.load() }),
  },
  Fetching(feed, what),
  listing && !release && Note(nothing(listing.test, what)),
  release && [Version(release), show(release), Links(release)],
  listing && Freshness(listing),
  TestToggle(feed, locked));
}
