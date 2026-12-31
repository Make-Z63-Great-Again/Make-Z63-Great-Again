// 插件文件名规则。

import { fail } from './util.js';

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/;

/** 启动包允许的名字：小写字母、数字、`_-.`，1 到 31 个字符。 */
export const validStem = (stem) => /^[a-z0-9_.-]{1,31}$/.test(stem);

export function checkStem(stem, fs) {
  const bad = (why) => fail('bad-name', `插件名 ${stem} 不可用：${why}`);
  if (!validStem(stem)) bad('只能用小写字母、数字和 _ - . ，最长 31 个字符');
  if (stem.startsWith('.') || stem.endsWith('.') || stem.includes('..')) {
    bad('不能以点开头或结尾，也不能有连续的点');
  }
  if (RESERVED.test(stem.split('.')[0])) bad('这是 Windows 保留名');
  if (fs === 'fat32' && (stem.length > 8 || stem.includes('.'))) {
    bad('FAT32 卡上必须是 8.3 短名，主名不超过 8 个字符且不含点');
  }
}

/** 文件名 → `{stem, enabled}`。不是插件文件则为 `null`。 */
export function parseName(name) {
  const [, stem, ext] = /^(.*?)(\.wlm|\.wlm\.disabled|\.off)$/.exec(name.toLowerCase()) ?? [];
  // 以点开头的是 macOS 的 `._x.wlm` 之类，不是插件。
  if (!stem || !validStem(stem) || stem.startsWith('.')) return null;
  return { stem, enabled: ext === '.wlm' };
}
