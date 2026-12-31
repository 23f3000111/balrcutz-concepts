/* Everything the shop is likely to swap, in one place. Paths starting with img/ or video/ are in shared/. */
window.BC_SITE = {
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

  /* From the chair. The first four are the row on the home page; the gallery page shows them all, filtered by tag: cuts, clubs, team.
     Add video for a clip; src is then its still. Rows of four look best. */
  gallery: [
    { src: 'video/lockers.webp', video: 'video/lockers.mp4', tag: 'clubs', alt: 'The Hartamas locker room' },
    { src: 'video/sections.webp', video: 'video/sections.mp4', tag: 'cuts', alt: 'A sectioned cut with clippers' },
    { src: 'video/chair.webp', video: 'video/chair.mp4', tag: 'clubs', alt: 'Cape on under the hexagon lights' },
    { src: 'video/team.webp', video: 'video/team.mp4', tag: 'team', alt: 'The barbers in their jerseys' },
    { src: 'img/pro/cutting.webp', tag: 'team', alt: 'A barber in a BalrCutz jersey finishing a cut', pos: '50% 60%' },
    { src: 'img/shop/jo-fade.webp', tag: 'cuts', alt: 'A fade in progress at Jaya One' },
    { src: 'img/pro/pomade.webp', tag: 'cuts', alt: 'Working pomade into a finished cut' },
    { src: 'video/fade.webp', video: 'video/fade.mp4', tag: 'cuts', alt: 'A mid fade, finished' },
    { src: 'img/pro/barber-logo.webp', tag: 'team', alt: 'A BalrCutz barber in front of the neon badge' },
    { src: 'img/shop/jo-shave.webp', tag: 'cuts', alt: 'A shave at Jaya One' },
    { src: 'img/shop/ht-interior.webp', tag: 'clubs', alt: 'The floor at Hartamas', pos: '60% 50%' },
    { src: 'img/pro/barber-closeup.webp', tag: 'team', alt: 'A barber concentrating on a line-up' },
    { src: 'img/shop/jo-interior.webp', tag: 'clubs', alt: 'The floor at Jaya One' },
    { src: 'img/reel/fade-side.webp', tag: 'cuts', alt: 'Lining up a fade with the clipper', pos: '50% 30%' },
    { src: 'img/shop/badge-wall.webp', tag: 'clubs', alt: 'The BalrCutz badge lit up on the wall' },
    { src: 'img/reel/messi.webp', tag: 'clubs', alt: 'A framed Messi shirt on the wall' },
  ],

  /* Real Google reviews, word for word, copied from the two clubs' Google Maps listings on 17 November 2026 (names as shown there).
     "…" marks where a long one is cut. Never write or edit one: to add more, copy them from Google. barber = who the review is about. */
  reviews: [
    { name: 'Islomali Sagdullayev', club: 'jayaone', when: 'November 2026', barber: 'laith', text: 'Had an incredible experience here today. Huge shoutout to Laith—top-tier precision, great conversation, and hands down one of the best cuts I\'ve had in a long time. Will definitely be booking with him again!' },
    { name: 'zariff', club: 'hartamas', when: 'October 2026', barber: 'adam', text: 'Shoutout to Adam. Great first time and well priced as well. Music taste on point.' },
    { name: 'Aaron Justin Gomes', club: 'jayaone', when: 'June 2026', barber: 'micheal', text: 'Hands down one of the best barber experiences I’ve had. Big shout to my barber Michael. Professional and precise. Level of craftsmanship is tip top. Great conversation, attention to detail as well. Definitely will be coming back' },
    { name: 'Muhammad Azri', club: 'hartamas', when: 'May 2026', barber: 'issa', text: 'Great experience at Balr Cutz Hartamas. The ambience is perfect, especially if you’re into sports, really liked the portraits of athletes and celebrities around the shop. My barber, Mr. Issa, was friendly and gave some solid suggestions that suited me really well. …' },
    { name: 'Alven Ivan', club: 'jayaone', when: 'August 2026', barber: 'micheal', text: 'Just got a haircut done by our brother Michael. Nicely done! Got exactly what i wanted. Process was absolutely fantastic, smooth and easy. Came in with an overgrown mullet, got out a better version. Definitely worth a next cut !' },
    { name: 'Zulfadli Muhd', club: 'hartamas', when: 'September 2026', barber: 'crck', text: 'Solid haircut by crack, great energy and conversation. Nice place, highly recommended' },
    { name: 'Abdullah Shah', club: 'hartamas', when: 'May 2026', text: 'I’ve been trying to find a good barber since I came to Malaysia but I couldn’t, until I found balr cutz it’s one of the best barbers I’ve ever experienced, very skilled and professional barbers …' },
    { name: 'FF', club: 'jayaone', when: 'November 2026', barber: 'laith', text: '… For my haircut, I requested a mid fade with the top trimmed into curtain bangs. The barber started by working on the sides before taking me to wash my hair. He then finished off by trimming the top. The result looks fantastic, and I\'m very happy with the overall experience.' },
    { name: 'Mr. Neo', club: 'hartamas', when: 'August 2026', text: 'Great job guys. Please keep up with this good quality and great service. I will be back soon.' },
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
