/* Bookings that share the queue's barbers (option A in section 8 of the spec). shared/js/booking.js still does the money, the
   calendar file and the records; this replaces where free times come from, so the calendar, the chat and the queue agree. */
(() => {
  const BC = window.BC, BCQ = window.BCQ, CFG = window.BC_SITE, Demo = window.BCDemo;
  const EVERY = 30, WINDOW = BC.book.WINDOW_DAYS;
  const { open, close } = BC.data.brand;

  const off = (barber, iso) => (iso === BC.iso(BC.today()) ? !onToday(barber) : CFG.demo && Demo.isOff(barber, iso));
  const onToday = (barber) => { const c = BC.barber(barber).club; return BC.q.engine(c).onFloor(BC.q.state(c), barber, BC.q.now()); };

  /* Minutes already taken on a barber's day */
  const memo = {};
  function busy(barber, iso) {
    const club = BC.barber(barber).club, out = [];
    if (iso === BC.iso(BC.today())) {
      BC.q.state(club).bookings.filter((b) => b.barber === barber && b.status !== 'converted').forEach((b) => { const m = BCQ.kl(b.start).min; out.push([m, m + b.dur]); });
    } else {
      if (CFG.demo) {
        const k = club + iso;
        memo[k] = memo[k] || Demo.bookings(BC.q.engine(club), BC.teamAt(club), club, iso);
        memo[k].filter((b) => b.barber === barber).forEach((b) => { const m = BCQ.kl(b.start).min; out.push([m, m + b.dur]); });
      }
      BC.store.get('taken', []).filter((x) => x.barber === barber && x.date === iso).forEach((x) => out.push([x.time, x.time + x.dur]));
    }
    if (CFG.demo) { const b = Demo.breakAt(BC.teamAt(club), barber, iso); out.push([b, b + 45]); }
    return out;
  }

  /* Today's bookings start after the people already in line. Without this, a booking made now could push back a guest who has
     already been told their time. */
  function earliest(barber, iso, club) {
    if (iso !== BC.iso(BC.today())) return open;
    const s = BC.q.state(club), now = BC.q.now(), q = BC.q.engine(club).quote(s, now, 'cut-wash', barber);
    const after = q.start == null ? close : BCQ.kl(Math.max(q.start, now)).min;
    return Math.max(open, Math.ceil((after + 30) / EVERY) * EVERY);
  }

  function slots(club, barber, iso, dur) {
    if (iso < BC.iso(BC.today())) return [];
    const team = (barber === 'any' ? BC.teamAt(club) : [BC.barber(barber)]).filter((b) => !off(b.id, iso));
    const rows = team.map((b) => ({ id: b.id, from: earliest(b.id, iso, club), busy: busy(b.id, iso), k: BC.seed(b.id + iso)() })).sort((a, b) => a.k - b.k);
    const out = [];
    for (let t = open; t + dur <= close; t += EVERY) {
      const who = rows.find((r) => t >= r.from && !r.busy.some(([a, z]) => t < z && t + dur > a));
      if (who) out.push({ t, barber: who.id });
    }
    return out;
  }
  function dayState(club, barber, iso, dur) {
    if (iso < BC.iso(BC.today())) return 'past';
    if (iso > BC.iso(BC.addDays(BC.today(), WINDOW))) return 'later';
    if (barber !== 'any' && off(barber, iso)) return 'off';
    return slots(club, barber, iso, dur).length ? 'open' : 'full';
  }
  /* The soonest chair at one club, or at either */
  function nextFree(svcId, club, barber) {
    for (let i = 0; i < 14; i++) {
      const iso = BC.iso(BC.addDays(BC.today(), i));
      const best = (club ? [club] : BC.q.clubs).map((c) => {
        const v = BC.svcAt(svcId, c), first = v && slots(c, barber || 'any', iso, v.dur)[0];
        return first ? { club: c, date: iso, time: first.t, barber: first.barber, svc: svcId } : null;
      }).filter(Boolean).sort((a, b) => a.time - b.time)[0];
      if (best) return best;
    }
    return null;
  }

  const commit = BC.book.commit;
  Object.assign(BC.book, {
    slots, dayState, nextFree,
    busyFor: (barber, iso) => ({ off: off(barber, iso), busy: new Set() }),
    commit(s, source) { const rec = commit(s, source); BC.q.addBooking(rec); return rec; },
  });
  /* No queue server yet: a booking has to reach the shop, so it is made on the club's own Setmore page */
  BC.setmore = (c) => window.open(BC.data.clubs[c].setmore, '_blank', 'noopener');
  /* Every Book button is a real link: to the booking page with the choice in the address, or straight to the club's Setmore page */
  const base = document.documentElement.dataset.base || '';
  const clubOf = (p) => p.club || (p.barber && BC.barber(p.barber) ? BC.barber(p.barber).club : null);
  BC.bookUrl = (p) => {
    p = p || {};
    if (!BC.q.ready && clubOf(p)) return BC.data.clubs[clubOf(p)].setmore;
    const q = new URLSearchParams();
    ['club', 'svc', 'barber', 'date', 'time', 'step'].forEach((k) => { if (p[k] != null && p[k] !== '') q.set(k, p[k]); });
    return base + 'book/' + (String(q) ? '?' + q : '');
  };
  BC.bookLink = (spec, p, label, attrs) => { const href = BC.bookUrl(p), out = /^https?:/.test(href); return BC.h('a' + spec, Object.assign({ href, target: out ? '_blank' : null, rel: out ? 'noopener' : null }, attrs), label); };
  const here = BC.book.open;
  BC.book.open = (p) => {
    const href = BC.bookUrl(p);
    if (/^https?:/.test(href)) return window.open(href, '_blank', 'noopener');
    if (BC.book.main) return here(p);
    location.href = href;
  };
  BC.dayWord = (iso) => (iso === BC.iso(BC.today()) ? 'Today' : iso === BC.iso(BC.addDays(BC.today(), 1)) ? 'Tomorrow' : BC.shortDate(iso));
})();
