// 把文件拖进网页：在哪一页都可以，按文件类型自动去到用它的地方。

import { dropCard } from './card.js';
import { h } from './dom.js';
import { dropRuntime } from './pages/runtime.js';
import { dropWlm, dropZplugin } from './pages/plugins.js';
import { signal } from './signal.js';
import { busy, go, say, status } from './store.js';
import { channel, openStock } from './upgrade.js';

/** 文件正拖在网页上方。浏览器在松开之前不告诉网页文件名。 */
const over = signal(false);

const cardFree = () => (busy() ? '正在进行别的操作，完成后再拖入' : null);

/** 这些文件用在哪里；用不上时返回原因。 */
export function route(files) {
  const [file] = files;
  if (!file) return '只能拖入本地文件';
  if (files.length > 1) return '一次只能拖入一个文件';
  switch (/\.([^.]+)$/.exec(file.name)?.[1].toLowerCase()) {
    case 'zplugin':
      return cardFree() ?? (() => dropZplugin(file));
    case 'wlm':
      return cardFree() ?? (status() ? () => dropWlm(file) : '先选择存储卡，再拖入 .wlm');
    case 'zip':
    case 'bin':
      return cardFree() ?? (() => {
        // 尼康的更新包都叫 Z6_3_ 加版本号，重复下载时后面还会带「(1)」。
        if (/^z6_3_\d.*\.bin$/i.test(file.name)) {
          go('loader');
          channel.set('official');
          return openStock(file);
        }
        return dropRuntime(file);
      });
    default:
      return '这种文件用不上。可以拖入 .zplugin、.wlm、Core 与 Port 的 .zip，或官方固件 Z6_3_0201.bin';
  }
}

async function drop(items, files) {
  // 拖进来的是存储卡（文件夹）。这个调用必须赶在事件结束之前。
  const handles = await Promise.all(items.filter((i) => i.kind === 'file').map((i) => i.getAsFileSystemHandle?.()));
  const folder = handles.find((x) => x?.kind === 'directory');
  if (folder) {
    const wait = cardFree();
    return wait ? say('warn', wait) : dropCard(folder);
  }
  const it = route(files);
  return typeof it === 'string' ? say('warn', it) : it();
}

export function listen(target) {
  let depth = 0;
  const carries = (e) => e.dataTransfer?.types.includes('Files');
  const set = (n) => {
    depth = Math.max(0, n);
    over.set(depth > 0);
  };
  target.addEventListener('dragenter', (e) => { if (carries(e)) set(depth + 1); });
  target.addEventListener('dragleave', (e) => { if (carries(e)) set(depth - 1); });
  target.addEventListener('dragover', (e) => { if (carries(e)) e.preventDefault(); });
  target.addEventListener('drop', (e) => {
    if (!carries(e)) return;
    e.preventDefault();
    set(0);
    void drop([...e.dataTransfer.items], [...e.dataTransfer.files]);
  });
}

export const Overlay = () => over() && h('div', { class: 'drop', key: 'drop', 'aria-hidden': 'true' },
  h('div', {}, h('strong', {}, '松开，安装器会按文件类型处理'), h('span', {}, '存储卡、.zplugin、.wlm、Core 与 Port 的 .zip，或官方固件 Z6_3_0201.bin')));
