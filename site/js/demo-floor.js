/* A shop floor that runs itself, so the queue is alive in the demo. Every sample guest, booking and break comes from random
   numbers seeded by the date, so two phones opened on the same day see the same queue until someone presses something.
   Delete this file when the real backend is connected; nothing else depends on how it works. */
(() => {
  const BCQ = window.BCQ;
  const MIN = BCQ.MIN;
  const NAMES = ['Aiman', 'Wei Jie', 'Arjun', 'Hafiz', 'Daniel', 'Irfan', 'Jun Hao', 'Farid', 'Ravi', 'Syafiq', 'Marcus', 'Zul', 'Ethan', 'Haziq', 'Darren', 'Imran', 'Vikram', 'Amir', 'Kai', 'Faris', 'Suresh', 'Nabil', 'Jason', 'Luqman', 'Dinesh', 'Azlan'];
  /* What walk-ins ask for, roughly */
  const MIX = ['cut-wash', 'cut-wash', 'cut-wash', 'cut-dry', 'cut-dry', 'cut-wash-beard', 'cut-wash-beard', 'ft-cut', 'supercut', 'beard'];
  /* One day off a week each: 0 is Sunday */
  const OFF = { micheal: 1, laith: 3, ammar: 4, issa: 1, adam: 3, noor: 4, crck: 2 };

  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const isOff = (barber, date) => BCQ.kl(BCQ.at(date, 720)).dow === OFF[barber];

  /* When each barber takes a break: 45 minutes, one at a time, between 2pm and 5.30pm */
  function breakAt(team, barber, date) {
    const i = team.findIndex((b) => b.id === barber);
    return 840 + i * 50 + Math.floor(window.BC.seed('break:' + date)() * 3) * 5;
  }

  /* One or two sample bookings a day for each barber, spread out; the shop wants most chairs open for walk-ins */
  function bookings(E, team, club, date) {
    const out = [];
    team.filter((b) => !isOff(b.id, date)).forEach((b, i) => {
      const r = window.BC.seed('bookings:' + club + b.id + date);
      const times = [690 + Math.floor(r() * 4) * 30, 1050 + ((i * 2 + Math.floor(r() * 3)) % 7) * 30];
      times.forEach((min, k) => {
        if (r() < (k ? 0.5 : 0.4)) return;
        const svc = pick(r, ['cut-wash', 'cut-wash-beard', 'supercut']);
        out.push({
          ref: 'BC-' + b.id.slice(0, 2).toUpperCase() + date.slice(8) + (k + 1), barber: b.id, svc, dur: window.BC.svcAt(svc, club).dur, start: BCQ.at(date, min),
          status: 'booked', name: NAMES[(i * 5 + k * 13 + date.slice(8) * 2 + (club === 'hartamas' ? 4 : 0)) % NAMES.length], phone: '', sample: true,
          /* minutes after the booked time the sample guest shows up; some are too late, which is the point */
          shows: Math.floor(r() * 16) - 5,
        });
      });
    });
    return out;
  }

  function day(E, team, club, date) {
    const s = E.blank(date);
    s.auto = true;
    team.forEach((b) => { if (isOff(b.id, date)) s.barbers[b.id].status = 'off'; });
    s.bookings = bookings(E, team, club, date);
    return s;
  }

  /* One minute on the floor */
  function minute(E, team, s, now) {
    const r = window.BC.seed('min:' + s.club + s.date + Math.round(now / MIN));
    const m = BCQ.kl(now).min;
    const on = team.filter((b) => E.onFloor(s, b.id, now));

    /* bookings turn up, or don't */
    s.bookings.filter((b) => b.sample && b.status === 'booked' && now >= b.start + b.shows * MIN && b.shows < 10).forEach((b) => E.act(s, 'arrived', { ref: b.ref }, now));
    s.tickets.filter((t) => t.source === 'late_booking' && t.bot && t.status === 'remote' && now >= t.botHere).forEach((t) => E.act(s, 'checkIn', { id: t.id }, now));

    /* new guests: busier in the evening, and people walk on by when the line is long */
    const waiting = E.line(s).length;
    const busy = m >= 1050 && m < 1290 ? 1.5 : m < 720 ? 0.7 : 1;
    const patience = Math.max(0, 1 - waiting / (on.length * 1.5 + 1));
    if (s.open && r() < on.length * 0.031 * busy * patience) {
      /* a separate stream per guest: reusing r() here would tie who they are to the odds of them turning up */
      const g = window.BC.seed('guest:' + s.club + s.date + s.seq); g(); g();
      const svc = pick(g, MIX), web = g() < 0.3, want = g() < 0.28 && on.length ? pick(g, on).id : null;
      const j = E.act(s, 'join', { svc, want, name: NAMES[(s.seq * 7 + s.date.slice(8) * 3 + (s.club === 'hartamas' ? 11 : 0)) % NAMES.length], here: !web, source: web ? 'web' : 'door' }, now);
      if (j.ok) { j.ticket.bot = true; j.ticket.botHere = web ? now + (6 + Math.floor(r() * 16)) * MIN : now; }
    }
    s.tickets.forEach((t) => { if (t.source === 'late_booking' && t.bot == null && (s.bookings.find((b) => b.ref === t.booking) || {}).sample) { t.bot = true; t.botHere = now + (3 + Math.floor(r() * 25)) * MIN; } });
    E.line(s).filter((t) => t.bot && t.status === 'remote' && now >= t.botHere).forEach((t) => E.act(s, 'checkIn', { id: t.id }, now));

    /* the chairs */
    team.forEach((b) => {
      const job = E.jobOf(s, b.id), me = s.barbers[b.id];
      if (job && job.status === 'in_chair') {
        if (now >= job.startedAt + (job.botDur || job.dur) * MIN) E.act(s, 'done', { id: job.id || job.ref }, now);
      } else if (job) {
        /* sample guests get up when called; a real visitor has to tap "On my way" or be started at the desk */
        const ready = job.bot || job.sample ? now >= job.calledAt + MIN : job.coming && now >= job.coming + MIN;
        if (ready) { E.act(s, 'start', { id: job.id || job.ref }, now); job.botDur = Math.round(job.dur * (0.82 + r() * 0.36)); }
      }
      if (E.jobOf(s, b.id) || me.status !== 'available' || !E.onFloor(s, b.id, now)) return;
      const brk = breakAt(team, b.id, s.date);
      if (m >= brk && m < brk + 60 && !(s.breaks || []).includes(b.id)) {
        s.breaks = (s.breaks || []).concat(b.id);
        E.act(s, 'barber', { barber: b.id, status: 'break', backAt: now + 45 * MIN }, now);
        return;
      }
      if (now - me.since >= 2 * MIN || !me.since) E.act(s, 'callNext', { barber: b.id }, now);
    });
  }

  window.BCDemo = { day, minute, bookings, isOff, breakAt };
})();
