/* ============================================================================
   ambience.js — the background keeps the visitor's own time.

   Works out the moment: the time of day from their clock, the season from the month
   and their half of the world, and the festival from the calendar. It colours the sky
   itself and tells js/weather.js what to draw. Only the background changes.

   Nothing is fetched and nobody is asked for a location: the hemisphere comes from
   the time zone the browser already reports.

   To see any moment:  index.html?festival=diwali&time=night
                       index.html?season=fall&time=evening
   (time: morning, afternoon, evening, night.  festival=none turns festivals off.)
   ========================================================================== */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement, win = window;
  var skyEl = doc.querySelector('.sky'), nav = doc.getElementById('nav');
  var canvases = { aurora: doc.getElementById('aurora'), sky: doc.getElementById('ambience'), clouds: doc.getElementById('herobg'), g1: doc.getElementById('ground1'), g2: doc.getElementById('ground2') };
  if (!skyEl || !canvases.sky || !canvases.sky.getContext) return;
  var reduceMQ = win.matchMedia('(prefers-reduced-motion: reduce)');
  var themeMeta = doc.querySelector('meta[name="theme-color"]');
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ==========================================================================
     The calendar
     ========================================================================== */

  /* Festivals set by the moon, one date a year (month, day), as kept in India (China for Lunar New Year). Each festival's
     window below allows for places that keep it a day either side, and Eid can move a day with the sighting of the moon.
     Add a year at the end of each list when 2031 comes near: a year that is missing simply shows the season. */
  var MOON = {
    lunar:      { 2026: [2, 17], 2027: [2, 6],  2028: [1, 26], 2029: [2, 13], 2030: [2, 3],  2031: [1, 23] },
    shivaratri: { 2026: [2, 15], 2027: [3, 6],  2028: [2, 23], 2029: [2, 11], 2030: [3, 2],  2031: [2, 20] },
    holi:       { 2026: [3, 4],  2027: [3, 22], 2028: [3, 11], 2029: [3, 1],  2030: [3, 20], 2031: [3, 9] },
    ugadi:      { 2026: [3, 19], 2027: [4, 7],  2028: [3, 27], 2029: [4, 14], 2030: [4, 3],  2031: [3, 24] },
    buddha:     { 2026: [5, 1],  2027: [5, 20], 2028: [5, 8],  2029: [5, 27], 2030: [5, 17], 2031: [5, 7] },
    rakhi:      { 2026: [8, 28], 2027: [8, 17], 2028: [8, 5],  2029: [8, 23], 2030: [8, 13], 2031: [8, 2] },
    onam:       { 2026: [8, 26], 2027: [9, 12], 2028: [9, 1],  2029: [8, 22], 2030: [9, 9],  2031: [8, 30] },
    krishna:    { 2026: [9, 4],  2027: [8, 24], 2028: [8, 13], 2029: [8, 31], 2030: [8, 20], 2031: [8, 9] },
    ganesh:     { 2026: [9, 14], 2027: [9, 4],  2028: [8, 23], 2029: [9, 11], 2030: [9, 1],  2031: [9, 20] },
    dussehra:   { 2026: [10, 20], 2027: [10, 9], 2028: [9, 27], 2029: [10, 16], 2030: [10, 6], 2031: [10, 25] },
    diwali:     { 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26], 2031: [11, 14] },
    gurpurab:   { 2026: [11, 24], 2027: [11, 14], 2028: [11, 2], 2029: [11, 21], 2030: [11, 10], 2031: [11, 28] },
    eidfitr:    { 2026: [3, 21], 2027: [3, 10], 2028: [2, 27], 2029: [2, 15], 2030: [2, 5],  2031: [1, 25] },
    eidadha:    { 2026: [5, 28], 2027: [5, 17], 2028: [5, 6],  2029: [4, 25], 2030: [4, 14], 2031: [4, 3] },
    hanukkah:   { 2026: [12, 4], 2027: [12, 24], 2028: [12, 12], 2029: [12, 1], 2030: [12, 20], 2031: [12, 9] }
  };
  function easter(y) {      // Sunday, Gregorian calendar
    var a = y % 19, b = (y / 100) | 0, c = y % 100, d = b >> 2, e = b % 4, f = ((b + 8) / 25) | 0, g = ((b - f + 1) / 3) | 0;
    var h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = ((a + 11 * h + 22 * l) / 451) | 0;
    var n = h + l - 7 * m + 114; return [(n / 31) | 0, n % 31 + 1];
  }
  function fourthThursday(y) { var w = new Date(y, 10, 1).getDay(); return [11, 1 + (4 - w + 7) % 7 + 21]; }

  /* on: a fixed date, a MOON list or a rule. from, to: the days around it that count. main: the days that are the festival
     itself, when it is longer than one; if two festivals meet, the one whose own day is nearest wins, then the earlier in
     this list. sky: what falls, flies and hangs (js/weather.js). snow: how much of winter's snow comes along.
     The objects on the ground are in SCENES in js/weather.js, under the same id. */
  var FESTIVALS = [
    { id: 'diwali',       name: 'Diwali',                      on: 'diwali',      from: -2, to: 2,  tint: ['252,206,190', 0.22], sky: ['lights:gold', 'fireworks'] },
    { id: 'christmas',    name: 'Christmas',                   on: [12, 25],      from: -7, to: 2,  main: [-1, 0], sky: ['lights:christmas', 'sleigh'], snow: 1 },
    { id: 'eidfitr',      name: 'Eid al-Fitr',                 on: 'eidfitr',     from: -1, to: 1,  tint: ['255,232,190', 0.16], sky: ['lights:gold', 'fall:spark'] },
    { id: 'eidadha',      name: 'Eid al-Adha',                 on: 'eidadha',     from: -1, to: 1,  tint: ['255,232,190', 0.16], sky: ['lights:gold', 'fall:spark'] },
    { id: 'newyear',      name: 'New Year',                    on: [1, 1],        from: -2, to: 1,  main: [-1, 0], sky: ['fireworks', 'fall:confetti'], snow: 0.45 },
    { id: 'hanukkah',     name: 'Hanukkah',                    on: 'hanukkah',    from: 0,  to: 8,  main: [0, 8], sky: [], snow: 0.8 },
    { id: 'harvest',      name: 'Lohri, Makar Sankranti and Pongal', on: [1, 14], from: -1, to: 2,  tint: ['255,226,176', 0.16], sky: ['kites'] },
    { id: 'republic',     name: 'Republic Day',                on: [1, 26],       from: -1, to: 0,  sky: ['fall:tricolour'] },
    { id: 'holi',         name: 'Holi',                        on: 'holi',        from: -1, to: 1,  sky: ['powder'] },
    { id: 'lunar',        name: 'Lunar New Year',              on: 'lunar',       from: -1, to: 2,  tint: ['255,214,196', 0.16], sky: ['fall:lantern'], snow: 0.3 },
    { id: 'valentine',    name: 'Valentine’s Day',             on: [2, 14],       from: -1, to: 0,  tint: ['255,214,226', 0.2], sky: ['fall:heart'] },
    { id: 'shivaratri',   name: 'Maha Shivaratri',             on: 'shivaratri',  from: 0,  to: 1,  sky: ['fall:bilva'] },
    { id: 'easter',       name: 'Easter',                      on: easter,        from: -2, to: 1,  main: [-2, 0], sky: ['fall:eggs'] },
    { id: 'ugadi',        name: 'Ugadi and Gudi Padwa',        on: 'ugadi',       from: 0,  to: 0,  sky: ['toran', 'fall:marigold'] },
    { id: 'baisakhi',     name: 'Baisakhi, Vishu and Puthandu', on: [4, 14],      from: -1, to: 0,  tint: ['255,232,170', 0.18], sky: ['fall:grain', 'kites'] },
    { id: 'buddha',       name: 'Buddha Purnima',              on: 'buddha',      from: 0,  to: 0,  sky: ['fall:lotus'] },
    { id: 'independence', name: 'Independence Day',            on: [8, 15],       from: -1, to: 0,  sky: ['fall:tricolour', 'kites'] },
    { id: 'rakhi',        name: 'Raksha Bandhan',              on: 'rakhi',       from: 0,  to: 1,  sky: ['fall:rakhi'] },
    { id: 'onam',         name: 'Onam',                        on: 'onam',        from: -1, to: 1,  sky: ['toran', 'fall:pookalam'] },
    { id: 'krishna',      name: 'Janmashtami',                 on: 'krishna',     from: 0,  to: 1,  sky: ['fall:feather'] },
    { id: 'ganesh',       name: 'Ganesh Chaturthi',            on: 'ganesh',      from: 0,  to: 2,  tint: ['255,220,170', 0.16], sky: ['toran', 'fall:hibiscus'] },
    { id: 'navratri',     name: 'Navratri and Dussehra',       on: 'dussehra',    from: -9, to: 0,  main: [-9, 0], tint: ['255,220,170', 0.12], sky: ['toran', 'lights:navratri', 'fall:marigold'] },
    { id: 'halloween',    name: 'Halloween',                   on: [10, 31],      from: -2, to: 0,  tint: ['255,206,160', 0.18], sky: ['bats', 'fall:leaves'] },
    { id: 'gurpurab',     name: 'Guru Nanak Jayanti',          on: 'gurpurab',    from: 0,  to: 0,  tint: ['255,220,160', 0.16], sky: ['lights:gold', 'fall:marigold'] },
    { id: 'thanksgiving', name: 'Thanksgiving',                on: fourthThursday, from: 0, to: 0,  sky: ['fall:leaves'] }
  ];
  var SEASON_SKY = { winter: [], spring: ['fall:blossom'], summer: ['fall:seeds'], fall: ['fall:leaves'] };

  function dayNo(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
  function dateOf(f, y) { return typeof f.on === 'string' ? MOON[f.on][y] : typeof f.on === 'function' ? f.on(y) : f.on; }
  function festivalOn(date) {
    var today = dayNo(date.getFullYear(), date.getMonth() + 1, date.getDate()), best = null, near = 1e9;
    FESTIVALS.forEach(function (f) {
      for (var y = date.getFullYear() - 1; y <= date.getFullYear() + 1; y++) {     // windows can cross New Year
        var on = dateOf(f, y); if (!on) continue;
        var n = today - dayNo(y, on[0], on[1]); if (n < f.from || n > f.to) continue;
        var m = f.main || [0, 0], far = n < m[0] ? m[0] - n : n > m[1] ? n - m[1] : 0;
        if (far < near) { near = far; best = { f: f, day: n }; }
      }
    });
    return best;
  }

  function southern() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* keep north */ }
    return /^(Australia|Antarctica)\/|Auckland|Chatham|Fiji|Noumea|Port_Moresby|Sao_Paulo|Bahia|Buenos_Aires|Argentina|Montevideo|Santiago|Asuncion|La_Paz|Lima|Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Antananarivo|Mauritius/.test(tz);
  }
  function seasonOn(date) {
    var s = Math.floor(((date.getMonth() + 1) % 12) / 3);      // 0 winter .. 3 fall, by whole months
    return ['winter', 'spring', 'summer', 'fall'][southern() ? (s + 2) % 4 : s];
  }

  var SUN = { winter: [6.9, 17.8], spring: [6.2, 18.6], summer: [5.4, 19.2], fall: [6.3, 18.0] };     // sunrise, sunset
  function sunHour(h, season) {       // the clock, stretched so the sun is always up at 6.3 and down at 18.3
    var r = SUN[season][0], s = SUN[season][1];
    return h < r ? h / r * 6.3 : h < s ? 6.3 + (h - r) / (s - r) * 12 : 18.3 + (h - s) / (24 - s) * 5.7;
  }
  // by the clock, the same all year; the script in the page's head uses the same two hours for night
  function partOf(h) { return h < 5.2 || h >= 19.5 ? 'night' : h < 11.5 ? 'morning' : h < 16.4 ? 'afternoon' : 'evening'; }
  function moonPhase(d) { var v = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1; return v < 0 ? v + 1 : v; }

  /* ==========================================================================
     The sky: [sun hour, top, bottom, glow, how strong the glow is]
     ========================================================================== */
  var SKY = [
    [4.6,  [207, 212, 233], [222, 224, 238], [255, 246, 246], 0.34],
    [6.4,  [221, 212, 231], [245, 225, 214], [255, 200, 158], 0.62],
    [8.6,  [214, 227, 243], [240, 237, 234], [255, 224, 176], 0.56],
    [12.4, [203, 222, 244], [228, 236, 245], [255, 252, 236], 0.5],
    [16,   [213, 226, 243], [239, 235, 233], [255, 230, 192], 0.54],
    [18.3, [222, 212, 232], [246, 217, 200], [255, 198, 162], 0.48],
    [20,   [207, 209, 232], [227, 220, 234], [244, 214, 226], 0.42]
  ];
  // and the night, by the clock: dusk going down, the dark, and the first light before morning
  var NIGHT = [
    [19.5, [30, 32, 80],  [60, 48, 98], [214, 150, 190], 0.1],
    [21,   [12, 16, 46],  [28, 34, 80],  [150, 170, 255], 0.12],
    [28,   [12, 16, 46],  [28, 34, 80],  [150, 170, 255], 0.12],
    [29.2, [26, 30, 78],  [58, 48, 96], [255, 170, 160], 0.1]
  ];
  // winter is a deeper, colder blue by day, so white snow shows against it
  var SEASON_TINT = { winter: [[190, 209, 238], 0.5], spring: [[243, 228, 235], 0.24], summer: [[250, 240, 206], 0.26], fall: [[245, 225, 206], 0.26] };

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c) { return 'rgb(' + c.map(Math.round).join(',') + ')'; }
  function skyAt(m) {
    var dark = m.part === 'night', T = dark ? NIGHT : SKY, h = dark ? (m.clock < 12 ? m.clock + 24 : m.clock) : m.sun, i = 1;
    while (i < T.length - 1 && T[i][0] < h) i++;
    var a = T[i - 1], b = T[i], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1); t = t * t * (3 - 2 * t);
    var top = mix(a[1], b[1], t), low = mix(a[2], b[2], t), glow = mix(a[3], b[3], t), k = a[4] + (b[4] - a[4]) * t;
    if (!dark) { var s = SEASON_TINT[m.season], q = m.part === 'evening' ? s[1] * 0.2 : s[1]; top = mix(top, s[0], q); low = mix(low, s[0], q); }
    if (m.festival && m.festival.tint) {
      var c = m.festival.tint[0].split(',').map(Number), f = m.festival.tint[1]; if (dark) c = [c[0] * 0.42, c[1] * 0.22, c[2] * 0.3];      // by night the warmth of lamps, not of paper
      top = mix(top, c, f * (dark ? 0.8 : 0.5)); low = mix(low, c, f * (dark ? 1.7 : 1));
    }
    return { top: top, low: low, glow: glow, k: k };
  }
  var painted = '';
  function paintSky(m) {
    var s = skyAt(m), day = clamp((m.sun - 6.3) / 12, 0, 1), up = m.sun > 5.2 && m.sun < 19.6, top = css(s.top);
    // the light comes from where the sun is: low on the left in the morning, high at noon, low on the right in the evening
    if (m.part === 'night') up = false;
    var x = (up ? 8 + day * 84 : 88).toFixed(0), y = (up ? 74 - Math.sin(day * Math.PI) * 58 : 20).toFixed(0);
    var bg = 'radial-gradient(70vmax 60vmax at ' + x + '% ' + y + '%, rgba(' + s.glow.map(Math.round).join(',') + ',' + s.k.toFixed(2) + '), transparent 72%), linear-gradient(' + top + ' 12%, ' + css(s.low) + ')';
    if (bg === painted) return;                        // most minutes nothing has changed, and then nothing is touched
    painted = bg; skyEl.style.background = bg; if (nav) nav.style.setProperty('--sky-a', top);
    if (themeMeta) themeMeta.setAttribute('content', top);
  }

  /* ==========================================================================
     Handing over to the painter
     ========================================================================== */
  var forced = {}, now = null, painter = null, queue = [], sizes = {};
  function send(m) { if (painter) painter(m); else queue.push(m); }

  function moment() {
    var d = new Date(), pick = null, when = d;
    FESTIVALS.forEach(function (f) { if (f.id === forced.festival) pick = f; });
    if (pick) { var on = dateOf(pick, 2027); when = new Date(2027, on[0] - 1, on[1], 20); }      // trying one out: show it with its own season and moon
    var season = forced.season || seasonOn(when), clock = d.getHours() + d.getMinutes() / 60;
    if (forced.time) clock = { morning: 7.6, afternoon: 13, evening: 17.8, night: 22.5 }[forced.time];
    var sun = forced.time === 'evening' ? 18.2 : sunHour(clock, season);
    var hit = pick ? { f: pick, day: 7 } : forced.festival || forced.season ? null : festivalOn(d), f = hit && hit.f;
    return { date: when, season: season, clock: clock, sun: sun, part: partOf(clock), festival: f, day: hit ? hit.day : 0 };
  }
  function tell(m) {
    var f = m.festival, d = m.date, cold = m.season === 'winter';
    return { season: m.season, part: m.part, scene: f ? f.id : m.season, sky: f ? f.sky : SEASON_SKY[m.season], snow: f ? (cold ? f.snow || 0 : 0) : cold ? 1 : 0,
      phase: moonPhase(d), lit: clamp(m.day + (d.getHours() >= 16 ? 1 : 0), 1, 8), year: d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear() };
  }
  var told = '';
  function refresh() {
    var m = now = moment(); paintSky(m);
    var say = tell(m), k = JSON.stringify([say.season, say.part, say.scene, say.lit, say.year]);
    if (k === told) return; told = k; send({ type: 'moment', moment: say });
    root.setAttribute('data-season', m.season); root.setAttribute('data-time', m.part); root.setAttribute('data-scene', say.scene);
    if (m.part === 'night') root.setAttribute('data-night', ''); else root.removeAttribute('data-night');
  }

  function measure() {
    Object.keys(canvases).forEach(function (n) {
      var c = canvases[n]; if (!c) return; var w = c.clientWidth, h = c.clientHeight, s = sizes[n];
      if (s && s[0] === w && Math.abs(s[1] - h) < 2) return;      // an address bar sliding away is not a new size
      sizes[n] = [w, h]; send({ type: 'size', name: n, w: w, h: h });
    });
  }

  function start() {
    var hello = { type: 'init', dpr: win.devicePixelRatio || 1, reduced: reduceMQ.matches, nav: nav ? nav.offsetHeight : 72 };
    function ready(fn) { painter = fn; queue.forEach(fn); queue = []; fn({ type: 'start' }); }
    function here() {       // no worker: the same painter, on the page, with fresh canvases
      Object.keys(canvases).forEach(function (n) { var c = canvases[n]; if (!c) return; var f = c.cloneNode(false); c.parentNode.replaceChild(f, c); canvases[n] = f; });
      watch(); var s = doc.createElement('script'); s.src = 'js/weather.js'; s.onload = function () { var w = new win.Weather(canvases, hello); ready(function (m) { w.handle(m); }); sizes = {}; measure(); told = ''; refresh(); }; doc.head.appendChild(s);
    }
    if (!win.Worker || !win.OffscreenCanvas || !canvases.sky.transferControlToOffscreen) { here(); return; }
    var w, done = false;
    function fail() { if (done) return; done = true; if (w) w.terminate(); here(); }
    try {
      w = new Worker('js/weather.js'); w.onerror = fail;
      w.onmessage = function (e) { if (done) return; if (e.data.type === 'ready') { done = true; ready(function (m) { w.postMessage(m); }); } else fail(); };
      var off = {}, list = []; Object.keys(canvases).forEach(function (n) { off[n] = canvases[n].transferControlToOffscreen(); list.push(off[n]); });
      hello.canvases = off; w.postMessage(hello, list); setTimeout(fail, 5000);
    } catch (e) { fail(); }
  }

  // a strip of ground or cloud that is off screen is not drawn at all
  var io = null;
  function watch() {
    if (!win.IntersectionObserver) return; if (io) io.disconnect();
    io = new IntersectionObserver(function (es) { es.forEach(function (e) { send({ type: 'see', name: e.target.getAttribute('data-pane'), v: e.isIntersecting }); }); }, { rootMargin: '80px 0px' });
    ['clouds', 'g1', 'g2'].forEach(function (n) { if (canvases[n]) io.observe(canvases[n]); });
  }

  try {
    var qs = new URLSearchParams(win.location.search);
    ['season', 'time', 'festival'].forEach(function (n) { var v = (qs.get(n) || '').toLowerCase(); if (v) forced[n] = v === 'autumn' ? 'fall' : v; });
    if (forced.season && !SUN[forced.season]) delete forced.season;
    if (forced.time && !/^(morning|afternoon|evening|night)$/.test(forced.time)) delete forced.time;
  } catch (e) { /* an old browser simply shows today */ }

  measure(); refresh(); watch(); start();
  win.setInterval(refresh, 60000);
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden) refresh(); });
  var sizeT = 0; win.addEventListener('resize', function () { clearTimeout(sizeT); sizeT = setTimeout(measure, 120); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', function (e) { send({ type: 'reduced', v: e.matches }); });

  win.PortfolioMoment = {      // for trying things out in the console
    festivals: FESTIVALS.map(function (f) { return { id: f.id, name: f.name }; }),
    set: function (o) { forced = o || {}; told = ''; refresh(); return this.now(); },
    now: function () { return { season: now.season, time: now.part, festival: now.festival ? now.festival.name : null }; },
    on: function (y, mo, d) { var h = festivalOn(new Date(y, mo - 1, d)); return h ? h.f.name : null; },
    sky: function (season, clock, id) { var f = null; FESTIVALS.forEach(function (x) { if (x.id === id) f = x; }); var s = skyAt({ season: season, clock: clock, sun: sunHour(clock, season), part: partOf(clock), festival: f }); return [s.top, s.low, s.glow, s.k, partOf(clock) === 'night']; }
  };
})();
