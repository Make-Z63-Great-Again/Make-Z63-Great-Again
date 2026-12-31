// 教程一步一屏：每个二级标题是一步，点「下一步」往下走。没有脚本时照常显示全文。
document.querySelectorAll('[data-steps]').forEach((prose) => {
  const steps = [];
  for (const node of [...prose.children]) {
    if (node.tagName === 'H2') steps.push(document.createElement('div'));
    steps.at(-1)?.append(node);
  }
  if (steps.length < 2) return;

  const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
  const count = make('p', 'step-count');
  const back = Object.assign(make('button', 'btn btn-quiet', '上一步'), { type: 'button' });
  const next = Object.assign(make('button', 'btn', '下一步'), { type: 'button' });
  const done = Object.assign(make('a', 'btn', '打开在线安装器'), { href: prose.dataset.steps });
  const row = make('div', 'step-go');
  row.append(back, next, done);
  prose.append(count, ...steps, row);
  prose.classList.add('stepped');

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // 地址里记着第几步，刷新和前进后退都停在原处。
  const read = () => Math.min(Math.max(Number(/^#step-(\d+)$/.exec(location.hash)?.[1] ?? 1), 1), steps.length) - 1;
  let at = read();
  function show(way = 0) {
    steps.forEach((step, i) => { step.hidden = i !== at; });
    count.textContent = `第 ${at + 1} 步，共 ${steps.length} 步`;
    back.hidden = at === 0;
    next.hidden = at === steps.length - 1;
    done.hidden = !next.hidden;
    if (!way) return;
    const title = steps[at].firstElementChild;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    if (!calm.matches) {
      steps[at].animate({ opacity: [0, 1], translate: [`${way * 32}px 0`, '0 0'] }, { duration: 260, easing: 'cubic-bezier(.2,0,0,1)' });
    }
  }
  const go = (way) => {
    at += way;
    history.pushState(null, '', `#step-${at + 1}`);
    show(way);
  };
  back.onclick = () => go(-1);
  next.onclick = () => go(1);
  addEventListener('popstate', () => {
    const was = at;
    at = read();
    show(Math.sign(at - was));
  });
  show();
});
