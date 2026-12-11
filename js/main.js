/* ==========================================================================
   ჰოლივუდის ფორმულა · main.js
   1. Helpers (Georgian numbers, Mtavruli)
   2. The site's own charts, drawn from js/data.js
      (ticket + seats, film strip, top-10 matrix, genre cards, months, world,
       and faint previews inside the empty Flourish screens)
   3. Motion: countdown, smooth scrolling (Lenis), GSAP scroll animations,
      menu, timecode, cursor, projector dust
   Everything in part 2 works without part 3: if the animation libraries
   can't load, or someone asks their system for less motion, the page is
   still complete and readable.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.FILM_DATA;
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const canAnim = hasGsap && !reduce;
  if (canAnim) root.classList.add('anim');

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------------------------------------------------------------
     1. Helpers
     --------------------------------------------------------------- */

  // Georgian number format: 4 720 and 33,8 (narrow space, comma decimal)
  function fmt(v, dec) {
    dec = dec || 0;
    const neg = v < 0;
    const parts = Math.abs(v).toFixed(dec).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (neg ? '−' : '') + parts.join(',');
  }

  // CSS can't capitalise Georgian, so small labels become Mtavruli here
  const toMtav = (s) => s.replace(/[ა-ჺჽ-ჿ]/g, (ch) => ch.toUpperCase());
  function mtavruli(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) w.currentNode.nodeValue = toMtav(w.currentNode.nodeValue);
  }
  $$('.mono, .mono-ka').forEach(mtavruli);

  function svg(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  const TYPE = { s: 'გაგრძელება ან სერია', r: 'რიმეიკი ან რებუტი', n: 'ახალი ისტორია' };
  const TYPE_SHORT = { s: 'გაგრძელება', r: 'რიმეიკი', n: 'ახალი' };

  /* ---------------------------------------------------------------
     2a. Ticket + seats (scene 01)
     --------------------------------------------------------------- */
  const T = D.tickets;                        // [year, tickets(M), price, gross(B)]
  const seatBox = $('.seats');
  const SEATS = 16;                           // 1 seat = 100 million tickets
  const seatSVG = '<svg viewBox="0 0 40 42" aria-hidden="true">' +
    '<rect class="arm" x="1" y="17" width="5" height="19" rx="2.5"/>' +
    '<rect class="arm" x="34" y="17" width="5" height="19" rx="2.5"/>' +
    '<path class="back" d="M8 5 Q20 0 32 5 L31 25 L9 25 Z"/>' +
    '<rect class="cushion" x="6.5" y="25" width="27" height="9" rx="3"/></svg>';
  for (let i = 0; i < SEATS; i++) {
    const s = document.createElement('div');
    s.className = 'seat';
    s.innerHTML = seatSVG;
    seatBox.appendChild(s);
  }
  const seats = $$('.seat', seatBox);
  // people leave in a scattered order, not left-to-right
  const leaveOrder = [13, 2, 9, 6, 15, 0, 11, 4, 8, 14, 3, 10, 1, 7, 12, 5];

  const tf = {
    year: $('[data-t="year"]'), price: $('[data-t="price"]'),
    gross: $('[data-t="gross"]'), tickets: $('[data-t="tickets"]'),
    serial: $('.ticket-serial'), slider: $('.year-slider input'), fill: $('.year-track-fill')
  };
  let currentIdx = -1;
  function setYearIndex(i) {
    i = Math.max(0, Math.min(T.length - 1, i));
    if (i === currentIdx) return;
    currentIdx = i;
    const [year, tickets, price, gross] = T[i];
    tf.year.textContent = year;
    tf.serial.textContent = '№ ' + String(year).padStart(7, '0');
    tf.price.textContent = '$' + fmt(price, 2);
    tf.gross.innerHTML = '$' + fmt(gross, 2) + '<span class="unit"> მლრდ</span>';
    tf.tickets.innerHTML = tickets >= 1000
      ? fmt(tickets / 1000, 2) + '<span class="unit"> მლრდ</span>'
      : fmt(tickets, 0) + '<span class="unit"> მლნ</span>';
    tf.slider.value = year;
    tf.fill.style.width = (i / (T.length - 1) * 100) + '%';
    const full = Math.round(tickets / 100);
    seats.forEach((s) => s.classList.remove('is-empty'));
    leaveOrder.slice(0, SEATS - full).forEach((k) => seats[k].classList.add('is-empty'));
  }
  // the gold bar under the seats follows the scroll continuously (0 → 1), not year by year
  function setTrack(p) {
    tf.fill.style.width = (Math.max(0, Math.min(1, p)) * 100).toFixed(2) + '%';
  }
  tf.slider.addEventListener('input', () => {
    if (autoPlay) autoPlay.kill();
    setYearIndex(T.findIndex((r) => r[0] === +tf.slider.value));
  });
  let autoPlay = null;
  setYearIndex(canAnim ? 0 : T.findIndex((r) => r[0] === 2025));

  /* ---------------------------------------------------------------
     2b. Film strip: number-one film of each year (scene 02)
     --------------------------------------------------------------- */
  const strip = $('.strip');
  const POSTER_BASE = 'https://upload.wikimedia.org/wikipedia/en/';   // posters from each film's Wikipedia article
  D.numberOne.forEach(([year, title, code], i) => {
    const li = document.createElement('li');
    li.className = 'frame is-' + code;
    li.dataset.i = i;
    li.innerHTML =
      '<div class="frame-face">' +
        '<div class="frame-in">' +
          '<div class="frame-poster ph"><img alt="" decoding="async"></div>' +
          '<span class="frame-gross mono">№ ' + String(i + 1).padStart(2, '0') + '/' + D.numberOne.length + '</span>' +
          '<p class="frame-year">' + year + '</p>' +
          '<p class="frame-title"></p>' +
          '<span class="frame-tag mono"></span>' +
        '</div>' +
      '</div>' +
      '<div class="frame-back" aria-hidden="true"></div>';
    $('.frame-title', li).textContent = title;
    $('.frame-tag', li).textContent = toMtav(TYPE_SHORT[code]);
    const poster = D.posters && D.posters[year];
    if (poster) $('.frame-poster img', li).dataset.src = POSTER_BASE + poster;
    else $('.frame-poster', li).remove();
    strip.appendChild(li);
  });
  // load the 50 posters only when the scene comes near
  (function loadPosters() {
    const imgs = $$('.frame-poster img', strip);
    const go = () => imgs.forEach((img) => { if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; } });
    if (!('IntersectionObserver' in window)) { go(); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { go(); io.disconnect(); }
    }, { rootMargin: '1600px 0px' });
    io.observe($('.strip-section'));
  })();

  /* ---------------------------------------------------------------
     2c. Matrix: worldwide top 10 of each year, coloured by type
     --------------------------------------------------------------- */
  const matrix = $('.matrix');
  const tip = $('.tip');
  const head = document.createElement('div');
  head.className = 'm-row m-head';
  head.innerHTML = '<span>' + toMtav('წელი') + '</span>' +
    Array.from({ length: 10 }, (_, k) => '<span>#' + (k + 1) + '</span>').join('') +
    '<span style="text-align:right">' + toMtav('ახალი') + '</span>';
  matrix.appendChild(head);
  Object.keys(D.top10).sort().forEach((year) => {
    const films = D.top10[year];
    const row = document.createElement('div');
    const fresh = films.filter((f) => f[1] === 'n').length;
    row.className = 'm-row' + (fresh === 0 || year === '2000' || year === '2026' ? ' is-hl' : '');
    let html = '<span class="m-year">' + year + (year === '2026' ? '*' : '') + '</span>';
    films.forEach((f, k) => {
      html += '<span class="m-cell c-' + f[1] + '" data-y="' + year + '" data-k="' + k + '"></span>';
    });
    html += '<span class="m-new' + (fresh === 0 ? ' zero' : '') + '">' + fresh + '</span>';
    row.innerHTML = html;
    matrix.appendChild(row);
  });
  function showTip(cell, x, y) {
    const f = D.top10[cell.dataset.y][+cell.dataset.k];
    tip.innerHTML = cell.dataset.y + ' · #' + (+cell.dataset.k + 1) + '<b></b>' + '$' + fmt(f[2]) + ' მლნ · ' + TYPE[f[1]];
    $('b', tip).textContent = f[0];
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(x + 16, window.innerWidth - r.width - 12) + 'px';
    tip.style.top = Math.max(12, y - r.height - 14) + 'px';
    tip.classList.add('is-on');
  }
  matrix.addEventListener('mousemove', (e) => {
    const c = e.target.closest('.m-cell');
    if (c) showTip(c, e.clientX, e.clientY); else tip.classList.remove('is-on');
  });
  matrix.addEventListener('mouseleave', () => tip.classList.remove('is-on'));
  matrix.addEventListener('click', (e) => {          // touch screens: tap a frame
    const c = e.target.closest('.m-cell');
    if (c) { const r = c.getBoundingClientRect(); showTip(c, r.left, r.top); }
  });

  /* ---------------------------------------------------------------
     2d. Genre cards with sparklines (scene 03)
     --------------------------------------------------------------- */
  const G = D.genre.filter((r) => r[0] <= 2025);      // [year, action, adventure, horror, comedy, drama, musical, other]
  const genreDefs = [
    { name: 'კომედია', pick: (r) => r[4], up: false },
    { name: 'დრამა', pick: (r) => r[5], up: false },
    { name: 'მძაფრსიუჟეტიანი და სათავგადასავლო', pick: (r) => r[1] + r[2], up: true },
    { name: 'საშინელება და თრილერი', pick: (r) => r[3], up: true }
  ];
  const genreBox = $('.genres');
  genreDefs.forEach((g) => {
    const vals = G.map(g.pick);
    const col = document.createElement('div');
    col.className = 'col-6 col-lg-3';
    col.innerHTML = '<div class="genre ' + (g.up ? 'up' : 'down') + '"><h3></h3></div>';
    const card = $('.genre', col);
    $('h3', card).textContent = g.name;
    const W = 200, H = 70, MAX = 75;
    const s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, card);
    const pts = vals.map((v, i) => [i / (vals.length - 1) * W, H - v / MAX * H]);
    const line = 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
    const color = g.up ? 'var(--gold)' : 'rgba(237,230,216,.55)';
    svg('path', { d: line + 'L' + W + ',' + H + 'L0,' + H + 'Z', class: 'spark-area', fill: color }, s);
    svg('path', { d: line, class: 'spark', stroke: color, 'vector-effect': 'non-scaling-stroke' }, s);
    const last = pts[pts.length - 1];
    svg('circle', { cx: last[0], cy: last[1], r: 3.5, fill: color, class: 'spark-dot' }, s);
    const nums = document.createElement('div');
    nums.className = 'genre-nums';
    nums.innerHTML = '<span class="num from">' + fmt(vals[0], 1) + '%</span><span class="arrow">→</span><span class="num to">' + fmt(vals[vals.length - 1], 1) + '%</span>';
    card.appendChild(nums);
    const yrs = document.createElement('div');
    yrs.className = 'genre-years';
    yrs.innerHTML = '<span>' + G[0][0] + '</span><span>' + G[G.length - 1][0] + '</span>';
    card.appendChild(yrs);
    genreBox.appendChild(col);
  });

  /* ---------------------------------------------------------------
     2e. Average month (scene 04)
     --------------------------------------------------------------- */
  const MONTHS = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
  const monthBox = $('.months');
  const maxShare = Math.max.apply(null, D.monthShare);
  const minShare = Math.min.apply(null, D.monthShare);
  D.monthShare.forEach((v, i) => {
    const m = document.createElement('div');
    m.className = 'mo' + (v === maxShare ? ' is-top' : '') + (v === minShare ? ' is-low' : '');
    m.innerHTML = '<span class="mo-val">' + fmt(v, 1) + '%</span><span class="mo-bar" style="height:' + (v / maxShare * 78) + '%"></span><span class="mo-name">' + toMtav(MONTHS[i]) + '</span>';
    monthBox.appendChild(m);
  });

  /* ---------------------------------------------------------------
     2f. World share (scene 05)
     --------------------------------------------------------------- */
  (function buildWorld() {
    const box = $('.world');
    const W = 720, H = 400, L = 44, R = 20, TOP = 30, B = 40;
    const s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' }, box);
    svg('title', {}, s).textContent = 'აშშ-ს და კანადის გარეთ მიღებული შემოსავლის წილი, 2000–2026';
    const defs = svg('defs', {}, s);
    const gr = svg('linearGradient', { id: 'wGrad', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    svg('stop', { offset: '0%', 'stop-color': '#D4A84B', 'stop-opacity': .45 }, gr);
    svg('stop', { offset: '100%', 'stop-color': '#D4A84B', 'stop-opacity': 0 }, gr);
    const years = D.world.map((r) => r[0]);
    const x = (y) => L + (y - years[0]) / (years[years.length - 1] - years[0]) * (W - L - R);
    const y = (v) => TOP + (100 - v) / 100 * (H - TOP - B);
    [0, 25, 50, 75, 100].forEach((v) => {
      svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v === 50 ? 'w-half' : 'w-grid' }, s);
      svg('text', { x: L - 10, y: y(v) + 4, 'text-anchor': 'end' }, s).textContent = v + '%';
    });
    [2000, 2005, 2010, 2015, 2020, 2025].forEach((yr) => {
      svg('text', { x: x(yr), y: H - 12, 'text-anchor': 'middle' }, s).textContent = yr;
    });
    const pts = D.world.map((r) => [x(r[0]), y(r[2])]);
    const d = 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
    svg('path', { d: d + 'L' + pts[pts.length - 1][0] + ',' + y(0) + 'L' + pts[0][0] + ',' + y(0) + 'Z', class: 'w-area' }, s);
    svg('path', { d: d, class: 'w-line' }, s);
    // labels sit below the line (inside the gold area) except the pandemic peak, which sits above
    const notes = [
      { yr: 2000, label: '2000', anchor: 'start', dx: -4, above: false },
      { yr: 2020, label: 'პანდემია', anchor: 'middle', dx: 0, above: true },
      { yr: 2025, label: '2025', anchor: 'end', dx: 6, above: false }
    ];
    notes.forEach((n) => {
      const r = D.world.find((w) => w[0] === n.yr);
      const px = x(n.yr), py = y(r[2]);
      const bigY = n.above ? py - 36 : py + 40, noteY = n.above ? py - 18 : py + 58;
      svg('circle', { cx: px, cy: py, r: 6, class: 'w-dot' }, s);
      svg('text', { x: px + n.dx, y: bigY, 'text-anchor': n.anchor, class: 'w-big' }, s).textContent = fmt(r[2], 1) + '%';
      svg('text', { x: px + n.dx, y: noteY, 'text-anchor': n.anchor, class: 'w-note' }, s).textContent = n.label;
    });
    svg('text', { x: L, y: 12 }, s).textContent = toMtav('შემოსავლის წილი აშშ-სა და კანადის გარეთ');
  })();

  /* ---------------------------------------------------------------
     2g. Faint previews in the Flourish screens (real data).
     They disappear as soon as the slot is replaced by a Flourish embed.
     --------------------------------------------------------------- */
  const previews = {
    tickets(s) {
      const W = 640, H = 300, n = T.length, bw = W / n;
      T.forEach((r, i) => {
        const h = r[1] / 1600 * (H - 20);
        svg('rect', { x: i * bw + 2, y: H - h, width: bw - 4, height: h, rx: 2, fill: r[0] === 2002 ? '#F1D58E' : '#D4A84B' }, s);
      });
      return [W, H];
    },
    franchises(s) {
      const W = 640, H = 300, F = D.franchises.slice(0, 10), bh = H / F.length;
      F.forEach((f, i) => {
        svg('rect', { x: 190, y: i * bh + 5, width: f[1] / F[0][1] * (W - 200), height: bh - 10, rx: 2, fill: i === 0 ? '#F1D58E' : '#D4A84B' }, s);
        const t = svg('text', { x: 180, y: i * bh + bh / 2 + 4, 'text-anchor': 'end', fill: '#EDE6D8', 'font-size': 12, 'font-family': 'JetBrains Mono, monospace' }, s);
        t.textContent = f[0].length > 24 ? f[0].slice(0, 23) + '…' : f[0];
      });
      return [W, H];
    },
    genre(s) {
      const W = 640, H = 300, rows = D.genre, n = rows.length;
      const groups = [(r) => r[1], (r) => r[2], (r) => r[3], (r) => r[4], (r) => r[5], (r) => r[6] + r[7]];
      const colors = ['#D4A84B', '#F1D58E', '#8E6B2A', '#EDE6D8', '#8C857B', '#4A3A20'];
      const base = new Array(n).fill(0);
      groups.forEach((g, gi) => {
        const top = rows.map((r, i) => base[i] + g(r));
        const px = (i) => i / (n - 1) * W, py = (v) => H - v / 100 * H;
        let d = 'M' + rows.map((r, i) => px(i) + ',' + py(top[i])).join('L');
        for (let i = n - 1; i >= 0; i--) d += 'L' + px(i) + ',' + py(base[i]);
        svg('path', { d: d + 'Z', fill: colors[gi], 'fill-opacity': gi === 3 ? .5 : .85 }, s);
        top.forEach((v, i) => { base[i] = v; });
      });
      return [W, H];
    },
    heatmap(s) {
      const years = Object.keys(D.monthly).sort(), W = 640, H = 300;
      const cw = W / years.length, ch = H / 12;
      let max = 0;
      years.forEach((y) => D.monthly[y].forEach((v) => { if (v > max) max = v; }));
      years.forEach((y, xi) => D.monthly[y].forEach((v, m) => {
        if (v === null) return;
        svg('rect', { x: xi * cw + 1, y: m * ch + 1, width: cw - 2, height: ch - 2, rx: 2, fill: '#D4A84B', 'fill-opacity': (0.06 + 0.94 * Math.pow(v / max, 1.3)).toFixed(3) }, s);
      }));
      return [W, H];
    }
  };
  $$('.flourish-slot[data-preview]').forEach((slot) => {
    const s = svg('svg', { class: 'slot-preview', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const [W, H] = previews[slot.dataset.preview](s);
    s.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    slot.insertBefore(s, slot.firstChild);
  });

  /* ---------------------------------------------------------------
     2h. Counters (final values are already in the HTML)
     --------------------------------------------------------------- */
  function counterHTML(el, v) {
    const dec = +(el.dataset.decimals || 0);
    const suf = el.dataset.suffix || '';
    // units like "მლრდ" are set smaller than the digits; "%" stays full size
    const unit = suf && /[ა-ჿ]/.test(suf) ? '<span class="unit">' + suf + '</span>' : suf;
    return (el.dataset.prefix || '') + fmt(v, dec) + unit;
  }

  /* ---------------------------------------------------------------
     Menu (works with or without GSAP)
     --------------------------------------------------------------- */
  const menu = $('#menu');
  const menuBtn = $('.nav-menu');
  const menuImg = $('.menu-preview img');
  const IMG = {
    crowd: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Warnors_Theatre_-_A_good_crowd_to_see_a_classic_movie_with_pipe_organ_concert_starts_filling_seats_-_2014-10-16.jpg/1280px-Warnors_Theatre_-_A_good_crowd_to_see_a_classic_movie_with_pipe_organ_concert_starts_filling_seats_-_2014-10-16.jpg',
    seats: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Seats_%2848343817446%29.jpg/1280px-Seats_%2848343817446%29.jpg',
    hollywood: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Hollywood_Sign_%28Zuschnitt%29.jpg/1280px-Hollywood_Sign_%28Zuschnitt%29.jpg',
    wilder: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Billy_Wilder_films_at_New_Beverly_Cinema.jpg/1280px-Billy_Wilder_films_at_New_Beverly_Cinema.jpg',
    grauman: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Grauman's_Chinese_Theatre,_Hollywood_1964.jpg/1280px-Grauman's_Chinese_Theatre,_Hollywood_1964.jpg",
    rustaveli: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/%E1%83%99%E1%83%98%E1%83%9C%E1%83%9D%E1%83%97%E1%83%94%E1%83%90%E1%83%A2%E1%83%A0%E1%83%98_%22%E1%83%A0%E1%83%A3%E1%83%A1%E1%83%97%E1%83%90%E1%83%95%E1%83%94%E1%83%9A%E1%83%98%22-Cinema_%22Rustaveli%22_05.jpg/1280px-%E1%83%99%E1%83%98%E1%83%9C%E1%83%9D%E1%83%97%E1%83%94%E1%83%90%E1%83%A2%E1%83%A0%E1%83%98_%22%E1%83%A0%E1%83%A3%E1%83%A1%E1%83%97%E1%83%90%E1%83%95%E1%83%94%E1%83%9A%E1%83%98%22-Cinema_%22Rustaveli%22_05.jpg',
    embassy: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/The_Embassy_Cinema_-_Auditorium_-_1934.tif/lossy-page1-1280px-The_Embassy_Cinema_-_Auditorium_-_1934.tif.jpg',
    camera: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/Stanley_Kubrick_LACMA_exhibit_-_%22A%22_Camera.jpg/1280px-Stanley_Kubrick_LACMA_exhibit_-_%22A%22_Camera.jpg'
  };
  let menuOpen = false;
  let lenis = null;

  function openMenu() {
    menuOpen = true;
    menu.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    $('.nav').classList.remove('is-hidden');
    if (lenis) lenis.stop();
    if (canAnim) {
      gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .9, ease: 'expo.inOut' });
      gsap.fromTo('.menu-list li', { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .045, delay: .35 });
      gsap.fromTo('.menu-preview', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'expo.inOut', delay: .3 });
    }
    setTimeout(() => $('.menu-list a').focus({ preventScroll: true }), 50);
  }
  function closeMenu(then) {
    menuOpen = false;
    menuBtn.setAttribute('aria-expanded', 'false');
    const done = () => { menu.hidden = true; if (lenis) lenis.start(); if (then) then(); };
    if (canAnim) gsap.to(menu, { clipPath: 'inset(100% 0 0 0)', duration: .7, ease: 'expo.inOut', onComplete: done });
    else done();
  }
  menuBtn.addEventListener('click', () => (menuOpen ? closeMenu(() => menuBtn.focus()) : openMenu()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) closeMenu(() => menuBtn.focus()); });
  $$('.menu-list a').forEach((a) => {
    const show = () => { const src = IMG[a.dataset.img]; if (src && menuImg.getAttribute('src') !== src) menuImg.src = src; };
    a.addEventListener('mouseenter', show);
    a.addEventListener('focus', show);
  });

  /* ---------------------------------------------------------------
     In-page links: glide with Lenis (or the browser's smooth scroll)
     --------------------------------------------------------------- */
  const expo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
  function goTo(hash) {
    const target = hash === '#top' ? 0 : document.querySelector(hash);
    if (target === null) return;
    if (lenis) {
      lenis.scrollTo(target, { duration: 1.8, easing: expo, onComplete: () => {
        if (hash === '#top') { if (window.__heroIntro) window.__heroIntro.restart(); return; }
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      } });
    } else if (hash === '#top') {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    } else {
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const hash = a.getAttribute('href');
      if (hash.length < 2) return;
      e.preventDefault();
      if (menuOpen) closeMenu(() => goTo(hash)); else goTo(hash);
      if (history.replaceState) history.replaceState(null, '', hash === '#top' ? location.pathname + location.search : hash);
    });
  });

  /* ---------------------------------------------------------------
     Film card: click a film in the spiral (or the plain strip) and its
     poster opens large, with a short card of facts below it.
     ← → or the buttons step through the years; Esc / × / backdrop close it.
     --------------------------------------------------------------- */
  const fm = $('#film-modal');
  const fmCard = $('.fm-card', fm);
  const fmPoster = $('.fm-poster', fm);
  const fmBlur = $('.fm-blur', fm);
  const fmBar = $('.fm-bar i', fm);
  const fmIn = $$('.fm-in', fm);
  const fmSet = (sel, text) => { $(sel, fm).textContent = text; };
  const FILMS = D.films || {};
  const GROSS = D.numberOne.map(([y]) => (FILMS[y] ? FILMS[y][4] : 0));
  const MAX_GROSS = Math.max(...GROSS);
  const NFILMS = D.numberOne.length;
  const spaced = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');     // 4539 → 4 539
  let fmIdx = -1, fmBack = null, fmTl = null;

  function fillFilm(i) {
    const [year, title, code] = D.numberOne[i];
    const f = FILMS[year] || [title, '—', '—', '—', 0, 0, '', ''];
    fmIdx = i;
    const src = D.posters && D.posters[year] ? POSTER_BASE + D.posters[year] : '';
    fmPoster.src = src;
    fmBlur.src = src;
    fmPoster.alt = f[0] + ' — პოსტერი';
    fmSet('.fm-year', year);
    fmSet('.fm-title', f[0]);
    fmSet('.fm-orig', title);
    const type = $('.fm-type', fm);
    type.textContent = toMtav(TYPE[code]);
    type.className = 'fm-type mono-ka is-' + code;
    fmSet('.fm-genre', toMtav(f[6]));
    $('.fm-genre', fm).hidden = !f[6];
    fmSet('.fm-plot', f[7]);
    fmSet('.fm-gross', '$' + spaced(Math.round(f[4] / 1e6)) + ' მლნ');
    fmSet('.fm-rank', '#' + (GROSS.filter((g) => g > f[4]).length + 1) + ' / ' + NFILMS);
    fmBar.style.width = (f[4] / MAX_GROSS * 100).toFixed(1) + '%';
    fmSet('.fm-dir', f[1]);
    fmSet('.fm-date', f[2]);
    fmSet('.fm-studio', f[3]);
    fmSet('.fm-th', spaced(f[5]));
    fmSet('.fm-count', String(i + 1).padStart(2, '0') + ' / ' + NFILMS);
    const [prevB, nextB] = $$('.fm-step', fm);
    prevB.disabled = i === 0;
    nextB.disabled = i === NFILMS - 1;
    fmSet('.fm-prev-y', i > 0 ? D.numberOne[i - 1][0] : '');
    fmSet('.fm-next-y', i < NFILMS - 1 ? D.numberOne[i + 1][0] : '');
    prevB.setAttribute('aria-label', i > 0 ? 'წინა ფილმი, ' + D.numberOne[i - 1][0] : 'წინა ფილმი');
    nextB.setAttribute('aria-label', i < NFILMS - 1 ? 'შემდეგი ფილმი, ' + D.numberOne[i + 1][0] : 'შემდეგი ფილმი');
  }

  function openFilm(i, fromEl) {
    if (menuOpen) return;
    const reopening = !fm.hidden;
    fillFilm(i);
    if (reopening) return;
    fmBack = document.activeElement;
    fm.hidden = false;
    root.classList.add('fm-open');
    if (lenis) lenis.stop(); else root.style.overflow = 'hidden';
    fmCard.focus({ preventScroll: true });
    $('.fm-body', fm).scrollTop = 0;
    if (!canAnim) return;
    if (fmTl) fmTl.kill();
    gsap.set([fmCard, fmPoster, fmBlur, fmBar, ...fmIn], { clearProps: 'transform,opacity' });
    fmTl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      .fromTo('.fm-backdrop', { opacity: 0 }, { opacity: 1, duration: .7, ease: 'power2.out' }, 0)
      .fromTo('.fm-sheet', { opacity: 0, y: 40, scale: .95 }, { opacity: 1, y: 0, scale: 1, duration: 1.1 }, .08)
      .fromTo('.fm-close, .fm-badge', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: .9 }, .5)
      .fromTo(fmBlur, { opacity: 0, scale: 1.25 }, { opacity: .8, scale: 1, duration: 1.6 }, .15)
      .fromTo(fmIn, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 1, stagger: .055 }, .4)
      .fromTo(fmBar, { scaleX: 0 }, { scaleX: 1, duration: 1.5, ease: 'expo.inOut' }, .6);
    // the poster flies out of the clicked frame into the card
    const a = fromEl ? fromEl.getBoundingClientRect() : null;
    const b = fmPoster.getBoundingClientRect();
    if (a && a.width > 0 && b.width > 0) {
      fmTl.fromTo(fmPoster,
        { x: a.left - b.left, y: a.top - b.top, scaleX: a.width / b.width, scaleY: a.height / b.height, transformOrigin: '0 0' },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 1.15, ease: 'expo.inOut' }, 0);
    } else {
      fmTl.fromTo(fmPoster, { opacity: 0, y: 40, scale: .9 }, { opacity: 1, y: 0, scale: 1, duration: 1.1 }, .15);
    }
  }

  function closeFilm() {
    if (fm.hidden) return;
    const done = () => {
      fm.hidden = true;
      root.classList.remove('fm-open');
      if (lenis) lenis.start(); else root.style.overflow = '';
      if (fmBack && fmBack.focus) fmBack.focus({ preventScroll: true });
    };
    if (!canAnim) { done(); return; }
    if (fmTl) fmTl.kill();
    fmTl = gsap.timeline({ onComplete: done })
      .to(fmCard, { opacity: 0, y: 30, scale: .96, duration: .45, ease: 'power3.in' }, 0)
      .to('.fm-backdrop', { opacity: 0, duration: .55, ease: 'power2.inOut' }, .1);
  }

  function stepFilm(dir) {
    const j = fmIdx + dir;
    if (fm.hidden || j < 0 || j >= NFILMS) return;
    if (!canAnim) { fillFilm(j); return; }
    if (fmTl) fmTl.progress(1).kill();
    const parts = [fmPoster, ...fmIn];
    fmTl = gsap.timeline()
      .to(parts, { opacity: 0, x: -28 * dir, duration: .22, ease: 'power2.in', stagger: .012 })
      .to(fmBlur, { opacity: 0, duration: .22 }, 0)
      .add(() => { fillFilm(j); $('.fm-body', fm).scrollTop = 0; })
      .fromTo(parts, { opacity: 0, x: 28 * dir }, { opacity: 1, x: 0, duration: .7, ease: 'expo.out', stagger: .03 })
      .to(fmBlur, { opacity: .8, duration: .8 }, '<')
      .fromTo(fmBar, { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'expo.inOut' }, '<.1');
  }

  strip.addEventListener('click', (e) => {
    const fr = e.target.closest('.frame');
    if (fr) openFilm(+fr.dataset.i, $('.frame-in', fr));
  });
  // keyboard: Enter / Space on the spiral opens the film in front
  $('.strip-viewport').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const fr = $('.frame.is-front', strip) || $('.frame', strip);
    openFilm(+fr.dataset.i, $('.frame-in', fr));
  });
  $$('[data-fm-close]', fm).forEach((el) => el.addEventListener('click', closeFilm));
  $$('[data-fm-step]', fm).forEach((el) => el.addEventListener('click', () => stepFilm(+el.dataset.fmStep)));
  document.addEventListener('keydown', (e) => {
    if (fm.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeFilm(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepFilm(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepFilm(1); }
    else if (e.key === 'Tab') {                                   // keep the keyboard inside the card
      const items = $$('button:not(:disabled)', fmCard);
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === fmCard)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ===============================================================
     3. MOTION. Stops here when GSAP is missing or motion is reduced.
     =============================================================== */
  if (!canAnim) {
    root.classList.remove('show-leader');
    matrix.classList.add('is-live');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);
  gsap.defaults({ ease: 'expo.out', duration: 1.2 });

  /* ---------- Smooth scrolling (Lenis, as on alienlab.ge) ---------- */
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, anchors: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Nav: timecode, current scene, hide on the way down ---------- */
  const nav = $('#nav');
  const navTime = $('.nav-time');
  const navScene = $('.nav-scene');
  const RUNTIME = 112 * 60;                       // the "film" lasts 1:52:00
  const pad = (n) => String(n).padStart(2, '0');
  function onScroll() {
    const yNow = lenis ? lenis.scroll : window.scrollY;
    const max = lenis ? lenis.limit : (document.documentElement.scrollHeight - window.innerHeight);
    const t = Math.max(0, Math.min(1, yNow / max)) * RUNTIME;
    navTime.textContent = pad(Math.floor(t / 3600)) + ':' + pad(Math.floor(t % 3600 / 60)) + ':' + pad(Math.floor(t % 60)) + ':' + pad(Math.floor(t * 24 % 24));
    const dir = lenis ? lenis.direction : 0;
    nav.classList.toggle('is-hidden', dir === 1 && yNow > window.innerHeight * .9 && !menuOpen);
  }
  if (lenis) lenis.on('scroll', onScroll); else window.addEventListener('scroll', onScroll, { passive: true });
  const SCENE_NAME = { '00': 'პროლოგი', '06': 'ეპილოგი', '07': 'წყაროები' };
  $$('[data-scene]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => {
        if (!self.isActive) return;
        const k = sec.dataset.scene;
        navScene.textContent = toMtav(SCENE_NAME[k] || ('სცენა ' + k));
      }
    });
  });

  /* ---------- Hero intro (after the countdown) ---------- */
  const heroIntro = gsap.timeline({ paused: true })
    .fromTo('.hero-img', { scale: 1.18 }, { scale: 1, duration: 3.2, ease: 'power2.out' }, 0)
    .fromTo('.bar-top', { yPercent: -100 }, { yPercent: 0, duration: 1.4 }, 0)
    .fromTo('.bar-bottom', { yPercent: 100 }, { yPercent: 0, duration: 1.4 }, 0)
    .to('.hero-word', { y: 0, duration: 1.6, stagger: .14 }, .25)
    .fromTo('[data-hero]', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 1.4, stagger: .1 }, .75);
  window.__heroIntro = heroIntro;

  /* ---------- Countdown leader 3-2-1 ---------- */
  const leader = $('.leader');
  function startShow() { heroIntro.play(0); }
  if (root.classList.contains('show-leader')) {
    try { sessionStorage.setItem('leaderSeen', '1'); } catch (e) { /* private mode */ }
    if (lenis) lenis.stop();
    const num = $('.leader-num');
    const out = gsap.timeline({ paused: true, onComplete: () => { root.classList.remove('show-leader'); if (lenis) lenis.start(); } })
      .to('.leader-frame, .leader-note, .leader-skip', { opacity: 0, scale: .92, duration: .35, ease: 'power2.in' })
      .to(leader, { clipPath: 'inset(50% 0 50% 0)', duration: .75, ease: 'expo.inOut' }, '-=.05')
      .add(startShow, '-=.35');
    let n = 3, finished = false;
    const finish = () => { if (finished) return; finished = true; clearInterval(timer); out.play(); };
    const timer = setInterval(() => { n -= 1; if (n === 0) finish(); else num.textContent = n; }, 620);
    leader.addEventListener('click', finish);
    $('.leader-skip').addEventListener('click', (e) => { e.stopPropagation(); finish(); });
  } else {
    startShow();
  }

  /* ---------- Hero leaves: content drifts up, letterbox closes to black ---------- */
  gsap.to('.hero-content', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-media', { scale: 1.12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.bar-top', { height: '52vh', ease: 'none', scrollTrigger: { trigger: '.hero', start: '35% top', end: 'bottom top', scrub: true } });
  gsap.to('.bar-bottom', { height: '52vh', ease: 'none', scrollTrigger: { trigger: '.hero', start: '35% top', end: 'bottom top', scrub: true } });

  /* ---------- Projector dust in the hero beam ---------- */
  (function dust() {
    const c = $('.hero-dust');
    const ctx = c.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, running = false;
    const P = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: .4 + Math.random() * 1.5, a: Math.random(), s: .2 + Math.random() * .8, p: Math.random() * 6.28 }));
    function size() { w = c.offsetWidth; h = c.offsetHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function beamStrength(px, py) {
      // the beam comes from the top-right corner and points down-left
      const dx = px - w * .96, dy = py;
      const ang = Math.atan2(dy, dx) * 180 / Math.PI;      // ~ 110..150 degrees inside the beam
      const d = Math.abs(ang - 128);
      return Math.max(0, 1 - d / 16);
    }
    function frame(t) {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      P.forEach((p) => {
        p.y -= p.s * .00025; p.x += Math.sin(t / 2400 + p.p) * .00012;
        if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        const px = p.x * w, py = p.y * h;
        const b = beamStrength(px, py);
        if (b <= 0) return;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, 6.283);
        ctx.fillStyle = 'rgba(241,213,142,' + (b * (.35 + .5 * Math.abs(Math.sin(t / 900 + p.p)))).toFixed(3) + ')';
        ctx.fill();
      });
      requestAnimationFrame(frame);
    }
    size();
    window.addEventListener('resize', size);
    ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top',
      onToggle: (self) => { running = self.isActive; if (running) requestAnimationFrame(frame); } });
  })();

  /* ---------- Headings: lines rise out of a mask ---------- */
  function splitReveal() {
    $$('[data-split]').forEach((el) => {
      if (!window.SplitText) { gsap.set(el, { visibility: 'visible' }); return; }
      SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit(self) {
          gsap.set(el, { visibility: 'visible' });
          // lines start below their (taller) mask, so nothing peeks out before the reveal
          return gsap.from(self.lines, { yPercent: 160, duration: 1.5, stagger: .12, scrollTrigger: { trigger: el, start: 'top 86%', once: true } });
        }
      });
    });
    // prologue: words light up while you scroll through it
    $$('[data-words]').forEach((el) => {
      if (!window.SplitText) return;
      const sp = SplitText.create(el, { type: 'words' });
      gsap.fromTo(sp.words, { opacity: .13 }, { opacity: 1, ease: 'none', stagger: .1,
        scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 50%', scrub: true } });
    });
  }

  /* ---------- Fades, staggers, counters ---------- */
  $$('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 1.4, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
  $$('[data-stagger]').forEach((box) => {
    gsap.fromTo(box.children, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.3, stagger: .1, scrollTrigger: { trigger: box, start: 'top 85%', once: true } });
  });
  $$('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count);
    const o = { v: 0 };
    el.innerHTML = counterHTML(el, 0);
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 2.2, ease: 'power3.out', onUpdate: () => { el.innerHTML = counterHTML(el, o.v); } }) });
  });

  /* ---------- Photos: parallax bands, wipe-in cards ---------- */
  $$('.band').forEach((band) => {
    gsap.fromTo($('.band-img', band), { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: band, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  $$('.card-photo').forEach((card) => {
    const st = { trigger: card, start: 'top 85%', once: true };
    gsap.to(card, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: st });
    gsap.fromTo($('img', card), { scale: 1.35 }, { scale: 1, duration: 2.2, ease: 'expo.out', scrollTrigger: st });
  });
  gsap.fromTo('.epilogue-bg img', { yPercent: -8, scale: 1.1 }, { yPercent: 8, scale: 1, ease: 'none', scrollTrigger: { trigger: '.epilogue', start: 'top bottom', end: 'bottom top', scrub: true } });

  /* ---------- Charts come alive ---------- */
  gsap.fromTo('.m-cell', { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: .6, ease: 'back.out(2.2)', stagger: { each: .0045 },
    clearProps: 'transform,opacity', onComplete: () => matrix.classList.add('is-live'),
    scrollTrigger: { trigger: '.matrix', start: 'top 82%', once: true } });
  gsap.from('.mo-bar', { scaleY: 0, duration: 1.5, stagger: .06, scrollTrigger: { trigger: '.months', start: 'top 85%', once: true } });
  gsap.from('.mo-val', { opacity: 0, y: 10, duration: 1, stagger: .06, delay: .5, scrollTrigger: { trigger: '.months', start: 'top 85%', once: true } });
  function draw(path, trigger, dur) {
    const len = path.getTotalLength();
    gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: dur || 2.2, ease: 'power2.inOut', scrollTrigger: { trigger: trigger, start: 'top 82%', once: true } });
  }
  $$('.genre').forEach((g) => { draw($('.spark', g), g, 2); gsap.from($('.spark-area', g), { opacity: 0, duration: 2, delay: .6, scrollTrigger: { trigger: g, start: 'top 82%', once: true } }); });
  draw($('.w-line'), '.world', 2.6);
  gsap.from('.w-area', { opacity: 0, duration: 2, delay: .8, scrollTrigger: { trigger: '.world', start: 'top 82%', once: true } });
  gsap.from('.world .w-dot, .world .w-big, .world .w-note', { opacity: 0, scale: .6, transformOrigin: 'center', duration: .9, stagger: .12, delay: 1.6, scrollTrigger: { trigger: '.world', start: 'top 82%', once: true } });
  gsap.from('.split-us', { width: '100%', duration: 2.4, ease: 'expo.inOut', scrollTrigger: { trigger: '.nezha', start: 'top 80%', once: true } });
  $$('.slot-preview').forEach((p) => gsap.from(p.children, { opacity: 0, duration: .8, stagger: { each: .006 }, scrollTrigger: { trigger: p, start: 'top 85%', once: true } }));

  /* ---------- Scene 02: the film strip wound into a spiral ----------
     The 50 frames sit on a helix (a spiral staircase of film) that turns as you
     scroll, so each year's #1 film comes round to the front in turn.
       k     frames in one full turn       gap   space between turns (px)
       tilt  camera angle (deg, minus = looking down a little)
       px    scrolling distance per film (px)                                  */
  function filmSpiral(cfg) {
    const frames = $$('.frame', strip);
    const faces = frames.map((f) => $('.frame-face', f));
    const backs = frames.map((f) => $('.frame-back', f));
    const N = frames.length;
    const rail = $('.spiral-rail i'), now = $('.spiral-now');
    const st = { p: 0, spread: 1 };                 // p = which film is in front (0…49); spread = 1 before the intro
    const hidden = new Array(N).fill(false);
    const isFar = new Array(N).fill(false);
    const rad = Math.PI / 180;
    let g = null, front = -1, introDone = false;

    root.classList.add('spiral');
    function measure() {
      const w = frames[0].offsetWidth, h = frames[0].offsetHeight;
      const R = (w / 2) / Math.sin(Math.PI / cfg.k);       // radius at which neighbouring frames just touch
      const pitch = (h + cfg.gap) / cfg.k;                  // how far each frame sits below the one before
      g = { R, pitch, step: 360 / cfg.k, alpha: Math.atan2(pitch, w) / rad };
      strip.style.transform = 'translate3d(0,' + (g.R * Math.sin(cfg.tilt * rad)).toFixed(1) + 'px,' + (-g.R).toFixed(1) + 'px) rotateX(' + cfg.tilt + 'deg)';
    }
    function render() {
      if (!g) return;
      const s = st.spread;
      const r = g.R * (1 + s * 1.2), pitch = g.pitch * (1 + s * 5), spin = -s * 150;
      const reach = cfg.k * 1.3;
      for (let i = 0; i < N; i++) {
        const d = i - st.p;
        if (Math.abs(d) > reach) {
          if (!hidden[i]) { frames[i].style.visibility = 'hidden'; hidden[i] = true; }
          continue;
        }
        if (hidden[i]) { frames[i].style.visibility = ''; hidden[i] = false; }
        const ang = d * g.step + spin;
        frames[i].style.transform = 'translateY(' + (d * pitch).toFixed(1) + 'px) rotateY(' + ang.toFixed(2) + 'deg) translateZ(' + r.toFixed(1) + 'px) rotateZ(' + g.alpha.toFixed(2) + 'deg)';
        const facing = Math.cos(ang * rad);                 // 1 = facing us, below 0 = turned away
        const near = 1 - Math.abs(d) / reach;
        const fade = (1 - s) * near;
        faces[i].style.opacity = ((.22 + .78 * Math.max(0, facing) ** 1.5) * fade).toFixed(3);
        backs[i].style.opacity = (.75 * fade).toFixed(3);
        const far = facing < .15 || fade < .3;            // turned away or faded out: not clickable
        if (far !== isFar[i]) { frames[i].classList.toggle('is-far', far); isFar[i] = far; }
      }
      const f = Math.round(st.p);
      if (f !== front) {
        if (front >= 0) frames[front].classList.remove('is-front');
        frames[f].classList.add('is-front');
        front = f;
        now.textContent = D.numberOne[f][0];
      }
      const pct = (st.p / (N - 1) * 100).toFixed(2) + '%';
      rail.style.width = pct;
      now.style.left = pct;
    }
    function intro() {
      if (introDone) return;
      introDone = true;
      gsap.to(st, { spread: 0, duration: 2.8, ease: 'expo.out', onUpdate: render });
    }
    measure();
    render();
    ScrollTrigger.create({ trigger: '.strip-section', start: 'top 70%', onEnter: intro, onEnterBack: intro });
    gsap.to(st, {
      p: N - 1, ease: 'none', onUpdate: render,
      scrollTrigger: { trigger: '.strip-section', start: 'top top', end: '+=' + (N - 1) * cfg.px, pin: true, scrub: 1.1,
        onEnter: intro, onEnterBack: intro, onLeave: intro, onRefresh: () => { measure(); render(); } }
    });
    return () => {
      g = null;
      root.classList.remove('spiral');
      strip.style.transform = '';
      frames.forEach((fr, i) => { fr.style.transform = ''; fr.style.visibility = ''; fr.classList.remove('is-front', 'is-far'); faces[i].style.opacity = ''; backs[i].style.opacity = ''; });
    };
  }

  /* ---------- Pinned scenes (wide screens) / gentler versions (phones) ---------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 992px)', () => {
    root.classList.add('wide-pin');
    // Scene 01: hold the ticket on screen; scrolling runs the years 1995 → 2026
    ScrollTrigger.create({
      trigger: '.ticket-stage', start: 'top top', end: '+=190%', pin: true, scrub: true,
      onUpdate: (self) => { setYearIndex(Math.round(self.progress * (T.length - 1))); setTrack(self.progress); }
    });
    const undoSpiral = filmSpiral({ k: 16, gap: 34, tilt: -7, px: 72 });
    return () => { root.classList.remove('wide-pin'); undoSpiral(); };
  });
  mm.add('(max-width: 991.98px)', () => {
    const undoSpiral = filmSpiral({ k: 12, gap: 26, tilt: -6, px: 54 });
    // phones/tablets: the years play once by themselves; the slider stays usable
    const state = { i: 0 };
    ScrollTrigger.create({ trigger: '.ticket', start: 'top 75%', once: true, onEnter: () => {
      autoPlay = gsap.to(state, { i: T.length - 1, duration: 5.5, ease: 'power1.inOut', onUpdate: () => { setYearIndex(Math.round(state.i)); setTrack(state.i / (T.length - 1)); } });
    } });
    return undoSpiral;
  });

  /* ---------- Custom cursor (mouse only) ---------- */
  if (window.matchMedia('(pointer: fine)').matches) {
    root.classList.add('has-cursor');
    const cur = $('.cursor');
    const label = $('.cursor-label');
    const VIEW_LABEL = toMtav('ნახე');
    const xTo = gsap.quickTo(cur, 'x', { duration: .45, ease: 'power3.out' });
    const yTo = gsap.quickTo(cur, 'y', { duration: .45, ease: 'power3.out' });
    window.addEventListener('mousemove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
    document.addEventListener('mouseover', (e) => {
      const t = e.target;
      const frame = t.closest('.frame');                           // a film: "open" (ნახე)
      const shut = t.closest('.fm-backdrop');                      // outside the film card: "close"
      const play = t.closest('.strip-viewport');                   // the film spiral: "scroll" hint
      const link = t.closest('a, button, input, label, .m-cell');
      cur.classList.toggle('is-play', !!frame || !!shut || (!!play && !link));
      cur.classList.toggle('is-link', !!link && !frame);
      cur.classList.toggle('is-off', t.tagName === 'IFRAME');     // inside a Flourish chart: use the normal pointer
      label.textContent = frame ? VIEW_LABEL : shut ? '✕' : (root.classList.contains('spiral') ? '↕' : '↔');
    });
    document.addEventListener('mouseleave', () => gsap.to(cur, { opacity: 0, duration: .3 }));
    document.addEventListener('mouseenter', () => gsap.to(cur, { opacity: 1, duration: .3 }));
  }

  /* ---------- Fonts first, then split headings and measure everything ---------- */
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    splitReveal();
    ScrollTrigger.refresh();
  });
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
