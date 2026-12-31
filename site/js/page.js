/* The website's blocks. Each one looks for its place on the page and runs only if it is there, so all pages share this file:
   the finder and counter (home), menu, jerseys, live queue, booking, clubs, reviews and gallery, as a taste or in full.
   Shop facts come from shared/js/data.js, pictures and reviews from config.js, and every live number from BC.q. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $, $$ } = BC;
  const Q = BC.q, D = BC.data;
  const base = document.documentElement.dataset.base || '', PAGE = document.documentElement.dataset.page;
  const ask = new URLSearchParams(location.search);
  const slug = (c) => CFG.clubs[c].slug;
  /* remember a choice in the address, so it can be shared and survives going back */
  const keep = (o) => { const u = new URLSearchParams(location.search); Object.keys(o).forEach((k) => (o[k] ? u.set(k, o[k]) : u.delete(k))); history.replaceState(null, '', location.pathname + (String(u) ? '?' + u : '') + location.hash); };
  const NS = 'http://www.w3.org/2000/svg';
  const mark = (cls) => { const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); s.setAttribute('viewBox', '0 0 320 228'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); u.setAttribute('href', '#bc'); s.append(u); return s; };
  /* Only touch the page when something changed, so a button never moves under a thumb */
  function put(el, ...kids) { if (!el) return; const box = h('div', kids); if (el.__k === box.innerHTML) return; el.__k = box.innerHTML; el.replaceChildren(...box.childNodes); }
  const TONE = { available: '.green', cutting: '.amber', break: '.grey', off: '.grey' };
  const count = (s) => (s.waiting ? s.waiting + ' in line' : 'nobody in line');
  const inLine = (s) => (Q.round(s.wait) ? (s.waiting ? count(s) : 'Nobody in line') + ' · ' : '') + s.on + ' barber' + (s.on === 1 ? '' : 's') + ' on';
  const plus = (t, rest) => t + (/min$|\+$/.test(t) ? ' wait' : '') + rest; // "~20 min wait", but "Any minute"
  const waits = () => Q.clubs.map((c) => { const s = Q.summary(c); return D.clubs[c].name + ' ' + (s.open ? Q.short(s.wait).toLowerCase() : 'closed'); }).join(', ');
  const anyOpen = () => Q.clubs.some((c) => Q.summary(c).open);
  const soonest = () => Q.clubs.map((c) => Q.summary(c)).filter((s) => s.open).sort((a, b) => a.wait - b.wait)[0];

  /* ---------- hero ---------- */
  let refill = () => {};
  function finder() {
    const f = $('#finder');
    if (!f) return;
    const club = f.elements.namedItem('club'), svc = f.elements.namedItem('svc'), barber = f.elements.namedItem('barber');
    const opt = (value, text, data) => h('option', { value, data: Object.fromEntries(Object.entries(data).filter((x) => x[1])) }, text);
    const fill = () => {
      const c = club.value, s = svc.value, b = barber.value, sum = Q.summary(c), menu = BC.menu(c).filter((m) => !m.addon);
      svc.replaceChildren(...D.cats.filter((k) => menu.some((m) => m.cat === k.id)).map((k) => h('optgroup', { label: k.name }, menu.filter((m) => m.cat === k.id).map((m) => opt(m.id, m.name + ', ' + BC.money(m.price), { name: m.name, sub: BC.dur(m.dur), end: BC.money(m.price) })))));
      svc.value = BC.svcAt(s, c) ? s : 'cut-wash';
      barber.replaceChildren(opt('any', 'Any barber', { sub: 'First free chair', img: BC.asset('img/logo/mark-red-sm.png') }), ...BC.teamAt(c).map((x) => opt(x.id, x.name, { sub: Q.ready ? Q.statusText(sum.barbers.find((y) => y.id === x.id)) : x.skills, img: BC.asset('img/team/' + x.id + '-sq.webp') })));
      barber.value = BC.barber(b) && BC.barber(b).club === c ? b : 'any';
      picks.forEach((x) => x.sync());
    };
    Array.from(club.options).forEach((o) => { o.dataset.sub = D.clubs[o.value].addressShort; });
    const picks = [];
    fill();
    [club, svc, barber].forEach((x) => picks.push(BC.pick(x)));
    club.addEventListener('change', fill);
    refill = fill;
    f.addEventListener('submit', (e) => { e.preventDefault(); BC.book.open({ club: club.value, svc: svc.value, barber: barber.value === 'any' ? null : barber.value, step: 2 }); });
  }

  /* ---------- the queue counter: a lit board, one window per club ---------- */
  const counters = {};
  function counter() {
    if (!$('#counter')) return;
    $('#counter').append(h('p.qc-k', [h('span.dot.red.pulse'), h('span', Q.ready ? 'Live queue' : 'Walk in')]), ...Q.clubs.map((c) => {
      const k = counters[c] = { led: BC.led(Q.ready ? '--' : 'OPEN', { min: 2 }), info: h('div.qc-info'), act: h('div.qc-act') };
      return h('div.qc-cell', [h('div.qc-led', k.led), k.info, k.act]);
    }));
  }

  /* ---------- everything that moves ---------- */
  const joinLabel = (t) => 'My ticket ' + t.code;
  function live() {
    const my = Q.mine(), open = anyOpen(), best = soonest();
    const n = Q.ready ? BC.book.nextFree('cut-wash') : null;
    put($('#next-chair'), h('span.dot'), ...(n
      ? ['Next free chair: ', h('strong', BC.dayWord(n.date).toLowerCase() + ' at ' + BC.clock(n.time)), ' with ' + BC.barber(n.barber).name + ' at ' + D.clubs[n.club].name + '. ', BC.bookLink('.link', { club: n.club, svc: 'cut-wash', barber: n.barber, date: n.date, time: n.time, step: 2 }, 'Take it')]
      : [h('strong', 'Walk in any day'), ', 10am to 11pm at both clubs, or book online.']));
    if ($('#counter')) Q.clubs.forEach((c) => {
      const s = Q.summary(c), k = counters[c], n = s.open ? Q.round(s.wait) : null, m = Q.mine(c), min = BC.nowMins(), up = min >= D.brand.open && min < D.brand.close;
      if (!Q.ready) k.led.set(up ? 'OPEN' : 'SHUT', { tone: up ? 'green' : 'off', label: up ? 'Open now' : 'Closed now' });
      else if (s.open) k.led.set(n > 120 ? '120+' : n, { tone: n ? 'red' : 'green', label: n ? 'Wait of about ' + n + ' minutes' : 'No wait' });
      else k.led.set('--', { tone: 'off', label: 'Queue closed' });
      put(k.info, h('b', D.clubs[c].name), h('span', !Q.ready ? (up ? 'Walk in until 11pm' : 'Walk in from 10am') : s.open ? 'min wait · ' + (n ? count(s) : 'a chair is free') : Q.closedText(s)));
      put(k.act, m ? h('button.btn.btn-red.btn-sm', { type: 'button', 'data-queue': '' }, joinLabel(m.ticket)) : Q.ready && s.open ? h('button.btn.btn-white.btn-sm', { type: 'button', 'data-queue': 'club:' + c, 'aria-label': 'Join the queue at ' + D.clubs[c].name }, 'Join the queue') : BC.bookLink('.btn.btn-white.btn-sm', { club: c }, 'Book a chair', { 'aria-label': 'Book at ' + D.clubs[c].name }));
    });

    Q.clubs.forEach((c) => {
      const s = Q.summary(c), mine = Q.mine(c), name = D.clubs[c].name;
      put($('#board-' + c),
        h('div.board-top', [h('h3.board-club', name), h('span.livepill', [h('span.dot.red' + (Q.ready ? '.pulse' : '')), Q.ready ? 'Live' : 'Soon'])]),
        h('div.board-wait', [h('b' + (s.open && Q.short(s.wait).length > 8 ? '.is-long' : ''), !Q.ready ? 'Walk in' : s.open ? Q.short(s.wait) : 'Closed'), h('span', !Q.ready ? 'Every day, 10am to 11pm' : s.open ? inLine(s) : Q.closedText(s))]),
        h('ul.floor', s.barbers.map((b) => { const t = Q.statusText(b).split(' · '); return h('li', Q.ready ? [h('span.dot' + TONE[b.status]), h('b', BC.barber(b.id).name), t[0], h('em', t[1] || '')] : [h('span.dot.red'), h('b', BC.barber(b.id).name), h('em', BC.barber(b.id).years ? BC.barber(b.id).years + ' years' : '')]); })),
        mine ? h('button.btn.btn-red.btn-block', { type: 'button', 'data-queue': '' }, joinLabel(mine.ticket))
          : Q.ready && s.open ? h('button.btn.btn-white.btn-block', { type: 'button', 'data-queue': 'club:' + c }, 'Join the ' + name + ' queue')
          : BC.bookLink('.btn.btn-white.btn-block', { club: c }, 'Book at ' + name));
      if (Q.ready) {
        put($('#lq-' + c), h('span.dot.red.pulse'), s.open ? [h('b', Q.short(s.wait)), Q.round(s.wait) ? ' ' + plus(Q.short(s.wait), '').slice(Q.short(s.wait).length + 1) + ' · ' + count(s) + ' ' : ' right now ', h('button.link', { type: 'button', 'data-queue': 'club:' + c, 'aria-label': (mine ? 'Open my ticket at ' : 'Join the queue at ') + name }, mine ? 'My ticket' : 'Join')] : Q.closedText(s));
        s.barbers.forEach((b) => put($('#jstat-' + b.id), h('span.dot' + TONE[b.status]), Q.statusText(b)));
        if ($('#club-acts') && $('#club').dataset.club === c) put($('#club-acts'), mine ? h('button.btn.btn-red', { type: 'button', 'data-queue': '' }, joinLabel(mine.ticket)) : s.open ? h('button.btn.btn-red', { type: 'button', 'data-queue': 'club:' + c }, 'Join the queue') : null, BC.bookLink('.btn.btn-white', { club: c }, 'Book a chair'), h('a.btn.btn-ghost', { href: D.clubs[c].maps, target: '_blank', rel: 'noopener', 'data-directions': c }, 'Directions'));
      }
    });

    if (Q.ready) {
      put($('#bk-alt'), 'Rather walk in? ', open || my ? h('button.link', { type: 'button', 'data-queue': '' }, my ? 'Open my ticket' : 'Join the live queue') : Q.closedText(Q.summary(Q.clubs[0])), open ? ' — ' + waits() + ' right now.' : '.');
      $$('[data-ticket]').forEach((a) => { a.textContent = my ? joinLabel(my.ticket) : 'Join the queue'; a.hidden = !my && !open; });
      const v = my && Q.view(my.club, my.ticket.id), bar = $('#mbar-queue');
      put(bar, my ? joinLabel(my.ticket) : open ? 'Join queue' : 'Queue closed', h('small', my ? (my.ticket.status === 'called' ? 'You’re up' : my.ticket.status === 'in_chair' ? 'In the chair' : (v.ahead ? v.ahead + ' ahead · ' : 'Next · ') + Q.short(v.wait)) : open ? [h('span.dot.pulse'), plus(Q.short(best.wait), '')] : 'Book for tomorrow'));
      bar.toggleAttribute('data-queue', open || !!my);
    }
    menuButtons();
  }

  /* ---------- menu ---------- */
  let club = Q.bySlug(ask.get('club')) || ($('#menu-list') && $('#menu-list').dataset.club) || 'jayaone', cat = D.cats.some((c) => c.id === ask.get('type')) || ask.get('type') === 'all' ? ask.get('type') : 'first';
  const SHORT = { signature: 'Signature' };
  function menu() {
    const box = $('#menu-list'), only = box.dataset.only ? box.dataset.only.split(',') : null, items = BC.menu(club);
    if (!only && cat !== 'all' && !items.some((m) => m.cat === cat)) cat = 'first';
    $$('#menu-club button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.club === club)));
    if ($('#menu-cats')) {
      const cats = D.cats.filter((c) => items.some((m) => m.cat === c.id)).concat({ id: 'all', name: 'Everything' });
      $('#menu-cats').replaceChildren(...cats.map((c) => h('button', { type: 'button', 'aria-pressed': String(c.id === cat), on: { click: () => { cat = c.id; keep({ type: cat }); menu(); const p = $('#menu-cats [aria-pressed=true]'); p.focus({ preventScroll: true }); const w = $('#menu-cats'); w.scrollTo({ left: p.offsetLeft - (w.clientWidth - p.offsetWidth) / 2, behavior: BC.reducedMotion() ? 'auto' : 'smooth' }); } } }, SHORT[c.id] || c.name)));
    }
    const list = only ? only.map((id) => BC.svcAt(id, club)).filter(Boolean).slice(0, +(box.dataset.max || 9)) : items.filter((m) => cat === 'all' || m.cat === cat);
    box.replaceChildren(...list.map((m) => {
      const c = D.cats.find((x) => x.id === m.cat);
      return h('article.svc' + (m.cat === 'signature' ? '.is-featured' : ''), [h('span.badge', SHORT[m.cat] || c.name), h(PAGE === 'menu' ? 'h2.svc-h' : 'h3', m.name.split(' + ').flatMap((x, i) => (i ? [' ', h('i', '+'), ' ', x] : [x]))), m.full ? h('span.sub', m.full) : null, h('p', m.blurb),
        h('div.svc-foot', [h('span.pd', [h('span.price', BC.money(m.price)), h('span.dur', BC.dur(m.dur))]), h('span.acts', { data: { svc: m.id } })])]);
    }));
    if ($('#menu-more')) $('#menu-more').href = base + 'menu/?club=' + slug(club);
    menuButtons();
    if (menu.drawn) BC.motion.deal($$('#menu-list .svc'));
    menu.drawn = true;
    BC.emit('cards');
  }
  function menuButtons() {
    $$('#menu-list .acts').forEach((box) => {
      const id = box.dataset.svc, m = BC.svcAt(id, club), key = 'club:' + club + ',svc:' + id, q = Q.queueable(m);
      put(box, q && Q.ready && !Q.mine(club) && Q.canJoin(club, id).ok ? h('button.btn.btn-ghost.btn-xs', { type: 'button', 'data-queue': key, 'aria-label': 'Join the queue for ' + m.name }, 'Queue') : !q && Q.ready ? h('span.book-only', 'Book only') : null,
        BC.bookLink('.btn.btn-white.btn-xs', { club, svc: id }, 'Book', { 'aria-label': 'Book ' + m.name }));
    });
  }

  /* ---------- jerseys and the profile card ---------- */
  const shirt = (b) => h('span.shirt', [mark('collar'), h('span.jname', b.name), h('span.jno', b.years ? String(b.years).padStart(2, '0') : '00')]);
  function jerseys() {
    const box = $('#jerseys');
    if (!box) return;
    box.append(...BC.teamAt(box.dataset.club).map((b) => {
      const face = h('div.flip-back', [
        h('button.fb-photo', { type: 'button', 'aria-label': 'Open ' + b.name + '’s profile', on: { click: () => profile(b.id) } }, [h('img', { src: BC.asset('img/team/' + b.id + '-sq.webp'), alt: '', width: 480, height: 480, loading: 'lazy' }),
          h('span.fb-text', [h('b', b.name), h('small', b.years ? b.years + ' years behind the chair' : b.role)])]),
        h('div.fb-acts', [h('button.btn.btn-white.btn-xs', { type: 'button', 'aria-label': 'View ' + b.name + '’s profile', on: { click: () => profile(b.id) } }, 'Profile'), BC.bookLink('.btn.btn-red.btn-xs', { club: b.club, barber: b.id }, 'Book', { 'aria-label': 'Book ' + b.name })]),
      ]);
      const j = h('article.jersey', { data: { club: b.club }, 'aria-label': b.name }, [
        h('div.flip', h('div.flip-in', [h('div.flip-front', { 'aria-hidden': 'true' }, h('span.shirt-wrap', shirt(b))), face])),
        h('span.jclub', [D.clubs[b.club].name, h('i', 'Tap for profile')]), h('span.jstat', { id: 'jstat-' + b.id }),
      ]);
      /* a mouse turns the shirt by hovering, so a click anywhere opens the profile; a finger turns it first */
      j.addEventListener('click', (e) => {
        if (e.target.closest('button, a') && (!touch() || j.classList.contains('is-turned'))) return;
        if (touch() && !j.classList.contains('is-turned')) { e.preventDefault(); e.stopPropagation(); $$('.jersey.is-turned').forEach((x) => x.classList.remove('is-turned')); j.classList.add('is-turned'); return; }
        profile(b.id);
      }, true);
      return j;
    }));
    $$('#roster-club button').forEach((x) => x.addEventListener('click', () => {
      $$('#roster-club button').forEach((y) => y.setAttribute('aria-pressed', String(x === y)));
      $$('.jersey').forEach((j) => { j.hidden = !!x.dataset.club && j.dataset.club !== x.dataset.club; });
      const shown = $$('.jersey').filter((j) => !j.hidden);
      if (BC.motion.on()) BC.emit('jerseys', shown);
    }));
    /* the rail on the home page: arrows, a swipe or the arrow keys */
    $$('[data-rail]').forEach((x) => x.addEventListener('click', () => box.scrollBy({ left: +x.dataset.rail * Math.max(280, box.clientWidth * 0.6), behavior: BC.reducedMotion() ? 'auto' : 'smooth' })));
    if (box.classList.contains('is-rail')) {
      const ends = () => { const a = $$('[data-rail]'); if (!a.length) return; a[0].disabled = box.scrollLeft < 8; a[1].disabled = box.scrollLeft > box.scrollWidth - box.clientWidth - 8; };
      box.addEventListener('scroll', ends, { passive: true });
      addEventListener('resize', ends);
      ends();
    }
    /* barbers/#laith opens Laith */
    const who = location.hash.slice(1);
    if (PAGE === 'barbers' && BC.barber(who)) setTimeout(() => profile(who), 500);
  }
  const touch = () => matchMedia('(hover: none)').matches;
  let card = null;
  function profile(id, from) {
    const b = BC.barber(id), c = D.clubs[b.club], ids = D.barbers.map((x) => x.id), i = ids.indexOf(id), at = (n) => ids[(i + n + ids.length) % ids.length];
    const x = Q.summary(b.club).barbers.find((y) => y.id === id), next = Q.ready && BC.book.nextFree('cut-wash', b.club, id), name = b.full || b.name;
    const said = CFG.reviews.filter((r) => r.barber === id).slice(0, 2);
    const last = from || document.activeElement;
    if (card) { const old = card; card = null; old.close(); old.remove(); }
    const shut = () => d.close();
    const d = card = h('dialog.bmodal', { 'aria-label': name, 'data-lenis-prevent': true }, h('article.pcard', [
      h('button.bc-x', { type: 'button', 'aria-label': 'Close', on: { click: shut } }, '×'),
      h('div.bc-photo', h('div.bc-turn', [h('span.bc-shirt', { 'aria-hidden': 'true' }, shirt(b)), h('img', { src: BC.asset('img/team/' + id + '-sq.webp'), alt: name, width: 480, height: 480 })])),
      h('div.bc-main', [
        h('div.bc-top', [h('p.bc-kicker', 'BalrCutz ' + c.short), h('h2.bc-name', name), h('p.bc-role', b.role + (b.years ? ', ' + b.years + ' years behind the chair' : ''))]),
        h('div.bc-rest', [h('p.bc-bio', b.bio), h('div.tags', b.skills.split(/,\s*/).map((s) => h('span', s.charAt(0).toUpperCase() + s.slice(1)))),
          Q.ready ? h('div.bc-live', [
            h('div', [h('span.dot' + (x.open ? '.pulse' : '.grey')), x.open ? ['Queue for ' + b.name + ': ', h('b', Q.short(x.wait)), x.ahead ? ' (' + x.ahead + ' ahead)' : ''] : Q.statusText(x)]),
            next ? h('div', [h('span.dot'), 'Next bookable time: ', h('b', BC.dayWord(next.date).toLowerCase() + ' at ' + BC.clock(next.time))]) : null]) : null,
          h('div.bc-acts', [BC.bookLink('.btn.btn-red', { club: b.club, barber: id }, 'Book with ' + b.name),
            x.open && !Q.mine(b.club) ? h('button.btn.btn-ghost', { type: 'button', 'data-queue': 'club:' + b.club + ',barber:' + id }, 'Join ' + b.name + '’s queue') : null])]),
      ]),
      said.length ? h('div.bc-said', [h('p.bc-said-k', 'What clients say'), h('div.bc-quotes', said.map((r) => h('blockquote', [r.text, h('p.by', r.name + ', Google review, ' + r.when)])))]) : null,
      h('div.bc-steps', [h('button', { type: 'button', on: { click: () => profile(at(-1), last) } }, '← ' + BC.barber(at(-1)).name), h('button', { type: 'button', on: { click: () => profile(at(1), last) } }, BC.barber(at(1)).name + ' →')]),
    ]));
    d.addEventListener('mousedown', (e) => { if (e.target === d) shut(); });
    d.addEventListener('close', () => { d.remove(); if (card === d) { card = null; if (last && last.isConnected) last.focus({ preventScroll: true }); } });
    document.body.append(d);
    d.showModal();
    d.querySelector('.bc-x').focus({ preventScroll: true, focusVisible: false });
  }
  BC.on('queue:open', () => { if (card) card.close(); });

  /* ---------- the phone picture: a sample ticket, with times that make sense right now ---------- */
  function phone() {
    const box = $('#phone-ticket');
    if (!box) return;
    const ping = $('#ping'), stick = $('#q-stick'), ph = $('.phone'), sec = $('#queue');
    const at = (m) => '~' + Q.clock(Math.ceil((Q.now() + m * 60000) / 300000) * 300000);
    const ticket = (pos, wait, turn) => BC.queue.face({ club: 'Jaya One', code: 'J-012', pos, wait, turn, tone: 'ok', note: [h('b', 'Checked in at the door.'), ' Grab a seat in the locker room — or step out, we’ll WhatsApp you.'], svc: 'Haircut + Wash', barber: 'First available', name: 'Aiman', updates: true, acts: [h('span.btn.btn-ghost', 'Step out 10 min'), h('span.btn.btn-ghost', 'Leave queue')] });
    const SCENES = [
      [() => ticket(3, '~10 min', at(10))],
      [() => ticket(3, '~10 min', at(10)), 'Hi Aiman, you’re 2 away at BalrCutz Jaya One. Please head back now.'],
      [() => ticket(1, '~5 min', at(5))],
      [() => h('div.up', [mark(), h('p.up-h', 'You’re up.'), h('p.chair', 'Laith · Chair 2'), h('p', 'Head to the counter now. We hold your chair for 5 minutes, then call the next guest.'), h('span.btn.btn-red', 'On my way')])],
    ];
    let now = -1;
    const scene = (i) => {
      if (i === now) return;
      const same = now > -1 && now < 2 && i < 2; // only the message comes and goes
      now = i;
      if (!same) { box.replaceChildren(SCENES[i][0]()); if (BC.motion.on()) window.gsap.from(box.firstChild.children, { y: 26, opacity: 0, duration: 0.5, ease: 'back.out(1.8)', stagger: 0.04, clearProps: 'all' }); }
      ping.classList.toggle('is-in', !!SCENES[i][1]);
      if (SCENES[i][1]) ping.replaceChildren(h('b', 'BalrCutz'), h('span', SCENES[i][1]));
      ph.dataset.scene = i;
    };
    scene(0);
    /* the whole phone always fits the screen and stays in the middle of it while the left side scrolls */
    const wide = matchMedia('(min-width:1021px)'), auto = stick.dataset.play === 'auto';
    const fit = () => {
      ph.style.zoom = '';
      stick.style.top = '';
      if (!wide.matches) return;
      const nav = $('.nav').offsetHeight, room = innerHeight - nav, cap = $('.phone-cap').offsetHeight + 20, k = Math.min(1, (room - cap - 28) / ph.offsetHeight);
      ph.style.zoom = k;
      stick.style.top = nav + Math.max(10, (room - stick.offsetHeight) / 2) + 'px';
    };
    fit();
    addEventListener('resize', fit);
    if (document.fonts) document.fonts.ready.then(fit);
    if (BC.reducedMotion()) return;
    /* laptops: scrolling the left side plays it. Phones: it plays by itself while it can be seen */
    const left = $('.q-grid > div');
    const play = () => {
      if (!wide.matches || auto) return;
      const r = left.getBoundingClientRect(), p = (innerHeight * 0.62 - r.top) / r.height;
      scene(p < 0.42 ? 0 : p < 0.66 ? 1 : p < 0.84 ? 2 : 3);
    };
    new IntersectionObserver(([e]) => { if (e.isIntersecting) { play(); addEventListener('scroll', play, { passive: true }); } else removeEventListener('scroll', play); }).observe(sec);
    let seen = false;
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.35 }).observe(ph);
    setInterval(() => { if (seen && (auto || !wide.matches) && !document.hidden) scene((now + 1) % SCENES.length); }, 3200);
  }
  function doorQr() {
    if (!$('#qr-card')) return;
    /* a working code, without the door key: only the printed one at the shop checks people in */
    const qr = BC.pay.qrSvg(new URL(base + 'queue/?club=' + CFG.clubs.jayaone.slug + (CFG.demo ? '&demo=on' : ''), location.href).href, 74);
    qr.setAttribute('aria-label', 'QR code to join the Jaya One queue');
    $('#qr-card .qr').append(qr);
  }

  /* ---------- clubs: cards whose photos change by themselves ---------- */
  /* a slideshow over a club's photos; host = the element that holds it still while someone points at it */
  function slides(c, host, onShow) {
    const v = D.clubs[c], shots = CFG.clubs[c].photos;
    let i = 0, hold = false, seen = false, turn = 0;
    const pic = (n) => h('img', { src: BC.asset(shots[n].src), alt: '', loading: 'lazy', style: { objectPosition: shots[n].pos } });
    const stage = h('button.ph-open', { type: 'button', 'aria-label': 'Enlarge photos of ' + v.name, on: { click: () => viewer(shots, i) } }, pic(0)), cap = h('span', shots[0].cap), dots = shots.map((_, n) => h('i', { class: n ? '' : 'on' }));
    const show = (n, dir) => {
      n = (n + shots.length) % shots.length;
      if (n === i) return;
      i = n;
      const img = pic(i), mine = ++turn;
      img.loading = 'eager';
      cap.textContent = shots[i].cap;
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
      if (onShow) onShow(i);
      const clear = () => { while (stage.children.length > 1) stage.firstElementChild.remove(); };
      img.decode().catch(() => {}).then(() => {
        if (mine !== turn) return; // someone has already moved on
        const old = stage.lastElementChild;
        stage.append(img);
        if (!BC.motion.on()) return clear();
        const G = window.gsap;
        G.fromTo(img, { xPercent: 100 * dir }, { xPercent: 0, duration: 0.9, ease: 'power3.inOut', onComplete: () => { if (mine === turn) clear(); } });
        G.to(old, { xPercent: -35 * dir, duration: 0.9, ease: 'power3.inOut' });
      });
    };
    const el = h('div.ph', [stage,
      h('div.ph-bar', [cap, h('div.ph-dots', { 'aria-hidden': 'true' }, dots), h('div.ph-nav', [h('button.rv-btn', { type: 'button', 'aria-label': 'Previous photo of ' + v.name, on: { click: () => show(i - 1, -1) } }, '←'), h('button.rv-btn', { type: 'button', 'aria-label': 'Next photo of ' + v.name, on: { click: () => show(i + 1, 1) } }, '→')])])]);
    ['pointerenter', 'focusin'].forEach((e) => host.addEventListener(e, () => { hold = true; }));
    ['pointerleave', 'focusout'].forEach((e) => host.addEventListener(e, () => { hold = false; }));
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.4 }).observe(stage);
    if (!BC.reducedMotion()) setTimeout(() => setInterval(() => { if (seen && !hold && !document.hidden && !document.querySelector('dialog[open]')) show(i + 1, 1); }, 4600), c === Q.clubs[0] ? 0 : 2300);
    return { el, show };
  }
  function clubs() {
    const grid = $('#club-grid');
    if (!grid) return;
    const short = 'short' in grid.dataset;
    grid.append(...Q.clubs.map((c) => {
      const v = D.clubs[c], el = h('article.club');
      const row = (k, val, id) => [h('dt', k), h('dd', Object.assign({}, id ? { id, class: 'lq' } : {}), val)];
      const see = h('a.btn.btn-ghost', { href: base + 'clubs/' + slug(c) + '/' }, 'See ' + v.name), go = h('a.btn.btn-ghost', { href: v.maps, target: '_blank', rel: 'noopener', 'data-directions': c }, 'Directions');
      el.append(slides(c, el).el, h('div.club-in', [h('p.club-tag', v.tag), h('h' + (short ? 3 : 2) + '.club-name', h('a', { href: base + 'clubs/' + slug(c) + '/' }, v.name)), h('p.club-addr', short ? v.addressShort : v.address),
        h('dl.club-dl', [Q.ready ? row('Live queue', '', 'lq-' + c) : null, row('Hours', 'Every day, 10am to 11pm'), short ? null : [row('Phone', h('a', { href: 'tel:' + v.tel }, v.phone)), row('Parking', v.parking), row('Google', v.rating.toFixed(1) + ' from ' + v.reviews.toLocaleString('en-GB') + ' reviews')]].flat(2)),
        h('div.club-acts', [BC.bookLink('.btn.btn-white', { club: c }, 'Book at ' + v.name), see, short ? null : go])]));
      return el;
    }));
  }
  /* one club's own page: the big photos with their captions underneath */
  function oneClub() {
    const box = $('#one-photos');
    if (!box) return;
    const c = $('#club').dataset.club, shots = CFG.clubs[c].photos, wrap = h('div.one-stage');
    const thumbs = shots.map((p, n) => h('button', { type: 'button', 'aria-pressed': String(!n), 'aria-label': 'Show: ' + p.cap, on: { click: () => s.show(n, 1) } }, [h('img', { src: BC.asset(p.src), alt: '', loading: 'lazy', style: { objectPosition: p.pos } }), h('span', p.cap)]));
    const s = slides(c, box, (i) => thumbs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i))));
    wrap.append(s.el);
    box.append(wrap, h('div.thumbs', thumbs));
    /* Google can take a while to answer: ask early, and keep the photo and address in the box until the map is there */
    const map = $('.map iframe');
    map.addEventListener('load', () => { if (map.src) setTimeout(() => map.parentNode.classList.add('is-in'), 2500); }); // its streets are drawn a moment after it says it has loaded
    if (document.readyState === 'complete') map.src = map.dataset.src; else addEventListener('load', () => { map.src = map.dataset.src; });
  }

  /* ---------- reviews ---------- */
  function reviews() {
    const track = $('#rv-track'), list = CFG.reviews, more = $('#rv-more');
    if (more) more.append('Read them all on Google: ', h('a.link', { href: D.clubs.jayaone.maps, target: '_blank', rel: 'noopener' }, 'Jaya One'), ', ', h('a.link', { href: D.clubs.hartamas.maps, target: '_blank', rel: 'noopener' }, 'Hartamas'));
    if (!track) return;
    track.append(...list.map((r) => h('figure', { class: r.text.length > 190 ? 'is-long' : '' }, [h('p.rv-stars', { role: 'img', 'aria-label': '5 out of 5 stars' }, '★★★★★'), h('blockquote', r.text), h('figcaption', [h('b', r.name), h('span', D.clubs[r.club].name + ' · Google review · ' + r.when)])])));
    const at = () => Math.round(track.scrollLeft / (track.clientWidth + 40));
    const go = (d) => track.scrollTo({ left: ((at() + d + list.length) % list.length) * (track.clientWidth + 40), behavior: BC.reducedMotion() ? 'auto' : 'smooth' });
    $$('[data-rv]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.rv)));
    let hold = false, seen = false;
    const rv = $('.rv');
    ['pointerenter', 'focusin', 'pointerdown'].forEach((e) => rv.addEventListener(e, () => { hold = true; }));
    ['pointerleave', 'focusout'].forEach((e) => rv.addEventListener(e, () => { hold = false; }));
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.5 }).observe(rv);
    if (!BC.reducedMotion()) setInterval(() => { if (seen && !hold && !document.hidden) go(1); }, 6500);
    const count = () => { $('#rv-count').textContent = (at() + 1) + ' / ' + list.length; };
    track.addEventListener('scroll', count, { passive: true });
    count();
  }

  /* the wall: every review as a card, for both clubs, one club, or only those that name a barber */
  function wall() {
    const box = $('#wall');
    if (!box) return;
    let club = box.dataset.club || '';
    const draw = () => box.replaceChildren(...CFG.reviews.filter((r) => (!club || r.club === club) && (!('named' in box.dataset) || r.barber)).map((r) => h('figure.rev', [
      h('p.rv-stars', { role: 'img', 'aria-label': '5 out of 5 stars' }, '★★★★★'), h('blockquote', r.text),
      h('figcaption', [r.barber ? h('a', { href: base + 'barbers/#' + r.barber, 'aria-label': 'About ' + BC.barber(r.barber).name + ', see the profile', on: { click: (e) => { e.preventDefault(); profile(r.barber); } } }, h('img', { src: BC.asset('img/team/' + r.barber + '-sq.webp'), alt: '', width: 44, height: 44, loading: 'lazy' })) : null,
        h('span', [h('b', r.name), h('small', D.clubs[r.club].name + (r.barber ? ', cut by ' + BC.barber(r.barber).name : '')), h('small', 'Google review, ' + r.when)])])])));
    draw();
    $$('#wall-club button').forEach((x) => x.addEventListener('click', () => {
      club = x.dataset.club;
      $$('#wall-club button').forEach((y) => y.setAttribute('aria-pressed', String(x === y)));
      draw();
      BC.motion.deal(Array.from(box.children));
      BC.emit('cards');
    }));
    if (BC.motion.on()) BC.motion.arrive(box);
  }

  /* ---------- the gallery: a first row, or everything with filters ---------- */
  function gallery() {
    const box = $('#tiles');
    if (!box) return;
    let tag = '';
    const all = box.dataset.first ? CFG.gallery.slice(0, +box.dataset.first) : CFG.gallery;
    const draw = () => { const list = all.filter((g) => !tag || g.tag === tag); box.replaceChildren(...list.map((g, i) => tile(g, i, list))); };
    draw();
    if ($('#tile-tags')) {
      const tags = [['', 'Everything'], ['cuts', 'Cuts'], ['clubs', 'The clubs'], ['team', 'The team']];
      $('#tile-tags').append(...tags.map(([id, name]) => h('button', { type: 'button', 'aria-pressed': String(!id), on: { click: (e) => { tag = id; $$('#tile-tags button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); BC.motion.deal(Array.from(box.children)); BC.ui.videos(); } } }, name)));
    }
  }
  function tile(g, i, list) {
    return h('button', { type: 'button', 'aria-label': (g.video ? 'Play: ' : 'Enlarge: ') + g.alt, on: { click: () => viewer(list, i) } }, [
      h('span.ph', g.video ? h('video.im', { muted: true, loop: true, playsinline: true, preload: 'none', poster: BC.asset(g.src), 'data-autoplay': true, tabindex: '-1' }, h('source', { src: BC.asset(g.video), type: 'video/mp4' })) : h('img.im', { src: BC.asset(g.src), alt: '', loading: 'lazy', style: { objectPosition: g.pos || '50% 40%' } })),
      g.video ? h('span.play') : null,
    ]);
  }
  function viewer(list, i) {
    const stage = h('div.lb-stage'), cap = h('p.lb-cap'), last = document.activeElement;
    const show = (n) => {
      i = (n + list.length) % list.length;
      const g = list[i];
      stage.replaceChildren(g.video ? h('video', { src: BC.asset(g.video), poster: BC.asset(g.src), controls: true, loop: true, playsinline: true, autoplay: BC.reducedMotion() ? null : true }) : h('img', { src: BC.asset(g.src), alt: g.alt }));
      cap.textContent = (g.cap || g.alt) + ', ' + (i + 1) + ' of ' + list.length;
    };
    const d = h('dialog.lb', { 'aria-label': 'Photos', on: {
      keydown: (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); },
      click: (e) => { if (e.target === d || e.target === stage) d.close(); },
      close: () => { d.remove(); if (last) last.focus({ preventScroll: true }); },
    } }, [stage, h('div.lb-bar', [h('button.rv-btn', { type: 'button', 'aria-label': 'Previous', on: { click: () => show(i - 1) } }, '←'), cap, h('button.rv-btn', { type: 'button', 'aria-label': 'Next', on: { click: () => show(i + 1) } }, '→')]), h('button.bc-x', { type: 'button', 'aria-label': 'Close', on: { click: () => d.close() } }, '×')]);
    let x0 = null;
    stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    stage.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50) show(i + (e.clientX < x0 ? 1 : -1)); x0 = null; });
    document.body.append(d);
    show(i);
    d.showModal();
  }

  /* ---------- Coach knows the queue too ---------- */
  function chat() {
    const queue = async (ctx) => {
      ctx.interest('Live queue');
      await ctx.say(Q.clubs.map((c) => { const s = Q.summary(c); return D.clubs[c].name + ': ' + (s.open ? Q.waitText(s.wait).toLowerCase() + ', ' + (s.waiting ? s.waiting + ' in line' : 'nobody waiting') : Q.closedText(s).toLowerCase()); }).join('. ') + '. Take a number and we WhatsApp you when you’re 2 away.');
      const my = Q.mine();
      ctx.quick([...(my ? [{ label: 'Open my ticket', go: 'open' }] : Q.clubs.filter((c) => Q.summary(c).open).map((c) => ({ label: 'Join ' + D.clubs[c].name, go: 'open', club: c }))), { label: 'Book a time instead', go: 'book' }], (it) => {
        if (it.go === 'open') { BC.chat.close(); BC.queue.open(it.club ? { club: it.club } : {}); return; }
        return ctx.route('book', '');
      });
    };
    BC.chatMount({ label: 'Book or ask', chips: [{ label: 'Join the queue', go: 'walkin' }], routes: {
      walkin: queue,
      hours: async (ctx) => { ctx.interest('Opening hours'); await ctx.say('Both clubs are open every day, 10am to 11pm. The queue stops taking new guests when a cut could not finish by 11pm.'); ctx.quick([{ label: 'Join the queue', go: 'walkin' }, { label: 'Book a chair', go: 'book' }], (it) => ctx.route(it.go, '')); },
    } });
  }

  /* No queue server yet: same page, but nothing on it claims to be live, and every booking is made on Setmore */
  function publicOnly() {
    document.documentElement.classList.add('no-queue');
    const say = (sel, t) => { const e = $(sel); if (e) e.textContent = t; };
    say('#queue-kicker', 'Opening soon · Live queue');
    say('#queue-lede', 'No booking? Walk in any day. Soon you’ll scan a QR at the door, get a number and a live wait time, and a WhatsApp ping when you’re two away.');
    say('.phone-cap', 'What a guest will see after scanning the door QR');
    say('#faq-title', 'How it will work');
    say('#book-note', 'Choose a service and a barber, then pick your time on our booking page.');
    say('#bk-alt', 'Rather walk in? Both clubs are open every day, 10am to 11pm.');
    $$('[data-ticket], [data-live-only], #updated, #qr-card, #staff, .rule-box, .nav-chat').forEach((e) => e.remove());
    const acts = $('#club-acts');
    if (acts) { const c = $('#club').dataset.club; acts.append(BC.bookLink('.btn.btn-red', { club: c }, 'Book a chair'), h('a.btn.btn-ghost', { href: D.clubs[c].maps, target: '_blank', rel: 'noopener', 'data-directions': c }, 'Directions')); }
    const wa = { href: BC.wa('Hi BalrCutz!'), target: '_blank', rel: 'noopener' };
    $('#mbar-queue').replaceWith(h('a.btn.btn-red.mq', { href: base + 'clubs/' }, ['Walk in', h('small', '10am to 11pm daily')]));
    const c = $('.mchat'), l = h('a.mchat', Object.assign({ 'aria-label': 'WhatsApp us' }, wa)); l.append(...c.childNodes); c.replaceWith(l);
  }

  /* the booking page: whatever was chosen on the way here is already filled in */
  function booking() {
    const root = $('#bk-main');
    if (!root) return;
    BC.book.main = BC.book.mount(root, Object.assign({ source: 'Website', offset: 84 }, Q.ready ? {} : { handoff: (s) => BC.setmore(s.club), handoffLabel: 'Pick a time on Setmore' }));
    const p = {};
    ['club', 'svc', 'barber', 'date', 'time', 'step'].forEach((k) => { if (ask.get(k)) p[k] = k === 'time' || k === 'step' ? +ask.get(k) : ask.get(k); });
    if (p.club && !D.clubs[p.club]) p.club = Q.bySlug(p.club);
    if (p.date && !/^\d{4}-\d\d-\d\d$/.test(p.date)) delete p.date;
    if (p.barber && !BC.barber(p.barber)) delete p.barber;
    if (!Q.ready) { delete p.step; delete p.time; delete p.date; } // no real calendar to show yet: times are picked on Setmore
    if (!Object.values(p).some(Boolean)) return;
    /* a time that has gone since the link was made opens the calendar instead */
    if (p.time != null && !(p.club && p.svc && p.barber && BC.svcAt(p.svc, p.club) && BC.book.slots(p.club, p.barber, p.date, BC.svcAt(p.svc, p.club).dur).some((x) => x.t === p.time))) { delete p.time; delete p.date; }
    if (p.barber) p.assigned = p.barber;
    BC.book.main.preset(p);
  }

  function init() {
    if (PAGE === 'home' && location.hash === '#book') { location.replace('book/'); return; } // links from before the site had pages
    finder();
    const boards = $('#boards');
    if (boards) boards.append(...Q.clubs.filter((c) => !boards.dataset.club || boards.dataset.club === c).map((c) => h('div.board', { id: 'board-' + c })));
    counter(); jerseys(); clubs(); oneClub(); reviews(); wall(); gallery(); phone(); doorQr(); booking();
    if (!Q.ready) publicOnly();
    if ($('#menu-list')) {
      $$('#menu-club button').forEach((b) => b.addEventListener('click', () => { club = b.dataset.club; if (PAGE === 'menu') keep({ club: slug(club) }); menu(); }));
      menu();
    }
    live();
    Q.on(live);
    setInterval(refill, 60000);
    BC.on('booked', live);
    if (Q.ready) chat();
    BC.ui.init('bouncy');
    BC.motion.init();
    if ($('#bk-main') && ask.get('step') === '2') setTimeout(() => BC.scrollTo('#bk-main'), 350);
  }
  init();
})();
