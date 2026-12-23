// 功能进度页：按进度筛选，空的分类自动收起。
document.querySelectorAll('[data-filter-scope]').forEach((scope) => {
  const buttons = scope.querySelectorAll('[data-filter]');
  const topics = scope.querySelectorAll('[data-topic]');
  const status = scope.querySelector('[data-filter-status]');
  let current = 'all';

  function apply(next) {
    current = next === current ? 'all' : next;
    let shown = 0;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === current)));
    topics.forEach((topic) => {
      let n = 0;
      topic.querySelectorAll('[data-status]').forEach((item) => {
        item.hidden = current !== 'all' && item.dataset.status !== current;
        if (!item.hidden) { n += 1; shown += 1; }
      });
      topic.hidden = n === 0;
      const count = topic.querySelector('[data-count]');
      if (count) count.textContent = `${n} 项`;
    });
    if (status) status.textContent = `显示 ${shown} 项功能`;
  }

  buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.filter)));
});
