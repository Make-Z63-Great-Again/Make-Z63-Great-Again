// 首页：滚动到哪一段，点云就变成哪个形状。
import { createCloud } from './cloud.js';

const reel = document.querySelector('[data-reel]');
const canvas = reel.querySelector('canvas');
const steps = [...reel.querySelectorAll('section')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const tall = matchMedia('(max-width: 800px), (orientation: portrait)');

/** 读到第几段：两段之间，前后各留一截不动，中间那截换形状。 */
function reading() {
  const middle = innerHeight / 2;
  const centres = steps.map((el) => { const box = el.getBoundingClientRect(); return box.top + box.height / 2; });
  const next = centres.findIndex((y) => y > middle);
  if (next === 0) return 0;
  if (next < 0) return steps.length - 1;
  const part = (middle - centres[next - 1]) / (centres[next] - centres[next - 1]);
  return next - 1 + Math.max(0, Math.min(1, (part - 0.2) / 0.6));
}

let at = reading();
function frame(past) {
  const goal = calm.matches ? Math.round(reading()) : reading();
  at = calm.matches ? goal : at + (goal - at) * (1 - Math.exp(-past / 130));
  if (Math.abs(goal - at) < 0.0005) at = goal;
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  return tall.matches
    ? { at, x: 0, y: h * 0.19, scale: Math.min((w * 0.9) / 235, (h * 0.42) / 175) }
    : { at, x: w * 0.205, y: -h * 0.02, scale: Math.min((w * 0.5) / 235, (h * 0.76) / 185) };
}

const still = () => reel.classList.add('is-still');
createCloud(canvas, { url: reel.dataset.reel, frame, shapes: steps.length })
  .then((cloud) => cloud.lost.then(still))
  .catch((error) => { console.warn(error); still(); });
