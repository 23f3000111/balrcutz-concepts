/* The counter tablet. Left: the line. Right: one column per barber with a single big next step. Below: bookings due soon.
   In the live version this page sits behind staff login (section 14 of the spec); in the demo it is open.
   ?club=hartamas picks the club; the switch at the top changes it. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $ } = BC;
  const Q = BC.q, D = BC.data, MIN = 60000;
  let c = Q.bySlug(new URLSearchParams(location.search).get('club')) || BC.store.get('q.desk', 'jayaone');
  let openRow = null, last = '';
  const app = $('#app');
  if (Q.notReady(app)) return;
  const svcName = (id) => BC.svcAt(id, c).name;
  const mins = (from) => Math.max(0, Math.floor((Q.now() - from) / MIN));

  const WHY = {
    nobody: 'Nobody is waiting', only_away: 'Nobody checked in yet', booking_soon: 'Nobody fits before the next booking', barber_off: 'Off the floor', barber_busy: 'Already has a guest',
    not_called: 'That guest has already moved on', not_waiting: 'That guest has already moved on', already: 'That number is already in the queue', too_late: 'Can\'t finish that by 11pm', closed: 'The queue is paused', not_open: 'The queue opens at 10am', full: 'The queue is full',
  };
  /* Every tap here means a person is in charge, so the sample floor stops running itself */
  async function act(type, data) {
    if (Q.state(c).auto) await Q.demo.auto(c, false);
    const r = await Q.act(c, type, data);
    if (!r.ok) BC.toast(WHY[r.error] || 'That didn\'t go through. Try again.', 'warn');
    last = ''; draw();
    return r;
  }
  const btn = (label, cls, type, data, aria) => h('button.btn' + cls, { type: 'button', 'aria-label': aria || null, on: { click: (e) => { e.currentTarget.disabled = true; act(type, data); } } }, label);

  function top(s, sum) {
    return h('header.ct-top', [
      h('h1.sr-only', 'Staff desk, ' + D.clubs[c].name),
      h('img', { src: BC.asset('img/logo/mark-red-sm.png'), alt: 'BalrCutz', width: 42, height: 30 }),
      h('div.seg', { role: 'group', 'aria-label': 'Club' }, Q.clubs.map((x) => h('button', { type: 'button', 'aria-pressed': String(x === c), on: { click: () => { c = x; openRow = null; BC.store.set('q.desk', c); last = ''; draw(); } } }, D.clubs[x].name))),
      h('p.ct-now', [h('strong', Q.clock(Q.now())), h('span', sum.open ? (Q.round(sum.wait) ? Q.round(sum.wait) + ' min wait for a new guest' : 'No wait for a new guest') : Q.closedText(sum))]),
      h('button.btn.btn-line.btn-sm', { type: 'button', on: { click: () => act('queueOpen', { open: !s.open }) } }, s.open ? 'Pause the queue' : 'Open the queue'),
      h('button.btn.btn-red.btn-sm', { type: 'button', on: { click: walkIn } }, 'Add a walk-in'),
    ]);
  }

  /* ---------- the line ---------- */
  function lineList(s, E) {
    const est = E.estimate(s, Q.now()), list = E.line(s);
    return h('section.ct-line', [
      h('h2', list.length ? list.length + ' in the queue' : 'The queue is empty'),
      list.length ? h('ol', list.map((t, i) => {
        const e = est.byId[t.id], here = t.status === 'waiting', on = openRow === t.id;
        const place = here ? (t.out ? 'Stepped out' : 'Here') : t.heldAt ? 'Held until ' + Q.clock(t.heldAt + E.settings.holdMin * MIN) : 'Not here yet';
        return h('li', { class: on ? 'is-open' : '' }, [
          h('button.ct-row', { type: 'button', 'aria-expanded': String(on), on: { click: () => { openRow = on ? null : t.id; last = ''; draw(); const b = app.querySelector('[data-id="' + t.id + '"]'); if (b) b.focus({ preventScroll: true }); } }, data: { id: t.id } }, [
            h('strong.ct-code', t.code),
            h('span.ct-who', [h('b', t.name), h('small', svcName(t.svc) + (t.want ? ', wants ' + BC.barber(t.want).name : ''))]),
            h('span.ct-at', [h('b', e.start == null ? '' : e.wait <= 0 ? 'Now' : Q.clock(e.start)), h('small', { class: here && !t.out ? 'is-here' : 'is-away' }, place)]),
          ]),
          on ? h('div.ct-tools', [
            here ? btn('Not here', '.btn-line.btn-sm', 'uncheck', { id: t.id }) : btn('Check in', '.btn-white.btn-sm', 'checkIn', { id: t.id }),
            i ? btn('Move up', '.btn-line.btn-sm', 'move', { id: t.id, to: i - 1 }) : null,
            i < list.length - 1 ? btn('Move down', '.btn-line.btn-sm', 'move', { id: t.id, to: i + 1 }) : null,
            btn('Remove', '.btn-line.btn-sm', 'remove', { id: t.id }),
            h('p', ['Joined ' + Q.clock(t.joinedAt) + ({ door: ' at the door', web: ' on the website', desk: ' at the counter', late_booking: ', late for a booking' }[t.source] || ''), t.phone ? [', ', h('a', { href: BC.wa('', BC.q.phone(t.phone)), target: '_blank', rel: 'noopener' }, 'WhatsApp ' + t.phone)] : null, t.drops ? '. Missed one call' : null]),
          ]) : null,
        ]);
      })) : h('p.ct-empty', 'New guests appear here when they scan the door QR, join on the website, or you add them.'),
    ]);
  }

  /* ---------- the chairs ---------- */
  function chair(s, E, b, i) {
    const me = s.barbers[b.id], job = E.jobOf(s, b.id), on = E.onFloor(s, b.id, Q.now());
    let body;
    if (job) {
      const id = job.id || job.ref, sitting = job.status === 'in_chair', n = sitting ? mins(job.startedAt) : mins(job.calledAt);
      body = [
        h('p.ct-job', [h('strong', job.code || 'Booking'), h('b', job.name), h('span', svcName(job.svc))]),
        sitting ? h('div.ct-time', { class: n > job.dur ? 'is-over' : '' }, [h('span', n + ' of ' + job.dur + ' min'), h('i', h('i', { style: { width: Math.min(100, (n / job.dur) * 100) + '%' } }))])
          : h('p.ct-called', (n ? 'Called ' + n + ' min ago' : 'Just called') + (job.coming ? ', on their way' : '')),
        sitting ? btn('Done', '.btn-white.btn-big', 'done', { id }, 'Done with ' + job.name) : btn('Start', '.btn-green.btn-big', 'start', { id }, 'Start ' + job.name),
        sitting ? null : btn('No-show', '.btn-line.btn-sm', 'noShow', { id }),
      ];
    } else if (!on) body = [h('p.ct-idle', 'Off today'), btn('Put on the floor', '.btn-line.btn-sm', 'barber', { barber: b.id, status: 'available' })];
    else if (me.status === 'break') body = [h('p.ct-idle', 'On a break' + (me.backAt ? ' until ' + Q.clock(me.backAt) : '')), btn('Back now', '.btn-white.btn-big', 'barber', { barber: b.id, status: 'available' })];
    else {
      const p = Q.peek(c, b.id), nx = p.ticket || p.booking;
      body = [
        nx ? h('p.ct-job.is-next', [h('strong', nx.code || 'Booking'), h('b', nx.name), h('span', svcName(nx.svc))]) : h('p.ct-idle', WHY[p.error]),
        btn('Call next', '.btn-red.btn-big', 'callNext', { barber: b.id }, 'Call next for ' + b.name),
        h('div.ct-pair', [btn('Break', '.btn-line.btn-sm', 'barber', { barber: b.id, status: 'break', backAt: Q.now() + 30 * MIN }, 'Start a 30 minute break for ' + b.name), btn('Off', '.btn-line.btn-sm', 'barber', { barber: b.id, status: 'off' }, b.name + ' is off for the day')]),
      ];
      if (!nx) body[1].disabled = true;
    }
    return h('article.ct-chair', { data: { status: job ? job.status : on ? me.status : 'off' } }, [h('header', [h('img', { src: BC.asset('img/team/' + b.id + '-sq.webp'), alt: '', width: 48, height: 48 }), h('div', [h('h3', b.name), h('small', 'Chair ' + (i + 1))])]), ...body]);
  }

  /* ---------- bookings ---------- */
  function books(s) {
    const t = Q.now();
    const list = s.bookings.filter((b) => ['booked', 'arrived'].includes(b.status) && b.start < t + 120 * MIN).sort((a, b) => a.start - b.start);
    return h('section.ct-books', [h('h2', 'Bookings in the next 2 hours'), list.length ? h('ul', list.map((b) => {
      const late = Math.floor((t - b.start) / MIN);
      return h('li', [h('strong', Q.clock(b.start)), h('span', [h('b', b.name), h('small', svcName(b.svc) + ' with ' + BC.barber(b.barber).name)]),
        b.status === 'arrived' ? h('em', 'Here') : h('span.ct-late', [late > 0 ? h('small', late + ' min late, queue at 10') : null, btn('Arrived', '.btn-white.btn-sm', 'arrived', { ref: b.ref }, b.name + ' has arrived')])]);
    })) : h('p.ct-empty', 'None. Every chair is open for walk-ins.')]);
  }

  function walkIn() {
    const err = h('p.fl-err', { role: 'alert' });
    const opt = (v, t) => h('option', { value: v }, t);
    const E = Q.engine(c), s = Q.state(c);
    const f = h('form', { on: { submit: async (e) => {
      e.preventDefault();
      const d = new FormData(f), name = String(d.get('name')).trim();
      if (!name) { err.textContent = 'Add a name to call out.'; f.elements.namedItem('name').focus(); return; }
      if (Q.state(c).auto) await Q.demo.auto(c, false);
      const r = await Q.act(c, 'join', { name, svc: d.get('svc'), want: d.get('want') || null, phone: '', here: true, source: 'desk' });
      if (!r.ok) { err.textContent = (WHY[r.error] || 'That didn\'t go through') + '.'; return; }
      dlg.close(); BC.toast(name + ' is ' + r.ticket.code); last = ''; draw();
    } } }, [
      h('h2.fl-title', 'Add a walk-in'),
      h('div.fl-field', [h('label', { for: 'wi-name' }, 'Name'), h('input', { id: 'wi-name', name: 'name', autocomplete: 'off' })]),
      h('div.fl-field', [h('label', { for: 'wi-svc' }, 'Service'), h('select', { id: 'wi-svc', name: 'svc' }, BC.menu(c).filter(Q.queueable).map((m) => opt(m.id, m.name + ', ' + BC.money(m.price))))]),
      h('div.fl-field', [h('label', { for: 'wi-want' }, 'Barber'), h('select', { id: 'wi-want', name: 'want' }, [opt('', 'First free barber')].concat(BC.teamAt(c).filter((b) => E.onFloor(s, b.id, Q.now())).map((b) => opt(b.id, b.name))))]),
      err, h('div.ct-pair', [h('button.btn.btn-red.btn-big', { type: 'submit' }, 'Give a number'), h('button.btn.btn-line.btn-big', { type: 'button', on: { click: () => dlg.close() } }, 'Cancel')]),
    ]);
    f.elements.namedItem('svc').value = 'cut-wash';
    const dlg = h('dialog.ct-dialog.fl', { 'aria-label': 'Add a walk-in', on: { close: () => dlg.remove() } }, f);
    document.body.append(dlg);
    dlg.showModal();
  }

  function draw() {
    const s = Q.state(c), E = Q.engine(c), sum = Q.summary(c);
    const page = h('div.ct-page', [
      top(s, sum),
      CFG.demo ? h('p.ct-demo', s.auto
        ? ['Demo: sample staff are running this floor. Press any button to take over.']
        : ['Demo: you\'re running this floor. ', h('button.link', { type: 'button', on: { click: () => Q.demo.auto(c, true) } }, 'Let it run itself')]) : null,
      h('div.ct-main', [lineList(s, E), h('div.ct-floor', [h('div.ct-chairs', { class: 'is-' + BC.teamAt(c).length }, BC.teamAt(c).map((b, i) => chair(s, E, b, i))), books(s)])]),
      h('footer.ct-foot', [h('button.link', { type: 'button', 'data-desk': 'booking' }, 'All bookings, leads and chats'), h('a.link', { href: '../tv/?club=' + CFG.clubs[c].slug }, 'TV board'), h('a.link', { href: '../qr/' }, 'Print the door QR')]),
    ]);
    const html = page.outerHTML;
    if (html === last) return;
    /* keep the finger where it was */
    const a = document.activeElement, label = a && app.contains(a) ? a.getAttribute('aria-label') || a.textContent : null;
    const scroll = (app.querySelector('.ct-line ol') || {}).scrollTop || 0;
    last = html;
    app.replaceChildren(page);
    const ol = app.querySelector('.ct-line ol'); if (ol) ol.scrollTop = scroll;
    if (label) { const same = BC.$$('button, a', app).find((x) => (x.getAttribute('aria-label') || x.textContent) === label); if (same) same.focus({ preventScroll: true }); }
  }
  draw();
  Q.on(draw);
})();
