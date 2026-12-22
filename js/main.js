/* ============================================================================
   main.js — everything on the page that isn't the figure.

   The page scrolls freely; nothing here moves it or holds it. This file measures
   the free space beside each section ("stops"), works out which section is being
   read, and tells the figure (js/scene.js) which space to go to and which shape to
   take. It also runs the case toggles, the skills map and the navigation.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement, win = window;
  function $(s, el) { return (el || doc).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  var canvas = $('#figure'), nav = $('#nav'), progress = $('#progress'), contact = $('#contact'), portrait = $('#portrait');
  var projs = $$('.proj'), sections = $$('[data-nav]');
  var navLinks = $$('.nav__links a', nav);
  var reduceMQ = win.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------------------------------------------------------- figure */
  var scene = null, W = 0, H = 0, home = doc.createElement('canvas');
  home.className = 'home'; home.setAttribute('aria-hidden', 'true');
  function send(m) { if (scene) scene(m); }
  function viewport() { W = canvas.clientWidth || win.innerWidth; H = canvas.clientHeight || win.innerHeight; }

  /* What the figure asks of the page: put its canvas in the section it is about to draw for, and swap which of the two shows. */
  function asked(m) {
    if (m.type === 'place') {
      var s = stops[m.stop]; if (!s) return;
      if (home.parentNode !== s.host) s.host.appendChild(home);
      home.style.width = m.w + 'px'; home.style.height = m.h + 'px'; send({ type: 'placed', stop: m.stop, w: m.w, h: m.h });
    } else if (m.type === 'show') {
      home.style.visibility = m.home ? 'visible' : 'hidden'; canvas.style.visibility = m.home ? 'hidden' : 'visible'; send({ type: 'shown', home: m.home });
    }
  }
  function night() { send({ type: 'night', v: root.hasAttribute('data-night') }); }
  if (win.MutationObserver) new MutationObserver(night).observe(root, { attributes: true, attributeFilter: ['data-night'] });
  function boot() {
    viewport();
    var set = { type: 'init', w: W, h: H, dpr: win.devicePixelRatio || 1, reduced: reduceMQ.matches };
    function go(fn) { scene = fn; night(); measure(); send({ type: 'start' }); }
    function here() {        // no worker: the same code, on the page, with fresh canvases
      var a = canvas.cloneNode(false), b = home.cloneNode(false); canvas.parentNode.replaceChild(a, canvas); canvas = a; home = b;
      var el = doc.createElement('script'); el.src = 'js/scene.js';
      el.onload = function () { try { var f = new win.FigureScene(canvas, home, set, function (m) { win.setTimeout(asked, 0, m); }); go(function (m) { f.handle(m); }); } catch (e) { if (win.console) console.warn('Figure unavailable:', e); } };      // the page works without it
      doc.head.appendChild(el);
    }
    if (!win.Worker || !win.OffscreenCanvas || !canvas.transferControlToOffscreen) { here(); return; }
    var w, done = false;
    function fail() { if (done) return; done = true; if (w) w.terminate(); here(); }
    try {
      w = new Worker('js/scene.js'); w.onerror = fail;
      w.onmessage = function (e) { var m = e.data; if (m.type === 'ready') { if (!done) { done = true; go(function (x) { w.postMessage(x); }); } } else if (m.type === 'error') fail(); else asked(m); };
      set.fly = canvas.transferControlToOffscreen(); set.home = home.transferControlToOffscreen(); w.postMessage(set, [set.fly, set.home]); win.setTimeout(fail, 5000);
    } catch (e) { fail(); }
  }

  /* ----------------------------------------------------------------- stops
     One per [data-stop]: its shape, the free space it offers and the stretch of page it covers. */
  var stops = [], current = -1, edge = 1e9, pageH = 1, tops = [], VH = win.innerHeight;

  function measure() {
    var sy = win.scrollY, sx = win.scrollX, list = [];
    VH = win.innerHeight;
    function box(el) { var r = el.getBoundingClientRect(); return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height }; }

    $$('[data-stop]').forEach(function (el) {
      var shape = el.getAttribute('data-stop'), z = box(el), s = { shape: shape, from: z.y, to: z.y + z.h, sticky: false, stick: 0, line: 0.74 };
      if (shape === 'orbit') {
        var p = box(portrait);
        s.x = p.x; s.w = p.w; s.top = p.y; s.h = s.sh = p.h; s.bottom = p.y + p.h; s.slot = s.host = portrait;
      } else {
        // the four skill groups share one space
        var skill = el.classList.contains('skillset'), slot = skill ? $('.skills__fig .slot') : $('.slot', el);
        if (!slot || !slot.offsetParent) return;            // no room for a drawing here on this screen
        var space = $('.slot__space', slot), col = box(slot.parentNode), cs = win.getComputedStyle(slot), sp = box(space);
        s.slot = slot; s.host = space;
        s.x = sp.x; s.w = sp.w; s.sh = sp.h; s.h = slot.offsetHeight; s.top = col.y + (parseFloat(cs.marginTop) || 0); s.bottom = col.y + col.h;
        s.sticky = cs.position === 'sticky'; s.stick = parseFloat(cs.top) || 0;
        if (s.sticky) s.line = skill ? 0.42 : 0.56;
      }
      list.push(s);
    });
    // every point of the page belongs to exactly one stop
    for (var i = 1; i < list.length; i++) if (list[i].from > list[i - 1].to) list[i - 1].to = list[i].from;
    list.forEach(function (s) { s.mid = (s.from + s.to) / 2; });
    stops = list;
    tops = sections.map(function (s) { return [box(s).y, s.getAttribute('data-nav')]; });
    edge = box(contact).y;
    pageH = Math.max(1, root.scrollHeight - VH);
    var ph = box(portrait);
    current = pick();
    var slots = [];      // the same without the page's elements, which a worker cannot be given
    var plain = stops.map(function (s) { var o = {}; for (var k in s) if (k !== 'host' && k !== 'slot') o[k] = s[k]; if (slots.indexOf(s.slot) < 0) slots.push(s.slot); o.slot = slots.indexOf(s.slot); return o; });
    send({ type: 'layout', y: sy, stops: plain, stop: current, edge: edge, photo: ph });
    paint();
  }

  /* The section being read is the one under a line a little below the middle of the screen. Where the drawing comes
     before its text (on a phone) the line sits lower, so the drawing is already forming as it comes into view. */
  function pick() {
    var y = win.scrollY, vh = VH;
    if (y >= pageH - 4) return stops.length - 1;
    for (var i = stops.length - 1; i > 0; i--) if (y + vh * stops[i].line >= stops[i].from) return i;
    return 0;
  }

  /* ----------------------------------------------------------------- scroll */
  var queued = false, lastNav = null, lastInv = null, lastRead = null;
  function paint() {
    var y = win.scrollY, inv = y + 36 > edge;
    if (inv !== lastInv) { nav.classList.toggle('is-inv', inv); lastInv = inv; }
    progress.style.transform = 'scaleX(' + clamp(y / pageH, 0, 1).toFixed(4) + ')';

    var here = '';
    for (var i = 0; i < tops.length; i++) if (tops[i][0] - y <= VH * 0.45) here = tops[i][1];
    if (y >= pageH - 4) here = 'contact';
    if (here !== lastNav) {
      lastNav = here;
      navLinks.forEach(function (a) { if (a.getAttribute('href') === '#' + here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }
    markGroup();
  }
  function markGroup() {
    var name = held || (stops[current] && stops[current].shape), el = null;
    groups.forEach(function (g) { if (g.getAttribute('data-stop') === name) el = g; });
    if (el === lastRead) return;
    if (lastRead) lastRead.classList.remove('is-read');
    if (el) el.classList.add('is-read');
    lastRead = el;
  }
  win.addEventListener('scroll', function () {
    var i = pick();
    letGo();
    if (i !== current) { current = i; send({ type: 'stop', stop: i, y: win.scrollY }); } else send({ type: 'scroll', y: win.scrollY });
    if (!queued) { queued = true; win.requestAnimationFrame(function () { queued = false; paint(); }); }
  }, { passive: true });

  // Measuring waits for things to settle: a case opening moves the page for half a second, and the drawing is carried along anyway.
  var measureT = 0;
  function queueMeasure() { clearTimeout(measureT); measureT = setTimeout(measure, 140); }
  win.addEventListener('resize', function () {
    // a phone's address bar sliding in and out is not a new screen size, and must not redraw anything
    var w = canvas.clientWidth || win.innerWidth, h = canvas.clientHeight || win.innerHeight;
    if (w !== W || Math.abs(h - H) > 2) { viewport(); send({ type: 'size', w: W, h: H, dpr: win.devicePixelRatio || 1 }); }
    queueMeasure();
  });
  if (win.ResizeObserver) new ResizeObserver(queueMeasure).observe($('main'));

  /* ---------------------------------------------------------------- pointer */
  var pend = false, px = 0, py = 0;
  win.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    px = e.clientX; py = e.clientY;
    if (pend) return;
    pend = true;
    win.requestAnimationFrame(function () { pend = false; send({ type: 'pointer', x: px, y: py, on: true }); });
  }, { passive: true });
  function pointerGone() { send({ type: 'pointer', x: 0, y: 0, on: false }); }
  root.addEventListener('mouseleave', pointerGone);
  win.addEventListener('blur', pointerGone);

  /* ---------------------------------------------------------------- holding a shape
     Pointing at a project in the index, or at a skill, shows its drawing at once. Scrolling lets go, because a list
     sliding under a resting cursor is not a choice. */
  var held = null, groups = $$('.skillset');
  function holdShape(name) { if (held === name) return; held = name; send({ type: 'hold', shape: name }); markGroup(); }
  function letGo() { if (held) holdShape(null); }
  function holds(el, name) {
    el.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') holdShape(name); });
    el.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') letGo(); });
    el.addEventListener('focusin', function () { if (el.contains(doc.activeElement) && doc.activeElement.matches(':focus-visible')) holdShape(name); });
    el.addEventListener('focusout', letGo);
  }
  $$('#index a').forEach(function (a) { holds(a, a.getAttribute('data-shape')); });
  groups.forEach(function (g) { holds(g, g.getAttribute('data-stop')); });
  $$('.skp').forEach(function (b) { holds(b, b.getAttribute('data-shape')); });

  /* ------------------------------------------------------------------- cases */
  projs.forEach(function (proj) {
    var b = $('.proj__open', proj), closed = b.getAttribute('data-label'), open = b.getAttribute('data-label-open');
    b.addEventListener('click', function () {
      var v = proj.classList.toggle('is-open');
      b.setAttribute('aria-expanded', v ? 'true' : 'false');
      b.setAttribute('data-label', v ? open : closed);
      b.firstElementChild.textContent = v ? open : closed;
    });
  });

  /* ------------------------------------------------------------ skills map
     Each skill lists the projects it shipped in, each project the skills it was built with. Hovering or focusing
     previews a link, a click or tap keeps it, Escape lets go. */
  (function () {
    var map = $('#skillmap'), rail = $('#skrail'), read = $('#skread');
    var chips = $$('.sk', map), dots = $$('.skp', rail), idle = read.textContent;
    var names = dots.map(function (d) { return d.textContent.trim(); });
    var used = chips.map(function (c) {
      var u = (c.getAttribute('data-used') || '').split(' ').filter(Boolean).map(Number);
      if (u.length) c.setAttribute('data-n', String(u.length));
      return u;
    });
    var stacks = projs.map(function (p) { return $('.case__stack', p).textContent.replace(/^Built with\s*/, '').replace(/\.$/, ''); });
    var pinned = null;       // { t: 's' | 'p', i }

    function text(s) { return doc.createTextNode(s); }
    function bold(s) { var b = doc.createElement('b'); b.textContent = s; return b; }
    function link(k, label) { var a = doc.createElement('a'); a.href = '#' + projs[k].id; a.textContent = label; return a; }
    function same(a, b) { return !!a && !!b && a.t === b.t && a.i === b.i; }

    function render(sel) {
      map.classList.toggle('has-sel', !!sel); rail.classList.toggle('has-sel', !!sel);
      chips.forEach(function (c, i) {
        c.classList.toggle('is-lit', !!sel && (sel.t === 's' ? sel.i === i : used[i].indexOf(sel.i) >= 0));
        c.setAttribute('aria-pressed', same(pinned, { t: 's', i: i }) ? 'true' : 'false');
      });
      dots.forEach(function (d, k) {
        d.classList.toggle('is-lit', !!sel && (sel.t === 'p' ? sel.i === k : used[sel.i].indexOf(k) >= 0));
        d.setAttribute('aria-pressed', same(pinned, { t: 'p', i: k }) ? 'true' : 'false');
      });
      read.textContent = '';
      if (!sel) { read.appendChild(text(idle)); return; }
      if (sel.t === 'p') {
        read.appendChild(bold(names[sel.i])); read.appendChild(text(' was built with ' + stacks[sel.i] + '. ')); read.appendChild(link(sel.i, 'Open the project'));
        return;
      }
      var ids = used[sel.i];
      read.appendChild(bold(chips[sel.i].textContent));
      if (!ids.length) { read.appendChild(text(' is not tied to a project on this page.')); return; }
      read.appendChild(text(' shipped in '));
      ids.forEach(function (k, n) { if (n) read.appendChild(text(n === ids.length - 1 ? ' and ' : ', ')); read.appendChild(link(k, names[k])); });
      read.appendChild(text('.'));
    }
    function wire(el, sel) {
      el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') render(sel); });
      el.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') render(pinned); });
      el.addEventListener('focus', function () { if (el.matches(':focus-visible')) render(sel); });
      el.addEventListener('blur', function () { render(pinned); });
      el.addEventListener('click', function () { pinned = same(pinned, sel) ? null : sel; render(sel); });
    }
    chips.forEach(function (c, i) { wire(c, { t: 's', i: i }); });
    dots.forEach(function (d, k) { wire(d, { t: 'p', i: k }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pinned) { pinned = null; render(null); } });
  })();

  /* ---------------------------------------------------------- reduced motion */
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', function (e) { send({ type: 'reduced', v: e.matches }); });

  /* ------------------------------------------------------------------ start */
  measure();
  boot();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(queueMeasure);
})();
