/* The queue sheet from the client's mockup, made real: pick club, service, barber, details, then the live ticket.
   BC.queue.open({ club, svc, barber })  over the website     BC.queue.mount(panel, preset)  inside the door QR page
   A guest who already has a ticket goes straight to it. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h } = BC;
  const Q = BC.q, D = BC.data, MIN = 60000;
  const NS = 'http://www.w3.org/2000/svg';
  const base = document.documentElement.dataset.base || '';
  const mark = () => { const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); s.setAttribute('viewBox', '0 0 320 228'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#bc'); s.append(u); return s; };
  const wa = () => h('span', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.5-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M9 9.5c0 3 2.5 5.500 5.500 5.500l1.200-1.400-2-1-.9.8a4 4 0 0 1-2.200-2.200l.8-.9-1-2L9 9.500z" fill="currentColor" stroke="none"/></svg>' }).firstChild;
  const named = (id) => (BC.barber(id) || {}).name;
  const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const word = (ms) => (/min$|\+$/.test(Q.short(ms)) ? 'wait' : null); // "~20 min" is a wait, "Any minute" needs no word
  const near = (ms) => Math.ceil(ms / (5 * MIN)) * 5 * MIN;

  /* The ticket itself, shared by the sheet, the door QR page and the phone picture on the website */
  function face(t) {
    return h('div.tk', [
      h('div.tk-head', [h('span.brand', [mark(), 'BalrCutz']), h('span', t.club + ' · Live queue')]),
      h('div.tk-num', [h('small', 'Your number'), h('b', t.code)]),
      h('div.tk-pos', t.pos <= 1 ? 'You’re next' : 'You’re ' + ordinal(t.pos) + ' in line'),
      h('div.tk-line', { 'aria-hidden': 'true' }, Array.from({ length: Math.max(5, Math.min(t.pos, 9) + 2) }, (_, i) => h('i', { class: i < Math.min(t.pos, 9) - 1 ? 'on' : i === Math.min(t.pos, 9) - 1 ? 'me' : '' }))),
      h('div.tk-eta', [h('div', [h('small', 'Est. wait'), h('b', t.wait)]), h('div', [h('small', 'Your turn'), h('b', t.turn)])]),
      h('div.tk-check.' + t.tone, [h('span.dot' + (t.tone === 'wait' ? '.amber' : '')), h('span', t.note)]),
      h('div.tk-meta', [['Service', t.svc], ['Barber', t.barber], ['Name', t.name]].map(([k, v]) => h('div', [h('span', k), h('b', v)]))),
      t.updates ? h('div.tk-wa', [wa(), h('span', ['We’ll WhatsApp you when you’re ', h('b', '2 away'), ' and when it’s your turn.'])]) : null,
      h('div.tk-acts', t.acts),
    ]);
  }

  function mount(panel, preset, opts) {
    opts = opts || {};
    const lead = BC.store.get('lead', {}) || {};
    const f = Object.assign({ club: null, svc: null, barber: null, door: false }, preset, { name: lead.name || '', phone: BC.q.digits(lead.phone || ''), optIn: true, more: false, err: null, busy: false });
    if (f.barber) f.club = BC.barber(f.barber).club;
    if (f.svc && (!BC.svcAt(f.svc, f.club) || !Q.queueable(BC.svcAt(f.svc, f.club)))) f.svc = null;
    let step = null, off = null, key = null;
    const trail = [];
    const want = () => f.barber || null;
    const svc = () => BC.svcAt(f.svc, f.club);

    function frame(at, body, foot, backTo) {
      const top = h('div.qs-top', [
        backTo ? h('button.qs-back', { type: 'button', 'aria-label': 'Back', on: { click: backTo } }, '←') : h('span.qs-back.ghost'),
        h('div.qs-prog', { 'aria-hidden': 'true' }, [1, 2, 3, 4].map((i) => h('i', { class: i <= at ? 'on' : '' }))),
        opts.onClose ? h('button.qs-close', { type: 'button', 'aria-label': 'Close', on: { click: opts.onClose } }, '×') : h('span.qs-back.ghost'),
      ]);
      panel.replaceChildren(h('section.qstep', [top, body, foot]));
    }
    const head = (k, t, p) => [h('p.qs-k', k), h('h2.qs-h', { tabindex: '-1' }, t), p ? h('p.qs-p', p) : null];
    const go = (s, back) => { if (!back && step && step !== s) trail.push(step); step = s; f.err = null; key = null; draw(); const t = panel.querySelector('.qs-h'); if (t) t.focus({ preventScroll: true }); };
    const back = () => (trail.length ? () => go(trail.pop(), true) : null);
    const foot = (label, on, small) => h('div.qs-foot', [h('button.btn.btn-red', { type: 'button', disabled: on ? null : true, on: { click: on } }, label), small ? h('small', small) : null]);
    /* one choice: a real radio behind the client's card */
    const opt = (name, value, on, body, big, dead) => h('label.opt' + (big ? '.opt-big' : ''), [h('input', { type: 'radio', name, value, checked: on || null, disabled: dead || null }), h('span.opt-in', body)]);
    const list = (name, rows, pick) => h('div.opts', { on: { change: (e) => { pick(e.target.value); } } }, rows);
    const right = (b, s) => h('span.opt-r', [h('b', b), s]);

    const S = {
      club() {
        const sums = Q.clubs.map((c) => [c, Q.summary(c)]), open = sums.filter(([, s]) => s.open);
        if (!f.club || !Q.summary(f.club).open) f.club = open.length ? open[0][0] : null;
        frame(1, h('div.qs-body', [...head('Live queue', 'Pick your club', 'From the door QR this step is skipped — the code already knows where you are.'),
          list('qclub', sums.map(([c, s]) => opt('qclub', c, c === f.club, [h('span.opt-t', [h('b', D.clubs[c].name), h('span', D.clubs[c].area.split(',')[0] + (s.open ? ' · ' + (s.waiting ? s.waiting + ' in line' : 'nobody waiting') : ''))]), s.open ? right(Q.short(s.wait), word(s.wait)) : h('span.opt-r', Q.closedText(s))], true, !s.open)), (v) => { f.club = v; f.barber = null; }),
          h('div.rule-box.is-small', [h('b', 'How it works:'), ' you keep your place in line from anywhere, but we only call you once you’ve scanned the QR at the door.'])]),
          foot('Continue', f.club ? () => { if (f.svc && !BC.svcAt(f.svc, f.club)) f.svc = null; go(f.svc ? 'barber' : 'svc'); } : null), back());
      },
      svc() {
        const all = BC.menu(f.club).filter(Q.queueable), main = all.filter((m) => m.cat === 'first' || m.cat === 'hair'), rest = all.filter((m) => !main.includes(m));
        const can = (m) => Q.canJoin(f.club, m.id, want()).ok;
        if (!f.svc || !can(svc())) { const d = main.find((m) => m.id === 'cut-wash' && can(m)) || all.find(can); f.svc = d ? d.id : null; }
        const row = (m) => { const ok = can(m); return opt('qsvc', m.id, m.id === f.svc, [h('span.opt-t', [h('b', m.name), m.cat === 'first' ? h('span', 'First visit only') : m.full ? h('span', m.full.replace('Haircut + ', 'Cut, ').replace(/ \+ /g, ', ').toLowerCase().replace(/^c/, 'C')) : null, ok ? null : h('span', 'Too long to finish by 11pm')]), right(BC.money(m.price), BC.dur(m.dur))], false, !ok); };
        const more = f.more || rest.some((m) => m.id === f.svc);
        frame(2, h('div.qs-body', [h('div.qs-summary', h('span', D.clubs[f.club].name)),
          ...head('Step 1 of 3', 'What are we doing?', ['Walk-in services. Colour, straightening and Signature sessions are booked — ', h('button.link', { type: 'button', on: { click: () => opts.book(f.club) } }, 'book a time'), '.']),
          list('qsvc', main.concat(more ? rest : []).map(row), (v) => { f.svc = v; }),
          more ? null : h('button.qs-more', { type: 'button', on: { click: () => { f.more = true; const y = panel.querySelector('.qs-body').scrollTop; draw(); panel.querySelector('.qs-body').scrollTop = y; } } }, 'Beard, face and scalp care')]),
          foot('Continue', f.svc ? () => go('barber') : null), back());
      },
      barber() {
        const sum = Q.summary(f.club), any = Q.canJoin(f.club, f.svc, null);
        if (f.barber && !Q.canJoin(f.club, f.svc, f.barber).ok) f.barber = null;
        frame(3, h('div.qs-body', [h('div.qs-summary', [h('span', D.clubs[f.club].name), h('span', svc().name)]),
          ...head('Step 2 of 3', 'Who’s cutting?', 'First available is fastest. Picking a barber puts you in their line.'),
          list('qbar', [opt('qbar', '', !f.barber, [h('span.opt-t', [h('b', ['First available ', h('span.tag-fast', 'Fastest')]), h('span', 'Whoever frees up first')]), right(any.ok ? Q.short(any.wait) : '', any.ok ? word(any.wait) : null)])]
            .concat(sum.barbers.map((b) => { const c = Q.canJoin(f.club, f.svc, b.id); return opt('qbar', b.id, f.barber === b.id, [h('span.opt-t', [h('b', named(b.id)), h('span', Q.statusText(b))]), c.ok ? right(Q.short(c.wait), b.ahead ? b.ahead + ' ahead' : word(c.wait)) : h('span.opt-r')], false, !c.ok); })), (v) => { f.barber = v || null; })]),
          foot('Continue', any.ok ? () => go('you') : null), back());
      },
      you() {
        const can = Q.canJoin(f.club, f.svc, want()), long = can.ok && can.wait > 120 * MIN;
        const err = (k) => (f.err && f.err[k] ? h('p.err.on', { id: 'q-' + k + '-e' }, f.err[k]) : null);
        const bad = (k) => (f.err && f.err[k] ? { 'aria-invalid': 'true', 'aria-describedby': 'q-' + k + '-e' } : {});
        const form = h('form.qs-body', { id: 'q-form', novalidate: true, on: { submit: join } }, [
          h('div.qs-summary', [h('span', D.clubs[f.club].name), h('span', svc().name + ', ' + BC.money(svc().price)), h('span', f.barber ? named(f.barber) : 'First available'), can.ok ? h('span', Q.short(can.wait) + (word(can.wait) ? ' wait' : '')) : null]),
          ...head('Step 3 of 3', 'Last thing.', 'So we can call you and send your live updates.'),
          h('label.field', [h('span', 'Name'), h('input', Object.assign({ type: 'text', name: 'name', autocomplete: 'given-name', placeholder: 'e.g. Aiman', value: f.name, on: { input: (e) => { f.name = e.target.value; } } }, bad('name')))]), err('name'),
          h('label.field', [h('span', 'WhatsApp number'), h('span.tel', [h('em', '+60'), h('input', Object.assign({ type: 'tel', name: 'phone', inputmode: 'tel', autocomplete: 'tel-national', placeholder: '12 345 6789', value: f.phone, on: { input: (e) => { f.phone = e.target.value; } } }, bad('phone')))])]), err('phone'),
          h('label.check', [h('input', { type: 'checkbox', checked: f.optIn || null, on: { change: (e) => { f.optIn = e.target.checked; } } }), ' Send me WhatsApp updates when I’m 2 away and when it’s my turn.']),
          long ? h('p.fine', ['That’s a long wait. ', h('button.link', { type: 'button', on: { click: () => opts.book(f.club, f.svc) } }, 'Book a set time instead')]) : null,
          f.err && f.err.form ? h('p.err.on', { role: 'alert' }, f.err.form) : null,
          h('p.fine', 'Be at the counter within 5 minutes of being called, or you drop back 3 places (once). We use your number only for this visit and delete it after 30 days unless you opt in to offers.'),
        ]);
        frame(4, form, h('div.qs-foot', [h('button.btn.btn-red', { type: 'submit', form: 'q-form', disabled: f.busy || null }, 'Get my number'), h('small', 'No account needed')]), back());
      },
    };

    async function join(e) {
      e.preventDefault();
      const n = Q.digits(f.phone), err = {};
      if (!f.name.trim()) err.name = 'Add your name so we know who to call.';
      if (!/^1\d{8,9}$/.test(n)) err.phone = 'Use a Malaysian mobile number, like 12 345 6789.';
      if (Object.keys(err).length) { f.err = err; draw(); const b = panel.querySelector('[aria-invalid]'); if (b) b.focus(); return; }
      f.err = null; f.busy = true; draw();
      BC.store.set('lead', { name: f.name.trim(), phone: '0' + n, email: lead.email || '' });
      const r = await Q.join(f.club, { svc: f.svc, want: want(), name: f.name.trim(), phone: '0' + n, optIn: f.optIn, here: f.door, source: f.door ? 'door' : 'web' });
      f.busy = false;
      if (r.ok) { if (opts.onTicket) opts.onTicket(f.club, r.ticket); return ticket(f.club, r.ticket.id); }
      const mine = Q.mine(f.club), own = mine && mine.ticket.id === r.id;
      f.err = { form: r.error === 'already' ? (own ? ['You already have ' + r.code + '. ', h('button.link', { type: 'button', on: { click: () => ticket(f.club, r.id) } }, 'Open my ticket')] : 'This number is already in line as ' + r.code + '. Use another number, or ask at the counter.')
        : r.error === 'barber_off' ? 'That barber has just gone off the floor. Go back and pick another.' : r.error === 'too_late' ? 'We can’t finish this one by 11pm. Go back for a shorter service, or book for tomorrow.' : Q.closedText({ reason: r.error }) + '.' };
      draw();
    }

    /* ---------- the live ticket ---------- */
    function ticket(c, id) {
      if (off) off();
      trail.length = 0;
      let was = null, asking = false, oops = null, last = null;
      const act = (type, data) => async () => {
        const r = await Q.act(c, type, Object.assign({ id }, data));
        oops = r.ok ? null : { nobody_behind: 'Nobody else is checked in yet, so the chair is still yours.', pass_used: 'You’ve already let one guest go first.' }[r.error] || 'That didn’t go through. Try again.';
        asking = false; was = null; show();
      };
      const btn = (label, cls, on) => h('button.btn' + cls, { type: 'button', on: { click: on } }, label);
      const again = (t) => btn('Take a new number', '.btn-red', () => { if (off) off(); off = null; history.replaceState(null, '', location.pathname); f.svc = null; f.barber = null; trail.length = 0; step = null; f.club = c; start(); });
      const site = () => (opts.onClose ? btn('Back to the site', '.btn-ghost', opts.onClose) : h('a.btn.btn-ghost', { href: base || './' }, 'Back to the site'));
      const big = (title, chair, text, acts, red) => h('div.up' + (red ? '' : '.is-quiet'), [mark(), h('h2.qs-h', { tabindex: '-1' }, title), chair ? h('p.chair', chair) : null, h('p', text), oops ? h('p.err.on', { role: 'alert' }, oops) : null, ...acts.filter(Boolean)]);

      function show() {
        const v = Q.view(c, id);
        if (!v) { frame(4, big('Ticket not found', null, CFG.demo ? 'In this demo a ticket lives on the phone that made it, and only for the day.' : 'It may be from another day.', [again(), site()])); return; }
        const t = v.ticket, st = t.status, line = st === 'waiting' || st === 'remote', who = named(v.barber), left = v.callUntil ? Math.max(1, Math.ceil((v.callUntil - Q.now()) / MIN)) : 0;
        document.title = (st === 'called' ? 'You’re up! ' : line ? (v.ahead ? ordinal(v.ahead + 1) + ' in line, ' : 'Next, ') : '') + t.code + ' | BalrCutz';
        const k = JSON.stringify([st, v.ahead, Q.short(v.wait), v.soon, t.out, t.coming, t.drops, t.heldAt, v.canPass, left, v.wantGone, v.messages.length, asking, oops]);
        if (k === was) return;
        was = k;
        const y = (panel.querySelector('.qs-body') || {}).scrollTop || 0;
        let body;
        if (line) {
          const note = st === 'remote' && t.heldAt ? [h('b', 'You’re next, but not checked in.'), ' Scan the door QR by ' + Q.clock(v.holdUntil) + ' so we can call you. After that we release your place.']
            : st === 'remote' && t.source === 'late_booking' ? [h('b', 'We held your booking for 10 minutes.'), ' You’re in the live queue now. Scan the QR at the door when you arrive.']
            : st === 'remote' ? [h('b', v.soon ? 'Time to head over.' : 'Not checked in yet.'), ' Scan the QR at the door when you arrive. We only call guests who are checked in.']
            : t.drops ? [h('b', 'We called and missed you.'), ' You’re back in line, 3 places down. Miss the next call and this number is released.']
            : t.out ? [h('b', 'You’ve stepped out.'), v.soon ? ' Head back now, it’s nearly your turn.' : ' We’ll WhatsApp you when you’re 2 away.']
            : [h('b', 'Checked in at the door.'), v.wantGone ? ' ' + named(t.want) + ' has gone off the floor, so the first free barber will take you.' : ' Grab a seat in the locker room — or step out, we’ll WhatsApp you.'];
          const acts = asking ? [btn('Yes, leave', '.btn-red', act('leave')), btn('Keep my place', '.btn-ghost', () => { asking = false; show(); })]
            : [st === 'remote' ? h('a.btn.btn-ghost', { href: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(D.clubs[c].mapsName), target: '_blank', rel: 'noopener' }, 'Directions') : btn(t.out ? 'I’m back' : 'Step out 10 min', '.btn-ghost', act('stepOut', { out: !t.out })), btn('Leave queue', '.btn-ghost', () => { asking = true; show(); })];
          body = h('div.qs-body.is-ticket', [opts.page ? h('h1.vh', 'Your ticket, ' + t.code) : null, face({ club: D.clubs[c].name, code: t.code, pos: v.ahead + 1, wait: Q.short(v.wait), turn: v.wait <= 0 ? 'Now' : '~' + Q.clock(near(Q.now() + v.wait)), tone: st === 'waiting' && !t.drops ? 'ok' : 'wait', note, svc: BC.svcAt(t.svc, c).name, barber: t.want && !v.wantGone ? named(t.want) : 'First available', name: t.name, updates: t.optIn, acts }), oops ? h('p.err.on', { role: 'alert' }, oops) : null, msgs(v)]);
        } else if (st === 'called') {
          body = big('You’re up.', who + ' · Chair ' + v.chair, t.coming ? 'They know you’re coming. Show ' + t.code + ' at the counter.' : 'Head to the counter now. We hold your chair for ' + left + ' more minute' + (left === 1 ? '' : 's') + ', then call the next guest.',
            [t.coming ? null : btn('On my way', '.btn-red', act('coming')), v.canPass ? h('button.link', { type: 'button', on: { click: act('pass') } }, 'Running late? Let the next guest go first') : null], true);
        } else if (st === 'in_chair') body = big('In the chair.', who + ' · Chair ' + v.chair, 'Sit back. ' + who + ' has you now.', [site()]);
        else if (st === 'done') body = big('Stay sharp.', null, 'Thanks for coming in, ' + BC.firstName(t.name) + '. See you next time.', [h('a.btn.btn-red', { href: D.clubs[c].maps, target: '_blank', rel: 'noopener' }, 'Review us on Google'), site()]);
        else if (st === 'left') body = big('You’ve left.', null, 'Your spot went to the next guest. You can take a new number any time.', [again(), site()]);
        else body = big(st === 'expired' ? 'Time’s up.' : 'We missed you.', null, st === 'expired' ? 'It was your turn and we held your place for 15 minutes. Take a new number and we’ll fit you in.' : 'We called ' + t.code + ' twice. Take a new number when you’re at the shop.', [again(), site()]);
        frame(4, body);
        panel.dataset.status = st;
        const b = panel.querySelector('.qs-body'); if (b) b.scrollTop = y;
        if (last && last !== st) { const x = panel.querySelector('.qs-h'); if (x) x.focus({ preventScroll: true }); if (st === 'called' && navigator.vibrate) navigator.vibrate([200, 100, 200]); }
        last = st;
      }
      function msgs(v) {
        if (!CFG.demo || !v.messages.length) return null;
        return h('div.tk-msgs', [h('small', 'WhatsApp preview (demo, not sent)')].concat(v.messages.map((m) => h('p', m.text))));
      }
      show();
      off = Q.on(show);
    }

    function draw() { S[step](); }
    function start() {
      go(!f.club ? 'club' : !f.svc ? 'svc' : 'barber');
      /* waits keep moving while someone is choosing; the form is left alone */
      off = Q.on(() => {
        if (!['club', 'svc', 'barber'].includes(step)) return;
        const k = JSON.stringify([step, Q.clubs.map((c) => { const s = Q.summary(c); return [s.open, Q.short(s.wait), s.waiting, step === 'barber' ? s.barbers.map(Q.statusText) : 0]; })]);
        if (k === key) return;
        const first = key === null; key = k;
        if (first) return;
        const y = panel.querySelector('.qs-body').scrollTop, a = document.activeElement, on = panel.contains(a) && a.matches('input') ? a.value : null;
        draw();
        panel.querySelector('.qs-body').scrollTop = y;
        if (on !== null) { const i = Array.from(panel.querySelectorAll('input')).find((x) => x.value === on); if (i) i.focus({ preventScroll: true }); }
      });
    }
    if (preset && preset.ticket) ticket(preset.club, preset.ticket); else start();
    return { stop() { if (off) off(); } };
  }

  let dlg = null;
  function open(preset) {
    if (!Q.ready) return;
    preset = preset || {};
    if (dlg) dlg.close();
    const mine = Q.mine(preset.club) || Q.mine();
    const last = document.activeElement, title = document.title;
    const panel = h('div.qpanel');
    const d = dlg = h('dialog.qsheet', { 'aria-label': 'Live queue', 'data-lenis-prevent': true }, panel);
    let api = null;
    d.addEventListener('mousedown', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { if (api) api.stop(); d.remove(); if (dlg === d) dlg = null; document.title = title; if (last && last.isConnected) last.focus({ preventScroll: true }); });
    document.body.append(d);
    api = mount(panel, mine ? { club: mine.club, ticket: mine.ticket.id } : preset, { onClose: () => d.close(), book: (club, svc) => { d.close(); BC.book.open({ club, svc, step: svc ? 2 : 1 }); } });
    d.showModal();
    const t = panel.querySelector('.qs-h'); if (t) t.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-queue]');
    if (!t || !Q.ready) return;
    e.preventDefault();
    const p = {};
    String(t.getAttribute('data-queue') || '').split(',').forEach((kv) => { const [k, v] = kv.split(':'); if (k && v) p[k] = v; });
    BC.emit('queue:open');
    open(p);
  });
  BC.queue = { open, mount, face };
})();
