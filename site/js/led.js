/* The queue counter's lit numbers. BC.led('35', { tone: 'red' | 'green' | 'off', min: 2 }) returns an SVG dot matrix; .set() changes
   what it shows, one column after another, the way a stadium board refreshes. Used for live numbers only. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const F = {
    0: '01110 10001 10001 10001 10001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111',
    3: '11111 00010 00100 00010 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
    9: '01110 10001 10001 01111 00001 00010 01100', J: '00111 00010 00010 00010 00010 10010 01100', H: '10001 10001 10001 11111 10001 10001 10001',
    G: '01110 10001 10000 10111 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000', E: '11111 10000 10000 11110 10000 10000 11111', S: '01111 10000 10000 01110 00001 00001 11110', U: '10001 10001 10001 10001 10001 10001 01110', T: '11111 00100 00100 00100 00100 00100 00100',
    O: '01110 10001 10001 10001 10001 10001 01110', N: '10001 11001 10101 10011 10001 10001 10001',
    '-': '000 000 000 111 000 000 000', '+': '000 000 010 111 010 000 000', ' ': '00000 00000 00000 00000 00000 00000 00000', _: '000 000 000 000 000 000 000', // _ is an unlit dash, so an empty board keeps its width
  };
  const R = 0.41;
  const dot = (x, y) => 'M' + (x + 0.5 - R).toFixed(2) + ' ' + (y + 0.5) + 'a' + R + ' ' + R + ' 0 1 0 ' + 2 * R + ' 0a' + R + ' ' + R + ' 0 1 0 ' + -2 * R + ' 0';

  window.BC.led = (text, opts) => {
    opts = opts || {};
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('role', 'img');
    let shown = null;
    svg.set = (next, o) => {
      o = o || {};
      if (o.label) svg.setAttribute('aria-label', o.label);
      svg.setAttribute('class', 'led is-' + (o.tone || opts.tone || 'red'));
      const str = String(next).padStart(opts.min || 0, ' ');
      if (str === shown) return svg;
      const first = shown === null;
      shown = str;
      const cells = Array.from(str).map((c) => (F[c] || F[' ']).split(' '));
      const width = cells.reduce((n, g) => n + g[0].length + 1, 1), rows = 9;
      let off = '';
      const on = [];
      let x = 1;
      const lit = new Set();
      cells.forEach((g) => { g.forEach((row, y) => Array.from(row).forEach((bit, i) => { if (bit === '1') lit.add((x + i) + ',' + (y + 1)); })); x += g[0].length + 1; });
      for (let cx = 0; cx < width; cx++) {
        let col = '';
        for (let cy = 0; cy < rows; cy++) { if (lit.has(cx + ',' + cy)) col += dot(cx, cy); else off += dot(cx, cy); }
        if (col) on.push([cx, col]);
      }
      svg.setAttribute('viewBox', '0 0 ' + width + ' ' + rows);
      svg.style.setProperty('--led-ratio', width + ' / ' + rows);
      svg.replaceChildren();
      const base = document.createElementNS(NS, 'path');
      base.setAttribute('d', off); base.setAttribute('class', 'led-off');
      svg.appendChild(base);
      /* columns light from left to right, the way the board refreshes */
      on.forEach(([cx, d]) => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d); p.setAttribute('class', 'led-on');
        p.style.animationDelay = (first ? 260 : 0) + cx * 14 + 'ms';
        svg.appendChild(p);
      });
      return svg;
    };
    return svg.set(text, opts);
  };
})();
