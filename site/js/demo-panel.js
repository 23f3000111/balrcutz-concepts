/* The small Demo panel: move the shop's clock, play the door QR, and jump between the screens. Not part of the design;
   config.js demo: false removes it. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  if (!CFG.demo) return;
  const { h } = BC, Q = BC.q;
  const base = document.documentElement.dataset.base || '';
  const btn = (label, fn) => h('button', { type: 'button', on: { click: fn } }, label);
  const time = h('strong');
  const scan = btn('Scan the door QR', async () => { const m = Q.mine(); if (m) await Q.act(m.club, 'checkIn', { id: m.ticket.id }); });
  const shut = h('p.demo-shut');
  const box = h('details.demo', [
    h('summary', ['Demo', time]),
    h('div.demo-body', [
      h('p', 'Sample guests, running on this device only. These controls are not part of the website.'),
      shut,
      h('div.demo-row', [btn('Skip 5 min', () => Q.demo.skip(5)), btn('Set to 5:20 pm', () => Q.demo.setClock(1040)), scan]),
      h('div.demo-row', [h('a', { href: base || './' }, 'Website'), h('a', { href: base + 'desk/' }, 'Staff desk'), h('a', { href: base + 'tv/' }, 'TV board'), h('a', { href: base + 'qr/' }, 'Door QR')]),
      h('div.demo-row', [btn('Start the demo again', async () => { await Q.demo.reset(); location.href = location.pathname; }), h('a', { href: (base || './') + '?demo=off' }, 'Leave the demo')]),
    ]),
  ]);
  const draw = () => {
    time.textContent = Q.clock(Q.now());
    const m = Q.mine();
    scan.hidden = !(m && m.ticket.status === 'remote');
    const open = Q.clubs.some((c) => Q.summary(c).open);
    shut.hidden = open;
    shut.textContent = 'The shop is closed at this hour, so the queue is too. Set the clock to 5:20 pm to see it busy.';
  };
  document.body.append(box);
  document.addEventListener('click', (e) => { if (box.open && !box.contains(e.target)) box.open = false; });
  /* someone opening the demo link after hours should still see a busy shop */
  if (new URLSearchParams(location.search).get('demo') === 'on' && !Q.clubs.some((c) => Q.summary(c).open)) Q.demo.setClock(1040);
  draw();
  Q.on(draw);
})();
