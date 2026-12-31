// 功能进度页：按项目类型筛选，空的分类自动收起。
document.querySelectorAll('[data-filter-scope]').forEach((scope) => {
  const buttons = scope.querySelectorAll('[data-kind-filter]');
  const topics = scope.querySelectorAll('[data-topic]');
  const mix = scope.querySelectorAll('[data-mix]');
  const result = scope.querySelector('[data-result-status]');
  let current = 'all';
  let latest = null;

  function apply(next) {
    current = next === current ? 'all' : next;
    let shown = 0;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kindFilter === current)));
    mix.forEach((part) => part.toggleAttribute('data-off', current !== 'all' && part.dataset.mix !== current));
    topics.forEach((topic) => {
      let n = 0;
      topic.querySelectorAll('[data-kind]').forEach((item) => {
        item.hidden = current !== 'all' && item.dataset.kind !== current;
        if (!item.hidden) { n += 1; shown += 1; }
      });
      topic.hidden = n === 0;
      const count = topic.querySelector('[data-count]');
      if (count) count.textContent = `${n} 项`;
    });
    if (result) result.textContent = `显示 ${shown} 项研发内容`;
    // 筛选记在这条浏览记录里，从功能页退回来时还是原来的样子。
    history.replaceState({ kind: current }, '');
  }

  /** 留下的条目滑到新位置，其余淡出。名字只在这一刻加上，免得拖慢换页。 */
  function animate(next) {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(next);
    const moving = [...scope.querySelectorAll('.feature, .topic h2')];
    // 只给画面里的起名：看不见的不用动，手机上也不会卡。
    const name = () => moving.forEach((el, i) => {
      const box = el.getBoundingClientRect();
      el.style.viewTransitionName = box.height && box.bottom > 0 && box.top < innerHeight ? `item-${i}` : '';
    });
    name();
    const root = document.documentElement;
    root.classList.add('is-sorting');
    const clear = () => {
      if (change !== latest) return;
      root.classList.remove('is-sorting');
      moving.forEach((el) => { el.style.viewTransitionName = ''; });
    };
    const change = document.startViewTransition(() => { apply(next); name(); });
    latest = change;
    // 连着点两次或马上换页时，过渡会被跳过，结果照样生效。
    change.ready.catch(() => {});
    change.finished.then(clear, clear);
  }

  buttons.forEach((b) => b.addEventListener('click', () => animate(b.dataset.kindFilter)));
  const kept = history.state?.kind;
  if (kept && kept !== 'all' && [...buttons].some((b) => b.dataset.kindFilter === kept)) apply(kept);
});
