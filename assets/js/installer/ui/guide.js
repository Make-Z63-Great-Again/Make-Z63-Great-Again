// 进入 SAPP 的动画：插卡、按键开机、在相机屏幕上安装，各自循环演示。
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
const loop = (tracks, still = 0.85, duration = CYCLE) => (el) => {
  for (const [name, track] of Object.entries(tracks)) {
    const css = CSS[name];
    if (calm()) el.style[name] = css(track.filter(([t]) => t <= still).at(-1)[1]);
    else {
      el.animate(track.map(([offset, value, easing = smooth]) => ({ offset, easing, [name]: css(value) })), { duration, iterations: Infinity });
    }
  }
};

/** 在 `from`–`to` 之间从 a 变到 b，保持到接近一轮结束，再回到 a。 */
const swing = (a, b, from, to) => [[0, a], [from, a], [to, b], [0.93, b], [1, a]];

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

/** 三个键依次亮起并保持，表示一直按住；然后开关转到 ON。 */
function PowerOn() {
  const cycle = 7600;
  const play = (tracks) => loop(tracks, 0.5, cycle);
  const light = (from) => play({ opacity: swing(0, 1, from, from + 0.04) });
  return [
    Layer('power-camera'),
    Layer('power-shutter-glow', light(0.19)),
    At(263.5, 151.9, play({ rotate: swing(0, 47, 0.31, 0.38) }), Art('power-collar')),
    Layer('power-afon', light(0.07), Chip(330, 30, 'AF-ON')),
    Layer('power-iso', light(0.13), Chip(330, 180, 'ISO')),
    Layer('power-shutter', light(0.19), Chip(330, 154, '快门')),
    Layer(null, play({ opacity: swing(0, 1, 0.28, 0.32) }), Chip(190, 150, '拨到 ON')),
  ];
}

const Key = (x, y, w, text, on) => h('span', { class: on ? 'key on' : 'key', style: `left:${x}px;top:${y}px;width:${w}px` }, text);
const Line = (y, text, x) => h('span', { class: x ? 'line-at' : 'line-at mid', style: `left:${x ?? 0}px;top:${y}px` }, text);

/** 依次出现的画面，前两项是这一屏要点的位置。文字与排布照着 SAPP v1.0 画，1024×682 缩到 384×256。 */
const screens = (file) => [
  [192, 193, Line(50, '免费软件声明'), Line(92, '该软件为免费软件（Freeware）'), Line(116, '请按确定继续'), Key(102, 176, 180, '确定', true)],
  [192, 179, Line(12, 'M6GA Z6iii 机内 Loader 安装器', 12), Key(312, 6, 62, '关于'),
    Line(54, '当前机内 EG 版本：2.01', 18), Line(80, '当前Loader版本：未安装', 18), Line(122, '请安装loader后再使用社区框架'),
    Key(87, 162, 210, '安装 loader', true), Key(12, 210, 174, '导出NOR备份'), Key(198, 210, 174, '刷写EG固件')],
  [192, 227, Key(12, 6, 62, '返回'), Line(12, '安装 Loader', 112),
    h('span', { class: 'key on pick', style: 'left:12px;top:50px;width:360px' }, file), Key(80, 210, 224, '安装 zplugin 插件', true)],
  [276, 189, Line(46, '安装 zplugin 插件'), Line(82, '将写入并回读校验'), Line(108, '请保持电源稳定，完成前勿关机'),
    Key(33, 172, 150, '返回'), Key(201, 172, 150, '开始刷写', true)],
  [null, null, Line(116, 'loader安装完成')],
];

/** SAPP 里的一屏，圆点反复点在该点的按钮上。 */
function SappScreen(index, file) {
  const [x, y, ...kids] = screens(file)[index];
  return h('div', { class: 'lcd' }, kids,
    x && h('i', { class: 'tap', style: `left:${x - 14}px;top:${y - 14}px`, onMount: loop({ opacity: swing(0, 1, 0.3, 0.42) }, 0.85, 2400) }));
}

const SCENES = { insert: InsertCard, power: PowerOn };

/** 演示一个动作的画面：动画名，或者 SAPP 的第几屏。旁边的文字说的是同一件事，所以读屏时跳过。 */
export const Stage = (scene, file) =>
  h('div', { class: `stage stage-${scene}`, key: scene, 'aria-hidden': 'true' }, h('div', { class: 'stage-in' }, SCENES[scene]?.() ?? SappScreen(scene, file)));
