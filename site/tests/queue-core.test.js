/* The queue rules, checked one by one. Run from the repo root:  node --test site/tests/
   Section numbers refer to BalrCutz_Live_Queue_Build_Spec.docx. */
const test = require('node:test');
const assert = require('node:assert/strict');
const BCQ = require('../js/queue-core.js');

const MIN = 60000;
const DATE = '2026-12-29';
const at = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return BCQ.at(DATE, h * 60 + m); };
const hm = (ms) => { const m = BCQ.kl(ms).min; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

const SVC = { 'cut-wash': { dur: 40 }, supercut: { dur: 60 }, beard: { dur: 30 }, mvp: { dur: 90, bookOnly: true } };
const make = (settings) => BCQ.engine({
  club: 'jayaone', prefix: 'J',
  team: [{ id: 'micheal', name: 'Micheal' }, { id: 'laith', name: 'Laith' }, { id: 'ammar', name: 'Ammar' }],
  svc: (id) => SVC[id], settings,
});
const E = make();
const phone = (n) => '01234500' + String(n).padStart(2, '0');
const join = (s, now, over) => {
  const r = E.act(s, 'join', Object.assign({ svc: 'cut-wash', name: 'Guest', phone: phone(s.seq + 1), here: true, source: 'door', optIn: true }, over), now);
  assert.ok(r.ok, 'join failed: ' + r.error);
  return r.ticket;
};
const run = (s, from, to) => { for (let t = from; t <= to; t += MIN) E.tick(s, t); };

/* ---- section 7 ---- */

function workedExample() {
  const now = at('17:20');
  const s = E.blank(DATE);
  s.seq = 9;
  /* Micheal finishes his current cut at 17:32 */
  const cur = join(s, at('16:52'), { want: 'micheal' });
  E.act(s, 'callNext', { barber: 'micheal' }, at('16:52'));
  E.act(s, 'start', { id: cur.id }, at('16:52'));
  E.act(s, 'barber', { barber: 'ammar', status: 'break', backAt: at('17:45') }, now);
  s.bookings.push({ ref: 'BC-1', barber: 'laith', svc: 'cut-wash', dur: 40, start: at('18:00'), status: 'booked', name: 'Booked', phone: phone(99) });
  const t11 = join(s, now, {});
  const t12 = join(s, now, { svc: 'supercut', want: 'micheal' });
  const t13 = join(s, now, { svc: 'beard' });
  return { s, now, t11, t12, t13 };
}

test('wait times match the worked example in section 7', () => {
  const { s, now, t11, t12, t13 } = workedExample();
  const e = E.estimate(s, now);
  assert.deepEqual([t11.code, t12.code, t13.code], ['J-011', 'J-012', 'J-013']);
  assert.deepEqual([e.byId[t11.id].barber, hm(e.byId[t11.id].start)], ['laith', '17:20'], 'fits exactly before the 18:00 booking');
  assert.deepEqual([e.byId[t12.id].barber, hm(e.byId[t12.id].start)], ['micheal', '17:35'], '17:32 plus changeover');
  assert.deepEqual([e.byId[t13.id].barber, hm(e.byId[t13.id].start)], ['ammar', '17:45'], 'when the break ends');
  const any = E.quote(s, now, 'cut-wash', null);
  assert.deepEqual([any.barber, hm(any.start)], ['ammar', '18:18']);
  assert.equal(hm(E.quote(s, now, 'cut-wash', 'micheal').start), '18:38');
  assert.equal(hm(E.quote(s, now, 'cut-wash', 'laith').start), '18:43');
  assert.equal(BCQ.roundWait(any.start - now), 60, 'quoted as about 60 min');
});

test('position counts only the people who will be served first', () => {
  const { s, now, t11, t12, t13 } = workedExample();
  const e = E.estimate(s, now);
  assert.equal(e.byId[t11.id].ahead, 0);
  assert.equal(e.byId[t12.id].ahead, 1);
  assert.equal(e.byId[t13.id].ahead, 2);
  const early = join(s, now, { svc: 'beard', want: 'ammar' });
  const slow = join(s, now, { want: 'micheal' });
  const e2 = E.estimate(s, now);
  assert.ok(e2.byId[early.id].start < e2.byId[slow.id].start);
  assert.equal(e2.byId[slow.id].ahead, 4);
});

test('waits round up to the next five minutes', () => {
  assert.equal(BCQ.roundWait(0), 0);
  assert.equal(BCQ.roundWait(1 * MIN), 5);
  assert.equal(BCQ.roundWait(20 * MIN), 20);
  assert.equal(BCQ.roundWait(21 * MIN), 25);
});

/* ---- section 2, house rules ---- */

test('numbers run J-001, J-002 and one phone number holds one place', () => {
  const s = E.blank(DATE), now = at('12:00');
  const a = join(s, now, { phone: '012-345 6789' });
  assert.equal(a.code, 'J-001');
  const again = E.act(s, 'join', { svc: 'cut-wash', name: 'Same', phone: '+60 12 345 6789', here: true }, now);
  assert.equal(again.ok, false);
  assert.equal(again.error, 'already');
  assert.equal(again.code, 'J-001');
  assert.equal(join(s, now, {}).code, 'J-002');
});

test('book-only services cannot join the queue', () => {
  const s = E.blank(DATE);
  assert.equal(E.act(s, 'join', { svc: 'mvp', name: 'A', phone: phone(1), here: true }, at('12:00')).error, 'book_only');
});

test('a guest who has not checked in is skipped, held 15 minutes, then expires', () => {
  const s = E.blank(DATE), now = at('12:00');
  const away = join(s, now, { here: false, source: 'web' });
  const here = join(s, now, {});
  assert.equal(away.status, 'remote');
  const r = E.act(s, 'callNext', { barber: 'laith' }, now);
  assert.equal(r.ticket.id, here.id, 'the next checked-in guest goes first');
  assert.equal(away.heldAt, now);
  run(s, now + MIN, now + 14 * MIN);
  assert.equal(away.status, 'remote');
  E.tick(s, now + 15 * MIN);
  assert.equal(away.status, 'expired');
});

test('checking in during the hold puts the guest next', () => {
  const s = E.blank(DATE), now = at('12:00');
  const away = join(s, now, { here: false, source: 'web' });
  const a = join(s, now, {});
  const b = join(s, now, {});
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).ticket.id, a.id);
  E.act(s, 'checkIn', { id: away.id }, now + 6 * MIN);
  assert.equal(E.act(s, 'callNext', { barber: 'ammar' }, now + 7 * MIN).ticket.id, away.id);
  assert.equal(b.status, 'waiting');
});

test('a missed call drops the guest back exactly three places, once', () => {
  const s = E.blank(DATE), now = at('12:00');
  const t = [1, 2, 3, 4, 5, 6].map(() => join(s, now, {}));
  E.act(s, 'callNext', { barber: 'laith' }, now);
  assert.equal(t[0].status, 'called');
  run(s, now + MIN, now + 4 * MIN);
  assert.equal(t[0].status, 'called');
  E.tick(s, now + 5 * MIN);
  assert.equal(t[0].status, 'waiting');
  assert.deepEqual(E.line(s).map((x) => x.code), ['J-002', 'J-003', 'J-004', 'J-001', 'J-005', 'J-006']);
  assert.equal(E.jobOf(s, 'laith'), null, 'the chair is free again');
  /* called again, missed again */
  ['laith', 'micheal', 'ammar'].forEach((b) => E.act(s, 'callNext', { barber: b }, now + 6 * MIN));
  ['laith', 'micheal', 'ammar'].forEach((b) => { const j = E.jobOf(s, b); E.act(s, 'start', { id: j.id }, now + 6 * MIN); E.act(s, 'done', { id: j.id }, now + 40 * MIN); });
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now + 41 * MIN).ticket.id, t[0].id);
  E.tick(s, now + 46 * MIN);
  assert.equal(t[0].status, 'no_show');
});

test('a booked guest who is 10 minutes late joins the back of the queue and frees the barber', () => {
  const s = E.blank(DATE), start = at('18:00');
  s.bookings.push({ ref: 'BC-LATE', barber: 'laith', svc: 'cut-wash', dur: 40, start, status: 'booked', name: 'Late', phone: phone(50) });
  const w = join(s, at('17:55'), { want: 'laith' });
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, at('17:56')).ok, false, 'the chair is held for the booking');
  run(s, at('17:57'), at('18:09'));
  assert.equal(s.bookings[0].status, 'booked');
  E.tick(s, at('18:10'));
  assert.equal(s.bookings[0].status, 'converted');
  const late = s.tickets.find((t) => t.booking === 'BC-LATE');
  assert.equal(late.status, 'remote');
  assert.equal(E.line(s).at(-1).id, late.id);
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, at('18:10')).ticket.id, w.id);
  assert.equal(s.outbox.filter((m) => m.template === 'booking_moved').length, 1);
});

test('a booked guest who is here on time is served next by that barber', () => {
  const s = E.blank(DATE);
  s.bookings.push({ ref: 'BC-ON', barber: 'laith', svc: 'cut-wash', dur: 40, start: at('18:00'), status: 'booked', name: 'On time', phone: phone(51) });
  join(s, at('17:50'), {});
  E.act(s, 'arrived', { ref: 'BC-ON' }, at('17:56'));
  const r = E.act(s, 'callNext', { barber: 'laith' }, at('17:58'));
  assert.equal(r.booking.ref, 'BC-ON');
  E.act(s, 'start', { id: 'BC-ON' }, at('18:00'));
  E.act(s, 'done', { id: 'BC-ON' }, at('18:40'));
  assert.equal(s.bookings[0].status, 'done');
});

test('a barber is never given a cut that would run into the next booking', () => {
  const s = E.blank(DATE), now = at('17:30');
  s.bookings.push({ ref: 'BC-X', barber: 'laith', svc: 'cut-wash', dur: 40, start: at('18:00'), status: 'booked', name: 'X', phone: phone(52) });
  join(s, now, {});
  const beard = join(s, now, { svc: 'beard' });
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).ticket.id, beard.id);
});

test('the queue closes when a new guest could not finish by 11pm', () => {
  const s = E.blank(DATE);
  assert.equal(E.canJoin(s, at('22:20'), 'cut-wash').ok, true);
  assert.equal(E.canJoin(s, at('22:21'), 'cut-wash').reason, 'too_late');
  assert.equal(E.canJoin(s, at('22:21'), 'beard').ok, true, 'a shorter service still fits');
  assert.equal(E.summary(s, at('22:21')).open, false);
  assert.equal(E.canJoin(s, at('09:59'), 'cut-wash').reason, 'not_open');
  E.act(s, 'queueOpen', { open: false }, at('15:00'));
  assert.equal(E.canJoin(s, at('15:00'), 'cut-wash').reason, 'closed');
});

test('the queue stops at the maximum line', () => {
  const small = make({ maxWaiting: 2 });
  const s = small.blank(DATE), now = at('12:00');
  [1, 2].forEach((n) => small.act(s, 'join', { svc: 'beard', name: 'n', phone: phone(n), here: true }, now));
  assert.equal(small.canJoin(s, now, 'beard').reason, 'full');
});

test('ticket ids and secrets are long, random and never chosen by the caller', () => {
  const s = E.blank(DATE), now = at('12:00');
  const a = join(s, now, { id: 'mine', secret: 'known', booking: 'BC-1' }), b = join(s, now, {});
  [a.id, a.secret, b.id, b.secret].forEach((x) => assert.match(x, /^[0-9a-f]{32}$/));
  assert.equal(new Set([a.id, a.secret, b.id, b.secret]).size, 4);
  assert.equal(a.booking, null);
});

/* ---- section 10, messages ---- */

test('"2 away" waits until it is also within 30 minutes', () => {
  const s = E.blank(DATE), now = at('12:00');
  const t = [1, 2, 3, 4, 5].map(() => join(s, now, { svc: 'supercut' }));
  ['laith', 'ammar', 'micheal'].forEach((b) => { E.act(s, 'callNext', { barber: b }, now); E.act(s, 'start', { id: E.jobOf(s, b).id }, now); });
  const sent = () => s.outbox.filter((m) => m.ticket === t[4].id && m.template === 'queue_almost_up');
  E.tick(s, now + MIN);
  assert.equal(E.estimate(s, now + MIN).byId[t[4].id].ahead, 1);
  assert.equal(sent().length, 0, 'one away, but an hour to go');
  run(s, now + 2 * MIN, now + 40 * MIN);
  assert.equal(sent().length, 1);
  assert.match(sent()[0].text, /1 away .* about 30 min/);
});

test('"2 away" and "your turn" are each sent once', () => {
  const s = E.blank(DATE), now = at('12:00');
  const first = [1, 2, 3, 4, 5].map(() => join(s, now, {}));
  const last = first[4];
  E.tick(s, now);
  const count = (tpl) => s.outbox.filter((m) => m.ticket === last.id && m.template === tpl).length;
  assert.equal(count('queue_almost_up'), 0);
  ['laith', 'ammar'].forEach((b) => { E.act(s, 'callNext', { barber: b }, now); E.act(s, 'start', { id: E.jobOf(s, b).id }, now); });
  run(s, now + MIN, now + 20 * MIN);
  assert.equal(count('queue_almost_up'), 1);
  [first[2], first[3]].forEach((t) => E.act(s, 'leave', { id: t.id }, now + 21 * MIN));
  E.act(s, 'callNext', { barber: 'micheal' }, now + 22 * MIN);
  E.tick(s, now + 22 * MIN); E.tick(s, now + 23 * MIN);
  assert.equal(last.status, 'called');
  assert.equal(count('queue_your_turn'), 1);
  assert.equal(count('queue_almost_up'), 1);
});

test('guests who did not opt in get no messages', () => {
  const s = E.blank(DATE), now = at('12:00');
  join(s, now, { optIn: false });
  E.act(s, 'callNext', { barber: 'laith' }, now);
  assert.equal(s.outbox.length, 0);
});

/* ---- guest and desk actions ---- */

test('letting the next guest go first swaps one place, once', () => {
  const s = E.blank(DATE), now = at('12:00');
  const a = join(s, now, {});
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).ticket.id, a.id);
  assert.equal(E.act(s, 'pass', { id: a.id }, now).error, 'nobody_behind');
  const b = join(s, now, {}); join(s, now, {});
  assert.ok(E.act(s, 'pass', { id: a.id }, now).ok);
  assert.deepEqual(E.line(s).map((x) => x.code), ['J-002', 'J-001', 'J-003']);
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).ticket.id, b.id);
  assert.equal(E.act(s, 'callNext', { barber: 'ammar' }, now).ticket.id, a.id);
  assert.equal(E.act(s, 'pass', { id: a.id }, now).error, 'pass_used');
});

test('the desk can move, remove, undo a check-in and add a guest with no phone', () => {
  const s = E.blank(DATE), now = at('12:00');
  const t = [1, 2, 3].map(() => join(s, now, {}));
  E.act(s, 'move', { id: t[2].id, to: 0 }, now);
  assert.deepEqual(E.line(s).map((x) => x.code), ['J-003', 'J-001', 'J-002']);
  E.act(s, 'uncheck', { id: t[0].id }, now);
  assert.equal(t[0].status, 'remote');
  E.act(s, 'remove', { id: t[1].id }, now);
  assert.equal(t[1].status, 'left');
  const r = E.act(s, 'join', { svc: 'beard', name: 'Walk-in', source: 'desk', here: true }, now);
  assert.ok(r.ok);
  assert.equal(r.ticket.phone, '');
});

test('when a chosen barber goes home, their guests go to the first free barber', () => {
  const s = E.blank(DATE), now = at('12:00');
  const t = join(s, now, { want: 'micheal' });
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).ok, false);
  E.act(s, 'barber', { barber: 'micheal', status: 'off' }, now);
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).ticket.id, t.id);
});

test('a barber cannot call two guests or go off mid-cut', () => {
  const s = E.blank(DATE), now = at('12:00');
  join(s, now, {}); join(s, now, {});
  E.act(s, 'callNext', { barber: 'laith' }, now);
  assert.equal(E.act(s, 'callNext', { barber: 'laith' }, now).error, 'barber_busy');
  assert.equal(E.act(s, 'barber', { barber: 'laith', status: 'off' }, now).error, 'barber_busy');
});

test('public summaries never carry a name or a phone number', () => {
  const s = E.blank(DATE), now = at('12:00');
  join(s, now, { name: 'Secretname', phone: '0129998888' });
  E.act(s, 'callNext', { barber: 'laith' }, now);
  join(s, now, { name: 'Secretname', phone: '0129998877' });
  const text = JSON.stringify(E.summary(s, now));
  assert.ok(!/Secretname|99988/.test(text));
});
