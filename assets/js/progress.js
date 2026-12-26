// 功能进度页：按项目类型筛选，空的分类自动收起。
document.querySelectorAll('[data-filter-scope]').forEach((scope) => {
  const buttons = scope.querySelectorAll('[data-kind-filter]');
  const topics = scope.querySelectorAll('[data-topic]');
  const result = scope.querySelector('[data-result-status]');
  let current = 'all';

  function apply(next) {
    current = next === current ? 'all' : next;
    let shown = 0;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kindFilter === current)));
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
  }

  buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.kindFilter)));
});
