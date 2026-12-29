/* The board on the wall: who is on now, the next five numbers, the wait, and the QR to join. Numbers only, never names.
   ?club=hartamas picks the club. Full screen on any TV browser. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $ } = BC;
  const Q = BC.q, D = BC.data;
  if (Q.notReady($('#app'))) return;
  const c = Q.bySlug(new URLSearchParams(location.search).get('club')) || 'jayaone';
  const other = Q.clubs.find((x) => x !== c);
  const url = new URL('../queue/?club=' + CFG.clubs[c].slug + '&k=' + CFG.clubs[c].doorKey + '&src=tv' + (CFG.demo ? '&demo=on' : ''), location.href).href;
  document.title = D.clubs[c].name + ' board | BalrCutz';

  const rows = BC.teamAt(c).map((b, i) => { const led = BC.led('', { min: 5 }), state = h('span.tv-state'); return { b, led, state, el: h('li', [led, h('div', [h('strong', b.name), h('span', 'Chair ' + (i + 1)), state])]) }; });
  const next = h('ol.tv-next'), wait = BC.led('--', { min: 2 }), unit = h('p'), clock = h('p.tv-clock');
  const qr = BC.pay.qrSvg(url, 220);
  qr.setAttribute('aria-label', 'QR code to join the queue');
  $('#app').append(h('div.tv', [
    h('header', [h('img', { src: BC.asset('img/logo/mark-red.png'), alt: '', width: 84, height: 60 }), h('h1', ['BalrCutz ', D.clubs[c].name]), clock]),
    h('section.tv-on', [h('h2', 'Now on'), h('ul', { class: 'is-' + rows.length }, rows.map((r) => r.el))]),
    h('section.tv-up', [h('h2', 'Next'), next]),
    h('footer', [h('div.tv-wait', [wait, unit]), h('div.tv-join', [qr, h('p', [h('strong', 'Scan to take a number'), h('span', 'No app needed')])])]),
  ]), CFG.demo ? h('a.tv-other', { href: '?club=' + CFG.clubs[other].slug }, 'Show ' + D.clubs[other].name) : null);

  function draw() {
    const s = Q.summary(c);
    clock.textContent = Q.clock(s.at);
    rows.forEach((r) => {
      const on = s.serving.find((x) => x.barber === r.b.id), b = s.barbers.find((x) => x.id === r.b.id);
      const up = on && on.status === 'called', word = on && on.code === 'Booking';
      r.led.set(on && !word ? on.code : ' _   ', { tone: up ? 'green' : 'red', label: on ? on.code : 'Free' });
      r.el.dataset.status = up ? 'called' : on ? 'cutting' : b.status;
      r.state.textContent = up ? (word ? 'Booked guest, please come up' : 'Please come up') : on ? (word ? 'Booked guest' : 'In the chair') : b.status === 'available' ? 'Free' : b.status === 'break' ? 'On a break' : 'Off today';
    });
    const list = s.next.slice(0, 5);
    const html = list.map((x) => x.code).join();
    if (next.dataset.k !== html) { next.dataset.k = html; next.replaceChildren(...(list.length ? list.map((x) => h('li', x.code)) : [h('li.is-none', 'Nobody waiting')])); }
    const n = s.open ? Q.round(s.wait) : null;
    if (s.open) wait.set(n > 120 ? '120+' : n, { tone: n ? 'red' : 'green', label: n + ' minutes' }); else wait.set('--', { tone: 'off', label: 'Closed' });
    unit.textContent = s.open ? 'min wait if you join now' : Q.closedText(s);
  }
  draw();
  Q.on(draw);
})();
