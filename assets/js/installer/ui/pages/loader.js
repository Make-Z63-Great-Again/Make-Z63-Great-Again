// 要写进相机的 Loader：官方版本和本地文件一直并排列出，默认用官方最新的稳定版。

import * as loaders from '../../core/loader.js';
import { LIMIT } from '../../core/zplugin.js';
import { fail } from '../../core/util.js';
import { h } from '../dom.js';
import { loader } from '../feeds.js';
import { held, opening, select, selected } from '../flash.js';
import { bytes } from '../format.js';
import { Btn, Code, FileBtn, Note, Section, Tag } from '../parts.js';
import { signal } from '../signal.js';
import { notice, reason, say } from '../store.js';
import { Fetching, Freshness, Links, TestToggle, Version, nothing } from './releases.js';

/** 本地文件换页后仍然保留，选用中的那个也是。 */
const local = signal(null);
/** 展开了官方版本的说明。 */
const more = signal(false);

let queue = Promise.resolve();

/**
 * 选用本地文件。只读文件，不碰相机，所以自动读取和检查期间也能换；接连打开几个时，以最后一个为准。
 * 打不开时，原来选用的那个不变。
 */
export function openLoader(file) {
  opening.set(opening() + 1);
  queue = queue.then(async () => {
    notice.set(null);
    try {
      if (file.size > LIMIT) fail('bad-zplugin', '插件超过 128 MiB 上限');
      const found = await loaders.make(file.name, new Uint8Array(await file.arrayBuffer()));
      if (held()) fail('busy', '相机正在写入或演练，完成后再换 Loader');
      local.set(found);
      select(found);
      say('ok', `已选用 ${found.name}`);
    } catch (error) {
      if (error?.name !== 'M6Error') console.error(error);
      say('bad', reason(error));
    } finally {
      opening.set(opening() - 1);
    }
  });
  return queue;
}

const locked = () => held() || opening() > 0;

const about = (it) =>
  it.source === 'local'
    ? '本地文件，安装器没有校验它的来源'
    : `官方版本 ${it.tag}，SHA-256 已校验${it.stable ? '' : '。测试版，可能不稳定'}`;

function Candidate(it) {
  const used = selected()?.sha256 === it.sha256 && selected().source === it.source;
  return h('div', { class: used ? 'pick pick-on' : 'pick', key: it.source },
    h('div', {}, h('strong', {}, it.name), Note(`${about(it)}。${bytes(it.bytes)}，改动相机 ${bytes(it.changedBytes)}`)),
    (it.source === 'local' || !it.stable) && Tag(it.source === 'local' ? '本地文件' : '测试版', 'warn'),
    Btn({ label: used ? '已选用' : '选用', disabled: used || locked(), onPress: () => select(it) }));
}

export function LoaderChoice() {
  loader.want();
  const listing = loader.loading() ? null : loader.listing();
  const official = listing?.release;
  return [
    Section({
      title: 'GitHub 官方版本', key: 'official',
      side: [
        official && Btn({ key: 'more', label: more() ? '收起详情' : '详情', kind: 'link', 'aria-expanded': String(more()), onPress: () => more.set(!more()) }),
        Btn({ key: 'again', label: '重新获取', disabled: loader.loading() || locked(), onPress: () => void loader.load() }),
      ],
    },
    Fetching(loader, ' Loader'),
    listing && !official && Note(nothing(listing.test, ' Loader')),
    official && Candidate(official),
    listing && Freshness(listing),
    more() && official && [Version(official), Code(official.sha256), Links(official)],
    // 没有稳定版时，不用展开也能换成测试版。
    (more() || (listing && !official)) && TestToggle(loader, locked())),
    Section({
      title: '本地文件', key: 'local', meta: '也可以把 .zplugin 文件拖进网页',
      side: FileBtn({ label: '选择本地文件…', accept: '.zplugin', busy: opening() > 0, disabled: held(), onFile: openLoader }),
    }, local() ? Candidate(local()) : Note('还没有选择本地文件')),
  ];
}
