/* The website: the welcome picture, the live boards, the menu, the lockers, the clubs, reviews and the gallery.
   Everything about the shop comes from shared/js/data.js; pictures come from config.js; every live number comes from BC.q. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $, $$ } = BC;
  const Q = BC.q, D = BC.data;
  const NS = 'http://www.w3.org/2000/svg';
  let sheet = null;

  /* ---------- welcome picture ---------- */
  function hero() {
    const c = CFG.hero, box = $('#hero-media');
    const pos = { objectPosition: c.position || '50% 50%' };
    if (c.type === 'video') {
      const v = h('video', { muted: true, loop: true, playsinline: true, preload: 'auto', poster: c.poster ? BC.asset(c.poster) : null, 'data-autoplay': true, 'aria-label': c.alt, style: pos }, h('source', { src: BC.asset(c.src), type: 'video/mp4' }));
      box.append(v);
    } else {
      const img = h('img', { src: BC.asset(c.src), alt: c.alt, fetchpriority: 'high' });
      img.style.setProperty('--pos', c.position || '50% 50%');
      if (c.phone) img.style.setProperty('--pos-phone', c.phone.position || '50% 50%');
      box.append(h('picture', [c.phone ? h('source', { media: '(max-width: 760px)', srcset: BC.asset(c.phone.src) }) : null, img]));
    }
    if (c.placeholder && CFG.demo) $('.hero').append(h('p.hero-tag', 'Placeholder. Your welcome photo or video goes here.'));
  }

  /* ---------- live boards ---------- */
  const boards = {};
  function board(c) {
    const led = BC.led('--', { min: 2 });
    const parts = { led, unit: h('p.board-unit'), people: h('p.board-people'), act: h('div.board-act') };
    parts.el = h('article.board', [
      h('h2.board-club', [D.clubs[c].name, h('small', D.clubs[c].area.replace(', Kuala Lumpur', ', KL'))]),
      h('div.board-led', [led, parts.unit]), parts.people, parts.act,
    ]);
    boards[c] = parts;
    return parts.el;
  }
  /* With a chair free, anyone still in line is waiting for a barber by name or is on the way, so the count would only confuse */
  function people(s) {
    const on = s.on + ' barber' + (s.on === 1 ? '' : 's') + ' in today';
    if (!Q.round(s.wait)) return 'A chair is free, ' + on;
    return (s.waiting === 1 ? '1 person' : (s.waiting || 'Nobody')) + ' waiting, ' + on;
  }
  /* Same button everywhere: join, open my ticket, or book when the queue is shut */
  function joinButton(c, cls) {
    const s = Q.summary(c), my = Q.mine(c);
    if (my) return h('a.btn' + cls, { href: Q.ticketUrl('', c, my.ticket) }, 'My ticket, ' + my.ticket.code);
    if (!s.open) return h('button.btn.btn-white' + cls.replace('.btn-red', ''), { type: 'button', 'data-reserve': 'club:' + c, 'aria-label': 'Book a chair at ' + D.clubs[c].name }, 'Book a chair');
    return h('button.btn' + cls, { type: 'button', 'data-join': 'club:' + c, 'aria-label': 'Join the queue at ' + D.clubs[c].name }, 'Join the queue');
  }
  /* Only touch the page when something changed, so a button never moves under a thumb */
  function put(el, node) { const k = node.outerHTML; if (el.__k === k) return; el.__k = k; el.replaceChildren(node); }
  function text(el, t) { if (el.textContent !== t) el.textContent = t; }

  function live() {
    Q.clubs.forEach((c) => {
      const s = Q.summary(c), b = boards[c], n = s.open ? Q.round(s.wait) : null;
      if (s.open) b.led.set(n > 120 ? '120+' : n, { tone: n ? 'red' : 'green', label: n ? 'Wait of about ' + n + ' minutes' : 'No wait' });
      else b.led.set('--', { tone: 'off', label: 'Queue closed' });
      text(b.unit, !s.open ? '' : n ? 'min wait' : 'min wait');
      text(b.people, s.open ? people(s) : Q.closedText(s));
      put(b.act, joinButton(c, '.btn-red'));
      const club = $('#club-' + c);
      if (club) {
        const L = club.__led;
        if (s.open) L.set(n > 120 ? '120+' : n, { tone: n ? 'red' : 'green', label: n ? 'Wait of about ' + n + ' minutes' : 'No wait' }); else L.set('--', { tone: 'off', label: 'Queue closed' });
        text($('.club-live p', club), s.open ? 'min wait. ' + people(s) : Q.closedText(s));
        put($('.club-join', club), joinButton(c, '.btn-red'));
      }
      s.barbers.forEach((x) => {
        const el = $('#locker-' + x.id);
        if (!el) return;
        el.dataset.status = x.status;
        text($('.locker-status', el), Q.statusText(x));
      });
    });
    const my = Q.mine(), open = Q.clubs.some((c) => Q.summary(c).open);
    $$('[data-ticket-link]').forEach((a) => {
      const inBar = !!a.closest('.mbar');
      if (my) { a.href = Q.ticketUrl('', my.club, my.ticket); a.removeAttribute('data-join'); text(a, 'My ticket, ' + my.ticket.code); a.hidden = false; return; }
      a.setAttribute('data-join', ''); a.href = 'queue/';
      a.hidden = !open;
      text(a, inBar ? 'Join the queue' : 'Join the queue');
    });
    menuButtons();
    nextChairs();
  }

  /* ---------- menu ---------- */
  let club = 'jayaone', cat = 'first';
  function menu() {
    const items = BC.menu(club), cats = D.cats.filter((c) => items.some((m) => m.cat === c.id));
    $$('.menu .seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.club === club)));
    $('#menu-cats').replaceChildren(...cats.map((c) => h('button.pill', { type: 'button', 'aria-pressed': String(c.id === cat), on: { click: () => { cat = c.id; menu(); const p = $('#menu-cats [aria-pressed="true"]'); p.focus({ preventScroll: true }); p.scrollIntoView({ block: 'nearest', inline: 'center', behavior: BC.reducedMotion() ? 'auto' : 'smooth' }); } } }, c.id === 'signature' ? 'MVP and VIP' : c.name)));
    const list = items.filter((m) => m.cat === cat).map((m) => h('article.svc', [
      h('h3', BC.plus(m.name)),
      h('p.svc-blurb', m.full && cat === 'colour' ? m.full + '. ' + m.blurb : m.blurb),
      h('p.svc-price', [h('strong', BC.money(m.price)), ' ', h('span', BC.dur(m.dur))]),
      h('div.svc-acts', { data: { svc: m.id } }),
    ]));
    if (cat === 'first') list.push(h('article.svc.is-next', [h('h3', 'Been before?'), h('p.svc-blurb', 'Haircuts start at RM 45, or RM 55 with a wash.'), h('button.btn.btn-line.btn-sm', { type: 'button', on: { click: () => { cat = 'hair'; menu(); $('#menu-cats [aria-pressed="true"]').focus({ preventScroll: true }); } } }, 'See haircuts')]));
    $('#menu-list').replaceChildren(...list);
    menuButtons();
  }
  function menuButtons() {
    $$('#menu-list .svc-acts').forEach((box) => {
      const id = box.dataset.svc, m = BC.svcAt(id, club), key = 'club:' + club + ',svc:' + id;
      const can = Q.queueable(m) && !Q.mine(club) && Q.canJoin(club, id).ok;
      put(box, h('div', [
        can ? h('button.btn.btn-red.btn-sm', { type: 'button', 'data-join': key, 'aria-label': 'Join the queue for ' + m.name }, 'Join the queue') : null,
        h('button.btn.btn-sm' + (can ? '.btn-line' : '.btn-black'), { type: 'button', 'data-reserve': key, 'aria-label': 'Book ' + m.name }, 'Book'),
        Q.queueable(m) ? null : h('small', 'By booking only'),
      ]));
    });
  }

  /* ---------- lockers ---------- */
  function jersey(b) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 214'); svg.setAttribute('class', 'jersey'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<path class="j-body" d="M70 6 42 15Q32 19 25 28L3 66Q1 70 5 72L36 88Q40 90 42 86L47 77V203Q47 208 52 208.500Q100 213 148 208.500Q153 208 153 203V77L158 86Q160 90 164 88L195 72Q199 70 197 66L175 28Q168 19 158 15L130 6Q100 40 70 6Z"/>' +
      '<path class="j-mesh" d="M47 77V203Q47 208 52 208.500Q100 213 148 208.500Q153 208 153 203V77L150 60H50Z" fill="url(#j-mesh)"/>' +
      '<path class="j-line" d="M70 6Q100 52 130 6M77 9Q100 42 123 9"/><path class="j-line" d="M52 21Q46 48 47 77M148 21Q154 48 153 77"/>' +
      '<path class="j-trim" d="M7.500 63.500 41 80.500M192.500 63.500 159 80.500"/>' +
      '<text class="j-name" x="100" y="66">' + BC.esc(b.name.toUpperCase()) + '</text>' +
      '<text class="j-num" x="100" y="160">' + (b.years ? String(b.years).padStart(2, '0') : '00') + '</text>';
    return svg;
  }
  function lockers() {
    const defs = document.createElementNS(NS, 'svg');
    defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.setAttribute('aria-hidden', 'true'); defs.style.position = 'absolute';
    defs.innerHTML = '<defs><pattern id="j-mesh" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.500" cy="1.500" r=".7" fill="rgba(0,0,0,.09)"/></pattern></defs>';
    document.body.append(defs);
    $('#lockers').append(...Q.clubs.map((c) => h('section.bay', { class: 'is-' + BC.teamAt(c).length }, [
      h('h3', D.clubs[c].name),
      h('div.bay-row', BC.teamAt(c).map((b) => h('button.locker', { type: 'button', id: 'locker-' + b.id, 'data-barber-card': b.id }, [
        jersey(b), h('span.locker-name', b.name), h('span.locker-status', ''),
      ]))),
    ])));
  }

  BC.barberCard = (id) => {
    const b = BC.barber(id), c = D.clubs[b.club], x = Q.summary(b.club).barbers.find((r) => r.id === id);
    const said = D.reviews.filter((r) => r.barber === id).slice(0, 2);
    const next = Q.ready && BC.book.nextFree('cut-wash', b.club, id), full = b.full || b.name;
    const ids = D.barbers.map((r) => r.id), i = ids.indexOf(id), by = (n) => ids[(i + n + ids.length) % ids.length];
    const step = (n, label) => h('button.link', { type: 'button', on: { click: () => BC.barberCard(by(n)) } }, label + BC.barber(by(n)).name);
    sheet = BC.sheet(h('div.bcard', [
      h('figure.bcard-photo', h('img', { src: BC.asset('img/team/' + id + '-sq.webp'), alt: full + ', barber at BalrCutz ' + c.name, width: 480, height: 480 })),
      h('div.bcard-body', [
        h('h2.sheet-title', full),
        h('p.bcard-role', b.role + ' at ' + c.name + (b.years ? ', ' + b.years + ' years behind the chair' : '')),
        h('p.bcard-bio', b.bio),
        h('p.bcard-good', ['Good at: ', b.skills.charAt(0).toLowerCase() + b.skills.slice(1)]),
        Q.ready && h('p.bcard-live', { data: { status: x.status } }, Q.statusText(x) + (x.open && x.status !== 'available' ? '. ' + Q.waitText(x.wait) + ' if you join now' : '')),
        h('div.bcard-actions', [
          x.open && !Q.mine(b.club) ? h('button.btn.btn-red', { type: 'button', 'data-join': 'club:' + b.club + ',barber:' + id }, 'Join ' + b.name + '\'s queue') : null,
          h('button.btn.btn-line', { type: 'button', 'data-reserve': 'club:' + b.club + ',barber:' + id }, 'Book ' + b.name),
        ]),
        next ? h('p.bcard-next', 'Next bookable time: ' + BC.dayWord(next.date).toLowerCase() + ' at ' + BC.clock(next.time)) : null,
      ]),
      said.length ? h('div.bcard-said', said.map((r) => h('blockquote', [h('p', r.text), h('p.bcard-by', r.name + ', on ' + r.source)]))) : null,
      h('div.bcard-nav', [step(-1, 'Previous: '), step(1, 'Next: ')]),
    ]), { label: full + ', barber', className: 'is-barber' });
  };
  BC.on('flow:open', () => { if (sheet) { sheet.close(true); sheet = null; } });

  /* ---------- the soonest bookable chair at each club ---------- */
  function nextChairs() {
    const box = $('#book-next');
    if (!Q.ready) { put(box, h('div', Q.clubs.map((c) => h('button.slot.is-plain', { type: 'button', 'data-reserve': 'club:' + c }, [h('span.slot-who', [h('strong', D.clubs[c].name), h('small', D.clubs[c].area)]), h('span.slot-go', 'Pick a time')])))); return; }
    put(box, h('div', [
      ...Q.clubs.map((c) => {
        const n = BC.book.nextFree('cut-wash', c);
        return n ? h('button.slot', { type: 'button', 'data-reserve': 'club:' + c + ',svc:cut-wash,barber:' + n.barber + ',date:' + n.date + ',time:' + n.time }, [
          h('span.slot-when', [h('small', BC.dayWord(n.date)), h('strong', BC.clock(n.time))]),
          h('span.slot-who', [h('strong', D.clubs[c].name), h('small', 'Haircut + Wash with ' + BC.barber(n.barber).name)]),
          h('span.slot-go', 'Take it'),
        ]) : null;
      }),
      h('button.btn.btn-white', { type: 'button', 'data-reserve': '' }, 'Pick another day and time'),
    ]));
  }

  /* ---------- clubs ---------- */
  function clubs() {
    $('#clubs-list').append(...Q.clubs.map((c) => {
      const v = D.clubs[c], shots = CFG.clubs[c].photos, led = BC.led('--', { min: 2 });
      const el = h('article.club', { id: 'club-' + c }, [
        h('div.club-photos', shots.map((p, i) => h('figure', h('button', { type: 'button', on: { click: () => lightbox(shots, i) }, 'aria-label': 'Enlarge: ' + p.cap }, [h('img', { src: BC.asset(p.src), alt: p.alt, loading: 'lazy', style: { objectPosition: p.pos } }), h('figcaption', p.cap)])))),
        h('div.club-info', [
          h('h3', v.name), h('p.club-addr', v.address),
          h('div.club-live', [led, h('p')]),
          h('div.club-join'),
          h('dl', [h('div', [h('dt', 'Open'), h('dd', 'Every day, 10am to 11pm')]), h('div', [h('dt', 'Call'), h('dd', h('a', { href: 'tel:' + v.tel }, v.phone))]), h('div', [h('dt', 'Park'), h('dd', v.parking)])]),
          h('div.club-acts', [h('a.btn.btn-line', { href: v.maps, target: '_blank', rel: 'noopener', 'data-directions': c }, 'Get directions'), h('button.btn.btn-line', { type: 'button', 'data-reserve': 'club:' + c }, 'Book a chair')]),
        ]),
      ]);
      el.__led = led;
      return el;
    }));
  }

  /* ---------- reviews ---------- */
  function reviews() {
    $('#reviews-clubs').append(...Q.clubs.map((c) => h('li', h('a', { href: D.clubs[c].maps, target: '_blank', rel: 'noopener' }, [h('strong', D.clubs[c].rating.toFixed(1)), h('span', [D.clubs[c].name, h('small', D.clubs[c].reviews.toLocaleString('en-GB') + ' reviews, read them on Google')])]))));
    const all = D.reviews.filter((r) => r.rotate !== false), first = 4;
    const draw = (n) => $('#quotes').replaceChildren(...all.slice(0, n).map((r) => h('blockquote', [h('p', r.text), h('p.quote-by', [h('strong', r.name), ' ' + D.clubs[r.club].name + ', on ' + r.source])])));
    draw(first);
    $('#quotes-more').addEventListener('click', (e) => { draw(all.length); e.currentTarget.remove(); const q = $$('#quotes blockquote')[first]; q.tabIndex = -1; q.focus({ preventScroll: true }); });
  }

  /* ---------- gallery ---------- */
  function gallery() {
    $('#tiles').append(...CFG.gallery.map((g, i) => h('button.tile', { type: 'button', style: { aspectRatio: g.w + ' / ' + g.h }, class: g.video ? 'is-video' : '', 'aria-label': (g.video ? 'Play: ' : 'Enlarge: ') + g.alt, on: { click: () => lightbox(CFG.gallery, i) } }, h('img', { src: BC.asset(g.src), alt: '', loading: 'lazy' }))));
  }
  function lightbox(list, i) {
    const stage = h('div.lb-stage'), cap = h('p.lb-cap'), last = document.activeElement;
    const show = (n) => {
      i = (n + list.length) % list.length;
      const g = list[i];
      stage.replaceChildren(g.video
        ? h('video', { src: BC.asset(g.video), poster: BC.asset(g.src), controls: true, loop: true, playsinline: true, autoplay: BC.reducedMotion() ? null : true })
        : h('img', { src: BC.asset(g.src), alt: g.alt }));
      cap.textContent = (g.cap || g.alt) + ', ' + (i + 1) + ' of ' + list.length;
    };
    const dlg = h('dialog.lb', { 'aria-label': 'Photos', on: {
      keydown: (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); },
      click: (e) => { if (e.target === dlg || e.target === stage) dlg.close(); },
      close: () => { dlg.remove(); if (last) last.focus({ preventScroll: true }); },
    } }, [stage, h('div.lb-bar', [h('button.btn.btn-line.btn-sm', { type: 'button', on: { click: () => show(i - 1) } }, 'Previous'), cap, h('button.btn.btn-line.btn-sm', { type: 'button', on: { click: () => show(i + 1) } }, 'Next')]), h('button.lb-x', { type: 'button', 'aria-label': 'Close', on: { click: () => dlg.close() } }, '×')]);
    let x0 = null;
    stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    stage.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50) show(i + (e.clientX < x0 ? 1 : -1)); x0 = null; });
    document.body.append(dlg);
    show(i);
    dlg.showModal();
  }

  /* ---------- chat: it knows the queue too ---------- */
  function chat() {
    const waits = () => Q.clubs.map((c) => { const s = Q.summary(c); return D.clubs[c].name + ': ' + (s.open ? Q.waitText(s.wait).toLowerCase() + ', ' + (s.waiting ? s.waiting + ' waiting' : 'nobody waiting') : Q.closedText(s).toLowerCase()); }).join('. ') + '.';
    const queue = async (ctx) => {
      ctx.interest('Live queue');
      await ctx.say(waits() + ' No booking needed: take a number and we WhatsApp you when it\'s nearly your turn.');
      const my = Q.mine();
      ctx.quick([...(my ? [{ label: 'Open my ticket', go: 'mine' }] : Q.clubs.filter((c) => Q.summary(c).open).map((c) => ({ label: 'Join ' + D.clubs[c].name, go: 'join', club: c }))), { label: 'Book a time instead', go: 'book' }], (it) => {
        if (it.go === 'mine') { location.href = Q.ticketUrl('', my.club, my.ticket); return; }
        if (it.go === 'join') { BC.chat.close(); BC.flow.open({ mode: 'queue', club: it.club }); return; }
        return ctx.route('book', '');
      });
    };
    BC.chatMount({ label: 'Ask us', chips: [{ label: 'Join the queue', go: 'walkin' }], routes: {
      walkin: queue,
      hours: async (ctx) => { ctx.interest('Opening hours'); await ctx.say('Both clubs are open every day, 10am to 11pm. The queue stops taking new guests when a cut could not finish by 11pm.'); ctx.quick([{ label: 'Join the queue', go: 'walkin' }, { label: 'Book a chair', go: 'book' }], (it) => ctx.route(it.go, '')); },
    } });
  }

  function init() {
    hero();
    $('#boards').append(...Q.clubs.map(board));
    $$('[data-led]').forEach((el) => el.append(BC.led(el.dataset.led, { tone: el.dataset.tone || 'red', label: el.dataset.label })));
    lockers(); clubs(); reviews(); gallery();
    $$('.menu .seg button').forEach((b) => b.addEventListener('click', () => { club = b.dataset.club; if (!BC.menu(club).some((m) => m.cat === cat)) cat = 'first'; menu(); }));
    menu();
    if (!Q.ready) {
      document.documentElement.classList.add('no-queue');
      $('.hero-lede').textContent = 'No booking needed. Walk in any day from 10am to 11pm, or book a chair if you want a set time.';
      $('.book-copy p').textContent = 'Pick your club, your barber and a time that suits you.';
      $('.mbar-chat').replaceWith(h('a.btn.btn-line', { href: BC.wa('Hi BalrCutz!'), target: '_blank', rel: 'noopener' }, 'WhatsApp'));
    }
    live();
    Q.on(live);
    if (Q.ready) chat();
    BC.ui.init('calm');
    const bar = $('#mbar');
    new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; bar.classList.toggle('is-on', on); bar.inert = !on; }).observe($('#boards'));
  }
  init();
})();
