// 「关于」页的合影：指着、点一下或用 Tab 选中画里的人，旁边浮出他的资料。
const team = document.querySelector('[data-team]');
if (team) {
  const people = [...team.querySelectorAll('[data-person]')];
  const GAP = 10;
  let shown = null;
  let timer = 0;

  /** 优先放在头顶上方，那里是墙；放不下就放到右边。始终留在画里。手机上由样式排在画的下面。 */
  const place = (person) => {
    const card = person.querySelector('.team-card');
    const spots = [...person.querySelectorAll('.team-spot')];
    const box = { left: Math.min(...spots.map((s) => s.offsetLeft)), top: Math.min(...spots.map((s) => s.offsetTop)),
      right: Math.max(...spots.map((s) => s.offsetLeft + s.offsetWidth)) };
    const fit = (value, size, room) => Math.max(GAP, Math.min(value, room - size - GAP));
    const above = box.top - card.offsetHeight - GAP;
    const x = above >= GAP ? (box.left + box.right - card.offsetWidth) / 2 : box.right + GAP;
    card.style.left = `${fit(x, card.offsetWidth, team.offsetWidth)}px`;
    card.style.top = `${Math.max(GAP, above >= GAP ? above : box.top + GAP)}px`;
  };
  const show = (person) => {
    clearTimeout(timer);
    if (person === shown) return;
    shown?.classList.remove('is-open');
    shown = person;
    if (person) { place(person); person.classList.add('is-open'); }
    team.classList.toggle('has-open', Boolean(person));
  };
  // 留一点时间，让鼠标能移到资料框里点链接。
  const later = (person, wait) => { clearTimeout(timer); timer = setTimeout(show, wait, person); };

  for (const person of people) {
    person.addEventListener('pointerover', (event) => {
      if (event.pointerType !== 'mouse') return;
      if (shown && shown !== person) later(person, 80); else show(person);
    });
    person.addEventListener('pointerout', (event) => { if (event.pointerType === 'mouse') later(null, 220); });
    person.addEventListener('focusin', () => show(person));
    person.addEventListener('click', () => show(person));
  }
  team.addEventListener('focusout', (event) => { if (event.relatedTarget && !team.contains(event.relatedTarget)) show(null); });
  document.addEventListener('pointerdown', (event) => { if (!event.target.closest('[data-person]')) show(null); });
  addEventListener('keydown', (event) => { if (event.key === 'Escape') show(null); });
  addEventListener('resize', () => { if (shown) place(shown); });
}
