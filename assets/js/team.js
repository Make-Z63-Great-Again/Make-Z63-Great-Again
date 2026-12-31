// 「关于」页：合影里的人和右边的名单互相对应。指着哪个，另一边就亮起来；点画里的人，选中并把名单滚到他那里。
const team = document.querySelector('[data-team]');
if (team) {
  const all = [...team.querySelectorAll('[data-person]')];
  const mark = (name, id) => all.forEach((el) => el.classList.toggle(name, el.dataset.person === id));
  const at = (event) => event.target.closest?.('[data-person]');
  let picked = null;
  const pick = (id) => { picked = id; mark('is-picked', id); };
  team.addEventListener('pointerover', (event) => { if (event.pointerType === 'mouse') mark('is-near', at(event)?.dataset.person); });
  team.addEventListener('pointerleave', () => mark('is-near', null));
  team.addEventListener('focusin', (event) => mark('is-near', at(event)?.dataset.person));
  team.addEventListener('focusout', () => mark('is-near', null));
  team.addEventListener('click', (event) => {
    const el = at(event);
    if (!el || event.target.closest('a')) return;
    const id = el.dataset.person;
    pick(picked === id ? null : id);
    if (picked && el.matches('button')) team.querySelector(`li[data-person="${id}"]`).scrollIntoView({ block: 'nearest' });
  });
  addEventListener('keydown', (event) => { if (event.key === 'Escape') pick(null); });
}
