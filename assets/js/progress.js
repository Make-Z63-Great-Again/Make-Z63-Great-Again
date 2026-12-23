document.querySelectorAll('[data-filter-scope]').forEach((panel) => {
  const buttons = panel.querySelectorAll('[data-filter]');
  const cards = panel.querySelectorAll('.card[data-status]');
  let current = 'all';

  function applyFilter(next) {
    current = (next !== 'all' && next === current) ? 'all' : next;

    buttons.forEach((btn) => {
      const active = btn.dataset.filter === current;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    cards.forEach((card) => {
      card.hidden = current !== 'all' && card.dataset.status !== current;
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
  });
});
