/* Builds the website's pages from site/src:   node site/build.js          writes every page
                                               node site/build.js --check  only says whether they are up to date
   src/layout.html is the frame (header, footer, scripts), src/parts are shared blocks, src/pages is what each page says.
   Edit those, never the built index.html files.

   Going live on the final domain: put it in LIVE_URL. The pages then get canonical links, a sitemap, and lose "noindex". */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LIVE_URL = ''; // for example 'https://balrcutz.com/'

const SITE = __dirname, SRC = path.join(SITE, 'src');
const read = (p) => fs.readFileSync(path.join(SRC, p), 'utf8').replace(/\r\n/g, '\n').trim();

/* the shop's facts, from the same file the pages use */
const sandbox = { window: { BC: {} } };
vm.runInNewContext(fs.readFileSync(path.join(SITE, '../shared/js/data.js'), 'utf8'), sandbox);
const DATA = sandbox.window.BC.data;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const NICE = { jayaone: 'Petaling Jaya', hartamas: 'Kuala Lumpur' };

/* review counts, written the way they are read; change them in shared/js/data.js */
const num = (x) => x.toLocaleString('en-GB'), RAW = DATA.clubs.jayaone.reviews + DATA.clubs.hartamas.reviews;
const N = { jo: num(DATA.clubs.jayaone.reviews), ht: num(DATA.clubs.hartamas.reviews), all: num(RAW), raw: RAW };

/* head: the band at the top of an inner page. art: mark | number:00 | led:J-012 | photo:path in shared/ */
const PAGES = [
  { id: 'home', dir: '', title: 'BalrCutz Barbershop | Jaya One and Hartamas', desc: 'Precision cuts, fades and grooming at Jaya One, Petaling Jaya and Desa Sri Hartamas, Kuala Lumpur. Walk in with the live queue, or book a chair.', clubs: ['jayaone', 'hartamas'] },
  { id: 'menu', dir: 'menu/', nav: 'menu', title: 'Haircut menu and prices | BalrCutz Barbershop', desc: 'Every service and price at BalrCutz Jaya One and Hartamas: haircuts from RM 45, first visits from RM 39, beard, face and scalp care, colour, the MVP Package and the VIP Room.',
    head: { h1: 'The menu', lede: 'Prices in ringgit. Pick your club, then a category.', art: 'mark' }, next: 'Ready when you are.' },
  { id: 'barbers', dir: 'barbers/', nav: 'barbers', title: 'The barbers | BalrCutz Barbershop', desc: 'Meet the seven BalrCutz barbers at Jaya One and Hartamas: what each one is best at, what clients say, and when they are next free.',
    head: { h1: 'Seven barbers. Two clubs.', lede: 'Book a barber by name, or take the first free chair. The number is years behind the chair; 00 is the house number. Tap a jersey for the profile.', art: 'number:00' }, next: 'Ready when you are.' },
  { id: 'live-queue', dir: 'live-queue/', nav: 'live-queue', title: 'Live queue: walk in without the wait | BalrCutz Barbershop', desc: 'Take a number at BalrCutz Jaya One or Hartamas from your phone, see your wait, and get a WhatsApp when you are two away.' },
  { id: 'book', dir: 'book/', nav: 'book', title: 'Book a chair | BalrCutz Barbershop', desc: 'Book your haircut at BalrCutz Jaya One or Hartamas. Choose a service, a barber and a time that suits you.' },
  { id: 'clubs', dir: 'clubs/', nav: 'clubs', title: 'Our two clubs: Jaya One and Hartamas | BalrCutz Barbershop', desc: 'Find BalrCutz at Jaya One, Petaling Jaya and Desa Sri Hartamas, Kuala Lumpur. Photos, directions, parking and opening hours.',
    head: { h1: 'Two clubs', lede: 'Same menu, same standard. Hartamas adds the locker room and the VIP Room.', art: 'photo:img/shop/ht-interior.webp' }, clubs: ['jayaone', 'hartamas'], next: 'Ready when you are.' },
  ...['jayaone', 'hartamas'].map((c) => {
    const v = DATA.clubs[c], slug = { jayaone: 'jaya-one', hartamas: 'hartamas' }[c], other = c === 'jayaone' ? 'hartamas' : 'jayaone';
    return { id: 'club-' + slug, src: 'club', dir: 'clubs/' + slug + '/', nav: 'clubs', under: true, title: 'BalrCutz ' + v.name + ', ' + NICE[c] + ' | Barbershop', desc: 'BalrCutz ' + v.name + ': ' + v.address + '. Open every day, 10am to 11pm. ' + v.rating.toFixed(1) + ' on Google from ' + v.reviews.toLocaleString('en-GB') + ' reviews.',
      head: { kicker: v.tag, h1: v.name, lede: v.address, art: 'photo:' + (c === 'jayaone' ? 'img/shop/jo-interior.webp' : 'img/shop/ht-lockers.webp'), acts: true },
      clubs: [c], club: Object.assign({ slug, shot: 'img/shop/' + (c === 'jayaone' ? 'jo-storefront' : 'ht-facade') + '.webp' }, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? esc(x) : x]))), other: { slug: { jayaone: 'jaya-one', hartamas: 'hartamas' }[other], name: DATA.clubs[other].name } };
  }),
  { id: 'reviews', dir: 'reviews/', nav: 'reviews', title: 'Google reviews | BalrCutz Barbershop', desc: 'What clients say about BalrCutz on Google: 5.0 at Jaya One from ' + N.jo + ' reviews and 4.9 at Hartamas from ' + N.ht + '.',
    head: { h1: 'What clients say', lede: 'Real Google reviews, word for word, from both clubs.', art: 'mark' }, next: 'Ready when you are.' },
  { id: 'gallery', dir: 'gallery/', nav: 'gallery', title: 'Gallery: cuts, clubs and the team | BalrCutz Barbershop', desc: 'Fades, cuts, the locker room and the barbers of BalrCutz Jaya One and Hartamas.',
    head: { h1: 'From the chair', lede: 'Cuts, fades, the clubs and the people behind the chairs. There’s more on Instagram, @balrcutz.', art: 'photo:img/pro/cutting-wide.webp' }, next: 'Ready when you are.' },
];

/* the client's five links, plus the gallery now that it has its own page */
const NAV = [['menu', 'Menu'], ['barbers', 'Barbers'], ['live-queue', 'Queue'], ['clubs', 'Clubs'], ['reviews', 'Reviews'], ['gallery', 'Gallery']];

const here = (p, id) => (p.nav === id ? (p.under ? ' aria-current="true"' : ' aria-current="page"') : '');

function art(a, r) {
  const [kind, what] = a.split(/:(.*)/);
  const main = kind === 'photo' ? `<div class="ph-photo"><img src="${r}shared/${what}" alt="" width="1600" height="1200" fetchpriority="high"></div>`
    : kind === 'number' ? `<div class="ph-number">${what}</div>`
    : '<div class="h-glow"></div>\n<div class="h-mark"><svg viewBox="0 0 320 228"><use href="#bc"/></svg></div>';
  return `<div class="hero-art" aria-hidden="true">\n<div class="h-dots"></div>${read('parts/court.html')}\n${main}\n<div class="h-stripes"></div><div class="h-grain"></div><div class="h-fade"></div>\n</div>`;
}
function head(p, r) {
  const x = p.head;
  if (!x) return '';
  return `<section class="phead is-${x.art.split(':')[0]}" id="top">\n${art(x.art, r)}\n<div class="wrap">\n${x.kicker ? `<p class="kicker">${esc(x.kicker)}</p>\n` : ''}<h1 class="ph-title">${esc(x.h1)}</h1>\n<p class="hero-lede">${esc(x.lede)}</p>\n${x.acts ? '<div class="ph-acts" id="club-acts"></div>\n' : ''}</div>\n</section>`;
}
/* what search engines and maps read: name, address, phone, hours */
function facts(p) {
  if (!p.clubs) return '';
  const list = p.clubs.map((c) => {
    const v = DATA.clubs[c];
    return { '@context': 'https://schema.org', '@type': 'HairSalon', name: 'BalrCutz Barbershop ' + v.name, address: { '@type': 'PostalAddress', streetAddress: v.address, addressCountry: 'MY' }, telephone: v.tel,
      geo: { '@type': 'GeoCoordinates', latitude: v.lat, longitude: v.lng }, openingHours: 'Mo-Su 10:00-23:00', hasMap: v.maps, sameAs: [DATA.brand.instagram, DATA.brand.facebook], priceRange: 'RM 10 - RM 250' };
  });
  return `<script type="application/ld+json">${JSON.stringify(list.length > 1 ? list : list[0]).replace(/</g, '\\u003c')}</script>`;
}

function fill(text, ctx) {
  for (let i = 0; i < 4 && /\{\{>/.test(text); i++) text = text.replace(/\{\{> ([\w-]+)\}\}/g, (_, n) => read('parts/' + n + '.html'));
  return text.replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
    const v = k.split('.').reduce((o, x) => (o == null ? o : o[x]), ctx);
    if (v == null) throw new Error(ctx.page.id + ': nothing called {{' + k + '}}');
    return v;
  });
}

function build(p) {
  const s = '../'.repeat(p.dir.split('/').length - 1), r = '../' + s;
  const ctx = {
    page: p, s, r, n: N, title: esc(p.title), desc: esc(p.desc), home: s || './',
    nav: NAV.map(([id, name]) => `<a href="${s}${id}/"${id === 'live-queue' ? ' class="new"' : ''}${here(p, id)}>${name}</a>`).join(''),
    mnav: NAV.map(([id, name]) => `<a href="${s}${id}/"${here(p, id)}>${id === 'live-queue' ? 'Live queue' : name}</a>`).join(''),
    book: here(p, 'book'),
    robots: LIVE_URL ? '' : '  <meta name="robots" content="noindex, nofollow">\n',
    canonical: LIVE_URL ? `  <link rel="canonical" href="${LIVE_URL}${p.dir}">\n  <meta property="og:url" content="${LIVE_URL}${p.dir}">\n` : '',
    facts: facts(p), head: head(p, r), club: p.club, other: p.other,
    next: p.next ? fill(read('parts/next.html'), { page: p, s, r, next: p.next }) : '',
  };
  ctx.body = fill(read('pages/' + (p.src || p.id) + '.html'), ctx);
  return '<!doctype html>\n<!-- Built by site/build.js from site/src. Edit those files, then run: node site/build.js -->\n' + fill(read('layout.html'), ctx).replace(/\n{3,}/g, '\n\n') + '\n';
}

const check = process.argv.includes('--check');
const stale = [];
const out = PAGES.map((p) => [p.dir + 'index.html', build(p)]);
if (LIVE_URL) out.push(['sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + PAGES.map((p) => `<url><loc>${LIVE_URL}${p.dir}</loc></url>`).join('\n') + '\n</urlset>\n']);
out.forEach(([f, html]) => {
  const file = path.join(SITE, f), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (old === html) return;
  stale.push(f);
  if (!check) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, html); }
});
console.log(check ? (stale.length ? 'Out of date, run node site/build.js: ' + stale.join(', ') : 'All ' + out.length + ' pages are up to date') : 'Built ' + out.length + ' pages, ' + stale.length + ' changed');
if (check && stale.length) process.exit(1);
module.exports = { PAGES };
