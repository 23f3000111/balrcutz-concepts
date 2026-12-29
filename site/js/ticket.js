/* The page behind the door QR and the WhatsApp links.
   queue/?club=jaya-one&k=KEY   scanned at the door: checks in a ticket or booking this phone already has, or starts the join
                                flow with the club filled in and the guest marked as here
   queue/?club=..&t=ID&s=SECRET a live ticket
   queue/                       the guest's own ticket if there is one, otherwise the join flow */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $ } = BC;
  const Q = BC.q, D = BC.data, MIN = 60000;
  const app = $('#app'), where = $('#where');
  if (Q.notReady(app)) return;
  const url = new URLSearchParams(location.search);
  const club = Q.bySlug(url.get('club'));
  const atDoor = Q.doorOk(club, url.get('k'));
  const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const named = (id) => (BC.barber(id) || {}).name;

  let off = null;
  function show(node, c) { if (off) { off(); off = null; } app.replaceChildren(node); where.textContent = c ? D.clubs[c].name : ''; }
  const toTicket = (c, t) => { history.replaceState(null, '', Q.ticketUrl('../', c, t).replace('../queue/', location.pathname)); ticket(c, t.id); scrollTo(0, 0); };

  /* ---------- joining ---------- */
  function join(preset) {
    const c = preset && preset.club;
    if (c && !Q.summary(c).open && !Q.canJoin(c, 'cut-dry').ok) return shut(c);
    const box = h('div.tk-join');
    document.title = 'Join the queue | BalrCutz';
    show(box, c);
    BC.flow.mount(box, Object.assign({ mode: 'queue' }, preset), { inline: true, base: '../', onTicket: toTicket, onExit: () => { location.href = '../'; } });
  }
  function shut(c) {
    const s = Q.summary(c);
    show(h('div.tk-msg', [h('h1', Q.closedText(s)), h('p', s.reason === 'not_open' ? 'Both clubs open at 10am every day. You can book a chair for later now.' : s.reason === 'full' ? 'Try again in a few minutes, or book a time.' : 'We can\'t fit another cut in before 11pm. Book a chair for tomorrow instead.'),
      h('button.btn.btn-red.btn-big', { type: 'button', 'data-reserve': 'club:' + c }, 'Book a chair'), h('a.btn.btn-line.btn-big', { href: '../' }, 'Back to the website')]), c);
    off = Q.on(() => { if (Q.summary(c).open) join({ club: c, door: atDoor }); });
  }

  /* ---------- a booked guest at the door ---------- */
  function booked(c, b) {
    const who = named(b.barber), late = b.start + 10 * MIN;
    const here = async () => { await Q.act(c, 'arrived', { ref: b.ref }); draw(); };
    const draw = () => {
      const now = Q.state(c).bookings.find((x) => x.ref === b.ref);
      if (now.status === 'converted') { const m = Q.mine(c); if (m) return toTicket(c, m.ticket); }
      const isHere = now.status !== 'booked';
      show(h('div.tk-msg', [
        h('h1', isHere ? 'You\'re checked in' : 'Welcome in, ' + BC.firstName(b.name)),
        h('p', isHere ? who + ' has you at ' + Q.clock(b.start) + '. Take a seat and we\'ll call your name.' : 'You\'re booked with ' + who + ' at ' + Q.clock(b.start) + '. We hold the chair until ' + Q.clock(late) + '.'),
        isHere ? null : h('button.btn.btn-red.btn-big', { type: 'button', on: { click: here } }, 'I\'m here'),
        h('a.btn.btn-line.btn-big', { href: '../' }, 'Back to the website'),
      ]), c);
      off = Q.on(() => { const x = Q.state(c).bookings.find((y) => y.ref === b.ref); if (x && x.status !== now.status) draw(); });
    };
    draw();
  }

  /* ---------- the live ticket ---------- */
  function ticket(c, id) {
    const first = Q.view(c, id);
    if (!first) return lost();
    const led = BC.led(first.ticket.code, { label: 'Your number is ' + first.ticket.code });
    const head = h('h1.tk-head'), sub = h('p.tk-sub'), ahead = h('ol.tk-ahead', { 'aria-label': 'Ahead of you' }), note = h('div.tk-note'), acts = h('div.tk-acts'), msgs = h('div.tk-msgs');
    const facts = h('dl.tk-facts');
    const page = h('article.tk', [h('div.tk-board', led), h('div.tk-live', { 'aria-live': 'polite' }, [head, sub]), ahead, note, acts, facts, msgs]);
    show(page, c);
    let was = null, shownMsgs = -1;

    const act = (type, data) => async (e) => {
      const b = e.currentTarget; b.disabled = true;
      const r = await Q.act(c, type, Object.assign({ id }, data));
      if (!r.ok) { b.disabled = false; note.replaceChildren(h('p', { nobody_behind: 'Nobody else is checked in yet, so the chair is still yours.', pass_used: 'You\'ve already let one guest go first.' }[r.error] || 'That didn\'t go through. Try again.')); note.dataset.tone = 'warn'; was = null; return; }
      draw();
    };
    const button = (label, cls, type, data) => h('button.btn.btn-big' + cls, { type: 'button', on: { click: act(type, data) } }, label);
    const minsLeft = (until) => Math.max(0, Math.ceil((until - Q.now()) / MIN));

    function draw() {
      const v = Q.view(c, id);
      if (!v) return lost();
      const t = v.ticket, st = t.status, barber = named(v.barber);
      const up = st === 'called', sitting = st === 'in_chair';
      page.dataset.status = st;
      document.body.classList.toggle('is-up', up);
      led.set(t.code, { tone: up || sitting ? 'green' : ['waiting', 'remote'].includes(st) ? 'red' : 'off', label: 'Your number is ' + t.code });

      if (st === 'waiting' || st === 'remote') {
        head.textContent = v.ahead === 0 ? 'You\'re next' : (WORDS[v.ahead] || v.ahead) + ' ahead of you';
        sub.textContent = v.wait == null ? 'We\'re working out your time.' : v.wait <= 0 ? 'A chair is ready for you now.' : Q.waitText(v.wait) + ', around ' + Q.clock(Math.ceil((Q.now() + v.wait) / (5 * MIN)) * 5 * MIN) + '.';
      } else if (up) { head.textContent = 'You\'re on'; sub.textContent = barber + ', chair ' + v.chair + '. Come to the counter within ' + minsLeft(v.callUntil) + ' min.'; }
      else if (sitting) { head.textContent = 'In the chair'; sub.textContent = barber + ' has you now. Enjoy the cut.'; }
      else if (st === 'done') { head.textContent = 'Looking sharp, ' + BC.firstName(t.name); sub.textContent = 'Thanks for coming in. See you next time.'; }
      else if (st === 'expired') { head.textContent = 'This number has run out'; sub.textContent = 'It was your turn and we held your place for 15 minutes. Take a new number and we\'ll fit you in.'; }
      else if (st === 'no_show') { head.textContent = 'We missed you'; sub.textContent = 'We called ' + t.code + ' twice. Take a new number when you\'re at the shop.'; }
      else { head.textContent = 'You\'ve left the queue'; sub.textContent = 'Your place went to the next guest. You can take a new number any time.'; }
      document.title = (up ? 'You\'re on! ' : ['waiting', 'remote'].includes(st) ? (v.ahead ? v.ahead + ' ahead, ' : 'Next, ') : '') + t.code + ' | BalrCutz';

      /* the rest only changes when something real changes, so buttons keep still */
      const key = JSON.stringify([st, v.before, t.out, t.coming, t.passed, v.canPass, t.drops, t.heldAt, v.wantGone, minsLeft(v.holdUntil || 0), v.soon]);
      if (key !== was) {
        const old = was && JSON.parse(was)[0];
        was = key;
        ahead.replaceChildren(...(['waiting', 'remote'].includes(st) && v.before.length ? v.before.map((x) => h('li', x)).concat(h('li.is-you', 'You')) : []));

        const say = (tone, ...kids) => { note.dataset.tone = tone; note.replaceChildren(h('p', kids)); };
        if (st === 'remote' && t.heldAt) say('warn', h('strong', 'It\'s your turn, but you\'re not checked in. '), 'Scan the QR at the door by ' + Q.clock(v.holdUntil) + ' and you go next. After that this number runs out.');
        else if (st === 'remote' && t.source === 'late_booking') say('warn', h('strong', 'We held your booking for 10 minutes. '), 'You\'re now in the live queue. Scan the QR at the door when you arrive.');
        else if (st === 'remote') say('warn', h('strong', v.soon ? 'Time to head over. ' : 'Your place is saved. '), 'Scan the QR at the door when you arrive. We only call guests who are checked in.');
        else if (st === 'waiting' && t.drops) say('warn', h('strong', 'We called you and missed you. '), 'You\'re back in line, 3 places down. If we miss you again, this number runs out.');
        else if (st === 'waiting' && t.out) say('ok', h('strong', 'You\'re stepping out. '), v.soon ? 'Start heading back, it\'s nearly your turn.' : 'We\'ll WhatsApp you when it\'s nearly your turn.');
        else if (st === 'waiting') say('ok', h('strong', 'You\'re checked in. '), v.wantGone ? named(t.want) + ' has gone off the floor, so the first free barber will take you.' : 'Grab a seat, or step out. Your place is held.');
        else if (up && t.coming) say('ok', h('strong', 'They know you\'re coming. '), 'Head to the counter and show this number.');
        else { note.replaceChildren(); delete note.dataset.tone; }

        const again = () => h('button.btn.btn-red.btn-big', { type: 'button', on: { click: () => { history.replaceState(null, '', '?club=' + CFG.clubs[c].slug); join({ club: c }); } } }, 'Take a new number');
        const ACTS = {
          waiting: () => [t.out ? button('I\'m back', '.btn-white', 'stepOut', { out: false }) : button('I\'m stepping out', '.btn-white', 'stepOut', { out: true }), leaveButton()],
          remote: () => [h('a.btn.btn-white.btn-big', { href: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(D.clubs[c].mapsName), target: '_blank', rel: 'noopener' }, 'Get directions'), leaveButton()],
          called: () => [t.coming ? null : button('On my way', '.btn-white', 'coming'), v.canPass ? button('Let the next guest go first', '.btn-line', 'pass') : null],
          in_chair: () => [],
          done: () => [h('a.btn.btn-red.btn-big', { href: D.clubs[c].maps, target: '_blank', rel: 'noopener' }, 'Review us on Google'), h('a.btn.btn-line.btn-big', { href: '../' }, 'Back to the website')],
        };
        const closed = () => [again(), h('a.btn.btn-line.btn-big', { href: '../' }, 'Back to the website')];
        acts.replaceChildren(...(ACTS[st] || closed)().filter(Boolean));

        facts.replaceChildren(...[['Service', BC.svcAt(t.svc, c).name + ', ' + BC.money(BC.svcAt(t.svc, c).price)], ['Barber', t.barber ? named(t.barber) : t.want && !v.wantGone ? named(t.want) : 'First free barber'], ['Name', t.name], ['Club', D.clubs[c].name]].map(([k, x]) => h('div', [h('dt', k), h('dd', x)])));
        if (up && old && old !== 'called' && navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }

      /* the WhatsApp messages the live version would send */
      if (v.messages.length !== shownMsgs) {
        shownMsgs = v.messages.length;
        msgs.replaceChildren(...(v.messages.length ? [h('h2', CFG.demo ? 'WhatsApp messages (demo, not sent)' : 'Messages')].concat(v.messages.map((m) => h('p', [h('span', m.text), h('small', Q.clock(m.at))]))) : []));
      }
    }
    /* leaving asks once, in place */
    function leaveButton() {
      const b = h('button.btn.btn-line.btn-big', { type: 'button', on: { click: () => {
        const yes = button('Yes, give up my place', '.btn-red', 'leave'), no = h('button.btn.btn-line.btn-big', { type: 'button', on: { click: () => { was = null; draw(); } } }, 'Keep my place');
        acts.replaceChildren(yes, no); no.focus();
      } } }, 'Leave the queue');
      return b;
    }
    draw();
    off = Q.on(draw);
  }
  function lost() {
    document.body.classList.remove('is-up');
    show(h('div.tk-msg', [h('h1', 'We can\'t find that ticket'), h('p', CFG.demo ? 'In this demo a ticket lives on the phone that made it, and only for the day.' : 'It may be from another day.'), h('a.btn.btn-red.btn-big', { href: './' }, 'Take a number'), h('a.btn.btn-line.btn-big', { href: '../' }, 'Back to the website')]));
  }

  /* ---------- where to start ---------- */
  async function start() {
    const tid = url.get('t');
    if (tid) {
      const f = Q.find({ club, id: tid, secret: url.get('s') });
      return f ? ticket(f.club, f.ticket.id) : lost();
    }
    const mine = Q.mine(club || undefined);
    if (mine) {
      if (atDoor && mine.ticket.status === 'remote') await Q.act(mine.club, 'checkIn', { id: mine.ticket.id });
      return toTicket(mine.club, mine.ticket);
    }
    const bk = atDoor && Q.myBooking(club);
    if (bk) return booked(bk.club, bk.booking);
    join({ club, door: atDoor });
  }
  start();
})();
