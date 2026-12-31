/* The page behind the door QR and the WhatsApp links, in the same panel as the website's queue sheet.
   queue/?club=jaya-one&k=KEY   scanned at the door: checks in the ticket or booking this phone already has, or starts the
                                join steps with the club filled in and the guest marked as here
   queue/?club=..&t=ID&s=SECRET a live ticket         queue/  the guest's own ticket, or the join steps */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $ } = BC;
  const Q = BC.q, D = BC.data;
  const app = $('#app');
  if (Q.notReady(app)) return;
  const url = new URLSearchParams(location.search), club = Q.bySlug(url.get('club')), atDoor = Q.doorOk(club, url.get('k'));
  const panel = h('div.qpanel');
  app.append(panel);
  let off = null;
  const stamp = (c, t) => history.replaceState(null, '', '?club=' + CFG.clubs[c].slug + '&t=' + t.id + '&s=' + t.secret);
  const opts = { page: true, onTicket: stamp, onClose: () => { location.href = '../'; }, book: (club, svc) => { location.href = BC.bookUrl({ club, svc, step: svc ? 2 : null }); } };
  const message = (title, text, acts) => { if (off) { off(); off = null; } panel.replaceChildren(h('section.qstep', h('div.up.is-quiet', [h('h1.qs-h', title), h('p', text), ...acts]))); };
  const site = () => h('a.btn.btn-ghost', { href: '../' }, 'Back to the site');

  function start(preset) {
    if (!preset.ticket && !Q.clubs.some((c) => (!preset.club || c === preset.club) && Q.canJoin(c, 'cut-dry').ok)) {
      const s = Q.summary(preset.club || Q.clubs[0]);
      return message(Q.closedText(s) + '.', s.reason === 'not_open' ? 'Both clubs open at 10am every day. You can book a chair for later now.' : 'We can’t fit another cut in right now. Book a chair and it’s yours.', [h('a.btn.btn-red', { href: '../book/' }, 'Book a chair'), site()]);
    }
    BC.queue.mount(panel, preset, opts);
  }
  function booked(c, ref) {
    const b = Q.state(c).bookings.find((x) => x.ref === ref), who = BC.barber(b.barber).name, here = b.status !== 'booked';
    message(here ? 'You’re checked in.' : 'Welcome in, ' + BC.firstName(b.name) + '.', here ? who + ' has you at ' + Q.clock(b.start) + '. Take a seat and we’ll call your name.' : 'You’re booked with ' + who + ' at ' + Q.clock(b.start) + '. We hold the chair for 10 minutes.',
      [here ? null : h('button.btn.btn-red', { type: 'button', on: { click: async () => { await Q.act(c, 'arrived', { ref }); booked(c, ref); } } }, 'I’m here'), site()].filter(Boolean));
    /* booked but too late: the booking has just become a queue ticket */
    off = Q.on(() => { const m = Q.mine(c); if (m && m.ticket.booking === ref) { off(); off = null; stamp(c, m.ticket); start({ club: c, ticket: m.ticket.id }); } });
  }
  (async () => {
    if (url.get('t')) { const f = club && Q.find({ club, id: url.get('t'), secret: url.get('s') }); return f ? start({ club, ticket: f.ticket.id }) : start({ club: club || Q.clubs[0], ticket: 'none' }); }
    const mine = Q.mine(club || undefined);
    if (mine) { if (atDoor && mine.ticket.status === 'remote') await Q.act(mine.club, 'checkIn', { id: mine.ticket.id }); stamp(mine.club, mine.ticket); return start({ club: mine.club, ticket: mine.ticket.id }); }
    const bk = atDoor && Q.myBooking(club);
    if (bk) return booked(bk.club, bk.booking.ref);
    start({ club, door: atDoor });
  })();
})();
