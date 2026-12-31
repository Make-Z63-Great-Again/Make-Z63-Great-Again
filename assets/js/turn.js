// 换页时让列表里的名称和详情页的标题连起来：进去时移到标题，出来时移回原来那一行。
// 要赶在第一次绘制之前登记，所以在 <head> 里直接载入，不加 defer。
{
  const root = document.documentElement;
  const path = (url) => (url ? new URL(url, location.href).pathname : '');
  const title = () => document.querySelector('.doc > h1');
  const rows = () => [...document.querySelectorAll('.feature, .guide-list a')];
  /** 列表里指向这个地址的那一行的名称。被筛掉的不算。 */
  const nameOf = (to) => rows().find((row) => !row.hidden && path(row.href) === to)?.querySelector('strong');
  const onScreen = (el) => {
    const box = el.getBoundingClientRect();
    return box.bottom > 56 && box.top < innerHeight;
  };
  /** 过渡期间才起名，结束就去掉，免得下次重名。 */
  const during = (el, name, change) => {
    el.style.viewTransitionName = name;
    const clear = () => { el.style.viewTransitionName = ''; };
    change.finished.then(clear, clear);
  };

  let clicked = '';
  addEventListener('click', (e) => { clicked = e.target.closest?.('a[href]')?.href ?? ''; }, true);

  // 离开这一页
  addEventListener('pageswap', (e) => {
    try { sessionStorage.setItem('from', location.pathname); } catch { /* 没有存储也只是少一段过渡 */ }
    if (!e.viewTransition) return;
    const head = title();
    if (head) {
      // 读到下面时标题早已滚出画面，就不从远处飞回来了。
      if (!onScreen(head)) during(head, 'none', e.viewTransition);
      return;
    }
    const name = nameOf(path(e.activation?.entry?.url ?? clicked));
    if (name) during(name, 'title', e.viewTransition);
  });

  // 来到这一页
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    let from = path(window.navigation?.activation?.from?.url);
    try { from ||= sessionStorage.getItem('from') ?? ''; } catch { /* 同上 */ }
    if (title()) {
      // 从列表进来：标题由过渡带过来，不再自己入场。
      if (['/progress/', '/guides/'].includes(from)) {
        root.classList.add('is-carried', 'is-entering');
        const settled = () => root.classList.remove('is-entering');
        e.viewTransition.finished.then(settled, settled);
      }
      return;
    }
    const name = nameOf(from);
    if (!name) return;
    // 退回列表：列表本来就在那里，不重演入场；详情页向下退开。
    root.classList.add('is-carried', 'is-returning');
    const done = () => root.classList.remove('is-returning');
    e.viewTransition.finished.then(done, done);
    if (!onScreen(name)) name.scrollIntoView({ block: 'center', behavior: 'instant' });
    during(name, 'title', e.viewTransition);
  });

  // “← 全部功能”：上一页就是那个列表时，直接退回去，滚动位置和筛选都还在。
  addEventListener('click', (e) => {
    const link = e.target.closest?.('.back a');
    if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const nav = window.navigation;
    const last = nav?.entries?.()[nav.currentEntry.index - 1];
    // 较旧的 Safari 没有 navigation，用来路代替。
    if (path(last ? last.url : !nav && document.referrer) !== path(link.href)) return;
    e.preventDefault();
    history.back();
  });
}
