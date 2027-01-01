// Loader：制卡和刷写在一起。左边是步骤的线，右边是这一步要做的事；在相机上的每个动作也各占一格。

import { cardReady, runtimeReady } from '../card.js';
import { h } from '../dom.js';
import { Btn, Heading, Note } from '../parts.js';
import { openPlugins, status } from '../store.js';
import { channel, onCard } from '../upgrade.js';
import { Camera, cameraSteps } from './flash.js';
import { Build, PickChannel, enter as enterMake, stepAt, tick as tickMake, toStep } from './make.js';

export const enter = enterMake;
export const tick = tickMake;

/** 这张卡能不能拿去刷写了。官方通道写的是固件文件，状态里看不出来，所以多看一眼卡上的固件。 */
const made = () => Boolean(status()) && (channel() === 'zplugin' ? cardReady() : onCard() === 'made' && runtimeReady());

/** 第一个没做完的步骤。 */
const current = () => (made() ? 2 : 1);

const Lacking = () => status() && !made() && h('div', { class: 'inset row spread', key: 'lacking' },
  Note('选中的这张卡还没有做好'), Btn({ label: '去制卡', onPress: () => toStep(1) }));

/** 全部步骤：选卡、制卡，相机上的每一步，最后装插件。 */
function steps() {
  const camera = cameraSteps();
  const total = camera.length + 2;
  return [
    { n: 1, title: '制卡', body: Build, done: made },
    ...camera.map((step, i) => ({
      n: i + 2, title: step.title, summary: step.text, camera: true,
      body: () => [i === 0 && Lacking(), Camera(step, { first: i === 0, last: i === camera.length - 1 })],
    })),
    {
      n: total, title: '装插件', summary: '相机上的步骤做完以后，就可以挑插件了', camera: true,
      body: () => [Note('显示「完成」后关机，再正常开机。以后换插件只改存储卡，不用再刷写。'),
        h('div', { class: 'row' }, Btn({ key: 'plugins', label: '去装插件', kind: 'primary', onPress: () => openPlugins('market') }))],
    },
  ];
}

function Rail(all, at) {
  return h('ol', { class: 'rail', key: `rail-${channel()}`, 'aria-label': '步骤' }, all.map(({ n, title, done }) => {
    // 走过的（在当前这一步前面）和确实做完的，都打 ✓。
    const over = n < at || Boolean(done?.());
    return h('li', { key: n, class: `rail-item${n === at ? ' at' : ''}${over ? ' over' : ''}` },
      h('button', { type: 'button', 'aria-current': n === at ? 'step' : null, onClick: () => toStep(n) },
        h('span', { class: 'step-dot', 'aria-hidden': 'true' }, over ? '✓' : String(n)), h('span', { class: 'rail-title' }, title)));
  }));
}

export function view() {
  const now = current();
  const all = steps();
  const at = Math.min(Math.max(stepAt() ?? now, 1), all.length);
  const step = all[at - 1];
  return [
    Heading('安装 Loader', 'Loader 只需要安装一次！如果 Loader 可用，则不需要再次安装！或者您可以更新到最新版 Loader！'),
    h('div', { key: 'pick-channel' }, PickChannel()),
    h('div', { class: 'loader', key: 'loader' },
      Rail(all, at),
      h('section', { class: 'loader-step', key: `step-${channel()}-${at}`, 'aria-label': step.title, 'aria-live': 'polite' },
        h('p', { class: 'note' }, `第 ${at} 步，共 ${all.length} 步`),
        h('h2', {}, step.title),
        h('div', { class: 'step-body' }, step.body()),
        h('div', { class: 'row loader-go' },
          at > 1 && Btn({ key: 'back', label: '上一步', onPress: () => toStep(at - 1) }),
          h('span', { class: 'gap' }),
          at < all.length && Btn({ key: 'next', label: '下一步', kind: 'primary', onPress: () => toStep(at + 1) })))),
  ];
}
