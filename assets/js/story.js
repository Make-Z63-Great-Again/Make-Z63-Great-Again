// 首页“它是怎样工作的”的画面。所有动作由一组数字（姿态）决定，每一步是一串把它们推向目标的动作。
// 总是从当前姿态出发，所以来回滚动、滚得很快或中途折返，画面都接得上。
const scene = document.querySelector('[data-scene]');
if (scene) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const part = Object.fromEntries([...scene.querySelectorAll('[data-p]')].map((el) => [el.dataset.p, el]));
  // 菜单的每一行有浅色、深色两份，深色的只在选择条里露出来。
  const LINES = 5;
  const rows = [...scene.querySelectorAll('.row')];

  // 相机的三个机位：[x, y, 缩放]
  const BESIDE = { x: 218, y: 91, s: 1.12 };
  const ALONE = { x: 108, y: 79, s: 1.35 };
  const CLOSE = { x: 62, y: 36, s: 2.2 };

  // 除机位外都在 0–1 之间：电脑离场、插头插入、写入进度、打勾、仓盖翻开、卡出现、文件放进卡、卡插入、屏幕亮起、菜单列出、选到最后一行
  const pose = { ...BESIDE, away: 0, plug: 0, fill: 0, done: 0, door: 0, shown: 0, file: 0, card: 0, lit: 0, rows: 0, pick: 0 };

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  /** t 在 a–b 这一段里走了多少。 */
  const within = (t, a, b) => clamp((t - a) / (b - a));
  const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const out = (t) => 1 - (1 - t) ** 3;
  const into = (t) => t * t;
  const even = (t) => t;
  const n = (v) => +v.toFixed(2);
  const set = (el, attrs) => { for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, typeof v === 'number' ? n(v) : v); };

  // ── 仓盖：先向外滑一点，再绕右缘翻过去。直接算出每个点的位置，描边不会跟着压扁 ──
  const HINGE = 146.2;
  const door = (open) => {
    const slid = out(within(open, 0, 0.25));
    const angle = within(open, 0.2, 1) * Math.PI * 0.8;
    const shift = 2.4 * slid - 1.4 * within(open, 0.5, 1);
    const p = (x, y) => {
      const reach = HINGE - x;
      const near = 1 + 0.004 * reach * Math.sin(angle);
      return `${n(HINGE + shift - reach * Math.cos(angle))} ${n(60 + (y - 60) * near)}`;
    };
    set(part.door, {
      d: `M${p(124.5, 35)}L${p(142.6, 35)}L${p(144.5, 40)}Q${p(146.5, 47)} ${p(145.8, 55)}L${p(143.5, 75)}Q${p(142.8, 80)} ${p(143, 85.8)}L${p(130.5, 85.8)}L${p(130.5, 70)}Q${p(130, 66)} ${p(126, 61)}Q${p(123.5, 57)} ${p(123.8, 50)}Z`,
      fill: Math.cos(angle) > 0 ? 'var(--art-shade)' : 'var(--art-soft)',
    });
    // 翻开时盖子在卡的后面，合上时盖住卡。
    const top = Math.cos(angle) > 0;
    if (top !== (part.rig.lastElementChild === part.door)) part.rig.insertBefore(part.door, top ? null : part.slot);
  };

  const SLOT = 131.9;
  const CARD = 38.5;
  const TAIL = 5.2;
  const ROW = 8.7;

  function draw(now) {
    const { x, y, s, away, plug, fill, done, shown, file, card, lit, pick } = pose;
    // 推近时线条只稍微变粗。
    set(part.rig, { transform: `translate(${n(x)} ${n(y)}) scale(${s.toFixed(4)})`, 'stroke-width': (1.46 * Math.sqrt(s / 1.12)) / s });

    set(part.desk, { transform: `translate(${n(-150 * away)} 0)`, opacity: 1 - within(away, 0.15, 0.85) });
    const end = 213 - 17 * (1 - plug);
    set(part.cord, { d: `M172 198C${n(lerp(196, 204, plug))} 198 ${n(end - 27)} 145.9 ${n(end)} 145.9` });
    set(part.plug, { transform: `translate(${n(end)} 145.9)` });

    // 进度条走满后收拢成一个圆，再画出对勾。
    const round = inOut(within(done, 0, 0.6));
    const w = lerp(70 * fill, 25, round);
    const h = Math.min(lerp(6, 25, round), Math.max(w, 0.01));
    const pill = { x: lerp(86 + 35 * fill, 121, round) - w / 2, y: 159.6 - h / 2, width: w, height: h, rx: h / 2 };
    set(part.track, { opacity: 1 - within(done, 0, 0.3) });
    set(part.bar, pill);
    set(part.ok, { ...pill, opacity: within(done, 0.3, 0.45) });
    const stroke = within(done, 0.6, 1);
    set(part.tick, { 'stroke-dasharray': `${n(stroke)} 2`, opacity: stroke > 0 ? 1 : 0 });
    // 写入时指示灯闪烁，写完常亮，拔线后熄灭。
    const blink = fill > 0 && fill < 1 ? 0.5 + 0.5 * Math.cos((now / 425) * Math.PI * 2) : 1;
    set(part.lamp, { opacity: within(plug, 0.8, 1) * (1 - away) * blink });

    door(pose.door);
    set(part.card, { opacity: within(shown, 0, 0.7) });
    const left = lerp(173, SLOT + TAIL - CARD, card);
    const top = 36.9 + 5 * (1 - out(shown));
    set(part.sd, { transform: `translate(${n(left)} ${n(top)})` });
    set(part.file, {
      transform: `translate(${n(left + 10.7)} ${n(lerp(top - 34, top + 4, inOut(within(file, 0.25, 0.8))))})`,
      opacity: file < 0.85 ? within(file, 0, 0.2) : 0,
    });
    const label = out(within(file, 0.7, 1));
    set(part.label, { height: Math.max(0.01, 21.8 * label), opacity: within(label, 0, 0.1) });

    set(part.menu, { opacity: lit });
    // 一行一行往下选：每一格走得快，停得久。
    const steps = pick * (LINES - 1);
    const at = Math.floor(steps);
    const line = at + out(within(steps - at, 0.45, 1));
    set(part.pick, { y: 46.4 + ROW * line, opacity: within(pose.rows, 0, 0.2) });
    set(part.window, { y: 46.4 + ROW * line });
    set(part.press, { opacity: pick > 0 && pick < 1 ? Math.sin(within(steps - at, 0.3, 0.95) * Math.PI) : 0 });
    rows.forEach((row, k) => {
      const i = k % LINES;
      const seen = out(within(pose.rows, i * 0.15, i * 0.15 + 0.4));
      set(row, { opacity: seen, transform: `translate(${n(5 * (1 - seen))} 0)` });
    });
  }

  // ── 时间线 ──
  let moves = [];
  let clock = 0;
  let last = 0;
  let frame = 0;

  /** 到达第 step 步要做的动作。已经在目标上的会跳过。 */
  function plan(step) {
    const list = [];
    const ahead = { ...pose };
    let t = 0;
    /** 用 ms 毫秒走到 to；下一个动作提前 early 毫秒开始。 */
    const go = (to, ms, ease = inOut, early = 0) => {
      if (Object.entries(to).every(([k, v]) => Math.abs(ahead[k] - v) < 0.001)) return;
      Object.assign(ahead, to);
      list.push({ to, start: t, ms, ease });
      t += ms - early;
    };
    const now = (to) => go(to, 0);

    if (step < 3) { go({ lit: 0 }, 220, even); now({ rows: 0, pick: 0 }); }
    if (step === 1) {
      // 盖子合着时卡在里面看不见，直接收走；开着就先把卡退出来。
      if (pose.door > 0 && pose.card > 0) { go({ door: 1 }, 300); go({ card: 0 }, 520, inOut, 60); }
      if (pose.door > 0) { go({ shown: 0 }, 220, even, 100); go({ door: 0 }, 460, inOut, 160); }
      now({ card: 0, shown: 0, file: 0 });
      go(BESIDE, 850, inOut, 380);
      go({ away: 0 }, 700, out, 60);
      go({ plug: 1 }, 480, inOut, -160);
      go({ fill: 1 }, 1900, inOut, -120);
      go({ done: 1 }, 720, even);
      return list;
    }
    if (ahead.away < 1) {
      go({ plug: 0 }, 300, inOut, 60);
      go({ away: 1 }, 620, into, 480);
    }
    if (step === 2 || ahead.card < 1) {
      go(ALONE, 900, inOut, 120);
      now({ fill: 0, done: 0 });
      go({ door: 1 }, 680, inOut, 120);
      go({ shown: 1 }, 380, even, 40);
      go({ file: 1 }, 1000, even, -80);
      go({ card: 1 }, 900, inOut, -150);
    }
    if (step === 3) {
      go({ door: 0 }, 560, inOut, 100);
      go(CLOSE, 1050, inOut, 250);
      now({ fill: 0, done: 0 });
      go({ lit: 1 }, 320, even, 60);
      go({ rows: 1 }, 620, even, -120);
      go({ pick: 1 }, 1500, even);
    }
    return list;
  }

  function advance(ms) {
    clock += ms;
    for (const move of moves) {
      if (clock < move.start) break;
      move.from ??= Object.fromEntries(Object.keys(move.to).map((k) => [k, pose[k]]));
      const t = move.ms ? clamp((clock - move.start) / move.ms) : 1;
      for (const [k, v] of Object.entries(move.to)) pose[k] = t === 1 ? v : lerp(move.from[k], v, move.ease(t));
      move.over = t === 1;
    }
    moves = moves.filter((move) => !move.over);
  }

  function tick(time) {
    // 切走标签页再回来时，从停下的地方接着演。
    advance(Math.min(50, time - last) * pace);
    last = time;
    draw(clock);
    frame = moves.length ? requestAnimationFrame(tick) : 0;
  }

  const narrow = matchMedia('(max-width: 800px)');
  let step = 0;
  let pace = 1;
  function play(next) {
    if (next === step) return;
    // 手机上滑得快，画面也快一些；一下跳过一步时再加快，免得画面追不上文字。
    pace = (Math.abs(next - Math.max(1, step)) > 1 ? 1.7 : 1) * (narrow.matches ? 1.35 : 1);
    step = next;
    scene.dataset.step = next;
    moves = plan(next);
    clock = 0;
    if (calm.matches) { advance(1e6); draw(0); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  draw(0);

  const items = [...document.querySelectorAll('.how li')];
  let watch = null;
  const start = () => {
    watch?.disconnect();
    // 窄屏上画面停在上方，看下半屏的文字。
    watch = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting);
      if (!hit) return;
      items.forEach((item) => item.classList.toggle('is-now', item === hit.target));
      play(items.indexOf(hit.target) + 1);
    }, { rootMargin: narrow.matches ? '-70% 0px -29% 0px' : '-50% 0px -49% 0px' });
    items.forEach((item) => watch.observe(item));
  };
  start();
  narrow.addEventListener('change', start);
}
