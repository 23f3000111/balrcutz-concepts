/* The live queue the pages talk to (BC.q). In this demo it keeps today's queue in the browser and shares it between tabs, so the
   website, a guest's ticket, the staff desk and the TV board all move together on one device.

   To go live, rewrite this file against the API in section 9 of the spec. send() becomes the POST routes; summary, canJoin, view
   and peek must be answered by the server, because the full day read() returns holds names and phone numbers that must never
   reach the public. queue-core.js can run there as it is. */
(() => {
  const BC = window.BC, BCQ = window.BCQ, CFG = window.BC_SITE, Demo = window.BCDemo;
  const MIN = BCQ.MIN;
  const clubs = Object.keys(CFG.clubs);
  const ready = !!(CFG.demo || CFG.backend);
  const engines = {}, seen = {}, cache = {}, listeners = [];

  clubs.forEach((c) => {
    engines[c] = BCQ.engine({
      club: c, clubName: BC.data.clubs[c].name, prefix: CFG.clubs[c].prefix, team: BC.teamAt(c),
      svc: (id) => { const v = BC.svcAt(id, c); return v ? { dur: v.dur, bookOnly: CFG.bookOnly.includes(v.cat) } : null; },
      settings: { openMin: BC.data.brand.open, closeMin: BC.data.brand.close },
    });
  });

  /* ---------- shop time ---------- */
  const now = () => Date.now() + (CFG.demo ? BC.store.get('q.offset', 0) : 0);
  /* The booking calendar shares the shop's clock, whatever time zone the visitor's phone is in */
  BC.nowMins = () => BCQ.kl(now()).min;
  BC.today = () => BC.fromIso(BCQ.kl(now()).date);

  /* ---------- storage ---------- */
  const key = (c) => 'bc.q.' + c;
  function load(c) {
    let raw = null;
    try { raw = localStorage.getItem(key(c)); } catch (e) { raw = seen[c]; }
    if (raw && raw === seen[c] && cache[c]) return cache[c];
    try { cache[c] = raw ? JSON.parse(raw) : null; } catch (e) { cache[c] = null; }
    seen[c] = raw;
    return cache[c];
  }
  function save(c, s) {
    cache[c] = s;
    seen[c] = JSON.stringify(s);
    try { localStorage.setItem(key(c), seen[c]); } catch (e) { /* private window: this tab only */ }
  }

  /* Bring a club's day up to the current minute */
  function catchUp(c, s) {
    const E = engines[c], t = now(), today = BCQ.kl(t).date;
    if (!s || s.date !== today || s.v !== 1) {
      s = CFG.demo ? Demo.day(E, BC.teamAt(c), c, today) : E.blank(today);
      /* bookings already made on this device for today */
      BC.store.get('q.bookings', []).filter((b) => b.club === c && b.date === today).forEach((b) => s.bookings.push(toBlock(b)));
    }
    let at = s.clock;
    const end = Math.floor(t / MIN) * MIN;
    while (at + MIN <= end) {
      at += MIN;
      E.tick(s, at);
      if (s.auto) Demo.minute(E, BC.teamAt(c), s, at);
    }
    s.clock = Math.max(s.clock, at);
    return s;
  }
  function toBlock(b) { return { ref: b.ref, barber: b.barber, svc: b.svc, dur: b.dur, start: BCQ.at(b.date, b.time), status: 'booked', name: b.name, phone: b.phone }; }

  /* One writer at a time, across tabs */
  const lock = (fn) => (navigator.locks && navigator.locks.request ? navigator.locks.request('bc-queue', fn) : Promise.resolve().then(fn));
  const tell = () => { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); };

  function read(c) {
    const s = load(c);
    if (s && s.date === BCQ.kl(now()).date && s.clock + MIN > now()) return s;
    const next = catchUp(c, s ? JSON.parse(JSON.stringify(s)) : null);
    save(c, next);
    return next;
  }
  function send(c, type, data) {
    if (!ready) return Promise.resolve({ ok: false, error: 'soon' });
    return lock(() => {
      const s = JSON.parse(JSON.stringify(read(c)));
      const r = engines[c].act(s, type, data, now());
      if (r.ok || type === 'callNext') { save(c, s); tell(); }
      return r;
    });
  }

  /* ---------- the guest's own ticket on this phone ---------- */
  const mineList = () => BC.store.get('q.mine', []);
  function remember(m) { BC.store.set('q.mine', [m].concat(mineList().filter((x) => (x.id || x.ref) !== (m.id || m.ref))).slice(0, 8)); }
  function find(m) {
    if (!engines[m.club]) return null;
    const s = read(m.club);
    const t = m.id ? s.tickets.find((x) => x.id === m.id && x.secret === m.secret) : s.tickets.find((x) => x.booking === m.ref);
    return t ? { club: m.club, ticket: t } : null;
  }
  /* The newest ticket still in play, at one club or either */
  function mine(club) {
    for (const m of mineList()) {
      if (club && m.club !== club) continue;
      const f = find(m);
      if (f && engines[f.club].active(f.ticket)) return f;
    }
    return null;
  }

  function view(club, id) {
    const s = read(club), E = engines[club], t = s.tickets.find((x) => x.id === id);
    if (!t) return null;
    const est = E.estimate(s, now()), e = est.byId[id] || null;
    return {
      club, ticket: t, ahead: e ? e.ahead : 0, wait: e ? e.wait : 0, start: e ? e.start : null, barber: t.barber || (e && e.barber),
      before: e ? est.order.slice(0, est.order.findIndex((o) => o.id === id)).filter((o) => o.start != null && e.start != null && o.start <= e.start).map((o) => o.code) : [],
      wantGone: !!t.want && !E.onFloor(s, t.want, now()),
      holdUntil: t.heldAt ? t.heldAt + E.settings.holdMin * MIN : null,
      callUntil: t.calledAt && t.status === 'called' ? t.calledAt + E.settings.graceMin * MIN : null,
      canPass: !t.passed && E.line(s).some((x) => x.status === 'waiting'),
      soon: !!e && E.nearly(e),
      messages: s.outbox.filter((m) => m.ticket === id),
      chair: t.barber ? BC.teamAt(club).findIndex((b) => b.id === t.barber) + 1 : null,
    };
  }

  BC.q = {
    now,
    clubs,
    engine: (c) => engines[c],
    state: read,
    ready,
    summary(c) {
      const s = engines[c].summary(read(c), now());
      return ready ? s : Object.assign(s, { open: false, reason: 'soon', wait: null, waiting: 0, serving: [], next: [], barbers: s.barbers.map((b) => ({ id: b.id, on: true, status: 'unknown', open: false, wait: null })) });
    },
    canJoin: (c, svc, want) => (ready ? engines[c].canJoin(read(c), now(), svc, want) : { ok: false, reason: 'soon' }),
    bySlug: (slug) => clubs.find((c) => CFG.clubs[c].slug === slug) || null,
    doorOk: (c, k) => !!c && k === CFG.clubs[c].doorKey,
    queueable: (v) => !CFG.bookOnly.includes(v.cat),
    async join(c, d) {
      const r = await send(c, 'join', d);
      if (r.ok) { remember({ club: c, id: r.ticket.id, secret: r.ticket.secret }); tell(); } // again, now that this phone knows the ticket is its own
      return r;
    },
    act: send,
    /* Who this barber would get if someone pressed Call next now */
    peek: (c, barber) => { const s = JSON.parse(JSON.stringify(read(c))); return engines[c].act(s, 'callNext', { barber }, now()); },
    mine, view, find, remember,
    addBooking(rec) {
      const b = { ref: rec.ref, club: rec.club, barber: rec.barber, svc: rec.svc, dur: rec.dur, date: rec.date, time: rec.time, name: rec.name, phone: rec.phone };
      BC.store.set('q.bookings', BC.store.get('q.bookings', []).concat(b));
      remember({ club: rec.club, ref: rec.ref });
      return rec.date === BCQ.kl(now()).date ? send(rec.club, 'book', { booking: toBlock(b) }) : Promise.resolve();
    },
    /* A booking made on this phone for today, still waiting for its guest */
    myBooking(club) {
      const refs = mineList().filter((m) => m.ref && (!club || m.club === club));
      for (const m of refs) { const b = read(m.club).bookings.find((x) => x.ref === m.ref && (x.status === 'booked' || x.status === 'arrived')); if (b) return { club: m.club, booking: b }; }
      return null;
    },
    on(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i > -1) listeners.splice(i, 1); }; },
    /* The staff, TV, poster and ticket pages have nothing honest to show without a queue server */
    notReady(app) {
      if (ready) return false;
      const { h } = BC, base = document.documentElement.dataset.base || '';
      app.replaceChildren(h('div.up.is-quiet', [h('h1.qs-h', 'The live queue isn’t open yet'), h('p', 'You can walk in any day, 10am to 11pm, or book a chair.'), h('a.btn.btn-red', { href: base || './' }, 'Go to the website')]));
      return true;
    },
    ticketUrl: (base, c, t) => base + 'queue/?club=' + CFG.clubs[c].slug + '&t=' + t.id + '&s=' + t.secret,

    /* ---------- words every page shares ---------- */
    clock: (ms) => BC.clock(BCQ.kl(ms).min),
    round: BCQ.roundWait,
    digits: BCQ.digits,
    phone: (p) => '60' + BCQ.digits(p), // for a wa.me link
    /* the mockup's way of writing a wait */
    short(ms) { if (ms == null) return ''; if (ms <= 0) return 'No wait'; if (ms < 5 * MIN) return 'Any minute'; const n = BCQ.roundWait(ms); return n > 120 ? '2 hr+' : '~' + n + ' min'; },
    waitText(ms) {
      if (ms == null) return '';
      if (ms <= 0) return 'No wait';
      if (ms < 5 * MIN) return 'Any minute';
      const n = BCQ.roundWait(ms);
      return n > 120 ? 'Over 2 hours' : 'About ' + n + ' min';
    },
    closedText(sum) {
      return { soon: 'Walk in any day, 10am to 11pm', not_open: 'Queue opens at 10am', closed: 'Queue paused by the shop', full: 'Queue is full right now', too_late: 'Queue closed for tonight' }[sum.reason] || 'Queue closed for tonight';
    },
    statusText(b) {
      if (b.status === 'unknown') return '';
      if (b.status === 'off') return 'Off today';
      if (b.status === 'break') return b.backAt ? 'On break · back ' + BC.q.clock(b.backAt) : 'On break';
      if (b.status === 'cutting') { const n = BCQ.roundWait(b.freeAt - now()); return n ? 'Cutting · free in ~' + n + ' min' : 'Finishing a cut'; }
      /* idle, but nobody new fits before the next booking */
      if (b.wait > 5 * MIN && b.bookedAt) return 'Booked at ' + BC.q.clock(b.bookedAt);
      return 'Free now';
    },

    /* ---------- demo controls ---------- */
    demo: {
      /* Move the shop's clock. Going back in time starts the day again. */
      setClock(min) {
        return lock(() => {
          const real = Date.now(), target = BCQ.at(BCQ.kl(real).date, min);
          const back = target < now();
          BC.store.set('q.offset', target - real);
          if (back) wipe();
          clubs.forEach(read); tell();
        });
      },
      skip(mins) { return lock(() => { BC.store.set('q.offset', BC.store.get('q.offset', 0) + mins * MIN); clubs.forEach(read); tell(); }); },
      reset() { return lock(() => { ['q.offset', 'q.mine', 'q.bookings', 'taken', 'desk', 'chat', 'lead'].forEach(BC.store.del); wipe(); clubs.forEach(read); tell(); }); },
      auto(c, on) { return lock(() => { const s = JSON.parse(JSON.stringify(read(c))); s.auto = on; save(c, s); tell(); }); },
    },
  };
  function wipe() { clubs.forEach((c) => { try { localStorage.removeItem(key(c)); } catch (e) { /* ignore */ } seen[c] = undefined; cache[c] = null; }); }

  addEventListener('storage', (e) => { if (!e.key || e.key.indexOf('bc.q') === 0) tell(); });
  /* The clock moves for everyone; the day itself is only written once a minute */
  setInterval(() => {
    const stale = clubs.some((c) => { const s = load(c); return !s || s.clock + MIN <= now(); });
    if (stale) lock(() => clubs.forEach(read)).then(tell); else tell();
  }, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(() => clubs.forEach(read)).then(tell); });
})();
