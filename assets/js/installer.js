// 手动安装页：横向胶囊选项卡，内容按需加载。
document.querySelectorAll('[data-tab-group]').forEach((group) => {
  const tabs = Array.from(group.querySelectorAll('[data-tab]'));
  const panels = Array.from(group.querySelectorAll('[data-tab-panel]'));
  let current = null;

  function loadPanel(id) {
    const panel = panels.find((p) => p.dataset.tabPanel === id);
    if (!panel || panel.dataset.loaded === 'true') return panel;
    const tpl = group.querySelector(`template[data-tab-template="${id}"]`);
    if (tpl) {
      panel.appendChild(tpl.content.cloneNode(true));
      panel.dataset.loaded = 'true';
    }
    return panel;
  }

  function select(id) {
    current = id === current ? null : id;
    tabs.forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.dataset.tab === current));
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.tabPanel !== current;
    });
    if (current) loadPanel(current);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(index + delta + tabs.length) % tabs.length];
      next.focus();
      if (current !== next.dataset.tab) select(next.dataset.tab);
    });
  });
});
