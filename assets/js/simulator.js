// 模拟器页：先放点云做封面，点了才载入模拟器（文件比较大）。
import { createCloud } from './cloud.js';

const stage = document.querySelector('[data-sim]');
const canvas = stage.querySelector('canvas');
const cover = stage.querySelector('.sim-cover');
const meter = stage.querySelector('.sim-load');
const tall = matchMedia('(max-width: 800px), (orientation: portrait)');
const still = () => stage.classList.add('is-still');

createCloud(canvas, {
  url: stage.dataset.cloud,
  shapes: 1,
  frame: () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    return tall.matches
      ? { at: 0, x: 0, y: h * 0.27, scale: Math.min((w * 0.9) / 235, (h * 0.38) / 175) }
      : { at: 0, x: w * 0.205, y: -h * 0.02, scale: Math.min((w * 0.5) / 235, (h * 0.76) / 185) };
  },
}).then((cloud) => cloud.lost.then(still)).catch((error) => { console.warn(error); still(); });

/** 可以直接打开的画面，与模拟器自己认得的地址一致。 */
const VIEW = /^#[a-z][a-z0-9-]*$/i;

function open(view = '') {
  if (stage.querySelector('iframe')) return;
  const frame = document.createElement('iframe');
  frame.title = 'Z6III 模拟器';
  frame.allow = 'camera; fullscreen; autoplay';
  frame.src = stage.dataset.sim + view;
  meter.hidden = false;
  cover.inert = true;
  stage.classList.add('is-loading');
  const total = Number(stage.dataset.bytes);
  const bar = meter.querySelector('progress');
  const count = setInterval(() => {
    try {
      const done = frame.contentWindow.performance.getEntriesByType('resource').reduce((sum, file) => sum + file.encodedBodySize, 0);
      bar.value = Math.min(0.96, done / total);
    } catch { /* 还没有开始载入 */ }
  }, 150);
  const slow = setTimeout(() => { meter.querySelector('span').textContent = '还在下载，网速慢时要多等一会儿'; }, 12000);
  frame.addEventListener('load', () => {
    clearInterval(count);
    clearTimeout(slow);
    bar.value = 1;
    stage.classList.replace('is-loading', 'is-open');
    stage.scrollIntoView({ block: 'start' });
    // 等封面淡出再撤掉，省下它占的显存。
    setTimeout(() => {
      canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
      cover.remove(); canvas.remove(); meter.remove(); stage.querySelector('.reel-still')?.remove();
      frame.focus();
    }, 600);
  }, { once: true });
  stage.append(frame);
}

stage.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-view]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  open(link.dataset.view);
});
if (VIEW.test(location.hash) && location.hash !== '#main') open(location.hash);
