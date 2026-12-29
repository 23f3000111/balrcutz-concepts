/* Everything the shop is likely to swap, in one place. Paths starting with img/ or video/ are in shared/. */
window.BC_SITE = {
  /* The welcome picture or video at the top of the website.
     To change it: put the file in shared/img/ (or shared/video/) and set src. For a video use type: 'video' and give it a poster
     image. Best size: 2400 x 1350 or larger, subject in the right half. phone is an optional tall picture for phones. */
  hero: {
    placeholder: false,
    type: 'image',
    src: 'img/shop/ht-interior.webp',
    poster: '',
    alt: 'Two barbers at work under the hexagon lights at BalrCutz Hartamas',
    position: '50% 42%',
    phone: { src: 'img/pro/cutting.webp', position: '50% 24%' },
  },

  /* What each club looks like, in the order a walk-in sees it. The first photo is the big one. */
  clubs: {
    jayaone: {
      slug: 'jaya-one', prefix: 'J', doorKey: 'jo-7f3k',
      photos: [
        { src: 'img/shop/jo-storefront.webp', cap: 'Look for this sign on Block D', alt: 'The white BalrCutz sign over the shopfront at Jaya One', pos: '50% 30%' },
        { src: 'img/shop/jo-interior.webp', cap: 'The floor', alt: 'The red-striped floor and a row of chairs at Jaya One', pos: '50% 60%' },
        { src: 'img/shop/jo-arches.webp', cap: 'Your chair', alt: 'Barber chairs in front of arched mirrors at Jaya One', pos: '50% 60%' },
        { src: 'img/shop/jo-locker12.webp', cap: 'Locker 12', alt: 'A locker numbered 12 beside the chairs at Jaya One', pos: '50% 50%' },
      ],
    },
    hartamas: {
      slug: 'hartamas', prefix: 'H', doorKey: 'ht-9q2m',
      photos: [
        { src: 'img/shop/ht-lockers.webp', cap: 'Wait in the locker room', alt: 'Numbered lockers, red benches and turf in the waiting area at Hartamas', pos: '50% 50%' },
        { src: 'img/shop/ht-facade.webp', cap: 'Look for this sign, then up to the 2nd floor', alt: 'The red BalrCutz sign on the building at Hartamas', pos: '60% 60%' },
        { src: 'img/shop/ht-chair.webp', cap: 'Your chair', alt: 'A guest and his barber at Hartamas', pos: '50% 50%' },
        { src: 'img/shop/ht-wash.webp', cap: 'The wash', alt: 'Black wash basins at Hartamas', pos: '50% 60%' },
      ],
    },
  },

  /* The gallery at the bottom of the page. Add video for a clip; src is then its still. w and h are the picture's proportions. */
  gallery: [
    { src: 'img/pro/cutting-wide.webp', w: 4, h: 3, alt: 'A barber in a BalrCutz jersey finishing a cut' },
    { src: 'video/fade.webp', video: 'video/fade.mp4', w: 9, h: 16, alt: 'A mid fade, finished' },
    { src: 'img/pro/barber-logo.webp', w: 3, h: 4, alt: 'A BalrCutz barber in front of the neon badge' },
    { src: 'img/shop/jo-fade.webp', w: 3, h: 4, alt: 'A fade in progress at Jaya One' },
    { src: 'img/reel/messi.webp', w: 9, h: 16, alt: 'A framed Messi shirt on the wall' },
    { src: 'img/shop/badge-wall.webp', w: 4, h: 3, alt: 'The BalrCutz badge lit up on the wall' },
    { src: 'img/pro/pomade.webp', w: 3, h: 4, alt: 'Working pomade into a finished cut' },
    { src: 'video/sections.webp', video: 'video/sections.mp4', w: 9, h: 16, alt: 'A sectioned cut with clippers' },
    { src: 'img/reel/lockers-square.webp', w: 1, h: 1, alt: 'Lockers 4, 3 and 2 at Hartamas' },
    { src: 'img/shop/jo-shave.webp', w: 3, h: 4, alt: 'A shave at Jaya One' },
    { src: 'video/team.webp', video: 'video/team.mp4', w: 9, h: 16, alt: 'The barbers in their jerseys' },
    { src: 'img/pro/barber-closeup.webp', w: 1, h: 1, alt: 'A barber concentrating on a line-up' },
  ],

  /* Service groups that need a planned slot, so they are booked and never queued */
  bookOnly: ['signature', 'colour', 'other'],

  /* The public site is the default. Until a queue server is connected (backend) it shows and promises nothing live: people are told
     to walk in, and every Book button opens the club's Setmore page, so no booking is ever lost.
     Adding ?demo=on to any address turns on the demo in that browser: sample guests, a floor that runs itself and the Demo panel.
     It stays on until ?demo=off, or "Leave the demo" in the panel. */
  demo: (() => {
    const asked = new URLSearchParams(location.search).get('demo');
    try {
      if (asked) localStorage.setItem('bc.demo', asked);
      return localStorage.getItem('bc.demo') === 'on';
    } catch (e) { return asked === 'on'; }
  })(),
  backend: '',
};
