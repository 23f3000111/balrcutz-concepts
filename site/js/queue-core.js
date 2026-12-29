/* The queue itself: who is next, how long they wait, and the house rules. Pure logic, no page and no storage, so the
   same file runs in the browser today, in the tests, and on a server later.

   const E = BCQ.engine({ club, prefix, team, svc, settings })
   E.act(state, action, data, now)   every change goes through here (the POST routes in section 9 of the spec)
   E.tick(state, now)                once a minute: holds, missed calls, late bookings, messages
   E.estimate(state, now)            positions and start times      E.summary(state, now)   the public numbers

   Times are epoch milliseconds. The shop runs on Malaysian time wherever the browser is. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.BCQ = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const MIN = 60000;
  const TZ = 8 * 60 * MIN; // Asia/Kuala_Lumpur, no daylight saving

  /* House rules (section 2). Each number is one the shop can change. */
  const DEFAULTS = {
    openMin: 600, closeMin: 1380, // 10am to 11pm
    graceMin: 5, // time to reach the counter once called
    holdMin: 15, // a guest at the front who has not checked in
    bookingHoldMin: 10, // a booked chair waits this long
    dropback: 3, // places lost after a missed call
    changeoverMin: 3, // sweep up, next cape on
    maxWaiting: 40,
    almostAhead: 2, almostMin: 30, // "2 away", but not while two long cuts still mean an hour or more
    standard: 'cut-wash', // the service the public wait is quoted for
  };

  function kl(ms) {
    const d = new Date(ms + TZ);
    return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), dow: d.getUTCDay() };
  }
  function at(date, min) { return Date.parse(date + 'T00:00:00Z') - TZ + min * MIN; }
  /* Always up to the next five minutes, so nobody waits longer than the number they were shown */
  function roundWait(ms) { return ms <= 0 ? 0 : Math.ceil(ms / MIN / 5) * 5; }
  function digits(p) { return String(p || '').replace(/\D/g, '').replace(/^60/, '').replace(/^0+/, ''); }
  /* 128 bits from the secure generator: a ticket's secret is all that keeps its link private */
  function uid() { return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join(''); }

  function engine(cfg) {
    const S = Object.assign({}, DEFAULTS, cfg.settings);
    const CHANGE = S.changeoverMin * MIN;
    const durOf = (id) => cfg.svc(id).dur * MIN;
    const nameOf = (id) => (cfg.team.find((b) => b.id === id) || {}).name;

    function blank(date) {
      const s = {
        v: 1, club: cfg.club, date, seq: 0, clock: at(date, S.openMin), open: true, auto: false,
        tickets: [], bookings: [], barbers: {}, shifts: {}, log: [], outbox: [],
      };
      cfg.team.forEach((b) => { s.barbers[b.id] = { status: 'available', job: null, backAt: null, since: at(date, S.openMin) }; });
      return s;
    }

    /* ---------- reading the state ---------- */
    const inLine = (t) => t.status === 'waiting' || t.status === 'remote';
    const active = (t) => inLine(t) || t.status === 'called' || t.status === 'in_chair';
    const line = (s) => s.tickets.filter(inLine).sort((a, b) => a.rank - b.rank);
    const ticket = (s, id) => s.tickets.find((t) => t.id === id);
    const booking = (s, ref) => s.bookings.find((b) => b.ref === ref);
    const anyJob = (s, id) => ticket(s, id) || booking(s, id) || null;
    const jobOf = (s, barber) => (s.barbers[barber].job ? anyJob(s, s.barbers[barber].job) : null);
    const shift = (s, id) => s.shifts[id] || { from: S.openMin, to: S.closeMin };
    const onFloor = (s, id, now) => s.barbers[id].status !== 'off' && now < at(s.date, shift(s, id).to);
    const held = (s, id) => s.bookings.filter((b) => b.barber === id && (b.status === 'booked' || b.status === 'arrived')).sort((a, b) => a.start - b.start);

    /* ---------- wait times (section 7): replay the rest of the day ---------- */
    function floor(s, now) {
      return cfg.team.filter((b) => onFloor(s, b.id, now)).map((b) => {
        const me = s.barbers[b.id], job = jobOf(s, b.id);
        let end = Math.max(now, at(s.date, shift(s, b.id).from));
        if (me.status === 'break') end = Math.max(end, me.backAt || now + 15 * MIN);
        if (job) end = Math.max(now, (job.status === 'in_chair' ? job.startedAt : now) + job.dur * MIN);
        /* changeover follows a guest; a barber who is idle or back from a break starts straight away */
        return { id: b.id, end, free: job ? end + CHANGE : end, until: at(s.date, shift(s, b.id).to), blocks: held(s, b.id).map((x) => ({ start: x.start, dur: x.dur * MIN })) };
      });
    }
    /* The first gap long enough, stepping over held bookings */
    function gap(row, dur) {
      let t = row.free, end = row.end, passed = 0;
      for (const b of row.blocks) {
        if (t + dur <= b.start) break;
        end = Math.max(end, b.start) + b.dur; // a booking starts on time if the cut before it ends on time
        t = end + CHANGE;
        passed++;
      }
      return t < row.until ? { start: t, passed } : null;
    }
    function place(rows, want, dur) {
      const mine = want ? rows.filter((r) => r.id === want) : rows;
      let best = null;
      (mine.length ? mine : rows).forEach((row) => {
        const g = gap(row, dur);
        if (g && (!best || g.start < best.start)) best = { row, start: g.start, passed: g.passed };
      });
      if (!best) return { barber: null, start: null };
      best.row.end = best.start + dur;
      best.row.free = best.row.end + CHANGE;
      best.row.blocks = best.row.blocks.slice(best.passed);
      return { barber: best.row.id, start: best.start };
    }
    function estimate(s, now) {
      const rows = floor(s, now), byId = {}, order = [];
      line(s).forEach((t) => {
        const p = place(rows, t.want, t.dur * MIN);
        const row = { id: t.id, code: t.code, barber: p.barber, start: p.start, wait: p.start == null ? null : p.start - now };
        /* people ahead in line who will also be seated first */
        row.ahead = order.filter((o) => o.start == null || p.start == null || o.start <= p.start).length;
        byId[t.id] = row;
        order.push(row);
      });
      return { byId, order, rows };
    }
    const copy = (rows) => rows.map((r) => Object.assign({}, r, { blocks: r.blocks.slice() }));
    const nearly = (e) => e.start != null && e.ahead <= S.almostAhead && e.wait <= S.almostMin * MIN;
    /* What a new guest would be told */
    function quote(s, now, svc, want, est) {
      const rows = copy((est || estimate(s, now)).rows);
      return rows.length ? place(rows, want, durOf(svc)) : { barber: null, start: null };
    }

    function canJoin(s, now, svc, want, est) {
      const no = (reason) => ({ ok: false, reason });
      const v = cfg.svc(svc);
      if (!v || v.bookOnly) return no('book_only');
      if (now < at(s.date, S.openMin)) return no('not_open');
      if (!s.open) return no('closed');
      if (line(s).length >= S.maxWaiting) return no('full');
      if (want && !onFloor(s, want, now)) return no('barber_off');
      const q = quote(s, now, svc, want, est);
      if (q.start == null || q.start + durOf(svc) > at(s.date, S.closeMin)) return no('too_late');
      return { ok: true, start: q.start, barber: q.barber, wait: q.start - now };
    }

    /* The public numbers for boards, jerseys and club cards. No names or phone numbers of guests, ever. */
    function summary(s, now) {
      const est = estimate(s, now), can = canJoin(s, now, S.standard, null, est);
      const barbers = cfg.team.map((b) => {
        const me = s.barbers[b.id], job = jobOf(s, b.id), on = onFloor(s, b.id, now);
        const mine = on ? canJoin(s, now, S.standard, b.id, est) : { ok: false };
        const q = on ? quote(s, now, S.standard, b.id, est) : { start: null };
        const freeAt = job ? Math.max(now, (job.status === 'in_chair' ? job.startedAt : now) + job.dur * MIN) : null;
        return {
          id: b.id, on,
          status: !on ? 'off' : job ? 'cutting' : me.status,
          freeAt, backAt: me.status === 'break' ? me.backAt : null,
          open: mine.ok, wait: q.start == null ? null : q.start - now,
          bookedAt: !job && held(s, b.id).length ? held(s, b.id)[0].start : null,
          ahead: est.order.filter((o) => q.start != null && o.start != null && o.start < q.start && (o.barber === b.id)).length,
        };
      });
      return {
        club: s.club, at: now, open: can.ok, reason: can.ok ? null : can.reason,
        wait: can.ok ? can.wait : null, waiting: line(s).length, on: barbers.filter((b) => b.on).length, barbers,
        serving: cfg.team.map((b, i) => { const j = jobOf(s, b.id); return j ? { barber: b.id, chair: i + 1, code: j.code || 'Booking', status: j.status } : null; }).filter(Boolean),
        next: est.order.map((o) => ({ code: o.code, wait: o.wait })),
      };
    }

    /* ---------- writing ---------- */
    function log(s, now, type, who) { s.log.push({ at: now, type, who }); if (s.log.length > 80) s.log.shift(); }
    /* Ranks are unique for the day (they start as the ticket number); reordering only swaps the ranks these tickets already hold,
       so a guest who has been called keeps a true place to return to */
    function rerank(list) {
      const ranks = list.map((t) => t.rank).sort((a, b) => a - b);
      list.forEach((t, i) => { t.rank = ranks[i]; });
    }
    function free(s, barber, now) { const b = s.barbers[barber]; if (b) { b.job = null; b.since = now; } }

    const TEXT = {
      queue_almost_up: (t, x) => 'Hi ' + t.name + ', you\'re ' + (x.ahead ? x.ahead + ' away' : 'next') + ' at BalrCutz ' + cfg.clubName + '. Please head back now: ticket ' + t.code + ', about ' + x.min + ' min.',
      queue_your_turn: (t) => t.name + ', it\'s your turn! Ticket ' + t.code + ': please come to the counter at BalrCutz ' + cfg.clubName + ' within ' + S.graceMin + ' minutes.',
      booking_moved: (t, x) => 'Hi ' + t.name + ', we held your booking for ' + S.bookingHoldMin + ' minutes. You\'re now in the live queue as ' + t.code + ', about ' + x + ' min.',
    };
    function send(s, now, t, template, x) {
      if (!t.optIn || !t.phone || t.sent[template]) return;
      t.sent[template] = now;
      s.outbox.push({ at: now, ticket: t.id, template, text: TEXT[template](t, x) });
      if (s.outbox.length > 60) s.outbox.shift();
    }

    function add(s, now, d) {
      s.seq++;
      const t = {
        id: uid(), secret: uid(), code: cfg.prefix + '-' + String(s.seq).padStart(3, '0'),
        svc: d.svc, dur: cfg.svc(d.svc).dur, want: d.want || null, barber: null,
        name: String(d.name || 'Guest').trim().slice(0, 40), phone: d.phone ? String(d.phone).trim() : '', optIn: !!(d.optIn && d.phone),
        source: d.source || 'web', booking: d.booking || null,
        status: d.here ? 'waiting' : 'remote', rank: s.seq,
        joinedAt: now, checkedInAt: d.here ? now : null, calledAt: null, startedAt: null, endedAt: null, heldAt: null,
        drops: 0, passed: false, out: false, coming: false, sent: {},
      };
      s.tickets.push(t);
      const e = estimate(s, now).byId[t.id];
      t.quotedStart = e.start;
      t.joinedSoon = nearly(e); // already close when they joined, so the ticket page has told them
      log(s, now, 'join', t.code);
      return t;
    }

    /* Move a ticket behind the next n people in line */
    function dropBehind(s, t, n, onlyHere) {
      const rest = line(s).filter((x) => x.id !== t.id);
      let i = rest.findIndex((x) => x.rank > t.rank);
      if (i < 0) i = rest.length;
      let left = n, j = i;
      while (j < rest.length && left > 0) { if (!onlyHere || rest[j].status === 'waiting') left--; j++; }
      rest.splice(j, 0, t);
      rerank(rest);
    }

    const ACT = {
      join(s, d, now) {
        const mine = d.phone && s.tickets.find((t) => active(t) && t.phone && digits(t.phone) === digits(d.phone));
        if (mine) return { error: 'already', code: mine.code, id: mine.id };
        const can = canJoin(s, now, d.svc, d.want);
        if (!can.ok) return { error: can.reason };
        return { ticket: add(s, now, Object.assign({}, d, { booking: null })) }; // only the late-booking rule may link a booking
      },
      checkIn(s, d, now) {
        const t = ticket(s, d.id);
        if (!t || t.status !== 'remote') return { error: 'not_waiting' };
        t.status = 'waiting'; t.checkedInAt = now; t.heldAt = null;
        log(s, now, 'checkin', t.code);
        return { ticket: t };
      },
      uncheck(s, d, now) {
        const t = ticket(s, d.id);
        if (!t || t.status !== 'waiting') return { error: 'not_waiting' };
        t.status = 'remote'; t.checkedInAt = null;
        log(s, now, 'uncheck', t.code);
        return { ticket: t };
      },
      stepOut(s, d) { const t = ticket(s, d.id); if (!t || !inLine(t)) return { error: 'not_waiting' }; t.out = !!d.out; return { ticket: t }; },
      coming(s, d, now) { const t = ticket(s, d.id); if (!t || t.status !== 'called') return { error: 'not_called' }; t.coming = now; return { ticket: t }; },
      leave(s, d, now) {
        const t = ticket(s, d.id);
        if (!t || !(inLine(t) || t.status === 'called')) return { error: 'not_waiting' };
        if (t.status === 'called') free(s, t.barber, now);
        t.status = 'left'; t.endedAt = now;
        log(s, now, 'left', t.code);
        return { ticket: t };
      },
      /* A guest who has been called can let the next checked-in guest go first, once */
      pass(s, d, now) {
        const t = ticket(s, d.id);
        if (!t || t.status !== 'called') return { error: 'not_called' };
        if (t.passed) return { error: 'pass_used' };
        if (!line(s).some((x) => x.status === 'waiting')) return { error: 'nobody_behind' };
        free(s, t.barber, now);
        Object.assign(t, { status: 'waiting', barber: null, calledAt: null, passed: true, coming: false });
        delete t.sent.queue_your_turn;
        dropBehind(s, t, 1, true);
        log(s, now, 'pass', t.code);
        return { ticket: t };
      },

      callNext(s, d, now) {
        const b = d.barber, me = s.barbers[b];
        if (!me || !onFloor(s, b, now)) return { error: 'barber_off' };
        if (me.job) return { error: 'barber_busy' };
        const books = held(s, b);
        const due = books.find((x) => x.status === 'arrived' && x.start <= now + 5 * MIN);
        const limit = books.length ? books[0].start : Infinity;
        const seat = (x) => {
          Object.assign(x, { status: 'called', barber: b, calledAt: now, coming: false });
          Object.assign(me, { job: x.id || x.ref, status: 'available', backAt: null, since: now });
          log(s, now, 'call', x.code || x.ref);
        };
        if (due) { seat(due); return { booking: due }; }
        let away = false, long = false;
        for (const t of line(s)) {
          if (t.want && t.want !== b && onFloor(s, t.want, now)) continue;
          if (now + t.dur * MIN > limit) { long = true; continue; }
          if (t.status === 'remote') { away = true; if (!t.heldAt) t.heldAt = now; continue; }
          seat(t);
          send(s, now, t, 'queue_your_turn');
          return { ticket: t };
        }
        /* nothing else fits: a booked guest who is early may as well start */
        const early = books.find((x) => x.status === 'arrived');
        if (early) { seat(early); return { booking: early }; }
        return { error: long ? 'booking_soon' : away ? 'only_away' : 'nobody' };
      },
      start(s, d, now) {
        const x = anyJob(s, d.id);
        if (!x || x.status !== 'called') return { error: 'not_called' };
        x.status = 'in_chair'; x.startedAt = now;
        log(s, now, 'start', x.code || x.ref);
        return { ticket: x };
      },
      done(s, d, now) {
        const x = anyJob(s, d.id);
        if (!x || x.status !== 'in_chair') return { error: 'not_started' };
        x.status = 'done'; x.endedAt = now;
        free(s, x.barber, now);
        log(s, now, 'done', x.code || x.ref);
        return { ticket: x };
      },
      noShow(s, d, now) {
        const x = anyJob(s, d.id);
        if (!x || x.status !== 'called') return { error: 'not_called' };
        x.status = 'no_show'; x.endedAt = now;
        free(s, x.barber, now);
        log(s, now, 'noshow', x.code || x.ref);
        return { ticket: x };
      },
      move(s, d, now) {
        const list = line(s), i = list.findIndex((t) => t.id === d.id);
        if (i < 0) return { error: 'not_waiting' };
        const [t] = list.splice(i, 1);
        list.splice(Math.max(0, Math.min(list.length, d.to)), 0, t);
        rerank(list);
        log(s, now, 'move', t.code);
        return { ticket: t };
      },
      remove(s, d, now) { return ACT.leave(s, d, now); },
      barber(s, d, now) {
        const me = s.barbers[d.barber];
        if (!me) return { error: 'barber_off' };
        if (me.job) return { error: 'barber_busy' };
        Object.assign(me, { status: d.status, backAt: d.status === 'break' ? d.backAt : null, since: now });
        log(s, now, d.status, nameOf(d.barber));
        return {};
      },
      queueOpen(s, d, now) { s.open = !!d.open; log(s, now, d.open ? 'open' : 'close', ''); return {}; },
      book(s, d) { if (!booking(s, d.booking.ref)) s.bookings.push(d.booking); return { booking: d.booking }; },
      arrived(s, d, now) {
        const b = booking(s, d.ref);
        if (!b || b.status !== 'booked') return { error: 'not_booked' };
        b.status = 'arrived'; b.arrivedAt = now;
        log(s, now, 'arrived', b.ref);
        return { booking: b };
      },
    };

    /* Every change goes through here. Returns { ok } with the ticket or booking, or { ok: false, error }. */
    function act(s, type, data, now) {
      const r = ACT[type](s, data || {}, now);
      return Object.assign({ ok: !r.error }, r);
    }

    /* The once-a-minute rules */
    function tick(s, now) {
      cfg.team.forEach((b) => { const me = s.barbers[b.id]; if (me.status === 'break' && me.backAt && me.backAt <= now) Object.assign(me, { status: 'available', backAt: null, since: now }); });

      s.tickets.filter((t) => t.status === 'called' && now - t.calledAt >= S.graceMin * MIN).forEach((t) => {
        free(s, t.barber, now);
        if (t.drops) { t.status = 'no_show'; t.endedAt = now; log(s, now, 'noshow', t.code); return; }
        Object.assign(t, { status: 'waiting', barber: null, calledAt: null, drops: 1, coming: false });
        delete t.sent.queue_your_turn; // the next call is a new call
        dropBehind(s, t, S.dropback);
        log(s, now, 'dropback', t.code);
      });

      s.bookings.filter((b) => b.status === 'booked' && now >= b.start + S.bookingHoldMin * MIN).forEach((b) => {
        b.status = 'converted';
        const t = add(s, now, { svc: b.svc, want: null, name: b.name, phone: b.phone, optIn: true, here: false, source: 'late_booking', booking: b.ref });
        send(s, now, t, 'booking_moved', roundWait((t.quotedStart || now) - now));
      });

      let est = estimate(s, now);
      line(s).filter((t) => t.status === 'remote').forEach((t) => {
        const e = est.byId[t.id];
        /* a chair could take them this minute and they are not here: the hold starts */
        if (!t.heldAt && e.start != null && e.start <= now) t.heldAt = now;
        if (t.heldAt && now - t.heldAt >= S.holdMin * MIN) { t.status = 'expired'; t.endedAt = now; log(s, now, 'expired', t.code); }
      });

      est = estimate(s, now);
      line(s).forEach((t) => {
        const e = est.byId[t.id];
        if (t.joinedSoon || !nearly(e)) return;
        send(s, now, t, 'queue_almost_up', { ahead: e.ahead, min: roundWait(e.wait) });
      });

      /* half an hour after closing the day is over */
      if (now >= at(s.date, S.closeMin + 30)) s.tickets.filter((t) => inLine(t) || t.status === 'called').forEach((t) => { if (t.status === 'called') free(s, t.barber, now); t.status = 'expired'; t.endedAt = now; });
      return s;
    }

    return { settings: S, blank, act, tick, estimate, quote, canJoin, summary, nearly, line, jobOf, ticket, booking, onFloor, shift, held, active };
  }

  return { engine, kl, at, roundWait, digits, MIN, DEFAULTS };
});
