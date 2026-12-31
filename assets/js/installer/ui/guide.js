// 进入 SAPP 的动画：插卡、按键开机、看指示灯、连接电脑，各自循环演示。
// 时刻与桌面版的 guide.tsx 相同，用浏览器自带的动画播放。

import { h } from './dom.js';
import { Art } from './parts.js';

const CYCLE = 5600;
const STAGE_WIDTH = 440;
const smooth = 'cubic-bezier(.3,0,.2,1)';
const speedUp = 'cubic-bezier(.5,0,1,1)';
const slowDown = 'cubic-bezier(0,0,.5,1)';
const CSS = { translate: (v) => `${v}px 0`, scale: (v) => `${v} 1`, rotate: (v) => `${v}deg`, opacity: String };

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 返回元素出现时开始循环的函数。`tracks` 每项是 `[时刻 0–1, 值, 从这里到下一刻的缓动]`，
 * 首尾相接。系统要求减少动态效果时，直接停在 `still` 这一刻的样子。
 */
const loop = (tracks, still = 0.85, duration = CYCLE, delay = 0) => (el) => {
  for (const [name, track] of Object.entries(tracks)) {
    const css = CSS[name];
    if (calm()) el.style[name] = css(track.filter(([t]) => t <= still).at(-1)[1]);
    else {
      el.animate(track.map(([offset, value, easing = smooth]) => ({ offset, easing, [name]: css(value) })), { duration, delay, iterations: Infinity });
    }
  }
};

/** 在 `from`–`to` 之间从 a 变到 b，保持到接近一轮结束，再回到 a。 */
const swing = (a, b, from, to) => [[0, a], [from, a], [to, b], [0.93, b], [1, a]];

/** 指示灯亮的时长与间隔，毫秒，与 ZFlashCore 的节奏一致。 */
const FLASH = 250;
const BLINK = FLASH + 175;

/** 指示灯：先在 `steady` 这段时间常亮，再从 `from` 一直闪到 `to`，中间不停顿。单位毫秒。 */
function lampTrack(steady, [from, to], duration) {
  const flashes = Array.from({ length: Math.floor((to - from) / BLINK) }, (_, i) => [from + i * BLINK, from + i * BLINK + FLASH]);
  const at = (ms) => ms / duration;
  const lit = [...(steady ? [steady] : []), ...flashes].flatMap(([on, off]) => [
    [at(on), 0], [at(on + 30), 1], [at(off), 1], [at(off + 30), 0],
  ]);
  return [[0, 0], ...lit, [1, 0]];
}
/** 一直闪，不停。 */
const blink = (delay) => loop({ opacity: lampTrack(null, [10, 10 + BLINK], BLINK + 20) }, 0.3, BLINK + 20, delay);

/** 只在 `from`–`to` 毫秒之间显示。 */
const during = (from, to, duration) => [
  [0, 0], [from / duration, 0], [(from + 150) / duration, 1], [(to - 150) / duration, 1], [to / duration, 0], [1, 0],
];

const Layer = (art, onMount, ...kids) => h('div', { class: 'layer', onMount }, art && Art(art), kids);
const At = (left, top, onMount, ...kids) => h('div', { class: 'at', style: `left:${left}px;top:${top}px`, onMount }, kids);
const Chip = (x, y, text) => h('span', { class: 'chip', style: `left:${x}px;top:${y}px` }, text);

/** 卡仓盖合上时的位置；右缘是轴。 */
const DOOR = { left: 283.5, top: 112.6, width: 33 };
/** 盖子先向外滑开一点，才能掀开。 */
const SLIDE = 4;
/** 掀开后因为透视而显得窄一些。 */
const OPEN = 0.8;
/** 槽口所在的竖线，和卡的上缘。 */
const SLOT = { x: 296, y: 116 };
/** 卡插到底后露在槽口外面的宽度。 */
const TAIL = 7;
const CARD = { width: 54, height: 42 };

/**
 * 盖子绕右缘翻开。侧对着我们之前看到外侧，之后看到内侧，所以分成两片，接力转过去。
 * 卡从右边平着推进槽口，过了槽口的部分看不见；露着一点尾巴，直到盖子合上。
 */
function InsertCard() {
  const still = 0.35;
  const flat = 0.02;
  // 收缩是绕中心的，再平移半个差值，看起来就是绕着轴。
  const outer = (scale) => SLIDE + (DOOR.width / 2) * (1 - scale);
  const inner = (scale) => (-DOOR.width / 2) * (1 - scale);
  const outside = loop({
    translate: [[0, 0], [0.07, 0], [0.12, SLIDE, speedUp], [0.18, outer(flat)], [0.74, outer(flat), slowDown], [0.8, SLIDE], [0.85, 0], [1, 0]],
    scale: [[0, 1], [0.12, 1, speedUp], [0.18, flat], [0.74, flat, slowDown], [0.8, 1], [1, 1]],
    opacity: [[0, 1], [0.18, 1], [0.181, 0], [0.739, 0], [0.74, 1], [1, 1]],
  }, still);
  const inside = loop({
    translate: [[0, inner(flat)], [0.18, inner(flat), slowDown], [0.25, inner(OPEN)], [0.67, inner(OPEN), speedUp], [0.74, inner(flat)], [1, inner(flat)]],
    scale: [[0, flat], [0.18, flat, slowDown], [0.25, OPEN], [0.67, OPEN, speedUp], [0.74, flat], [1, flat]],
    opacity: [[0, 0], [0.179, 0], [0.18, 1], [0.74, 1], [0.741, 0], [1, 0]],
  }, still);
  const inserted = TAIL - CARD.width;
  const card = loop({
    translate: [[0, 84], [0.35, 84], [0.6, inserted], [1, inserted]],
    opacity: [[0, 0], [0.24, 0], [0.31, 1], [0.85, 1], [0.86, 0], [1, 0]],
  }, still);
  return [
    Layer('card-camera'),
    At(DOOR.left + DOOR.width + SLIDE - 3, DOOR.top, inside, Art('card-inside')),
    h('div', { class: 'at clip', style: `left:${SLOT.x}px;top:${SLOT.y}px;width:${STAGE_WIDTH - SLOT.x}px;height:${CARD.height}px` },
      h('div', { onMount: card }, Art('card-card'))),
    At(DOOR.left, DOOR.top, outside, Art('card-door')),
  ];
}

/** 三个键依次亮起并保持，表示一直按住；然后开关转到 ON，背面的指示灯先常亮，再一直闪。 */
function PowerOn() {
  const cycle = 7600;
  const play = (tracks) => loop(tracks, 0.5, cycle);
  const light = (from) => play({ opacity: swing(0, 1, from, from + 0.04) });
  return [
    Layer('power-camera'),
    Layer('power-shutter-glow', light(0.19)),
    At(263.5, 151.9, play({ rotate: swing(0, 47, 0.31, 0.38) }), Art('power-collar')),
    Layer('power-lamp', play({ opacity: lampTrack([3100, 4900], [5250, 5250 + 5 * BLINK], cycle) })),
    Layer(null, play({ opacity: during(3100, 5000, cycle) }), Chip(330, 62, '指示灯先常亮')),
    Layer(null, play({ opacity: during(5150, 7350, cycle) }), Chip(330, 62, '再一直闪烁')),
    Layer('power-afon', light(0.07), Chip(330, 30, 'AF-ON')),
    Layer('power-iso', light(0.13), Chip(330, 180, 'ISO')),
    Layer('power-shutter', light(0.19), Chip(330, 154, '快门')),
    Layer(null, play({ opacity: swing(0, 1, 0.28, 0.32) }), Chip(190, 150, '拨到 ON')),
  ];
}

/** 只有指示灯在变：先常亮一次，之后一直闪，不再回到常亮。其余保持开机时的样子。 */
const STEADY = 2400;
const swap = (from, to) => (el) => {
  if (calm()) el.style.opacity = to;
  else el.animate({ opacity: [from, to] }, { delay: STEADY, duration: 1, fill: 'both' });
};
const Lamp = () => [
  Layer('power-camera'),
  h('div', { class: 'at', style: 'left:263.5px;top:151.9px;rotate:47deg' }, Art('power-collar')),
  Layer('power-lamp', blink(STEADY)),
  Layer(null, swap(1, 0), Chip(330, 62, '先常亮')),
  Layer(null, swap(0, 1), Chip(330, 62, '再一直闪烁')),
];

const PlugIn = () => [
  Layer('usb-cable', loop({ translate: swing(-26, 0, 0.1, 0.32) })),
  Layer('usb-camera'),
  Layer('usb-lamp', blink()),
  Layer('usb-tick', loop({ opacity: swing(0, 1, 0.46, 0.54) })),
];

const SCENES = { insert: InsertCard, power: PowerOn, lamp: Lamp, plug: PlugIn };

/** 演示一个动作的画面。旁边的文字说的是同一件事，所以读屏时跳过。 */
export const Stage = (scene) =>
  h('div', { class: 'stage', key: scene, 'aria-hidden': 'true' }, h('div', { class: 'stage-in' }, SCENES[scene]()));
