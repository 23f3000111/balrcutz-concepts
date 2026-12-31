/* The feeling from Game Day, on the client's design: buttons that grow, pull and squash; cards that tilt with a light under the pointer;
   jerseys that drop in and turn; a hero that lands. Everything is delegated, so cards drawn later move too.
   Reduced motion, or no GSAP, leaves the page still and complete. */
(() => {
  const BC = window.BC, { $, $$ } = BC;
  const G = window.gsap;
  const on = () => !!G && !BC.reducedMotion();
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const LIT = '.svc,.board,.club,.counter,.rule-box,.qr-card,.fact,.how li,.rv,.rev,.note,.faq details,.pcard,.rt>div';
  const TILT = '.svc,.board,.club,.rev,.note,.ig-grid button';
  const BTN = '.btn,.seg button,.chips button,.rv-btn,.mchat,.ch-launch';

  /* ---------- pointer ---------- */
  const quick = (el, props, dur) => { const q = {}; props.forEach((p) => { q[p] = G.quickTo(el, p, { duration: dur, ease: 'power3' }); }); return q; };
  function pointer() {
    let card = null, btn = null;
    const settle = (el, v, ease, d) => G.to(el, Object.assign({ duration: d || 0.9, ease: ease || 'elastic.out(1, 0.45)', overwrite: 'auto' }, v));
    document.addEventListener('pointermove', (e) => {
      const t = e.target.closest ? e.target : null;
      const lit = t && t.closest(LIT);
      if (lit) { const r = lit.getBoundingClientRect(); lit.style.setProperty('--mx', e.clientX - r.left + 'px'); lit.style.setProperty('--my', e.clientY - r.top + 'px'); }

      const c = t && t.closest(TILT);
      if (c !== card) { if (card) { settle(card, { rotationX: 0, rotationY: 0, y: 0 }); card.__q = null; } card = c; if (c) { G.killTweensOf(c); G.set(c, { transformPerspective: 1000, opacity: 1, scale: 1, rotation: 0 }); c.__q = quick(c, ['rotationX', 'rotationY', 'y'], 0.5); c.__q.y(-8); } }
      if (c) { const r = c.getBoundingClientRect(), k = c.classList.contains('club') ? 5 : 11; c.__q.rotationY(((e.clientX - r.left) / r.width - 0.5) * k); c.__q.rotationX(-((e.clientY - r.top) / r.height - 0.5) * k * 0.8); }

      const b = t && t.closest(BTN);
      if (b !== btn) { if (btn) { settle(btn, { x: 0, y: 0, scale: 1 }); btn.__q = null; } btn = b; if (b) { G.killTweensOf(b); b.__r = b.getBoundingClientRect(); b.__q = quick(b, ['x', 'y'], 0.35); G.to(b, { scale: b.matches('.btn-block') ? 1.03 : 1.07, duration: 0.55, ease: 'back.out(3)' }); } }
      if (b) { const r = b.__r, k = b.matches('.btn-block,.seg button') ? 0.06 : 0.22; b.__q.x((e.clientX - r.left - r.width / 2) * k); b.__q.y((e.clientY - r.top - r.height / 2) * k * 1.2); }
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { [card, btn].forEach((x) => x && settle(x, { rotationX: 0, rotationY: 0, x: 0, y: 0, scale: 1 })); card = btn = null; });
  }
  /* pressed buttons squash and spring back, on touch too */
  function squash() {
    document.addEventListener('pointerdown', (e) => {
      const b = e.target.closest && e.target.closest(BTN + ',.bk-btn,.bk-chip,.bk-slot,.bk-day,.bk-cat,.opt-in');
      if (b && !b.disabled) G.fromTo(b, { scaleX: 1.08, scaleY: 0.88 }, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1.2, 0.35)', overwrite: 'auto' });
    }, { passive: true });
  }
  /* phones have no hover: the card in the middle of the screen lights up instead */
  function centre() {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-on', e.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });
    const seen = new WeakSet(), watch = () => $$(LIT).forEach((x) => { if (!seen.has(x)) { seen.add(x); io.observe(x); } });
    watch();
    BC.on('cards', watch);
  }

  /* ---------- hero: the words land, the mark drops like the ball ---------- */
  function hero() {
    if (!$('.hero')) return;
    const mark = $('.h-mark svg'), tl = G.timeline({ delay: 0.1 });
    tl.from('.hero-title span', { y: -110, rotation: (i) => [-5, 4, -3][i], opacity: 0, transformOrigin: '0% 100%', duration: 1, ease: 'bounce.out', stagger: 0.13, clearProps: 'all' })
      .from(mark, { y: -innerHeight * 0.9, rotation: -28, duration: 1.35, ease: 'bounce.out' }, 0.1)
      .fromTo(mark, { scaleY: 1, scaleX: 1 }, { scaleY: 0.93, scaleX: 1.05, transformOrigin: '50% 100%', duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 0.6)
      .from('.h-stripes', { xPercent: 120, duration: 0.9, ease: 'back.out(1.4)' }, 0.75)
      .from('.hero-lede', { y: 40, opacity: 0, duration: 0.7, ease: 'back.out(2)', clearProps: 'all' }, 0.6)
      .from('.hero-foot > *', { y: 60, scale: 0.94, opacity: 0, duration: 0.8, ease: 'back.out(1.9)', stagger: 0.12, clearProps: 'all' }, 0.75)
      .add(() => { G.to(mark, { y: -12, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }); });
    if (mouse) {
      const x = G.quickTo('.h-mark', 'x', { duration: 0.9, ease: 'power3' }), dots = G.quickTo('.h-dots', 'x', { duration: 1.4, ease: 'power3' }), court = G.quickTo('.h-court', 'x', { duration: 1.6, ease: 'power3' });
      $('.hero').addEventListener('pointermove', (e) => { const k = e.clientX / innerWidth - 0.5; x(k * -26); dots(k * 40); court(k * 24); });
    }
    const sink = G.quickTo('.hero-art', 'y', { duration: 0.3, ease: 'power2' });
    addEventListener('scroll', () => { if (scrollY < innerHeight * 1.3) sink(scrollY * 0.16); }, { passive: true });
  }

  /* the band at the top of an inner page: the same landing, shorter */
  function phead() {
    const p = $('.phead');
    if (!p) return;
    const art = $('.h-mark svg, .ph-number, .ph-photo', p), tl = G.timeline({ delay: 0.05 });
    tl.from('.ph-title', { y: -90, rotation: -3, opacity: 0, transformOrigin: '0% 100%', duration: 0.95, ease: 'bounce.out', clearProps: 'all' })
      .from('.phead .kicker, .phead .hero-lede, .ph-acts', { y: 34, opacity: 0, duration: 0.6, ease: 'back.out(2)', stagger: 0.09, clearProps: 'all' }, 0.35)
      .from('.phead .h-stripes', { xPercent: 120, duration: 0.8, ease: 'back.out(1.4)' }, 0.4);
    if (art.classList.contains('ph-photo')) tl.from(art, { xPercent: 22, opacity: 0, duration: 1.1, ease: 'power3.out', clearProps: 'all' }, 0);
    else tl.from(art, { y: -420, rotation: -24, duration: 1.1, ease: 'bounce.out' }, 0.05);
    if (mouse && !art.classList.contains('ph-photo')) { const x = G.quickTo(art, 'x', { duration: 0.9, ease: 'power3' }); p.addEventListener('pointermove', (e) => x((e.clientX / innerWidth - 0.5) * -26)); }
  }

  /* ---------- coming in: each block springs in once, the first time it is seen (or reached with the keyboard) ---------- */
  function whenSeen(el, fn) {
    /* everything above the screen counts as seen, so a jump down the page leaves nothing waiting behind it;
       a quick scroll can also deliver several readings at once, so look at all of them */
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) go(); }, { rootMargin: '99999px 0px -12% 0px' });
    const go = () => { io.disconnect(); el.removeEventListener('focusin', go); fn(); };
    io.observe(el);
    el.addEventListener('focusin', go);
  }
  function reveals() {
    $$('[data-reveal]').forEach((el) => {
      const many = el.dataset.reveal === 'stagger', list = many ? Array.from(el.children) : [el];
      G.set(list, { opacity: 0 });
      el.setAttribute('data-shown', '');
      whenSeen(el, () => G.fromTo(list, { y: many ? 64 : 70, scale: many ? 0.88 : 0.94, rotation: () => (many ? G.utils.random(-4, 4) : 0), opacity: 0 },
        { y: 0, scale: 1, rotation: 0, opacity: 1, duration: 0.95, ease: 'back.out(1.8)', stagger: 0.09, clearProps: 'all' }));
    });
    $$('[data-count]').forEach((el) => {
      const to = +el.dataset.count, dec = +(el.dataset.decimals || 0), o = { v: 0 }, put = (v) => { el.textContent = dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-GB'); };
      put(0);
      whenSeen(el, () => G.to(o, { v: to, duration: 1.7, ease: 'expo.out', onUpdate: () => put(o.v), onComplete: () => { put(to); G.fromTo(el, { scale: 1.2 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.1, 0.4)', clearProps: 'all' }); } }));
    });
  }

  /* ---------- jerseys: faces first, then they turn to the shirt ---------- */
  function jerseys() {
    const all = $$('.jersey');
    if (!all.length) return;
    const land = (list) => G.fromTo(list, { y: -90, rotation: () => G.utils.random(-12, 12), opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: 1, ease: 'bounce.out', stagger: 0.08, clearProps: 'all' });
    all.forEach((j) => j.classList.add('is-turned'));
    G.set(all, { opacity: 0 });
    whenSeen($('#jerseys'), () => { land(all); all.forEach((j, i) => setTimeout(() => j.classList.remove('is-turned'), 900 + i * 130)); });
    BC.on('jerseys', land);
  }

  BC.motion = {
    on,
    /* new menu cards spring in, as they do in Game Day */
    deal(list) { if (on()) G.from(list, { y: 44, scale: 0.9, rotation: () => G.utils.random(-4, 4), opacity: 0, duration: 0.7, ease: 'back.out(2)', stagger: 0.06, clearProps: 'all' }); },
    /* a wall of cards: each one springs in as it is reached */
    arrive(box) { Array.from(box.children).forEach((x, i) => { G.set(x, { opacity: 0 }); whenSeen(x, () => G.fromTo(x, { y: 60, scale: 0.9, rotation: i % 2 ? 3 : -3, opacity: 0 }, { y: 0, scale: 1, rotation: 0, opacity: 1, duration: 0.9, delay: (i % 3) * 0.08, ease: 'back.out(1.7)', clearProps: 'all' })); }); },
    init() {
      /* sections only spend energy while they are on screen */
      const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-live', e.isIntersecting)), { rootMargin: '80px 0px' });
      $$('main > section').forEach((s) => io.observe(s));
      const top = () => document.documentElement.classList.toggle('at-hero', scrollY < 160 && !!$('.hero'));
      top(); addEventListener('scroll', top, { passive: true });
      if (!on()) { document.documentElement.classList.remove('will-move'); return; }
      document.documentElement.classList.add('has-motion');
      hero(); phead(); reveals(); jerseys(); squash();
      if (mouse) pointer(); else centre();
    },
  };
})();
