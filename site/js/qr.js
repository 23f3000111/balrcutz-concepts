/* The door posters, one per club, ready to print. Each QR carries the club's door key, which is what proves a guest is at the
   shop; change the key in config.js (every month is a good habit) and print again. */
(() => {
  const BC = window.BC, CFG = window.BC_SITE;
  const { h, $ } = BC;
  const Q = BC.q, D = BC.data;
  if (Q.notReady($('#app'))) return;
  const link = (c) => new URL('../queue/?club=' + CFG.clubs[c].slug + '&k=' + CFG.clubs[c].doorKey + '&src=door' + (CFG.demo ? '&demo=on' : ''), location.href).href;
  $('#app').append(
    h('header.qr-bar', [h('div', [h('h1', 'Door QR posters'), h('p', 'Print on A5 or A4 and stick one at the entrance and one at the counter. Test each code with a phone before it goes up.')]), h('button.btn.btn-red', { type: 'button', on: { click: () => print() } }, 'Print both')]),
    h('div.qr-sheets', Q.clubs.map((c) => {
      const svg = BC.pay.qrSvg(link(c), 400);
      svg.setAttribute('aria-label', 'QR code to join the ' + D.clubs[c].name + ' queue');
      return h('article.qr', [
        h('p.qr-club', [h('img', { src: BC.asset('img/logo/mark-red.png'), alt: '', width: 84, height: 60 }), 'BalrCutz ' + D.clubs[c].name]),
        h('h2', 'Scan to join the queue'),
        svg,
        h('ol', [h('li', 'Scan with your camera. No app needed.'), h('li', 'Take your number and see your wait.'), h('li', 'Step out if you like. We\'ll WhatsApp you.')]),
        h('p.qr-link', ['Can\'t scan? Ask at the counter, or go to ', h('a', { href: link(c) }, link(c).replace(/^https?:\/\//, '').replace(/\?.*$/, ''))]),
      ]);
    })),
  );
})();
