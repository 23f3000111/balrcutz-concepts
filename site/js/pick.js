/* A dropdown in the site's own colours (the browser's own list is grey and cannot be styled). It sits on top of a real <select>, which
   stays the source of truth: BC.pick(select). Options may carry data-end (right side), data-sub (second line) and data-img.
   Keyboard: arrows, Home, End, type to find, Enter or Space to choose, Escape to close. */
(() => {
  const BC = window.BC, { h, $ } = BC;
  let n = 0;
  BC.pick = (sel) => {
    const id = 'pick-' + (++n), box = sel.closest('.bf'), label = box.querySelector('span');
    label.id = id + '-l';
    const val = h('span.pk-val', { id: id + '-v' });
    const btn = h('button.pk-btn', { type: 'button', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': id, 'aria-labelledby': id + '-l ' + id + '-v' }, val);
    const list = h('div.pk-list', { id, role: 'listbox', 'aria-labelledby': id + '-l', 'data-lenis-prevent': true, hidden: true });
    sel.hidden = true;
    box.append(btn);
    ($('main') || document.body).append(list); // inside a landmark; fixed, so nothing clips it
    let at = -1, rows = [], typed = '', timer = 0;

    const sync = () => { const o = sel.selectedOptions[0]; val.textContent = o ? o.textContent : ''; };
    function build() {
      rows = [];
      const row = (o) => {
        const r = h('div.pk-opt', { role: 'option', id: id + '-' + rows.length, 'aria-selected': String(o.selected) }, [
          o.dataset.img ? h('img', { src: o.dataset.img, alt: '', width: 36, height: 36 }) : null,
          h('span.pk-t', [h('b', o.dataset.name || o.textContent), o.dataset.sub ? h('small', o.dataset.sub) : null]), o.dataset.end ? h('span.pk-e', o.dataset.end) : null]);
        r.addEventListener('pointermove', () => mark(rows.indexOf(r)));
        r.addEventListener('click', () => choose(o));
        r.__o = o; rows.push(r); return r;
      };
      list.replaceChildren(...Array.from(sel.children).map((c) => (c.tagName === 'OPTGROUP' ? h('div.pk-group', { role: 'group', 'aria-label': c.label }, [h('p', { 'aria-hidden': 'true' }, c.label), ...Array.from(c.children).map(row)]) : row(c))));
    }
    function mark(i, scroll) {
      if (i < 0 || i >= rows.length) return;
      if (rows[at]) rows[at].classList.remove('is-at');
      at = i; rows[i].classList.add('is-at');
      btn.setAttribute('aria-activedescendant', rows[i].id);
      if (scroll) rows[i].scrollIntoView({ block: 'nearest' });
    }
    /* under the field, or above it when there is more room there */
    function place() {
      const r = box.getBoundingClientRect(), below = innerHeight - r.bottom - 20, above = r.top - 84, up = below < Math.min(300, list.scrollHeight) && above > below;
      const w = Math.max(r.width, 250);
      Object.assign(list.style, { left: Math.max(10, Math.min(r.left, innerWidth - w - 10)) + 'px', width: Math.min(w, innerWidth - 20) + 'px', maxHeight: Math.min(400, up ? above : below) + 'px', top: up ? 'auto' : r.bottom + 10 + 'px', bottom: up ? innerHeight - r.top + 10 + 'px' : 'auto' });
      list.classList.toggle('is-up', up);
    }
    const isOpen = () => !list.hidden;
    function open() { if (isOpen()) return; build(); list.hidden = false; place(); btn.setAttribute('aria-expanded', 'true'); box.classList.add('is-open'); mark(Math.max(0, sel.selectedIndex)); rows[at].scrollIntoView({ block: 'nearest' }); }
    function close() { if (!isOpen()) return; list.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); box.classList.remove('is-open'); }
    function choose(o) { close(); if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } sync(); btn.focus({ preventScroll: true }); }

    box.addEventListener('click', (e) => { if (e.target.closest('.pk-btn') || e.target === box || e.target === label) { e.preventDefault(); isOpen() ? close() : open(); btn.focus({ preventScroll: true }); } });
    btn.addEventListener('keydown', (e) => {
      const k = e.key;
      if (k === 'Tab') return close();
      if (k === 'Escape') { if (isOpen()) { e.preventDefault(); close(); } return; }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(k)) {
        e.preventDefault();
        if (!isOpen()) return open();
        if (k === 'Enter' || k === ' ') return choose(rows[at].__o);
        return mark(k === 'Home' ? 0 : k === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, at + (k === 'ArrowDown' ? 1 : -1))), true);
      }
      if (k.length === 1 && !e.ctrlKey && !e.metaKey) { open(); clearTimeout(timer); typed += k.toLowerCase(); timer = setTimeout(() => { typed = ''; }, 700); mark(rows.findIndex((r) => r.__o.textContent.toLowerCase().startsWith(typed)), true); }
    });
    document.addEventListener('pointerdown', (e) => { if (isOpen() && !list.contains(e.target) && !box.contains(e.target)) close(); });
    addEventListener('scroll', () => { if (isOpen()) place(); }, { passive: true });
    addEventListener('resize', close);
    sync();
    return { sync };
  };
})();
