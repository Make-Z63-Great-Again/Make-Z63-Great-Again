// 全站的小动效：首屏的快门、文档目录和换页时的标题过渡。没有这个文件，内容照样完整。
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ── 首屏的相机 ──
  const shot = document.querySelector('[data-shot]');
  if (shot) {
    /** 与刻度环上的顺序一致。 */
    const STOPS = [2.8, 4, 5.6, 8, 11, 16, 22, 1.4, 2];
    const GLASS = 25.5;
    /** 开口的内切圆半径。真实比例下小光圈几乎看不见，所以压缩了一些。 */
    const size = (f) => (f === 1.4 ? GLASS : GLASS * (1.4 / f) ** 0.62);
    const blade = shot.querySelector('#blade');
    const iris = shot.querySelector('.iris');
    const dial = shot.querySelector('.stops');
    const marks = dial.querySelectorAll('text');
    let radius = size(STOPS[0]);

    // 七片叶片互相压着边，每片露出来的部分形状相同：从开口的一条边，到它和上一片的边线碰到镜筒为止。
    const draw = (r) => {
      radius = r;
      const rim = Math.sqrt(Math.max(0, GLASS ** 2 - r ** 2));
      const side = Math.tan(Math.PI / 7) * r;
      const turn = (-2 * Math.PI) / 7;
      const [x, y] = side < rim
        ? [rim * Math.cos(turn) + r * Math.sin(turn), rim * Math.sin(turn) - r * Math.cos(turn)]
        : [-rim, -r];
      blade.setAttribute('d', `M${(-Math.min(side, rim)).toFixed(2)} ${(-r).toFixed(2)}L${x.toFixed(2)} ${y.toFixed(2)}A${GLASS} ${GLASS} 0 0 1 ${rim.toFixed(2)} ${(-r).toFixed(2)}Z`);
      iris.setAttribute('transform', `rotate(${(r * 2.6).toFixed(2)})`);
      iris.setAttribute('visibility', r >= GLASS ? 'hidden' : 'visible');
    };

    let frame = 0;
    /** 依次走过几段 [目标半径, 毫秒, 缓动]。 */
    const run = (legs) => {
      cancelAnimationFrame(frame);
      let from = radius;
      let began = performance.now();
      const step = (now) => {
        const [to, ms, ease] = legs[0];
        const t = Math.min(1, Math.max(0, (now - began) / ms));
        draw(from + (to - from) * ease(t));
        if (t === 1) { legs.shift(); from = to; began = now; }
        if (legs.length) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const settle = (t) => 1 - (1 - t) ** 4;
    const smooth = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

    draw(radius);
    if (!calm.matches) { draw(0); run([[0, 500, settle], [size(STOPS[0]), 1000, smooth]]); }

    let stop = 0;
    let timer = 0;
    shot.querySelector('.shutter').addEventListener('click', () => {
      stop += 1;
      const now = stop % STOPS.length;
      shot.classList.add('is-pressed', 'was-pressed');
      clearTimeout(timer);
      timer = setTimeout(() => shot.classList.remove('is-pressed'), 140);
      dial.style.setProperty('--turn', `${stop * -40}deg`);
      marks.forEach((mark, i) => mark.classList.toggle('is-now', i === now));
      if (calm.matches) draw(size(STOPS[now]));
      else run([[0, 100, (t) => t * t], [0, 70, settle], [size(STOPS[now]), 620, settle]]);
    });
    const hero = shot.closest('.hero');
    if (matchMedia('(hover: hover)').matches && !calm.matches) {
      hero.addEventListener('pointermove', (e) => {
        shot.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
        shot.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
      });
    }
  }

  // ── 长文档的目录 ──
  const doc = document.querySelector('[data-doc]');
  const heads = doc ? [...doc.querySelectorAll(':scope > .prose h2[id]')] : [];
  if (heads.length >= 3) {
    const toc = document.createElement('nav');
    toc.className = 'toc';
    toc.setAttribute('aria-label', '本页目录');
    const list = toc.appendChild(document.createElement('ol'));
    const links = heads.map((head) => {
      const link = document.createElement('a');
      link.href = `#${encodeURIComponent(head.id)}`;
      link.textContent = head.textContent;
      list.appendChild(document.createElement('li')).append(link);
      return link;
    });
    doc.append(toc);
    const mark = () => {
      const now = Math.max(0, heads.findLastIndex((head) => head.getBoundingClientRect().top < innerHeight * 0.35));
      links.forEach((link, i) => (i === now ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }

  // ── 从列表进入详情时，名称移动到标题的位置 ──
  document.addEventListener('click', (e) => {
    const name = e.target.closest?.('.feature, .guide-list a')?.querySelector('strong');
    if (!name) return;
    document.querySelectorAll('[data-leaving]').forEach((el) => { el.style.viewTransitionName = ''; });
    name.dataset.leaving = '';
    name.style.viewTransitionName = 'title';
  });
  // 从缓存里退回列表时去掉，免得下次重名。
  addEventListener('pageshow', () => document.querySelectorAll('[data-leaving]').forEach((el) => {
    el.style.viewTransitionName = '';
    delete el.dataset.leaving;
  }));
}
