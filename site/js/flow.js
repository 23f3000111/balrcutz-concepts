/* One short flow for both ways in: join the queue, or book a time. One question per screen, and a tap on an answer moves on,
   so there is no Continue button to hunt for. Anything already known (the club from a door QR, a service tapped on the menu)
   is skipped.  BC.flow.open({ mode: 'queue' | 'book', club, svc, barber, date, time })  opens it over the page;
   BC.flow.mount(element, preset) puts it in the page (the door QR page). */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h } = BC;
  const Q = BC.q;
  const D = BC.data;
  const SHOWN_FIRST = ['first', 'hair']; // what nearly everyone comes in for

  function mount(root, preset, opts) {
    opts = opts || {};
    const lead = BC.store.get('lead', {}) || {};
    const f = Object.assign({ mode: 'queue', club: null, svc: null, barber: null, date: null, time: null, assigned: null, door: false }, preset, {
      name: lead.name || '', phone: lead.phone || '', email: lead.email || '', optIn: true, notes: '', photo: null, payMode: 'deposit', method: 'duitnow', paid: false, ref: null, more: false, err: null, busy: false, later: false,
    });
    if (f.barber && f.barber !== 'any') f.club = BC.barber(f.barber).club;
    let rec = null, step = null, undo = null;
    const trail = [];

    const queue = () => f.mode === 'queue';
    const steps = () => (queue() ? ['club', 'svc', 'barber', 'you'] : ['club', 'svc', 'barber', 'when', 'you', 'pay', 'done']);
    const known = { club: () => !!f.club, svc: () => !!f.svc, barber: () => !!f.barber, when: () => f.date != null && f.time != null };
    const firstOpen = () => steps().find((s) => !known[s] || !known[s]()) || 'you';

    function go(to, back) {
      if (!back && step && step !== to) trail.push(step);
      step = to; f.err = null;
      render();
      root.scrollTop = 0;
      const t = root.querySelector('.fl-title');
      if (t) t.focus({ preventScroll: true });
      if (opts.inline && scrollY > 80) scrollTo(0, 0);
    }
    const next = () => go(firstOpen());
    const back = () => { if (trail.length) go(trail.pop(), true); else if (opts.onExit) opts.onExit(); };
    const change = (s) => { ({ club: () => { f.club = f.barber = null; }, svc: () => { f.svc = null; f.date = f.time = null; }, barber: () => { f.barber = null; f.date = f.time = null; }, when: () => { f.time = null; } })[s](); go(s); };

    const V = () => BC.svcAt(f.svc, f.club);
    const wantId = () => (f.barber && f.barber !== 'any' ? f.barber : null);
    const row = (attrs, kids) => h('button.fl-row', Object.assign({ type: 'button' }, attrs), kids);
    const title = (t, sub) => [h('h2.fl-title', { tabindex: '-1' }, t), sub ? h('p.fl-sub', sub) : null];

    /* ---------- the questions ---------- */
    function club() {
      return [
        ...title(queue() ? 'Which club are you heading to?' : 'Which club?'),
        h('div.fl-list', Q.clubs.map((c) => {
          const s = Q.summary(c), shut = queue() && !s.open;
          return row({ class: 'is-club', disabled: shut || null, on: { click: () => { if (!Q.ready) { setmore(c); return; } f.club = c; if (f.svc && !BC.svcAt(f.svc, c)) f.svc = null; next(); } } }, [
            h('span.fl-main', [h('strong', D.clubs[c].name), h('small', D.clubs[c].area)]),
            queue() ? h('span.fl-end', shut ? h('small', Q.closedText(s)) : [h('b', Q.waitText(s.wait)), h('small', s.waiting ? s.waiting + ' in the queue' : 'Nobody waiting')]) : null,
          ]);
        })),
      ];
    }

    function svcRow(m) {
      const can = queue() ? Q.canJoin(f.club, m.id, wantId()) : { ok: true };
      return row({ disabled: can.ok ? null : true, on: { click: () => { f.svc = m.id; f.time = null; next(); } } }, [
        h('span.fl-main', [h('strong', BC.plus(m.name)), h('small', can.ok ? BC.dur(m.dur) + (m.full ? ', ' + m.full.toLowerCase() : '') : 'Too long to finish by 11pm')]),
        h('span.fl-end', h('b', BC.money(m.price))),
      ]);
    }
    function svc() {
      const menu = BC.menu(f.club).filter((m) => !queue() || Q.queueable(m));
      const cats = D.cats.filter((c) => menu.some((m) => m.cat === c.id));
      const group = (c) => h('section.fl-group', [h('h3', c.id === 'first' ? 'First visit to BalrCutz' : c.name), h('div.fl-list', menu.filter((m) => m.cat === c.id).map(svcRow))]);
      const top = cats.filter((c) => SHOWN_FIRST.includes(c.id)), rest = cats.filter((c) => !SHOWN_FIRST.includes(c.id));
      return [
        ...title('What are you getting?'),
        ...top.map(group),
        f.more ? rest.map(group) : h('button.fl-more', { type: 'button', on: { click: () => { f.more = true; render(); const g = root.querySelectorAll('.fl-group')[top.length]; if (g) g.querySelector('button').focus(); } } }, queue() ? 'Beard, face and scalp care' : 'Beard, face, colour, MVP and VIP'),
        queue() && f.more ? h('p.fl-note', ['MVP, VIP Room, colour and straightening need a planned time. ', h('button.link', { type: 'button', on: { click: () => { f.mode = 'book'; f.svc = null; go('svc'); } } }, 'Book one'), '.']) : null,
      ];
    }

    function barber() {
      const sum = Q.summary(f.club), v = V();
      const pick = (id) => { f.barber = id; f.date = f.time = null; next(); };
      const any = queue() ? Q.canJoin(f.club, f.svc, null) : null;
      return [
        ...title('Who\'s cutting?', queue() ? 'The first free barber is the quickest. Pick a name and you wait for them.' : null),
        h('div.fl-list', [
          row({ class: 'is-any', on: { click: () => pick('any') } }, [
            h('span.fl-face', { 'aria-hidden': 'true' }, h('img', { src: BC.asset('img/logo/mark-white-sm.png'), alt: '', width: 34, height: 24 })),
            h('span.fl-main', [h('strong', 'First free barber'), h('small', queue() ? 'Quickest' : 'Most times to choose from')]),
            queue() ? h('span.fl-end', h('b', any.ok ? Q.waitText(any.wait) : '')) : null,
          ]),
          ...BC.teamAt(f.club).map((b) => {
            const live = sum.barbers.find((x) => x.id === b.id);
            const can = queue() ? Q.canJoin(f.club, f.svc, b.id) : { ok: true };
            const n = queue() ? null : BC.book.nextFree(v.id, f.club, b.id);
            return row({ disabled: can.ok ? null : true, on: { click: () => pick(b.id) } }, [
              h('span.fl-face', h('img', { src: BC.asset('img/team/' + b.id + '-sq.webp'), alt: '', width: 56, height: 56, loading: 'lazy' })),
              h('span.fl-main', [h('strong', b.name), h('small', queue() ? Q.statusText(live) : b.skills)]),
              h('span.fl-end', queue() ? h('b', can.ok ? Q.waitText(can.wait) : '') : n ? h('small', ['Free ', BC.dayWord(n.date).toLowerCase(), h('br'), BC.clock(n.time)]) : null),
            ]);
          }),
        ]),
      ];
    }

    function when() {
      const v = V(), who = f.barber, days = [];
      for (let i = 0; i < 14; i++) days.push(BC.iso(BC.addDays(BC.today(), i)));
      const state = (iso) => BC.book.dayState(f.club, who, iso, v.dur);
      if (!f.date) f.date = days.find((d) => state(d) === 'open') || days[0];
      const max = BC.iso(BC.addDays(BC.today(), BC.book.WINDOW_DAYS));
      const list = BC.book.slots(f.club, who, f.date, v.dur);
      const groups = [['Morning', 0, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1440]];
      const extra = !days.includes(f.date);
      return [
        ...title('When suits you?'),
        h('div.fl-days', { role: 'group', 'aria-label': 'Day' }, days.concat(extra ? [f.date] : []).map((iso) => {
          const st = state(iso), d = BC.fromIso(iso);
          return h('button.fl-day', { type: 'button', disabled: st === 'open' ? null : true, 'aria-pressed': String(iso === f.date), 'aria-label': BC.longDate(iso) + (st === 'open' ? '' : ', no free times'), on: { click: () => { f.date = iso; keepDays(); } } }, [
            h('small', iso === days[0] ? 'Today' : BC.DAYS[d.getDay()].slice(0, 3)), h('b', String(d.getDate())), h('small', st === 'open' ? BC.MONTHS[d.getMonth()].slice(0, 3) : st === 'off' ? 'Off' : 'Full'),
          ]);
        })),
        h('label.fl-later', ['A later date ', h('input', { type: 'date', min: days[0], max, value: extra ? f.date : null, on: { change: (e) => { if (e.target.value >= days[0] && e.target.value <= max) { f.date = e.target.value; render(); } } } })]),
        list.length ? groups.map(([name, a, z]) => {
          const g = list.filter((x) => x.t >= a && x.t < z);
          return g.length ? h('section.fl-group', [h('h3', name), h('div.fl-times', g.map((x) => h('button.fl-time', { type: 'button', on: { click: () => { f.time = x.t; f.assigned = x.barber; next(); } } }, BC.clock(x.t))))]) : null;
        }) : h('p.fl-note', 'No free times left that day. Try another day, or another barber.'),
        f.date === days[0] && list.length ? h('p.fl-fine', 'Times today start after the people already in the queue.') : null,
      ];
    }
    /* re-render the times without losing the day strip's scroll position */
    function keepDays() { const x = root.querySelector('.fl-days').scrollLeft; render(); root.querySelector('.fl-days').scrollLeft = x; const p = root.querySelector('.fl-day[aria-pressed="true"]'); if (p) p.focus({ preventScroll: true }); }

    function recap() {
      const v = V(), who = wantId() ? BC.barber(wantId()).name : 'First free barber';
      const can = queue() ? Q.canJoin(f.club, f.svc, wantId()) : null;
      const line = (label, value, s) => h('div', [h('dt', label), h('dd', value), h('dd', s ? h('button.link', { type: 'button', 'aria-label': 'Change ' + label.toLowerCase(), on: { click: () => change(s) } }, 'Change') : null)]);
      return h('dl.fl-recap', [
        line('Club', D.clubs[f.club].name, f.door ? null : 'club'),
        line('Service', v.name + ', ' + BC.money(v.price), 'svc'),
        line('Barber', who, 'barber'),
        queue() ? line('Wait', can.ok ? Q.waitText(can.wait) : Q.closedText(can)) : line('Time', BC.dayWord(f.date) + ' at ' + BC.clock(f.time), 'when'),
      ]);
    }
    function field(name, label, attrs) {
      const id = 'fl-' + name;
      return h('div.fl-field', [h('label', { for: id }, label), h('input', Object.assign({ id, name, value: f[name], 'aria-invalid': f.err && f.err[name] ? 'true' : null, 'aria-describedby': f.err && f.err[name] ? id + '-e' : null, on: { input: (e) => { f[name] = e.target.value; } } }, attrs)), f.err && f.err[name] ? h('p.fl-err', { id: id + '-e' }, f.err[name]) : null]);
    }
    function you() {
      const v = V(), dep = Math.min(D.pay.deposit, v.price);
      const long = queue() && Q.canJoin(f.club, f.svc, wantId()).wait > 120 * 60000;
      const photo = h('input.sr-only', { type: 'file', accept: 'image/*', id: 'fl-photo', on: { change: (e) => BC.book.shrinkPhoto(e.target.files[0]).then((u) => { f.photo = u; render(); }, () => { f.err = { photo: 'That file is not a photo. Try a JPG or PNG.' }; render(); }) } });
      return [
        ...title(queue() ? 'Who\'s coming?' : 'Last thing'),
        recap(),
        long ? h('p.fl-note', ['That\'s a long wait. ', h('button.link', { type: 'button', on: { click: () => { f.mode = 'book'; go('when'); } } }, 'Book a set time instead')]) : null,
        h('form.fl-form', { novalidate: true, on: { submit: submit } }, [
          field('name', 'Your name', { autocomplete: 'given-name', required: true }),
          field('phone', 'WhatsApp number', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '012-345 6789', required: true }),
          queue() ? h('label.fl-check', [h('input', { type: 'checkbox', checked: f.optIn || null, on: { change: (e) => { f.optIn = e.target.checked; } } }), h('span', 'WhatsApp me when it\'s nearly my turn, and when it is')]) : null,
          queue() ? null : h('fieldset.fl-pay', [h('legend', 'Payment'), ...[['deposit', 'Pay ' + BC.money(dep) + ' now to hold the chair', BC.money(v.price - dep) + ' at the shop'], ['shop', 'Pay at the shop', BC.money(v.price) + ' after your cut']].map(([id, t, s]) =>
            h('label.fl-radio', [h('input', { type: 'radio', name: 'pay', value: id, checked: f.payMode === id || null, on: { change: () => { f.payMode = id; render(); const r = root.querySelector('input[value="' + id + '"]'); if (r) r.focus(); } } }), h('span', [h('strong', t), h('small', s)])]))]),
          queue() ? null : h('details.fl-brief', { open: f.notes || f.photo ? true : null }, [h('summary', 'Show your barber what you want (optional)'),
            h('textarea', { rows: 2, 'aria-label': 'Note for your barber', placeholder: 'Low fade, keep the length on top', on: { input: (e) => { f.notes = e.target.value; } } }, f.notes),
            h('div.fl-photo', [f.photo ? h('img', { src: f.photo, alt: 'Your reference photo', width: 56, height: 56 }) : null, h('label.btn.btn-line.btn-sm', { for: 'fl-photo' }, f.photo ? 'Change photo' : 'Add a photo'), photo]),
            f.err && f.err.photo ? h('p.fl-err', f.err.photo) : null]),
          f.err && f.err.form ? h('p.fl-err.is-form', { role: 'alert' }, f.err.form) : null,
          h('button.btn.btn-red.btn-big', { type: 'submit', disabled: f.busy || null }, queue() ? 'Get my number' : f.payMode === 'shop' ? 'Book this time' : 'Continue to payment'),
          h('p.fl-fine', queue()
            ? 'Be at the counter within 5 minutes of being called, or you drop back 3 places, once. We use your number for this visit only and delete it after 30 days.'
            : 'We hold your chair for 10 minutes. If you\'re later than that, your booking joins the live queue and your deposit still counts.'),
        ]),
      ];
    }

    async function submit(e) {
      e.preventDefault();
      const err = {};
      if (!String(f.name).trim()) err.name = 'Add your name so we know who to call.';
      if (!BC.phoneOk(f.phone)) err.phone = 'Use a Malaysian mobile number, like 012-345 6789.';
      if (Object.keys(err).length) { f.err = err; render(); const bad = root.querySelector('[aria-invalid="true"]'); if (bad) bad.focus(); return; }
      BC.store.set('lead', { name: f.name.trim(), phone: f.phone.trim(), email: f.email });
      if (!queue()) {
        /* the time may have gone while they were typing */
        const slot = BC.book.slots(f.club, f.barber, f.date, V().dur).find((x) => x.t === f.time);
        if (!slot) { f.time = null; go('when'); const n = root.querySelector('.fl-title'); n.after(h('p.fl-err.is-form', { role: 'alert' }, 'That time has just gone. Pick another.')); return; }
        f.assigned = slot.barber;
        if (f.payMode === 'shop') return book();
        return go('pay');
      }
      f.busy = true; render();
      const r = await Q.join(f.club, { svc: f.svc, want: wantId(), name: f.name.trim(), phone: f.phone.trim(), optIn: f.optIn, here: f.door, source: f.door ? 'door' : 'web' });
      f.busy = false;
      if (r.ok) { if (opts.onTicket) opts.onTicket(f.club, r.ticket); return; }
      const mine = Q.mine(f.club);
      f.err = { form: r.error === 'already'
        ? [mine && mine.ticket.id === r.id ? 'You already have ' + r.code + '. ' : 'This number is already in the queue as ' + r.code + '. Use another number, or ask at the counter.', mine && mine.ticket.id === r.id ? h('a.link', { href: Q.ticketUrl(opts.base || '', f.club, mine.ticket) }, 'Open my ticket') : null]
        : r.error === 'barber_off' ? 'That barber has just gone off the floor. Change the barber to keep going.' : r.error === 'too_late' ? 'We can\'t finish this one by 11pm. Pick a shorter service, or book for tomorrow.' : Q.closedText({ reason: r.error }) + '.' };
      render();
    }

    function pay() {
      const q = BC.book.quote({ club: f.club, svc: f.svc, payMode: 'deposit' });
      f.ref = f.ref || BC.ref();
      const box = h('div');
      BC.pay.render(box, { amount: q.now, ref: f.ref, method: f.method, onMethod: (m) => { f.method = m; }, onPaid: (m) => { f.method = m; f.paid = true; book(); } });
      return [...title('Pay ' + BC.money(q.now) + ' to hold it', BC.dayWord(f.date) + ' at ' + BC.clock(f.time) + ' with ' + BC.barber(wantId() || f.assigned).name), box,
        h('button.fl-more', { type: 'button', on: { click: () => { f.payMode = 'shop'; book(); } } }, 'Pay at the shop instead')];
    }
    function book() {
      rec = BC.book.commit({ club: f.club, svc: f.svc, addons: [], barber: f.barber, assigned: f.assigned, date: f.date, time: f.time, name: f.name.trim(), phone: f.phone.trim(), email: f.email, notes: f.notes, photo: f.photo, payMode: f.payMode, method: f.method, paid: f.paid, ref: f.ref, first: V().cat === 'first' }, 'Website');
      trail.length = 0;
      go('done', true);
      trail.length = 0;
    }
    function done() {
      const v = BC.svcAt(rec.svc, rec.club), b = BC.barber(rec.barber), c = D.clubs[rec.club];
      return [
        ...title('You\'re booked, ' + BC.firstName(rec.name)),
        h('div.fl-pass', [
          h('p.fl-pass-when', [h('strong', BC.clock(rec.time)), h('span', BC.longDate(rec.date))]),
          h('dl.fl-recap', [['With', b.name + ' at ' + c.name], ['Service', v.name + ', ' + BC.dur(v.dur)], ['Payment', rec.paid ? BC.money(rec.paid) + (rec.status === 'Receipt sent' ? ' sent by bank transfer, ' : ' paid, ') + BC.money(rec.total - rec.paid) + ' at the shop' : BC.money(rec.total) + ' at the shop'], ['Reference', rec.ref]].map(([k, x]) => h('div', [h('dt', k), h('dd', x)]))),
        ]),
        h('p.fl-sub', 'Scan the QR at the door when you arrive so we know you\'re here. We hold your chair for 10 minutes.'),
        h('div.fl-acts', [
          h('button.btn.btn-red', { type: 'button', on: { click: () => BC.download('balrcutz-' + rec.ref + '.ics', BC.book.ics(rec), 'text/calendar') } }, 'Add to calendar'),
          h('a.btn.btn-line', { href: BC.wa(BC.book.waText(rec)), target: '_blank', rel: 'noopener' }, 'Send to us on WhatsApp'),
        ]),
        CFG.demo ? h('p.fl-fine', 'Demo: nothing was charged and no message was sent.') : null,
      ];
    }

    /* ---------- drawing ---------- */
    const SCREENS = { club, svc, barber, when, you, pay, done };
    function render() {
      const all = steps().filter((s) => s !== 'done' && s !== 'pay'), at = all.indexOf(step);
      const crumbs = [f.club && step !== 'club' ? D.clubs[f.club].name : null, f.svc && f.club && !['svc', 'club', 'you', 'done'].includes(step) ? V().name : null].filter(Boolean).join(', ');
      root.replaceChildren(
        h('header.fl-head', [
          trail.length && step !== 'done' ? h('button.fl-back', { type: 'button', on: { click: back } }, 'Back') : h('span.fl-mode', queue() ? 'Join the queue' : step === 'done' ? 'Booked' : 'Book a chair'),
          h('span.fl-crumb', crumbs),
          opts.onExit ? h('button.fl-x', { type: 'button', 'aria-label': 'Close', on: { click: opts.onExit } }, '×') : null,
          h('span.fl-bar', { 'aria-hidden': 'true' }, h('i', { style: { transform: 'scaleX(' + (step === 'done' ? 1 : step === 'pay' ? 0.95 : (at + 1) / (all.length + (queue() ? 0 : 0.3))) + ')' } })),
        ]),
        h('div.fl-body', SCREENS[step]()),
      );
      root.dataset.step = step;
    }

    /* waits keep moving while someone is choosing; the form is left alone */
    undo = Q.on(() => {
      if (!root.isConnected) { undo(); return; }
      if (!queue() || !['club', 'barber'].includes(step)) return;
      const i = Array.from(root.querySelectorAll('button')).indexOf(document.activeElement), y = root.scrollTop;
      render();
      root.scrollTop = y;
      if (i > -1) { const b = root.querySelectorAll('button')[i]; if (b) b.focus({ preventScroll: true }); }
    });
    root.classList.add('fl');
    step = firstOpen();
    render();
    return { state: f, close: () => undo(), go };
  }

  /* Over the page: a panel from the right on a laptop, the whole screen on a phone */
  const setmore = (c) => window.open(D.clubs[c].setmore, '_blank', 'noopener');
  function open(preset) {
    const base = opts().base;
    if (!Q.ready) { if (preset.mode === 'queue') return; if (preset.club) { setmore(preset.club); return; } }
    const have = preset.mode === 'queue' && Q.mine(preset.club);
    if (have) { location.href = Q.ticketUrl(base, have.club, have.ticket); return; }
    const last = document.activeElement;
    const box = h('div.fl-panel');
    const dlg = h('dialog.fl-dialog', { 'aria-label': preset.mode === 'queue' ? 'Join the queue' : 'Book a chair', 'data-lenis-prevent': true }, box);
    let api = null;
    const close = () => { dlg.close(); };
    dlg.addEventListener('close', () => { if (api) api.close(); document.documentElement.classList.remove('flow-open'); dlg.remove(); if (last && last.isConnected) last.focus({ preventScroll: true }); });
    dlg.addEventListener('mousedown', (e) => { if (e.target === dlg) close(); });
    document.body.appendChild(dlg);
    document.documentElement.classList.add('flow-open');
    api = mount(box, preset, { base, onExit: close, onTicket: (c, t) => { location.href = Q.ticketUrl(base, c, t); } });
    dlg.showModal();
    const t = box.querySelector('.fl-title');
    if (t) t.focus({ preventScroll: true });
  }
  const opts = () => ({ base: document.documentElement.dataset.base || '' });

  /* data-join="club:jayaone,svc:cut-wash"   data-reserve="club:hartamas,barber:adam" */
  const parse = (s) => { const o = {}; String(s || '').split(',').forEach((kv) => { const [k, v] = kv.split(':'); if (k && v) o[k.trim()] = k.trim() === 'time' ? +v : v.trim(); }); return o; };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-join], [data-reserve]');
    if (!t) return;
    e.preventDefault();
    const q = t.hasAttribute('data-join');
    BC.emit('flow:open');
    open(Object.assign({ mode: q ? 'queue' : 'book' }, parse(t.getAttribute(q ? 'data-join' : 'data-reserve'))));
  });

  BC.flow = { mount, open };
})();
