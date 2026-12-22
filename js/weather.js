/* ============================================================================
   weather.js — draws the season and the festivals.

   Four canvases, all behind the text:
     sky     fixed to the screen: snow, leaves, fireworks, fairy lights, kites, the moon
     clouds  behind the introduction: outlined clouds, and petals in spring
     g1, g2  strips of ground at the foot of the introduction and on top of the blue
             section, where the objects stand: a tree, a snowman, diyas, a flag...

   The strips scroll with the page like pictures, and everything is drawn in a Web
   Worker, so none of this can hold up scrolling. js/ambience.js decides what the
   moment is and sends it here. Browsers without OffscreenCanvas run the same file on
   the page.
   ========================================================================== */
(function (root) {
  'use strict';

  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function surface(w, h) { var c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : root.document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---- pens. `g` is the canvas being drawn on, `t` the time in seconds ---- */
  var g = null, t = 0, INK = '#262B4D', dark = false, paths = {}, glows = {};
  function thread(a) { return dark ? 'rgba(206,216,255,' + a + ')' : 'rgba(38,43,77,' + a + ')'; }        // thin lines against the sky
  var RED = '#DB4650', GREEN = '#34936A', GOLD = '#F3B53C', BLUE = '#2C3EF5', CREAM = '#FFF5E2', ORANGE = '#EF8C32', PINK = '#EE86AB', PURPLE = '#8E68CC', BROWN = '#9C6644', CLAY = '#C76D41', WHITE = '#FFFFFF', SHADE = '#D9E4F5', LEAF = '#4FA26F', TEAL = '#4C9F98';
  function ink(lw, st) { if (lw === 0) return; g.lineWidth = lw || 1.7; g.strokeStyle = st || INK; g.stroke(); }
  function S(d, fill, lw, st) { var p = paths[d] || (paths[d] = new Path2D(d)); if (fill) { g.fillStyle = fill; g.fill(p); } if (lw !== 0) { g.lineWidth = lw || 1.7; g.strokeStyle = st || INK; g.stroke(p); } }
  function C(x, y, r, fill, lw, st) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } ink(lw, st); }
  function E(x, y, a, b, fill, lw, rot, st) { g.beginPath(); g.ellipse(x, y, a, b, rot || 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } ink(lw, st); }
  function B(x, y, w, h, r, fill, lw, st) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); if (fill) { g.fillStyle = fill; g.fill(); } ink(lw, st); }
  function L(pts, lw, st) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); ink(lw, st); }
  function at(x, y, rot, sx, fn, sy) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy === undefined ? sx : sy); fn(); g.restore(); }
  function halo(x, y, r, col, a) {
    var s = glows[col];
    if (!s) { s = glows[col] = surface(96, 96); var c = s.getContext('2d'), k = c.createRadialGradient(48, 48, 0, 48, 48, 48); k.addColorStop(0, 'rgba(' + col + ',1)'); k.addColorStop(0.35, 'rgba(' + col + ',0.42)'); k.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = k; c.fillRect(0, 0, 96, 96); }
    var was = g.globalAlpha; g.globalAlpha = was * a; g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = was;
  }
  function tear(x, y, w, h, dx, col) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - w, y - h * 0.1, x - w * 0.9, y - h * 0.55, x + dx, y - h); g.bezierCurveTo(x + w * 0.9, y - h * 0.55, x + w, y - h * 0.1, x, y); g.fillStyle = col; g.fill(); }
  function flame(x, y, s, seed) {
    var f = 1 + 0.1 * sin(t * 9 + seed) + 0.07 * sin(t * 15.7 + seed * 2), d = s * 0.14 * sin(t * 5.3 + seed);
    halo(x, y - s * 0.5, s * 2.6, '255,176,72', 0.5 + 0.08 * sin(t * 8 + seed));
    tear(x, y, s * 0.4, s * f, d, '#F58A24'); tear(x, y - s * 0.03, s * 0.25, s * 0.68 * f, d * 0.6, '#FFC94A'); tear(x, y - s * 0.05, s * 0.12, s * 0.36, d * 0.3, '#FFF6CF');
  }
  function heartPath(s) { g.beginPath(); g.moveTo(0, s * 0.9); g.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.85, -s * 1.15, 0, -s * 0.4); g.bezierCurveTo(s * 0.85, -s * 1.15, s * 1.5, -s * 0.1, 0, s * 0.9); g.closePath(); }
  function star(x, y, r, col, lw) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * 0.45 : r; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); g.fillStyle = col; g.fill(); ink(lw); }
  function flowerHead(x, y, r, col, mid, n) { for (var i = 0; i < n; i++) { var a = i * TAU / n; E(x + cos(a) * r * 0.58, y + sin(a) * r * 0.58, r * 0.46, r * 0.3, col, 1, a); } C(x, y, r * 0.34, mid, 1); }
  function mari(x, y, r, col) { C(x, y, r, col || ORANGE, 1.1); g.beginPath(); for (var i = 0; i < 7; i++) { var a = i * TAU / 7; g.moveTo(x + cos(a) * r * 0.75, y + sin(a) * r * 0.75); g.arc(x + cos(a) * r * 0.42, y + sin(a) * r * 0.42, r * 0.33, a, a + 2.4); } ink(0.8, 'rgba(120,50,10,0.55)'); }

  /* ==========================================================================
     The objects. Each stands on (0, 0) and is roughly 60 to 170 pixels tall.
     ========================================================================== */
  var ART = {
    pine: function (o) {
      var tiers = [[-12, 52, 60], [-50, 42, 54], [-86, 30, 48]], cols = ['#2F8560', '#37976C', '#44A87B'];
      B(-7, -18, 14, 20, 2, BROWN);
      at(0, 0, 0.008 * sin(t * 0.9 + (o.seed || 0)), 1, function () {
        tiers.forEach(function (q, i) {
          var y = q[0], w = q[1], h = q[2], T = y - h;
          S('M0,' + T + ' C' + w * 0.18 + ',' + (y - h * 0.5) + ' ' + w * 0.6 + ',' + (y - h * 0.2) + ' ' + w + ',' + y + ' Q' + w * 0.75 + ',' + (y + 8) + ' ' + w * 0.5 + ',' + (y + 1) + ' Q' + w * 0.25 + ',' + (y + 10) + ' 0,' + (y + 2) + ' Q' + -w * 0.25 + ',' + (y + 10) + ' ' + -w * 0.5 + ',' + (y + 1) + ' Q' + -w * 0.75 + ',' + (y + 8) + ' ' + -w + ',' + y + ' C' + -w * 0.6 + ',' + (y - h * 0.2) + ' ' + -w * 0.18 + ',' + (y - h * 0.5) + ' 0,' + T + 'Z', cols[i]);
          if (o.snow) S('M0,' + T + ' C' + w * 0.14 + ',' + (T + h * 0.34) + ' ' + w * 0.32 + ',' + (T + h * 0.5) + ' ' + w * 0.5 + ',' + (T + h * 0.62) + ' Q' + w * 0.36 + ',' + (T + h * 0.78) + ' ' + w * 0.2 + ',' + (T + h * 0.6) + ' Q' + w * 0.04 + ',' + (T + h * 0.84) + ' ' + -w * 0.14 + ',' + (T + h * 0.6) + ' Q' + -w * 0.32 + ',' + (T + h * 0.8) + ' ' + -w * 0.5 + ',' + (T + h * 0.62) + ' C' + -w * 0.32 + ',' + (T + h * 0.5) + ' ' + -w * 0.14 + ',' + (T + h * 0.34) + ' 0,' + T + 'Z', WHITE, 1.2);
        });
        if (o.lit) {
          [[-34, -18, 0], [-12, -12, 1], [14, -14, 2], [36, -17, 3], [-22, -36, 2], [4, -33, 3], [25, -40, 0], [-27, -56, 1], [-6, -52, 0], [17, -55, 1], [-12, -76, 3], [10, -78, 2], [-16, -92, 0], [6, -91, 1], [-3, -112, 2]].forEach(function (b, i) {
            var c = [['#E24B55', '226,75,85'], ['#F6BE45', '246,190,69'], ['#3D57F2', '61,87,242'], ['#F08AB0', '240,138,176']][b[2]], on = 0.5 + 0.5 * sin(t * 2.4 + i * 1.7);
            halo(b[0], b[1], 13, c[1], 0.25 + 0.6 * on); C(b[0], b[1], 3.9, c[0], 1.1); C(b[0] - 1.2, b[1] - 1.3, 1.1, 'rgba(255,255,255,0.85)', 0);
          });
          halo(0, -138, 34, '255,204,84', 0.5 + 0.22 * sin(t * 2)); star(0, -138, 12, '#FFD257', 1.5);
        }
      });
    },
    gift: function (o) {
      var w = o.w || 40, h = o.h || 32, c = o.c || RED, r = o.r || GOLD;
      B(-w / 2, -h, w, h, 2, c); B(-w / 2 - 3, -h - 9, w + 6, 11, 2, c); B(-4.5, -h - 9, 9, h + 9, 0, r, 1.2);
      S('M0,' + (-h - 9) + ' C-20,' + (-h - 28) + ' -22,' + (-h - 6) + ' 0,' + (-h - 9) + ' C20,' + (-h - 28) + ' 22,' + (-h - 6) + ' 0,' + (-h - 9) + 'Z', r, 1.5);
      if (o.snow) S('M' + (-w / 2 - 4) + ',' + (-h - 7) + ' Q' + -w / 4 + ',' + (-h - 14) + ' -6,' + (-h - 9) + ' L-6,' + (-h - 5) + ' Q' + -w / 4 + ',' + (-h - 3) + ' ' + (-w / 2 - 4) + ',' + (-h - 7) + 'Z', WHITE, 1);
    },
    snowman: function () {
      var blink = sin(t * 0.9) > 0.985 ? 0.15 : 1;
      at(-22, -60, -0.5 + 0.05 * sin(t * 1.3), 1, function () { L([0, 0, -26, -2], 3, '#7A5138'); L([-18, -2, -25, -11], 2.2, '#7A5138'); });
      at(20, -62, 0.35 + 0.28 * sin(t * 3.1), 1, function () { L([0, 0, 25, -16], 3, '#7A5138'); L([17, -11, 26, -5], 2.2, '#7A5138'); });
      C(0, -27, 29, WHITE); g.globalAlpha = 0.8; S('M20,-46 A29,29 0 0 1 -8,0 A40,40 0 0 0 20,-46Z', SHADE, 0); g.globalAlpha = 1;
      C(0, -72, 21, WHITE); [-32, -20, -44].forEach(function (y) { C(0, y, 2.3, INK, 0); });
      at(-7, -77, 0, 1, function () { E(0, 0, 2.3, 2.8 * blink, INK, 0); }); at(8, -77, 0, 1, function () { E(0, 0, 2.3, 2.8 * blink, INK, 0); });
      S('M1,-73 L21,-68 L1,-66Z', ORANGE, 1.2); S('M-8,-62 Q1,-55 10,-61', null, 1.6); C(-13, -68, 3, 'rgba(240,130,150,0.45)', 0); C(14, -63, 3, 'rgba(240,130,150,0.45)', 0);
      S('M-19,-59 Q0,-46 19,-59 L20,-50 Q0,-37 -20,-50Z', RED);
      g.beginPath(); var w = 4 * sin(t * 3); g.moveTo(-15, -52); g.quadraticCurveTo(-25, -44 + w, -30, -28 + w); g.lineTo(-20, -25 + w * 0.6); g.quadraticCurveTo(-15, -38, -7, -46); g.closePath(); g.fillStyle = RED; g.fill(); ink();
      at(1, -91, 0.12, 1, function () { B(-14, -25, 28, 25, 2, '#343B66'); B(-14, -9, 28, 6, 0, RED, 1); E(0, 0, 22, 4.2, '#343B66'); S('M-14,-25 Q0,-34 14,-25 Q5,-21 0,-23 Q-6,-20 -14,-25Z', WHITE, 1); });
    },
    diya: function (o) {
      var s = o.s || 1; at(0, 0, 0, s, function () {
        S('M-29,-17 Q-31,-14 -26,-9 Q-16,3 0,3 Q18,3 27,-10 Q34,-13 33,-20 Q18,-13 0,-13 Q-16,-13 -29,-17Z', CLAY); E(1, -17, 27, 4.8, '#F0B65A', 1.4, -0.03); E(1, -16.6, 21, 2.8, '#E08A2C', 0);
        for (var i = -2; i < 3; i++) C(i * 8.5, -5 - Math.abs(i) * 0.9, 2, i % 2 ? WHITE : GOLD, 0.7);
        flame(3, -17, 25, (o.seed || 0) * 2.3);
      });
    },
    rangoli: function (o) {
      var c = o.c || [RED, GOLD, PINK, GREEN, PURPLE], r = o.s || 62;
      at(0, 3, 0, 1, function () {
        halo(0, 0, r * 1.4, '255,200,120', 0.3);
        g.save(); g.rotate(t * 0.02);
        [[1, 16, 0], [0.74, 12, 1], [0.48, 8, 2]].forEach(function (q) {
          for (var i = 0; i < q[1]; i++) at(0, 0, i * TAU / q[1], 1, function () { E(r * q[0] * 0.84, 0, r * 0.17, r * 0.105, c[(q[2] + i % 2) % c.length], 1); C(r * q[0], 0, r * 0.03, WHITE, 0.6); });
        });
        C(0, 0, r * 0.2, c[3], 1.2); flowerHead(0, 0, r * 0.17, c[1], c[0], 8); g.restore();
      }, 0.36);
    },
    anar: function (o) {
      S('M-13,0 L-7,-25 Q0,-29 7,-25 L13,0 Q0,4 -13,0Z', '#D9485A'); L([-11, -7, 11, -7], 2.4, GOLD); L([-9, -15, 9, -15], 2.4, GOLD); halo(0, -44, 62, '255,196,84', 0.55 + 0.1 * sin(t * 13));
      g.lineCap = 'round';
      for (var i = 0; i < 54; i++) {
        var l = (t * 0.95 + i * 0.0785 + (o.seed || 0)) % 1, a = sin(i * 91.7) * 0.42, v = 150 + 52 * sin(i * 37.3), x = sin(a) * v * l, y = -27 - cos(a) * v * l + 118 * l * l, m = 0.05;
        g.globalAlpha = Math.pow(1 - l, 0.7); g.strokeStyle = ['#FFD968', '#FFAE3B', '#FFF0B5', '#F5713C'][i % 4]; g.lineWidth = 2.6 * (1 - l * 0.6);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - sin(a) * v * m, y + (cos(a) * v - 236 * l) * m); g.stroke();
      }
      g.globalAlpha = 1; g.lineCap = 'butt';
    },
    pot: function (o) {
      [[-17, -62], [0, -72], [17, -61], [-9, -51], [10, -50]].forEach(function (p, i) { L([0, -28, p[0] * 0.6, p[1] + 14, p[0], p[1]], 2, LEAF); at(p[0], p[1], 0.05 * sin(t * 1.2 + i), 1, function () { mari(0, 0, 10.5, o.c ? o.c[i % o.c.length] : i % 2 ? GOLD : ORANGE); }); });
      S('M-15,-34 Q-30,-46 -25,-56 Q-12,-48 -10,-34Z', LEAF, 1.3); S('M14,-34 Q28,-44 26,-54 Q12,-48 9,-34Z', LEAF, 1.3);
      S('M-19,-30 L19,-30 L14,0 Q0,3 -14,0Z', CLAY); B(-22, -36, 44, 9, 2, '#D88052');
    },
    flag: function (o) {
      var w = 96, h = 64, n = 48, top = -150, i, x, dy, bands = ['#F58A2E', '#FFFFFF', '#2A9055'];
      function wave(x) { return sin(t * 3.4 - x * 0.062) * 5.2 * Math.pow(x / w, 0.8); }
      B(-3, top - 8, 6, -top + 9, 2, '#B9BED0'); C(0, top - 11, 5.5, GOLD); B(-13, -7, 26, 9, 2, '#D5D9E6');
      for (i = 0; i < n; i++) { x = i * w / n; dy = wave(x); for (var b = 0; b < 3; b++) { g.fillStyle = bands[b]; g.fillRect(3 + x, top + dy + b * h / 3, w / n + 0.7, h / 3 + 0.5); } g.fillStyle = 'rgba(30,35,70,' + (0.075 + 0.075 * cos(t * 3.4 - x * 0.062)).toFixed(3) + ')'; g.fillRect(3 + x, top + dy, w / n + 0.7, h); }
      g.beginPath(); for (i = 0; i <= n; i++) { x = i * w / n; g[i ? 'lineTo' : 'moveTo'](3 + x, top + wave(x)); } for (i = n; i >= 0; i--) { x = i * w / n; g.lineTo(3 + x, top + h + wave(x)); } g.closePath(); ink(1.3);
      at(3 + w / 2, top + h / 2 + wave(w / 2), 0, 1, function () { C(0, 0, 8.6, null, 1.5, '#1F2F8F'); g.beginPath(); for (var k = 0; k < 24; k++) { var a = k * TAU / 24; g.moveTo(0, 0); g.lineTo(cos(a) * 8.4, sin(a) * 8.4); } ink(0.55, '#1F2F8F'); C(0, 0, 1.6, '#1F2F8F', 0); });
    },
    balloon: function (o) {
      var h = o.h || 110, x = 6 * sin(t * 0.9 + (o.seed || 0)), y = -h + 4 * sin(t * 1.3 + (o.seed || 0) * 2);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-8, y * 0.45, x, y + 25); ink(1.1, thread(0.6));
      at(x, y, 0.05 * sin(t + (o.seed || 0)), 1, function () { if (o.heart) { heartPath(23); g.fillStyle = o.c || RED; g.fill(); ink(); } else { E(0, 0, 20, 24, o.c || RED); S('M-4,29 L4,29 L0,23Z', o.c || RED, 1.2); } E(-8, -9, 4, 7, 'rgba(255,255,255,0.55)', 0, 0.5); });
    },
    year: function (o) {
      var s = String(o.year || 2027), size = 74; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '800 ' + size + 'px "Bricolage Grotesque", "Arial Black", Arial, sans-serif'; g.lineJoin = 'round';
      halo(0, -30, 120, '255,206,96', 0.35 + 0.1 * sin(t * 2));
      for (var i = 0; i < 4; i++) at((i - 1.5) * 46, -4 * Math.max(0, sin(t * 2.2 - i * 0.7)), 0.05 * sin(t * 1.6 + i), 1, function () { g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(s[i], 0, 0); g.fillStyle = [GOLD, '#FF7D86', '#6F83FF', '#5CC79B'][i]; g.fillText(s[i], 0, 0); });
    },
    popper: function (o) {
      at(0, 0, o.flip ? 0.7 : -0.7, 1, function () { S('M-6,0 L-19,-44 Q0,-52 19,-44 L6,0 Q0,4 -6,0Z', PURPLE); S('M-10,-14 L12,-20 L15,-30 L-14,-24Z', GOLD, 1); E(0, -45, 19, 5, '#5D3E9A'); });
      for (var i = 0; i < 18; i++) { var l = (t * 0.42 + i / 18) % 1, d = o.flip ? 1 : -1, a = 0.75 * d + sin(i * 12.3) * 0.5, v = 118 + 26 * sin(i * 7.1); g.globalAlpha = 1 - l; at(d * 30 + sin(a) * v * l, -36 - cos(a) * v * l + 74 * l * l, i + t * 4, 1, function () { g.fillStyle = [RED, GOLD, BLUE, '#4FB58A', PINK][i % 5]; g.fillRect(-4, -2, 8, 4); }); } g.globalAlpha = 1;
    },
    bonfire: function () {
      halo(0, -46, 120, '255,160,60', 0.5 + 0.08 * sin(t * 9));
      for (var i = 0; i < 5; i++) { var x = (i - 2) * 11, h = [46, 66, 92, 70, 44][i]; tear(x, -6, 15, h * (1 + 0.1 * sin(t * 7 + i * 2)), 7 * sin(t * 4.4 + i * 1.7), '#F2702B'); }
      for (i = 0; i < 4; i++) tear((i - 1.5) * 11, -6, 10, [36, 58, 62, 34][i] * (1 + 0.12 * sin(t * 8.3 + i)), 5 * sin(t * 5 + i * 1.3), '#FFB13C'); tear(0, -6, 9, 36 + 5 * sin(t * 10), 3 * sin(t * 6), '#FFF0B0');
      for (i = 0; i < 14; i++) { var l = (t * 0.45 + i / 14) % 1; g.globalAlpha = 1 - l; C(sin(i * 5 + t * 1.4) * 20 * (0.4 + l), -60 - l * 100, 1.9 * (1 - l) + 0.5, '#F98B33', 0); } g.globalAlpha = 1;
      at(0, -5, 0.32, 1, function () { B(-36, -6, 72, 12, 6, BROWN); C(-31, 0, 4, '#D9A77C', 1); }); at(0, -5, -0.32, 1, function () { B(-36, -6, 72, 12, 6, '#8A5839'); C(31, 0, 4, '#D9A77C', 1); });
    },
    pongal: function () {
      [-40, 40].forEach(function (x, k) { at(x, 0, (k ? 1 : -1) * 0.06 + 0.02 * sin(t + k), 1, function () { for (var i = 0; i < 6; i++) B(-4.5, -24 * (i + 1), 9, 24, 2, i % 2 ? '#7C5A97' : '#8E6BAA', 1.3); for (i = 0; i < 5; i++) at(0, -144, (i - 2) * 0.55 + 0.05 * sin(t * 1.4 + i), 1, function () { S('M0,0 Q-7,-24 0,-48 Q7,-24 0,0Z', '#63B06F', 1.2); }); }); });
      for (var i = 0; i < 3; i++) { var l = (t * 0.3 + i / 3) % 1; g.globalAlpha = 0.5 * sin(l * Math.PI); C(-10 + i * 10 + 5 * sin(t + i), -76 - l * 44, 7 + l * 8, 'rgba(255,255,255,0.9)', 0); } g.globalAlpha = 1;
      E(0, -29, 32, 29, CLAY); S('M-26,-46 Q0,-37 26,-46', null, 2.4, WHITE); for (i = -3; i < 4; i++) C(i * 8, -27 - Math.abs(i) * 1.3, 2.4, WHITE, 0);
      S('M-22,-55 Q-26,-68 -13,-67 Q-8,-77 2,-70 Q12,-77 16,-66 Q28,-66 23,-54 Q26,-42 19,-43 Q16,-52 8,-50 Q4,-38 -3,-49 Q-14,-51 -17,-42 Q-25,-44 -22,-55Z', WHITE, 1.5);
      L([-30, 0, 30, 0], 3, BROWN);
    },
    gulal: function () {
      E(0, -4, 74, 14, '#E3B04B'); E(0, -7, 66, 10.5, '#F5CF7C', 1.2);
      [[-46, '#EE4D8B'], [-16, '#FFC02E'], [15, '#38B98A'], [45, '#5570FF']].forEach(function (q, i) { at(q[0], -6, 0, 1, function () { S('M-19,0 Q-11,-25 0,-29 Q11,-25 19,0 Q0,5 -19,0Z', q[1]); S('M-7,-15 Q-3,-23 2,-24', null, 1.8, 'rgba(255,255,255,0.6)'); }); for (var k = 0; k < 6; k++) { var l = (t * 0.33 + k / 6 + i * 0.13) % 1; g.globalAlpha = 0.75 * (1 - l); C(q[0] + sin(k * 9 + i + t * 0.7) * 24 * l, -34 - l * 56, 1.6 + l * 4.4, q[1], 0); } g.globalAlpha = 1; });
    },
    pichkari: function (o) {
      at(0, -22, o.flip ? Math.PI + 0.62 : -0.62, 1, function () {
        L([-46, 0, -20, 0], 5, '#8C93B4'); B(-50, -9, 8, 18, 3, GOLD); B(-24, -11, 52, 22, 6, '#EE4D8B'); B(-12, -11, 7, 22, 0, '#FFC02E', 1); B(8, -11, 7, 22, 0, '#38B98A', 1); S('M28,-7 L42,-3 L42,3 L28,7Z', '#5570FF');
        for (var i = 0; i < 22; i++) { var l = (t * 0.85 + i / 22) % 1; g.globalAlpha = 1 - l * 0.8; C(44 + l * 92, sin(i * 7.7) * 22 * l + (o.flip ? -1 : 1) * 24 * l * l, 2 + 3.6 * l * Math.abs(sin(i * 3)), ['#EE4D8B', '#FFC02E', '#38B98A', '#5570FF'][i % 4], 0); } g.globalAlpha = 1;
      });
    },
    redlantern: function (o) {
      var a = 0.07 * sin(t * 1.1 + (o.seed || 0)), d = o.flip ? -1 : 1;
      B(-3, -150, 6, 152, 2, '#5B3A3A'); S('M0,-146 Q' + 26 * d + ',-164 ' + 44 * d + ',-144', null, 4, '#5B3A3A'); B(-13, -6, 26, 8, 2, '#5B3A3A');
      at(44 * d, -144, a, 1, function () { halo(0, 40, 70, '255,130,70', 0.55 + 0.06 * sin(t * 3)); L([0, 0, 0, 14], 1.5); B(-13, 13, 26, 7, 2, GOLD); E(0, 42, 31, 24, '#DF3B3F'); E(0, 42, 17, 24, null, 1.2, 0, 'rgba(120,10,20,0.6)'); L([0, 18, 0, 66], 1.2, 'rgba(120,10,20,0.6)'); B(-13, 64, 26, 7, 2, GOLD); at(0, 71, a, 1, function () { L([0, 0, 0, 12], 1.5, '#C9372F'); B(-3.5, 11, 7, 6, 1, GOLD, 1); for (var i = -2; i < 3; i++) L([i * 1.5, 17, i * 2.3, 35], 1.5, '#DF3B3F'); }); });
    },
    crackers: function () {
      B(-2.5, -112, 5, 112, 2, '#7A5138'); L([0, -110, 24, -110], 4, '#7A5138');
      for (var i = 0; i < 9; i++) at(24 + (i % 2 ? 6 : -6), -102 + i * 9.5, (i % 2 ? -0.5 : 0.5) + 0.05 * sin(t * 6 + i), 1, function () { B(-4, -7, 8, 15, 2, '#DF3B3F', 1.2); B(-4, -7, 8, 3.6, 1, GOLD, 0.8); });
      var p = (t * 1.7) % 1; halo(24, -10, 30, '255,190,80', 0.7 * (1 - p)); for (i = 0; i < 9; i++) L([24 + cos(i * 0.7) * 8 * p, -10 + sin(i * 0.7) * 8 * p, 24 + cos(i * 0.7) * 22 * p, -10 + sin(i * 0.7) * 22 * p], 2 * (1 - p), '#FFB13C');
    },
    letter: function () {
      at(0, 0, -0.05, 1, function () { B(-36, -48, 72, 48, 4, '#FFF1F4'); S('M-36,-46 L0,-19 L36,-46', null, 1.7); at(0, -20, 0, 1 + 0.08 * Math.max(0, sin(t * 3.2)), function () { heartPath(11); g.fillStyle = '#E5466F'; g.fill(); ink(1.3); }); });
    },
    trishul: function () {
      S('M-54,2 Q-50,-16 -30,-15 Q-20,-30 0,-24 Q22,-31 31,-15 Q50,-15 54,2Z', '#AEB6CC'); halo(0, -118, 66, '190,206,255', 0.5);
      B(-3, -132, 6, 116, 2, '#8A93B5'); S('M0,-172 Q7,-154 3,-132 L-3,-132 Q-7,-154 0,-172Z', '#C7CEE6'); S('M-4,-128 Q-27,-128 -27,-161 Q-15,-151 -16,-141 Q-12,-134 -4,-134Z', '#C7CEE6'); S('M4,-128 Q27,-128 27,-161 Q15,-151 16,-141 Q12,-134 4,-134Z', '#C7CEE6');
      at(0, -100, 0.16 + 0.12 * sin(t * 2.2), 1, function () { S('M-17,-12 L17,-12 L5,0 L17,12 L-17,12 L-5,0Z', '#C4693D'); E(0, -12, 17, 4, CREAM, 1.3); E(0, 12, 17, 4, '#A9552F', 1.3); g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(24, 2, 21 + 5 * sin(t * 4.4), 13); ink(1.3); C(21 + 5 * sin(t * 4.4), 14, 2.6, CREAM, 1); }); S('M-3,-116 Q14,-106 10,-88', null, 2.4, RED);
      [[-28, -14, -0.5], [26, -13, 0.4]].forEach(function (q) { at(q[0], q[1], q[2], 1, function () { [-0.9, 0, 0.9].forEach(function (a) { at(0, 0, a, 1, function () { S('M0,0 Q-7,-10 0,-21 Q7,-10 0,0Z', LEAF, 1.1); }); }); }); });
    },
    bunny: function () {
      var h = 2 * Math.max(0, sin(t * 1.4)), tw = sin(t * 2.7) > 0.8 ? 0.16 * sin(t * 24) : 0;
      C(-27, -17, 8.5, WHITE, 1.4); E(0, -24, 27, 24, WHITE);
      at(6, -66 - h, -0.16 + tw, 1, function () { E(0, -22, 7.2, 22, WHITE); E(0, -21, 3.4, 15, '#F9C4D3', 0); }); at(20, -64 - h, 0.24 - tw, 1, function () { E(0, -20, 7, 21, WHITE); E(0, -19, 3.4, 14, '#F9C4D3', 0); });
      C(13, -53 - h, 18, WHITE); C(8, -56 - h, 2.3, INK, 0); C(21, -56 - h, 2.3, INK, 0); S('M12,-50 L18,-50 L15,-46Z', '#EE86AB', 1); C(3, -49 - h, 3.2, 'rgba(240,130,150,0.4)', 0); C(26, -49 - h, 3.2, 'rgba(240,130,150,0.4)', 0);
      E(8, -4, 11, 5.5, WHITE, 1.4); E(24, -5, 8, 5, WHITE, 1.4); E(18, -24, 6, 8, WHITE, 1.3, 0.4);
    },
    basket: function () {
      S('M-33,-32 Q0,-94 33,-32', null, 5.4, BROWN); S('M-33,-32 Q0,-94 33,-32', null, 2.2, '#D8A878');
      [[-20, -37, '#8E9BF7', -0.3], [0, -43, '#F9A8C0', 0.1], [19, -37, '#7FCFB0', 0.35], [-9, -34, GOLD, 0.2], [10, -33, '#F28C73', -0.2]].forEach(function (e) { at(e[0], e[1], e[3], 1, function () { E(0, 0, 11, 14.5, e[2]); S('M-10,-3 Q-5,-7 0,-3 T10,-3', null, 2, WHITE); C(-4, 5, 1.6, WHITE, 0); C(4, 5, 1.6, WHITE, 0); }); });
      S('M-37,-31 L37,-31 L29,0 Q0,4 -29,0Z', '#D29A63'); for (var i = 0; i < 3; i++) L([-35 + i * 2.6, -23 + i * 8, 35 - i * 2.6, -23 + i * 8], 1.2, 'rgba(90,50,25,0.55)'); for (i = -3; i < 4; i++) L([i * 10, -31, i * 8, 0], 1.2, 'rgba(90,50,25,0.55)');
    },
    tulips: function (o) {
      (o.n || [[-22, 48, RED], [-7, 62, GOLD], [9, 52, PINK], [24, 60, PURPLE]]).forEach(function (q, i) { at(q[0], 0, 0.045 * sin(t * 1.3 + i * 0.9 + q[0]), 1, function () { L([0, 0, 0, -q[1]], 2.6, LEAF); S('M0,0 Q-15,-14 -12,-32 Q-2,-20 0,-4Z', '#63B47F', 1.1); at(0, -q[1], 0, 1, function () { S('M-10,-1 Q-13,-14 -9,-22 L-4,-14 L0,-24 L4,-14 L9,-22 Q13,-14 10,-1 Q0,6 -10,-1Z', q[2]); }); }); });
    },
    gudi: function () {
      B(-3.5, -160, 7, 162, 3, '#C99B5B'); for (var i = 1; i < 5; i++) L([-3.5, -i * 32, 3.5, -i * 32], 1.3);
      g.beginPath(); var w = 5 * sin(t * 1.6); g.moveTo(-18, -138); g.quadraticCurveTo(0, -146, 18, -138); g.quadraticCurveTo(28 + w, -104, 21 + w, -66); g.quadraticCurveTo(12 + w, -74, 4 + w * 0.8, -66); g.quadraticCurveTo(-6 + w * 0.7, -74, -15 + w * 0.6, -66); g.quadraticCurveTo(-26, -104, -18, -138); g.closePath(); g.fillStyle = '#D8437E'; g.fill(); ink(); S('M-20,-124 Q0,-131 20,-124', null, 3, GOLD); g.beginPath(); g.moveTo(-18 + w * 0.6, -76); g.quadraticCurveTo(3 + w * 0.8, -83, 22 + w, -76); ink(3.4, GOLD);
      for (i = 0; i < 9; i++) { var a = Math.PI * i / 8; mari(cos(a) * 17, -138 + sin(a) * 30, 5, i % 2 ? GOLD : ORANGE); }
      [-1, 1].forEach(function (d) { for (var k = 0; k < 3; k++) at(d * 6, -142, d * (0.7 + k * 0.4), 1, function () { S('M0,0 Q-5,-12 0,-25 Q5,-12 0,0Z', LEAF, 1); }); });
      S('M-13,-142 Q-22,-162 -8,-171 L8,-171 Q22,-162 13,-142Z', '#D9864A'); E(0, -142, 14, 3.4, '#B9652F'); S('M-9,-157 Q-5,-163 1,-164', null, 2, 'rgba(255,255,255,0.7)');
    },
    wheat: function (o) {
      for (var i = 0; i < 13; i++) at(0, -20, (i - 6) * 0.115 + 0.025 * sin(t * 1.2 + i * 0.5), 1, function () { var h = 84 - Math.abs(i - 6) * 3.4; L([0, 18, 0, -h + 26], 2, '#CF9A3D'); for (var k = 0; k < 6; k++) { E(-3.4, -h + 26 - k * 6, 2.6, 4.6, '#EDBC52', 0.8, 0.5); E(3.4, -h + 26 - k * 6, 2.6, 4.6, '#EDBC52', 0.8, -0.5); } E(0, -h - 12, 2.5, 5, '#EDBC52', 0.8); });
      S('M-14,2 L-8,-24 L8,-24 L14,2Z', '#DDAA49', 1.4); B(-12, -30, 24, 9, 3, RED); C(0, -25, 4, GOLD, 1.1);
    },
    dhol: function (o) {
      var hit = Math.max(0, sin(t * 6)), hit2 = Math.max(0, sin(t * 6 + 2.4));
      at(0, -30, -0.1, 1, function () {
        S('M-36,-22 Q0,-34 36,-22 L36,22 Q0,34 -36,22Z', o.c || '#C9473F'); g.beginPath(); for (var i = 0; i < 6; i++) { g.moveTo(-36 + i * 12, -23 - sin(i / 6 * Math.PI) * 5); g.lineTo(-30 + i * 12, 24 + sin(i / 6 * Math.PI) * 5); g.lineTo(-24 + i * 12, -23 - sin((i + 1) / 6 * Math.PI) * 5); } ink(1.7, '#FFE3A6');
        E(-36, 0, 9, 23, CREAM); E(36, 0, 9, 23, CREAM); E(-36, 0, 4, 11, '#D9B98A', 0); E(36, 0, 4, 11, '#6B4A3C', 0);
        at(-62, -30, 0.75 - hit * 0.4, 1, function () { L([0, 0, 25, 24], 3.6, '#A5713F'); C(26, 25, 3.4, '#E8C28D', 1); }); at(62, -30, -0.75 + hit2 * 0.4, 1, function () { L([0, 0, -25, 24], 3.6, '#A5713F'); C(-26, 25, 3.4, '#E8C28D', 1); });
      }); L([-24, 0, -18, -9], 3, INK); L([24, 0, 18, -9], 3, INK);
    },
    lotus: function (o) {
      var b = 2 * sin(t * 1.1 + (o.seed || 0)); for (var i = 0; i < 3; i++) { var l = (t * 0.22 + i / 3) % 1; g.globalAlpha = 0.6 * (1 - l); E(0, 0, 34 + l * 46, (34 + l * 46) * 0.2, null, 1.4, 0, '#7FA9CF'); } g.globalAlpha = 1;
      at(0, -4 + b, 0, 1, function () { E(0, 1, 38, 8, '#63B08B'); [[-1.15, 26], [1.15, 26], [-0.75, 31], [0.75, 31]].forEach(function (q) { at(0, 0, q[0], 1, function () { S('M0,0 Q-12,' + -q[1] * 0.55 + ' 0,' + -q[1] * 1.15 + ' Q12,' + -q[1] * 0.55 + ' 0,0Z', '#E884AE'); }); }); flame(0, -24, 20, o.seed || 0); [-0.38, 0.38].forEach(function (a) { at(0, 0, a, 1, function () { S('M0,0 Q-13,-17 0,-35 Q13,-17 0,0Z', '#F3A3C2'); }); }); S('M0,1 Q-14,-13 0,-29 Q14,-13 0,1Z', '#F9C1D6'); });
    },
    rakhi: function () {
      g.beginPath(); g.moveTo(-94, -3); g.bezierCurveTo(-74, -26 + 3 * sin(t * 1.3), -56, 6, -30, -28); ink(4.4, RED); g.beginPath(); g.moveTo(94, -3); g.bezierCurveTo(74, -26 + 3 * sin(t * 1.3 + 1), 56, 6, 30, -28); ink(4.4, RED); [-94, 94].forEach(function (x) { for (var i = -2; i < 3; i++) L([x, -3, x + (x < 0 ? -13 : 13), -3 + i * 3.4], 1.6, GOLD); }); [[-58, -11], [58, -11]].forEach(function (p) { C(p[0], p[1], 4.4, GOLD, 1.2); });
      at(0, -38, 0.05 * sin(t), 1, function () { for (var i = 0; i < 14; i++) { var a = i * TAU / 14; E(cos(a) * 29, sin(a) * 29, 10, 6.4, i % 2 ? '#E9456F' : GOLD, 1.2, a); } C(0, 0, 24, '#E9456F'); C(0, 0, 18, GOLD, 1.3); for (i = 0; i < 10; i++) { a = i * TAU / 10; C(cos(a) * 14, sin(a) * 14, 2.6, WHITE, 0.8); } flowerHead(0, 0, 11, '#7E6BE0', WHITE, 8); halo(-7, -9, 9, '255,255,255', 0.5 + 0.4 * sin(t * 2.6)); });
    },
    laddoo: function () {
      [[-20, -23], [0, -23], [20, -23], [-10, -38], [10, -38], [0, -52]].forEach(function (p) { C(p[0], p[1], 11.4, '#F2A23A', 1.5); for (var i = 0; i < 5; i++) C(p[0] + sin(i * 2.4) * 6, p[1] + cos(i * 2.4) * 6, 1.4, i % 2 ? '#C9701C' : '#FFD98A', 0); });
      S('M-40,-20 L40,-20 Q34,2 0,2 Q-34,2 -40,-20Z', '#D8A640'); E(0, -20, 40, 5, null); S('M-29,-8 Q0,0 29,-8', null, 1.6, '#FFEBAE');
    },
    boat: function () {
      E(0, 4, 158, 13, '#BFE0EE', 1.4, 0, 'rgba(70,120,175,0.55)');
      at(0, -8 + 2.5 * sin(t * 1.2), 0.015 * sin(t * 1.2 + 1), 1, function () {
        for (var i = 0; i < 7; i++) { var x = -58 + i * 20, a = 0.32 * sin(t * 2.6); L([x + 3, -21, x + 15 + a * 22, 6], 2.2, '#8A5B3A'); C(x, -36, 5, '#8B5A3C', 1.2); S('M' + (x - 7) + ',-14 Q' + x + ',-36 ' + (x + 7) + ',-14Z', i % 2 ? WHITE : '#F4D27A', 1.2); }
        S('M-126,-86 Q-104,-78 -92,-36 Q-60,-14 20,-12 Q74,-12 104,-30 L118,-37 Q112,-8 72,2 Q0,12 -72,2 Q-114,-8 -126,-86Z', '#7B4A34'); S('M-92,-30 Q-60,-9 20,-7 Q74,-7 106,-26', null, 2.6, GOLD); C(-119, -76, 4.4, GOLD, 1.2); C(-111, -62, 3.4, GOLD, 1); C(-105, -49, 2.8, GOLD, 1); at(-125, -86, 0.1 * sin(t * 3), 1, function () { S('M0,0 L-3,-20 L15,-13 L0,-7Z', RED, 1.2); });
      });
      for (var i = 0; i < 2; i++) { g.beginPath(); for (var x = -130; x <= 130; x += 6) g[x === -130 ? 'moveTo' : 'lineTo'](x, i * 5 + sin(x * 0.09 + t * 2 + i) * 2.2); ink(1.7, 'rgba(70,120,175,0.6)'); }
    },
    matki: function () {
      [-54, 54].forEach(function (x) { B(x - 3.4, -152, 7, 153, 3, '#C99B5B'); for (var i = 1; i < 5; i++) L([x - 3.4, -i * 30, x + 3.4, -i * 30], 1.2); }); S('M-54,-146 Q0,-122 54,-146', null, 2.4, '#8A6137');
      for (var i = 0; i < 11; i++) { var u = i / 10; mari(-54 + 108 * u, -146 + 48 * u * (1 - u) + 3, 5, i % 2 ? GOLD : ORANGE); }
      at(0, -132, 0.09 * sin(t * 1.3), 1, function () { L([0, 0, -13, 21], 1.7, '#8A6137'); L([0, 0, 13, 21], 1.7, '#8A6137'); E(0, 45, 29, 26, CLAY); S('M-25,34 Q0,44 25,34', null, 2.4, WHITE); for (var i = -2; i < 3; i++) C(i * 9, 50 - Math.abs(i), 2.4, GOLD, 0); E(0, 20, 16, 5, '#D88052'); S('M-15,19 Q-11,8 0,11 Q11,7 15,19 Q12,31 7,23 Q2,30 -3,23 Q-10,29 -15,19Z', '#FFFBEE', 1.4); });
    },
    flute: function (o) {
      at(0, -6, o.flip ? -0.36 : 0.36, 1, function () {
        at(-30, -5, -0.62 + 0.05 * sin(t * 1.4), 1, function () { S('M0,0 Q4,-32 0,-62', null, 2, '#8A7A3A'); for (var i = 0; i < 17; i++) { var a = -1.5 + 3 * i / 16; S('M0,-50 L' + (sin(a) * 27).toFixed(1) + ',' + (-70 - cos(a) * 25).toFixed(1), null, 1.9, i % 2 ? '#2F9C84' : '#5DB56A'); } E(0, -76, 13, 16, '#C69A3C', 1.1); E(0, -75, 9, 11, '#2BB1B8', 1); E(0, -73, 5, 6, '#24308F', 0); });
        B(-62, -6, 124, 11, 5, '#E3B04B'); for (var i = 0; i < 6; i++) C(-12 + i * 12, -1, 2.3, '#7A4A20', 0); L([-46, -6, -46, 5], 3.4, RED); L([50, -6, 50, 5], 3.4, RED);
      });
    },
    modak: function () {
      at(-28, -2, -0.95, 1, function () { S('M0,0 Q-15,-30 0,-68 Q15,-30 0,0Z', '#5BB077'); L([0, -4, 0, -58], 1, '#2F7D55'); }); at(28, -2, 0.95, 1, function () { S('M0,0 Q-15,-30 0,-68 Q15,-30 0,0Z', '#5BB077'); L([0, -4, 0, -58], 1, '#2F7D55'); });
      E(0, -6, 56, 10, '#E3B04B'); E(0, -9, 48, 7, '#F5D07E', 1.2);
      [[-15, -30], [15, -30], [-31, -9], [0, -9], [31, -9], [0, -47]].sort(function (a, b) { return a[1] - b[1]; }).forEach(function (p) { at(p[0], p[1], 0, 1, function () { S('M-14,0 Q-19,-14 -2,-28 Q0,-32 2,-28 Q19,-14 14,0 Q0,6 -14,0Z', '#FFF6E3'); S('M0,-28 Q-9,-14 -7,1 M0,-28 Q9,-14 7,1 M0,-28 L0,3', null, 1, 'rgba(150,110,60,0.6)'); }); });
    },
    garbo: function () {
      halo(0, -32, 84, '255,176,72', 0.5 + 0.08 * sin(t * 4)); E(0, -31, 34, 31, '#C4573F'); B(-17, -69, 34, 11, 4, '#D9704F'); [-0.5, 0, 0.5].forEach(function (a, i) { at(0, -68, a, 1, function () { S('M0,0 Q-6,-13 0,-25 Q6,-13 0,0Z', LEAF, 1.1); }); }); C(0, -84, 10, '#9A6644', 1.4);
      for (var r = 0; r < 3; r++) for (var i = -3; i < 4; i++) { var x = i * 9 + (r % 2) * 4.5, y = -46 + r * 14; if (Math.hypot(x / 30, (y + 31) / 27) < 0.88) C(x, y, 2.9, 'rgba(255,' + Math.round(208 + 30 * sin(t * 5 + i + r)) + ',110,1)', 0); } S('M-31,-39 Q0,-29 31,-39 M-32,-21 Q0,-11 32,-21', null, 2, WHITE);
    },
    dandiya: function () {
      var c = Math.max(0, sin(t * 3)) * 0.16; [[-0.52 + c, RED, GOLD], [0.52 - c, '#3E63F0', PINK]].forEach(function (q, k) { at(0, -48, q[0], 1, function () { B(-4, -56, 8, 104, 4, q[1]); for (var i = 0; i < 5; i++) B(-4, -46 + i * 20, 8, 6, 0, q[2], 0.9); for (i = -2; i < 3; i++) { g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(i * 5, -66, i * 7 + 3 * sin(t * 3 + i), -77); ink(2, [GOLD, RED, GREEN, PINK, '#3E63F0'][i + 2]); } }); }); star(0, -50 - c * 40, 5 + c * 34, '#FFE58A', 0);
    },
    pumpkin: function (o) {
      var s = o.s || 1, f = 0.72 + 0.28 * sin(t * 9 + (o.seed || 0)) * sin(t * 5.7); at(0, 0, 0, s, function () {
        if (o.face) halo(0, -26, 76, '255,160,50', 0.35 + 0.22 * f);
        E(-19, -25, 18, 25, '#E4782B'); E(19, -25, 18, 25, '#E4782B'); E(-9, -26, 17, 27, '#EF8A35'); E(9, -26, 17, 27, '#EF8A35'); E(0, -26, 13, 28, '#F59A44'); S('M-4,-52 Q-3,-65 8,-69 L13,-63 Q5,-60 5,-52Z', '#5E8F57'); S('M5,-56 Q21,-66 25,-54 Q15,-51 5,-54Z', LEAF, 1.2);
        if (o.face) { var c = 'rgb(255,' + Math.round(196 + 40 * f) + ',' + Math.round(70 + 50 * f) + ')'; S('M-21,-31 L-12,-43 L-5,-31Z', c, 1.5); S('M21,-31 L12,-43 L5,-31Z', c, 1.5); S('M-23,-21 Q0,-10 23,-21 L16,-11 L10,-14 L6,-6 L0,-11 L-6,-6 L-10,-14 L-16,-11Z', c, 1.5); }
      });
    },
    ghost: function () {
      var y = -62 + 6 * sin(t * 1.4), i; g.globalAlpha = 0.93; g.beginPath(); g.moveTo(-25, y + 34); g.bezierCurveTo(-29, y - 24, -19, y - 42, 0, y - 42); g.bezierCurveTo(19, y - 42, 29, y - 24, 25, y + 34); for (i = 0; i < 4; i++) g.quadraticCurveTo(25 - i * 12.5 - 3, y + 48 + 4 * sin(t * 4 + i), 25 - (i + 1) * 12.5, y + 34 + 2 * sin(t * 4 + i)); g.closePath(); g.fillStyle = WHITE; g.fill(); g.globalAlpha = 1; ink();
      E(-8, y - 16, 3.4, 5, INK, 0); E(8, y - 16, 3.4, 5, INK, 0); E(0, y - 3, 4, 5.5 + sin(t * 2), INK, 0); C(-15, y - 7, 3.4, 'rgba(240,130,150,0.45)', 0); C(15, y - 7, 3.4, 'rgba(240,130,150,0.45)', 0);
    },
    baretree: function () {
      S('M-10,2 Q-5,-32 -9,-62 Q-22,-86 -46,-92 Q-28,-92 -16,-84 Q-24,-108 -38,-120 Q-14,-110 -7,-84 Q-3,-112 6,-138 Q7,-108 4,-88 Q18,-104 40,-110 Q20,-94 10,-72 Q24,-78 38,-74 Q18,-68 9,-54 Q7,-28 13,2Z', (dark ? '#7C70A6' : '#4A3F5E')); L([-30, -91, -36, -104], 2.4, (dark ? '#7C70A6' : '#4A3F5E')); L([24, -103, 26, -118], 2.4, (dark ? '#7C70A6' : '#4A3F5E'));
    },
    candle: function (o) { var h = o.h || 44; B(-7, -h, 14, h, 2, o.c || CREAM); S('M-7,' + (-h + 2) + ' Q-4,' + (-h + 13) + ' -2,' + (-h + 3) + ' Q2,' + (-h + 9) + ' 7,' + (-h + 1) + ' L7,' + -h + ' L-7,' + -h + 'Z', WHITE, 1); L([0, -h, 0, -h - 5], 1.6); flame(0, -h - 3, 21, (o.seed || 0) * 1.9); },
    menorah: function (o) {
      var lit = o.lit === undefined ? 8 : o.lit, i; [1, 2, 3, 4].forEach(function (k) { var r = k * 17; g.beginPath(); g.moveTo(-r, -72); g.bezierCurveTo(-r, -72 + r * 1.05, r, -72 + r * 1.05, r, -72); ink(6.6); ink(3.8, GOLD); }); B(-3.4, -84, 7, 78, 2, GOLD); S('M-25,2 Q-18,-10 0,-10 Q18,-10 25,2Z', GOLD);
      for (i = -4; i <= 4; i++) { var x = i * 17, top = i ? -72 : -86, order = i > 0 ? 5 - i : 4 - i; B(x - 5, top - 4, 10, 6, 1, GOLD, 1.2); B(x - 3, top - 25, 6, 21, 1, i ? '#6E8BFF' : WHITE, 1.2); if (!i || order <= lit) flame(x, top - 25, 15, i * 1.3); }      // added from the right, as is the custom
    },
    dreidel: function () { var a = t * 5; at(0, 0, 0.09 * sin(t * 2), 1, function () { var w = 17 + 4 * Math.abs(sin(a)); B(-2.6, -62, 5.2, 17, 2, '#C99B5B'); g.beginPath(); g.moveTo(-w, -46); g.lineTo(w, -46); g.lineTo(w, -20); g.lineTo(0, 0); g.lineTo(-w, -20); g.closePath(); g.fillStyle = '#4F6BFF'; g.fill(); ink(); var x = w * cos(a) * 0.95; if (Math.abs(x) < w - 1) L([x, -46, x, -20 + 0], 1.5, WHITE); star(0, -33, 7, WHITE, 0); }); },
    mosque: function (o) {
      var c1 = '#58A79F', c2 = '#6DB8B0', c3 = '#4A958E';
      function dome(x, y, r, c) { at(x, y, 0, 1, function () { S('M' + -r + ',0 Q' + -r * 1.28 + ',' + -r * 0.75 + ' ' + -r * 0.42 + ',' + -r * 1.12 + ' Q0,' + -r * 1.35 + ' 0,' + -r * 1.6 + ' Q0,' + -r * 1.35 + ' ' + r * 0.42 + ',' + -r * 1.12 + ' Q' + r * 1.28 + ',' + -r * 0.75 + ' ' + r + ',0Z', c); L([0, -r * 1.6, 0, -r * 1.6 - 9], 2, '#D9A53A'); g.beginPath(); g.arc(0, -r * 1.6 - 15, 5.4, 0.6, TAU - 1.7); ink(2.4, '#E2AE40'); }); }
      function tower(x) { B(x - 7, -122, 14, 122, 1, c2); B(x - 10, -126, 20, 6, 1, c1, 1.3); B(x - 10, -82, 20, 6, 1, c1, 1.3); dome(x, -126, 8.4, c3); B(x - 2.6, -110, 5.2, 14, 2.6, '#FFE08A', 1); B(x - 2.6, -66, 5.2, 14, 2.6, '#FFE08A', 1); }
      halo(0, -60, 150, '255,226,150', 0.3); dome(0, -72, 31, c2); dome(-46, -48, 17, c1); dome(46, -48, 17, c1); B(-68, -48, 136, 48, 1, c1); B(-33, -74, 66, 74, 1, c2); tower(-80); tower(80);
      S('M-15,0 L-15,-32 Q-15,-47 0,-56 Q15,-47 15,-32 L15,0Z', '#FFE08A'); S('M-9,0 L-9,-29 Q-9,-39 0,-46 Q9,-39 9,-29 L9,0Z', '#F0AF45', 1.1); [-54, -42, 42, 54].forEach(function (x) { S('M' + (x - 4) + ',-12 L' + (x - 4) + ',-27 Q' + (x - 4) + ',-32 ' + x + ',-35 Q' + (x + 4) + ',-32 ' + (x + 4) + ',-27 L' + (x + 4) + ',-12Z', '#FFE08A', 1); });
    },
    fanoos: function (o) {
      var c = o.c || '#7B5FC9', a = 0.05 * sin(t * 1.2 + (o.seed || 0)); at(0, 0, 0, o.s || 1, function () {
        halo(0, -36, 74, '255,206,110', 0.55 + 0.08 * sin(t * 3.3 + (o.seed || 0))); B(-19, -7, 38, 8, 2, '#D9A53A'); S('M-16,-7 L-21,-46 L21,-46 L16,-7Z', '#FFE7A3'); S('M-16,-7 L-21,-46 L-7,-46 L-5,-7Z M5,-7 L7,-46 L21,-46 L16,-7Z', c); flame(0, -13, 17, o.seed || 0); L([0, -46, 0, -34], 1); S('M-23,-46 L23,-46 Q19,-62 0,-73 Q-19,-62 -23,-46Z', c); S('M-15,-52 Q0,-58 15,-52', null, 2, GOLD); C(0, -79, 6.4, null, 2.4, '#D9A53A'); C(-13, -27, 2.4, GOLD, 0.8); C(13, -27, 2.4, GOLD, 0.8);
      });
    },
    crescent: function () {      // hung on a thread, turning a little
      at(0, -176, 0.05 * sin(t * 0.9), 1, function () { L([0, -40, 0, 0], 1.2, thread(0.5)); halo(0, 32, 82, '255,214,110', 0.5 + 0.1 * sin(t * 1.7)); S('M14,4 A31,31 0 1 0 28,46 A25,25 0 1 1 14,4Z', '#F6C552'); at(15, 25, 0.1 * sin(t * 1.6), 1, function () { star(0, 0, 9, '#F6C552', 1.5); }); });
    },
    cherry: function () {
      S('M-10,2 Q-6,-26 -14,-48 Q-24,-62 -36,-68 L-32,-74 Q-16,-68 -6,-56 Q-4,-78 4,-94 L11,-92 Q7,-72 8,-52 Q20,-60 32,-64 L35,-58 Q18,-48 11,-32 Q8,-14 12,2Z', '#8A5A48');
      [[-38, -84, 25], [-12, -103, 28], [20, -106, 27], [42, -78, 24], [2, -76, 21], [-26, -66, 17]].forEach(function (b, i) { at(b[0] + 1.5 * sin(t * 0.9 + i), b[1] + sin(t * 1.1 + i), 0, 1, function () { C(0, 0, b[2], i % 2 ? '#F7B7CD' : '#F9C9DA'); }); });
      [[-46, -90], [-30, -78], [-16, -112], [0, -98], [16, -118], [30, -102], [46, -84], [36, -70], [4, -78], [-22, -96], [-26, -64], [22, -90]].forEach(function (p, i) { flowerHead(p[0], p[1], 6.4, i % 3 ? '#FFFFFF' : '#F08FB2', GOLD, 5); });
    },
    butterfly: function (o) {
      var s = o.seed || 0, x = 46 * sin(t * 0.5 + s) + 14 * sin(t * 1.3 + s), y = -78 + 24 * sin(t * 0.8 + s * 2), f = 0.35 + 0.65 * Math.abs(sin(t * 8 + s));
      at(x, y, 0.3 * cos(t * 0.5 + s), 1, function () { [-1, 1].forEach(function (d) { at(0, 0, 0, d * f, function () { E(9, -6, 9, 7.4, o.c || '#6C82FF', 1.2, -0.5); E(7, 6, 6, 5, o.c2 || '#F6BE45', 1.1, 0.5); }, 1); }); E(0, 0, 1.7, 8, INK, 0); L([0, -7, -4, -14], 1); L([0, -7, 4, -14], 1); });
    },
    grass: function (o) { for (var i = 0; i < 7; i++) { var a = (i - 3) * 0.2 + 0.05 * sin(t * 1.5 + i + (o.seed || 0)); at((i - 3) * 4.4, 0, a, 1, function () { S('M-2.6,0 Q-1.5,-13 0,-' + (18 + (i * 7) % 11) + ' Q2,-13 2.6,0Z', i % 2 ? '#5FAE74' : '#7CC48C', 0.9); }); } },
    sunflower: function (o) {
      var h = o.h || 112; at(0, 0, 0.03 * sin(t * 1.1 + (o.seed || 0)), 1, function () { S('M0,0 Q-5,' + -h / 2 + ' 0,' + -h, null, 5.4, '#4E9A5E'); at(0, -h * 0.4, -0.9, 1, function () { S('M0,0 Q-13,-15 0,-37 Q13,-15 0,0Z', '#63B073'); }); at(0, -h * 0.55, 0.95, 1, function () { S('M0,0 Q-12,-14 0,-34 Q12,-14 0,0Z', '#63B073'); });
        at(0, -h, 0.04 * sin(t), 1, function () { for (var i = 0; i < 15; i++) at(0, 0, i * TAU / 15, 1, function () { S('M-5,-13 Q-6,-28 0,-34 Q6,-28 5,-13Z', i % 2 ? '#FFC93E' : '#FFD75F', 1.2); }); C(0, 0, 15, '#7A4A2E'); for (i = 0; i < 12; i++) C(cos(i * 2.4) * Math.sqrt(i) * 3.3, sin(i * 2.4) * Math.sqrt(i) * 3.3, 1.3, '#C98A4B', 0); }); });
    },
    maple: function () {
      S('M-11,2 Q-6,-30 -9,-58 L-26,-78 L-20,-83 L-4,-68 L0,-96 L8,-96 L8,-64 L26,-80 L31,-74 L11,-46 Q8,-18 13,2Z', '#8A5A40'); [[-34, -88, 25, '#E9763A'], [-6, -112, 30, '#F09A3C'], [28, -98, 27, '#DD5A3E'], [44, -72, 19, '#F3B24A'], [6, -82, 23, '#EE8638'], [-22, -66, 17, '#F3B24A']].forEach(function (b, i) { C(b[0] + 1.5 * sin(t * 0.9 + i), b[1] + sin(t + i), b[2], b[3]); });
      for (var i = 0; i < 16; i++) at(sin(i * 5.1) * 44, -88 + cos(i * 3.7) * 32, i, 0.62, function () { leafShape(['#C8432F', '#FFCF6B', '#E9763A'][i % 3]); });
    },
    leafpile: function () { E(0, 0, 50, 11, '#D9883F', 0); for (var i = 0; i < 30; i++) at(sin(i * 12.9) * 46 * (1 - (i % 5) * 0.11), -2 - (i % 5) * 5.4, i * 1.7, 0.95, function () { leafShape(['#E9763A', '#F3B24A', '#C8432F', '#D9883F'][i % 4]); }); },
    mushroom: function (o) { at(0, 0, 0, o.s || 1, function () { S('M-6,0 Q-8,-13 -5,-23 L5,-23 Q8,-13 6,0Z', CREAM); S('M-23,-21 Q-21,-44 0,-45 Q21,-44 23,-21 Q0,-15 -23,-21Z', RED); C(-9, -31, 3.7, WHITE, 0); C(5, -37, 3.2, WHITE, 0); C(13, -27, 2.7, WHITE, 0); }); },
    apples: function () { [[-15, -11], [15, -11], [0, -30]].forEach(function (p, i) { C(p[0], p[1], 13, i === 2 ? '#8FBF57' : '#D9434A'); L([p[0], p[1] - 11, p[0] + 3, p[1] - 19], 2.2, '#6B4A34'); E(p[0] - 5, p[1] - 5, 2.6, 4, 'rgba(255,255,255,0.6)', 0, 0.5); }); }
  };
  function leafShape(c) { S('M0,-12 Q9,-6 7,3 Q4,11 0,13 Q-4,11 -7,3 Q-9,-6 0,-12Z', c, 1.1); L([0, -9, 0, 17], 1, 'rgba(90,40,20,0.6)'); }

  /* ==========================================================================
     Which objects stand where: [object, place across the page 0..1, size, options, place on a phone (left out: not shown there)]
     ========================================================================== */
  var SCENES = {
    winter: { ground: 'snow', at: [['pine', 0.05, 0.92, { snow: 1 }, 0.1], ['pine', 0.13, 0.64, { snow: 1, seed: 2 }], ['snowman', 0.24, 1, {}, 0.36], ['pine', 0.46, 0.56, { snow: 1, seed: 1 }, 0.66], ['pine', 0.93, 1.02, { snow: 1, seed: 3 }, 0.88], ['pine', 0.985, 0.68, { snow: 1, seed: 4 }]] },
    spring: { ground: 'grass', at: [['cherry', 0.06, 1.12, {}, 0.14], ['tulips', 0.17, 1, {}, 0.42], ['grass', 0.23, 1, {}], ['grass', 0.34, 0.9, { seed: 2 }, 0.58], ['butterfly', 0.28, 0.9, {}, 0.5], ['tulips', 0.45, 0.8, { n: [[-10, 50, PINK], [6, 40, GOLD]] }], ['butterfly', 0.9, 0.9, { seed: 3, c: '#F08AB0', c2: '#FFD75F' }], ['tulips', 0.94, 1, { n: [[-14, 58, GOLD], [2, 46, RED], [17, 60, PINK]] }, 0.86], ['grass', 0.985, 1, { seed: 4 }]] },
    summer: { ground: 'grass', at: [['sunflower', 0.03, 1, { h: 100 }, 0.08], ['sunflower', 0.08, 1, { h: 126, seed: 1 }, 0.2], ['sunflower', 0.13, 0.92, { h: 88, seed: 2 }], ['grass', 0.18, 1, {}, 0.36], ['butterfly', 0.22, 0.9, {}, 0.52], ['grass', 0.4, 1, { seed: 3 }, 0.66], ['sunflower', 0.92, 1, { h: 118, seed: 3 }, 0.88], ['sunflower', 0.97, 0.94, { h: 92, seed: 4 }], ['butterfly', 0.88, 0.8, { seed: 2, c: '#F08AB0' }]] },
    fall: { ground: 'leaf', at: [['maple', 0.06, 1.1, {}, 0.14], ['leafpile', 0.17, 1, {}, 0.44], ['mushroom', 0.255, 0.9, {}, 0.64], ['mushroom', 0.285, 0.6, {}], ['pumpkin', 0.45, 0.8, {}], ['maple', 0.945, 1, {}, 0.88], ['pumpkin', 0.885, 0.62, {}]] },
    diwali: { ground: 'earth', at: [['pot', 0.025, 1, {}], ['diya', 0.08, 1.1, {}, 0.12], ['anar', 0.15, 1, {}, 0.3], ['diya', 0.215, 0.92, { seed: 1 }], ['rangoli', 0.315, 1.15, {}, 0.55], ['diya', 0.415, 0.92, { seed: 2 }], ['anar', 0.475, 0.86, { seed: 0.4 }], ['diya', 0.54, 0.86, { seed: 5 }], ['diya', 0.89, 1, { seed: 3 }, 0.88], ['anar', 0.945, 0.9, { seed: 0.7 }], ['pot', 0.99, 0.9, {}]] },
    christmas: { ground: 'snow', at: [['pine', 0.045, 0.98, { snow: 1, lit: 1 }, 0.15], ['gift', 0.118, 1, { c: RED, r: GOLD, snow: 1 }, 0.33], ['gift', 0.146, 0.82, { c: '#4C66F5', r: WHITE, w: 34, h: 40 }], ['snowman', 0.24, 1.08, {}, 0.53], ['gift', 0.42, 0.84, { c: GREEN, r: RED, snow: 1 }], ['pine', 0.49, 0.6, { snow: 1, seed: 1 }], ['gift', 0.885, 0.9, { c: GOLD, r: RED, snow: 1 }, 0.72], ['pine', 0.95, 1.1, { snow: 1, lit: 1, seed: 2 }, 0.89]] },
    hanukkah: { ground: 'snow', at: [['menorah', 0.09, 1, {}, 0.28], ['dreidel', 0.2, 1, {}, 0.6], ['gift', 0.27, 0.8, { c: '#4C66F5', r: WHITE }], ['pine', 0.93, 0.9, { snow: 1 }, 0.88], ['pine', 0.985, 0.6, { snow: 1, seed: 2 }]] },
    newyear: { ground: 'snow', at: [['balloon', 0.03, 1, { c: '#6F83FF', h: 128 }], ['balloon', 0.055, 1, { c: RED, h: 96, seed: 2 }, 0.08], ['year', 0.18, 1, {}, 0.45], ['popper', 0.33, 1, {}, 0.86], ['balloon', 0.45, 1, { c: GOLD, h: 104, seed: 4 }], ['popper', 0.9, 1, { flip: 0 }], ['balloon', 0.945, 1, { c: '#5CC79B', h: 122, seed: 1 }], ['balloon', 0.975, 1, { c: PINK, h: 92, seed: 5 }]] },
    harvest: { ground: 'earth', at: [['bonfire', 0.07, 1.05, {}, 0.6], ['wheat', 0.18, 1, {}], ['pongal', 0.33, 1, {}, 0.24], ['wheat', 0.46, 0.8, {}], ['pot', 0.9, 0.95, {}, 0.88], ['wheat', 0.965, 1, {}]] },
    republic: { ground: 'grass', at: [['pot', 0.05, 1, { c: [ORANGE, WHITE, '#5DB56A'] }, 0.56], ['balloon', 0.13, 1, { c: '#F58A2E', h: 104 }], ['balloon', 0.155, 1, { c: WHITE, h: 122, seed: 2 }, 0.72], ['balloon', 0.18, 1, { c: '#3AA068', h: 98, seed: 4 }], ['flag', 0.31, 1.12, {}, 0.14], ['flag', 0.9, 1.05, {}], ['pot', 0.87, 0.8, { c: [ORANGE, WHITE, '#5DB56A'] }, 0.9]] },
    holi: { ground: 'earth', at: [['pichkari', 0.05, 1, {}, 0.14], ['gulal', 0.2, 1, {}, 0.6], ['pot', 0.33, 0.9, { c: ['#EE4D8B', '#FFC02E'] }], ['pichkari', 0.5, 0.86, { flip: 1 }], ['gulal', 0.92, 0.94, {}]] },
    lunar: { ground: 'earth', at: [['redlantern', 0.03, 1, {}, 0.08], ['crackers', 0.14, 1, {}, 0.5], ['redlantern', 0.27, 0.8, { seed: 2 }], ['pot', 0.42, 0.9, { c: ['#EE86AB', '#DF3B3F'] }], ['redlantern', 0.985, 1, { flip: 1, seed: 1 }, 0.95]] },
    valentine: { ground: 'blush', at: [['balloon', 0.03, 1, { heart: 1, c: '#E5466F', h: 120 }, 0.1], ['balloon', 0.06, 1, { heart: 1, c: '#F58AA6', h: 90, seed: 2 }, 0.22], ['letter', 0.15, 1, {}, 0.52], ['tulips', 0.26, 1, { n: [[-14, 52, '#E5466F'], [2, 62, '#F58AA6'], [17, 48, '#E5466F']] }], ['balloon', 0.93, 1, { heart: 1, c: '#E5466F', h: 104, seed: 4 }, 0.86], ['balloon', 0.965, 1, { heart: 1, c: '#F9B3C6', h: 128, seed: 1 }]] },
    shivaratri: { ground: 'snow', at: [['diya', 0.06, 0.95, {}], ['diya', 0.17, 0.85, { seed: 2 }, 0.48], ['trishul', 0.31, 1, {}, 0.2], ['diya', 0.44, 0.85, { seed: 5 }, 0.68], ['trishul', 0.945, 0.9, {}], ['diya', 0.885, 0.9, { seed: 4 }, 0.88]] },
    easter: { ground: 'grass', at: [['tulips', 0.035, 1, {}, 0.1], ['bunny', 0.12, 1.05, {}, 0.34], ['basket', 0.22, 1, {}, 0.64], ['grass', 0.3, 1, {}], ['butterfly', 0.36, 0.8, {}], ['tulips', 0.94, 1.05, {}, 0.9], ['bunny', 0.875, 0.8, {}]] },
    ugadi: { ground: 'earth', at: [['rangoli', 0.08, 1.1, {}, 0.5], ['pot', 0.2, 0.95, {}], ['gudi', 0.31, 1.02, {}, 0.14], ['pot', 0.42, 0.8, {}], ['pot', 0.89, 0.95, {}, 0.86], ['gudi', 0.965, 0.95, {}]] },
    baisakhi: { ground: 'earth', at: [['wheat', 0.04, 1.2, {}, 0.12], ['dhol', 0.15, 1.05, {}, 0.46], ['wheat', 0.26, 0.9, {}, 0.74], ['wheat', 0.91, 1.1, {}], ['dhol', 0.965, 0.8, { c: '#3F7FC0' }]] },
    buddha: { ground: 'water', at: [['lotus', 0.06, 1.1, {}, 0.16], ['lotus', 0.17, 0.8, { seed: 2 }, 0.5], ['lotus', 0.3, 1, { seed: 4 }], ['lotus', 0.44, 0.76, { seed: 1 }], ['lotus', 0.92, 1.05, { seed: 3 }, 0.84], ['lotus', 0.985, 0.7, { seed: 6 }]] },
    independence: { ground: 'grass', at: [['balloon', 0.05, 1, { c: '#F58A2E', h: 104 }], ['balloon', 0.075, 1, { c: WHITE, h: 122, seed: 2 }, 0.52], ['balloon', 0.1, 1, { c: '#3AA068', h: 98, seed: 4 }, 0.64], ['pot', 0.19, 0.95, { c: [ORANGE, WHITE, '#5DB56A'] }], ['flag', 0.31, 1.12, {}, 0.14], ['flag', 0.9, 1.05, {}], ['pot', 0.87, 0.8, { c: [ORANGE, WHITE, '#5DB56A'] }, 0.9]] },
    rakhi: { ground: 'earth', at: [['rakhi', 0.1, 1, {}, 0.3], ['laddoo', 0.245, 0.95, {}, 0.74], ['diya', 0.33, 0.9, {}], ['gift', 0.89, 0.95, { c: '#E9456F', r: GOLD }], ['laddoo', 0.955, 0.9, {}]] },
    onam: { ground: 'grass', at: [['boat', 0.12, 0.98, {}, 0.36], ['rangoli', 0.32, 1.2, { c: ['#FFFFFF', '#FFC02E', '#E9456F', '#EF8C32', '#8E68CC'] }, 0.82], ['pot', 0.92, 1, {}], ['diya', 0.98, 0.9, {}]] },
    krishna: { ground: 'grass', at: [['matki', 0.08, 1, {}, 0.24], ['flute', 0.22, 0.95, {}, 0.68], ['pot', 0.33, 0.85, {}], ['matki', 0.93, 0.96, {}]] },
    ganesh: { ground: 'earth', at: [['modak', 0.08, 1.05, {}, 0.24], ['diya', 0.16, 0.9, {}], ['dhol', 0.235, 1, {}, 0.6], ['pot', 0.33, 0.9, { c: ['#D9434A', GOLD] }, 0.9], ['modak', 0.92, 0.95, {}], ['diya', 0.985, 0.85, { seed: 3 }]] },
    navratri: { ground: 'earth', at: [['garbo', 0.06, 1.05, {}, 0.18], ['dandiya', 0.16, 1, {}, 0.48], ['dhol', 0.26, 0.95, {}, 0.8], ['diya', 0.36, 0.85, {}], ['dandiya', 0.89, 0.95, {}], ['garbo', 0.955, 1, {}]] },
    halloween: { ground: 'leaf', at: [['baretree', 0.05, 1.1, {}, 0.13], ['pumpkin', 0.125, 1, { face: 1 }, 0.38], ['pumpkin', 0.17, 0.66, { face: 1, seed: 2 }], ['ghost', 0.25, 1, {}, 0.63], ['pumpkin', 0.45, 0.72, {}], ['pumpkin', 0.885, 0.9, { face: 1, seed: 3 }, 0.87], ['baretree', 0.955, 1, {}]] },
    gurpurab: { ground: 'earth', at: [['candle', 0.03, 1, { h: 58 }, 0.08], ['candle', 0.05, 1, { h: 40, seed: 2 }, 0.14], ['diya', 0.1, 1, {}, 0.34], ['pot', 0.17, 0.9, {}, 0.58], ['diya', 0.24, 0.9, { seed: 3 }], ['candle', 0.45, 1, { h: 46, seed: 4 }], ['diya', 0.89, 1, { seed: 5 }, 0.82], ['candle', 0.95, 1, { h: 54, seed: 1 }, 0.93], ['candle', 0.97, 1, { h: 38, seed: 6 }]] },
    thanksgiving: { ground: 'leaf', at: [['pumpkin', 0.05, 1.12, {}, 0.14], ['pumpkin', 0.105, 0.7, {}], ['wheat', 0.17, 1, {}, 0.42], ['apples', 0.235, 1, {}, 0.66], ['leafpile', 0.44, 0.9, {}], ['maple', 0.95, 1.05, {}, 0.89], ['pumpkin', 0.88, 0.8, {}]] },
    eidfitr: { ground: 'sand', at: [['mosque', 0.1, 0.88, {}, 0.28], ['fanoos', 0.225, 1, {}, 0.62], ['fanoos', 0.262, 0.74, { c: '#3FA58F', seed: 2 }], ['crescent', 0.34, 0.86, {}, 0.8], ['fanoos', 0.45, 0.8, { c: '#E0793C', seed: 3 }], ['fanoos', 0.89, 1, { c: '#3FA58F', seed: 4 }], ['crescent', 0.955, 0.9, {}], ['fanoos', 0.985, 0.76, { seed: 5 }, 0.94]] }
  };
  SCENES.eidadha = SCENES.eidfitr;

  var GROUND = { snow: ['#FFFFFF', '232,240,252', '#C9D8EE'], grass: ['#CDE8C4', '205,232,196', '#9CCB98'], earth: ['#F6DFC0', '246,223,192', '#DDB98C'], leaf: ['#F5D3A2', '245,211,162', '#DDA666'], water: ['#BFE0EE', '191,224,238', '#8FBFD8'], blush: ['#FBD9E1', '251,217,225', '#EFA9BC'], sand: ['#F7E4BE', '247,228,190', '#DDBB80'] };

  var GROUND_NIGHT = { snow: ['#C9D6F2', '116,136,196', '#8FA3D0'], grass: ['#34695F', '40,84,84', '#28524E'], earth: ['#74506A', '88,60,88', '#5A3C54'], leaf: ['#8A5A48', '98,62,66', '#6A4238'], water: ['#33589A', '40,72,130', '#28467C'], blush: ['#85507A', '94,56,92', '#643C5C'], sand: ['#7A6070', '88,68,92', '#5E4858'] };

  /* ==========================================================================
     What falls, drifts and flies
     ========================================================================== */
  function solid(size, draw) { var c = surface(size * 2, size * 2), was = g; g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round'; g.translate(size, size); g.scale(size / 14, size / 14); draw(); g = was; return c; }
  function petalShape(c, e) { return function () { S('M0,-12 Q10,-5 6,6 Q3,11 0,8 Q-3,11 -6,6 Q-10,-5 0,-12Z', c, 0.9, e || 'rgba(120,40,70,0.45)'); }; }
  function flower(c, m, n) { return function () { flowerHead(0, 0, 12, c, m, n); }; }
  function crystal(kind) { return function () { [[4.2, 'rgba(106,138,200,0.75)'], [2.1, '#FFFFFF']].forEach(function (p) { g.beginPath(); for (var i = 0; i < 6; i++) { var a = i * TAU / 6, c = cos(a), s = sin(a); g.moveTo(0, 0); g.lineTo(c * 11.4, s * 11.4); [[6.2, 3.7], [9, 2.7]].slice(0, kind).forEach(function (b) { [-0.95, 0.95].forEach(function (d) { g.moveTo(c * b[0], s * b[0]); g.lineTo(c * b[0] + cos(a + d) * b[1], s * b[0] + sin(a + d) * b[1]); }); }); } g.lineCap = 'round'; ink(p[0], p[1]); }); }; }
  function snowball() { var k = g.createRadialGradient(0, 0, 0, 0, 0, 13); k.addColorStop(0, '#FFFFFF'); k.addColorStop(0.55, 'rgba(255,255,255,0.96)'); k.addColorStop(0.74, 'rgba(190,208,238,0.7)'); k.addColorStop(1, 'rgba(160,184,226,0)'); g.fillStyle = k; g.fillRect(-14, -14, 28, 28); }

  var FALL = {
    blossom: { n: 34, v: 30, w: 15, of: [[13, petalShape('#F7B5CB')], [10, petalShape('#FAD0DE')], [12, flower('#FBC5D7', GOLD, 5)]] },
    leaves: { n: 32, v: 36, w: 20, of: [[15, function () { leafShape('#E9763A'); }], [13, function () { leafShape('#F3B24A'); }], [14, function () { leafShape('#C8432F'); }], [11, function () { leafShape('#C99A4A'); }]] },
    seeds: { n: 16, v: -11, w: 13, still: 1, of: [[17, function () { for (var i = 0; i < 9; i++) { var a = -1.3 + 2.6 * i / 8; L([0, 1, sin(a) * 11, -cos(a) * 11], 0.7, 'rgba(120,112,80,0.8)'); C(sin(a) * 11, -cos(a) * 11, 1.5, WHITE, 0.6, 'rgba(120,112,80,0.7)'); } L([0, 0, 0, 11], 1, '#8E8458'); E(0, 11.5, 1.3, 2.4, '#8E6A3A', 0); }]] },
    confetti: { n: 54, v: 44, w: 10, of: ['#2C3EF5', '#F3B53C', '#DB4650', '#34936A', '#EE86AB'].map(function (c) { return [8, function () { g.fillStyle = c; g.fillRect(-9, -4.5, 18, 9); }]; }) },
    tricolour: { n: 40, v: 30, w: 14, of: [[12, petalShape('#F58A2E', 'rgba(140,60,10,0.5)')], [12, petalShape('#FFFFFF', 'rgba(80,90,130,0.5)')], [12, petalShape('#2A9A5C', 'rgba(10,70,40,0.5)')]] },
    marigold: { n: 30, v: 28, w: 9, of: [[10, function () { mari(0, 0, 12, ORANGE); }], [8, function () { mari(0, 0, 12, GOLD); }], [11, petalShape('#F08A2B', 'rgba(130,60,10,0.5)')], [9, petalShape('#F7B941', 'rgba(130,80,10,0.5)')]] },
    pookalam: { n: 34, v: 28, w: 10, of: [[10, function () { mari(0, 0, 12, GOLD); }], [11, petalShape('#E9456F')], [11, petalShape('#FFFFFF', 'rgba(80,90,130,0.5)')], [10, petalShape('#8E68CC')], [12, flower('#F08A2B', GOLD, 6)]] },
    hibiscus: { n: 28, v: 27, w: 9, of: [[14, flower('#D9434A', GOLD, 5)], [10, petalShape('#E45C62')], [9, function () { mari(0, 0, 12, ORANGE); }]] },
    bilva: { n: 20, v: 24, w: 9, of: [[14, function () { [-0.95, 0, 0.95].forEach(function (a) { at(0, 6, a, 1, function () { S('M0,0 Q-6,-8 0,-17 Q6,-8 0,0Z', LEAF, 0.9); }); }); }]] },
    feather: { n: 14, v: 21, w: 12, of: [[21, function () { S('M0,12 Q1,2 0,-4', null, 1, '#8A7A3A'); for (var i = 0; i < 15; i++) { var a = -1.7 + 3.4 * i / 14; L([0, -1, sin(a) * 8.6, -4 - cos(a) * 8.6], 1.2, i % 2 ? '#2F9C84' : '#5DB56A'); } E(0, -5, 4.4, 5.4, '#C69A3C', 0.5); E(0, -4.7, 3, 3.7, '#2BB1B8', 0); E(0, -4.2, 1.6, 2, '#24308F', 0); }]] },
    rakhi: { n: 18, v: 22, w: 8, of: [[17, function () { S('M-13,1 Q-9,-3 -5,0 M13,1 Q9,-3 5,0', null, 1.3, RED); flowerHead(0, 0, 7.6, '#E9456F', GOLD, 9); }], [9, function () { mari(0, 0, 12, GOLD); }]] },
    grain: { n: 26, v: 26, w: 10, of: [[15, function () { L([0, 13, 0, -4], 1.1, '#CF9A3D'); for (var k = 0; k < 4; k++) { E(-2.4, -k * 3.6, 1.8, 3, '#EDBC52', 0.6, 0.5); E(2.4, -k * 3.6, 1.8, 3, '#EDBC52', 0.6, -0.5); } }], [9, function () { mari(0, 0, 12, GOLD); }]] },
    eggs: { n: 22, v: 22, w: 8, of: [[12, function () { E(0, 0, 8.6, 11.4, '#8E9BF7', 1); S('M-8,-2 Q-4,-6 0,-2 T8,-2', null, 1.7, WHITE); }], [11, function () { E(0, 0, 8.6, 11.4, '#F9A8C0', 1); C(-3, 2, 1.5, WHITE, 0); C(3, -3, 1.5, WHITE, 0); C(2, 5, 1.5, WHITE, 0); }], [11, flower('#FBC5D7', GOLD, 5)], [10, flower('#FFFFFF', GOLD, 6)]] },
    heart: { n: 20, v: -26, w: 6, still: 1, of: [[13, function () { heartPath(10); g.fillStyle = '#E5466F'; g.fill(); ink(1); }], [9, function () { heartPath(10); g.fillStyle = '#F58AA6'; g.fill(); ink(1); }]] },
    lantern: { n: 12, v: -19, w: 6, still: 1, glow: '255,150,80', of: [[25, function () { E(0, -1, 9.4, 7.8, '#DF3B3F', 0.9); E(0, -1, 5, 7.8, null, 0.5, 0, 'rgba(120,10,20,0.6)'); B(-4, -10, 8, 2.2, 0.6, GOLD, 0.6); B(-4, 6, 8, 2.2, 0.6, GOLD, 0.6); L([0, 8, 0, 13], 1.1, '#DF3B3F'); }]] },
    lotus: { n: 11, v: -15, w: 5, still: 1, glow: '255,206,130', of: [[22, function () { [-1.1, 1.1, -0.6, 0.6, 0].forEach(function (a, i) { at(0, 7, a, 1, function () { S('M0,0 Q-5,-8 0,-15 Q5,-8 0,0Z', i < 2 ? '#E884AE' : i < 4 ? '#F3A3C2' : '#F9C1D6', 0.8); }); }); }]] },
    spark: { n: 20, v: -14, w: 5, still: 1, glow: '255,214,120', of: [[9, function () { star(0, 0, 11, '#FFD257', 0.9); }]] }
  };

  /* ==========================================================================
     The weather itself
     ========================================================================== */
  function Weather(cv, opts) {
    var M = { season: 'winter', part: 'morning', sky: [], scene: 'winter', snow: 1, phase: 0.5, lit: 8, year: 2027 };
    var P = { aurora: pane(cv.aurora), sky: pane(cv.sky), clouds: pane(cv.clouds), g1: pane(cv.g1), g2: pane(cv.g2) };
    var reduced = !!opts.reduced, dpr = opts.dpr || 1, NAV = opts.nav || 72, last = 0, born = 0, on = {}, cache = {};
    var flakes = [], bits = [], stars = [], rockets = [], clouds = [], petals = [], nextShot = 0.5, slow = 0, beat = 0, half = false;
    function pane(c) { return { c: c, x: c.getContext('2d'), w: 0, h: 0, seen: true }; }

    function size(name, w, h) {
      if (name === 'aurora') { P.aurora.w = w; P.aurora.h = h; P.aurora.c.width = w < 700 ? 110 : 220; P.aurora.c.height = 110; return; }
      var p = P[name], r = Math.min(dpr, name === 'sky' ? 1.6 : 2), cap = name === 'sky' ? 2.2e6 : 1.8e6; if (w * h * r * r > cap) r = Math.sqrt(cap / (w * h));
      p.w = w; p.h = h; p.c.width = Math.max(1, Math.round(w * r)); p.c.height = Math.max(1, Math.round(h * r)); p.x.setTransform(p.c.width / Math.max(1, w), 0, 0, p.c.height / Math.max(1, h), 0, 0); p.x.lineJoin = 'round'; p.x.lineCap = 'round';
    }
    function sprite(key, s, draw) { return cache[key] || (cache[key] = solid(Math.ceil(s * Math.min(dpr, 2)), draw)); }

    function compose() {
      var W = P.sky.w, H = P.sky.h, i, n; on = {}; flakes = []; bits = []; stars = []; rockets = []; if (!W) return;
      M.sky.forEach(function (s) { var q = s.split(':'); if (q[0] === 'fall') { var k = FALL[q[1]]; n = Math.round(k.n * clamp(W * H / 1.1e6, 0.42, 1.3)); for (i = 0; i < n; i++) { var o = k.of[i % k.of.length]; bits.push({ k: k, img: sprite(q[1] + i % k.of.length, o[0], o[1]), s: o[0] * rnd(0.72, 1.12), x: rnd(0, W), y: rnd(0, H), z: rnd(0.6, 1), r: k.still ? rnd(-0.15, 0.15) : rnd(0, TAU), vr: rnd(-1.5, 1.5), p: rnd(0, TAU), f: rnd(1.4, 3.2) }); } } else on[q[0]] = q[1] || true; });
      if (M.snow) { n = Math.round(clamp(W * H / 4300, 84, 330) * M.snow); for (i = 0; i < n; i++) { var z = Math.pow(Math.random(), 1.7), c = z > 0.42 && Math.random() < 0.34; flakes.push({ x: rnd(0, W), y: rnd(0, H), z: z, s: c ? 6 + z * 10 : 2.8 + z * 6.6, c: c ? 1 + ((Math.random() * 2) | 0) : 0, r: rnd(0, TAU), vr: rnd(-0.7, 0.7), p: rnd(0, TAU), q: rnd(0.5, 1.4) }); } flakes.sort(function (a, b) { return a.z - b.z; }); }
      if (M.part === 'night') { n = Math.round(clamp(W * H / 15000, 22, 84)); for (i = 0; i < n; i++) stars.push([Math.random(), Math.pow(Math.random(), 1.4) * 0.86, rnd(0.8, 1.9), rnd(0, TAU), rnd(0.5, 1.8)]); }
      if (M.season === 'summer' && (M.part === 'night' || M.part === 'evening')) on.fireflies = true;
      if (M.scene === M.season && (M.part === 'morning' || M.part === 'evening')) on.birds = true;
      on.aurora = M.part === 'night' && M.season === 'winter' && M.snow > 0; if (!on.aurora && P.aurora.w) P.aurora.x.clearRect(0, 0, 400, 400);
      cloudy();
    }

    /* ---- the introduction's clouds and petals ---- */
    var PUFFS = [[0, 0, 1], [0.95, -0.4, 1.25], [2, -0.12, 1], [2.75, 0.22, 0.72], [-0.85, 0.26, 0.72], [1.2, 0.35, 0.9]];
    function petal(top) { var w = P.clouds.w, h = P.clouds.h; return { x: rnd(0, w), y: top ? rnd(-40, -10) : rnd(0, h), s: rnd(5, 12), vy: rnd(22, 48), vx: rnd(8, 28), r: rnd(0, 6.28), vr: rnd(-1.6, 1.6), f: rnd(0, 6.28), vf: rnd(1.5, 3.5), p: rnd(0, 6.28), tone: Math.random() < 0.6 ? 1 : 0 }; }
    function cloudy() {
      var w = P.clouds.w, h = P.clouds.h, i; clouds = []; petals = []; if (!w) return;
      for (i = 0; i < 4; i++) clouds.push({ x: rnd(-0.1, 1) * w, y: (0.12 + i * 0.2 + rnd(-0.04, 0.04)) * h, r: rnd(22, 46) * Math.min(1.4, w / 900 + 0.5), v: rnd(5, 13) });
      if (M.scene === 'spring') for (i = 0; i < clamp(Math.round(w * h / 28000), 16, 56); i++) petals.push(petal(false));
    }
    function drawClouds(dt) {
      var p = P.clouds, w = p.w, h = p.h; g = p.x; g.clearRect(0, 0, w, h);
      clouds.forEach(function (cl) {
        cl.x += cl.v * dt; if (cl.x - cl.r > w) cl.x = -cl.r * 4;
        g.beginPath(); PUFFS.forEach(function (q) { g.moveTo(cl.x + (q[0] + q[2]) * cl.r, cl.y + q[1] * cl.r); g.arc(cl.x + q[0] * cl.r, cl.y + q[1] * cl.r, q[2] * cl.r, 0, TAU); }); ink(3, thread(dark ? 0.4 : 0.24)); g.fillStyle = dark ? '#262E68' : '#F1F4FA'; g.fill();
      });
      petals.forEach(function (q, i) {
        q.y += q.vy * dt; q.p += dt; q.x += (q.vx + sin(q.p * 1.3) * 22) * dt; q.r += q.vr * dt; q.f += q.vf * dt; if (q.y > h + 20 || q.x > w + 30) { petals[i] = q = petal(true); q.x = rnd(-0.2, 1) * w; }
        var s = q.s; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.scale(1, 0.25 + 0.75 * Math.abs(cos(q.f))); g.fillStyle = q.tone ? (dark ? 'rgba(146,160,255,0.6)' : 'rgba(44,62,245,0.5)') : thread(dark ? 0.35 : 0.22); g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.85, -s * 0.15, 0, s); g.quadraticCurveTo(-s * 0.85, -s * 0.15, 0, -s); g.fill(); g.restore();
      });
    }

    /* ---- the northern lights ----
       Three curtains of light, each a row of tall soft strips. The foot of a curtain wanders, its brightness ripples along
       it, and rays run through. Painted on a tiny canvas that the page stretches over the sky. */
    var STRIPS = null;
    function strips() {
      return [['120,255,196', '72,214,190', '92,110,240'], ['96,240,210', '84,150,250', '150,96,240'], ['150,255,180', '90,226,170', '196,104,226']].map(function (c) {
        var s = surface(2, 128), x = s.getContext('2d'), k = x.createLinearGradient(0, 0, 0, 128);
        k.addColorStop(0, 'rgba(' + c[2] + ',0)'); k.addColorStop(0.34, 'rgba(' + c[2] + ',0.34)'); k.addColorStop(0.68, 'rgba(' + c[1] + ',0.7)'); k.addColorStop(0.88, 'rgba(' + c[0] + ',1)'); k.addColorStop(1, 'rgba(' + c[0] + ',0)'); x.fillStyle = k; x.fillRect(0, 0, 2, 128); return s;
      });
    }
    function drawAurora() {
      var p = P.aurora, w = p.c.width, h = p.c.height, x = p.x, i, j, n = w; STRIPS = STRIPS || strips();
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
      for (j = 0; j < 3; j++) for (i = 0; i <= n; i++) {
        var u = i / n * (w < 150 ? 0.62 : 1) + j * 0.31, s = t * (0.05 + j * 0.013);
        var foot = h * (0.5 + j * 0.13) + h * (0.13 * sin(u * 4.1 + s * 3 + j * 2) + 0.06 * sin(u * 9.7 - s * 4.4 + j)), tall = h * (0.52 + 0.16 * sin(u * 5.3 + s * 2 + j * 4));
        var band = 0.5 + 0.5 * sin(u * 3.4 - s * 2.6 + j * 1.9), ray = 0.62 + 0.24 * sin(u * 27 + 4 * sin(u * 5 + s * 5) + t * 0.45) + 0.14 * sin(u * 71 + 6 * sin(u * 8 - s * 4) - t * 0.3), breathe = 0.78 + 0.22 * sin(t * 0.21 + j * 2.2);
        x.globalAlpha = clamp((0.16 + 0.84 * band * band) * ray * breathe * [0.62, 0.56, 0.5][j], 0, 1); x.drawImage(STRIPS[j], i, foot - tall, 1, tall);
      }
    }

    /* ---- the sky ---- */
    var LIGHTS = { gold: [['#FFC24D', '255,190,70'], ['#FFA63B', '255,160,50']], christmas: [['#E8505A', '232,70,80'], ['#FFC24D', '255,190,70'], ['#3FAE7C', '50,170,115'], ['#5A78FF', '80,110,255']], navratri: [['#F08A2B', '240,138,43'], ['#E9456F', '233,69,111'], ['#FFC24D', '255,190,70'], ['#3FAE7C', '50,170,115']] };
    function moonShape(x, y, r) {
      var k = cos(M.phase * TAU), lit = M.phase < 0.5, full = (1 - k) / 2; halo(x, y, r * 3.6, '255,255,255', 0.1 + 0.42 * full); g.globalAlpha = 0.1; C(x, y, r, WHITE, 0); g.globalAlpha = 1;
      g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !lit); g.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === lit); g.fillStyle = '#FFFDF4'; g.fill();
      [[-0.28, -0.34, 0.16], [0.24, -0.12, 0.1], [0, 0.3, 0.2], [0.4, 0.36, 0.08]].forEach(function (q) { C(x + q[0] * r, y + q[1] * r, q[2] * r, 'rgba(150,165,212,' + (0.05 + 0.27 * full).toFixed(2) + ')', 0); });
    }
    function deer(x, y, ph, nose) {
      at(x, y, 0.05 * sin(ph), 1, function () {
        [[-10, 0], [-6, 1.6], [9, 0.8], [12, 2.4]].forEach(function (q) { var a = sin(ph + q[1]) * 0.75; L([q[0], 5, q[0] + sin(a) * 9, 13, q[0] + sin(a) * 15 - 3, 20], 2.6, '#7A4E34'); });
        E(0, 0, 16, 8, '#A46A45', 1.4); S('M9,-4 L18,-19 L25,-15 L16,4Z', '#A46A45', 1.4); E(25, -20, 8, 4.8, '#A46A45', 1.4, 0.35); C(27, -22, 1.2, INK, 0); C(32.5, -17.5, 2.6, nose ? '#F04A4A' : INK, 0); if (nose) halo(32.5, -17.5, 11, '255,80,80', 0.7);
        S('M21,-24 L17,-36 M19,-30 L12,-32 M23,-24 L25,-37 M24,-31 L30,-34', null, 2, '#6B442C'); S('M-15,-4 L-21,-9 L-16,2Z', WHITE, 1); B(-3, -8, 7, 15, 2, RED, 1);
      });
    }
    function sleigh(W, H) {
      var T = 27, u = (t + 4) % T / T * 1.9; if (u > 1) return; var s = W < 700 ? 0.74 : 1, x = -260 + u * (W + 560), y = H * 0.3 - sin(u * Math.PI) * H * 0.13;
      at(x, y, -0.16 * cos(u * Math.PI), s, function () {
        for (var i = 0; i < 16; i++) { var l = (t * 0.8 + i / 16) % 1; g.globalAlpha = (1 - l) * 0.9; star(-46 - l * 120, 6 + sin(i * 7) * 16 + l * 12, 4.4 * (1 - l) + 1, '#FFD257', 0); } g.globalAlpha = 1;
        L([28, -12, 214, -8 + 3 * sin(t * 7)], 1.4, '#7A4E34'); deer(78, -4 + 3 * sin(t * 7), t * 9, 0); deer(134, -7 + 3 * sin(t * 7 + 1), t * 9 + 1.4, 0); deer(190, -10 + 3 * sin(t * 7 + 2), t * 9 + 2.8, 1);
        S('M-38,-24 Q-44,-46 -24,-48 Q-6,-48 -10,-24Z', '#A87A4B'); S('M-17,-48 L-13,-56', null, 3, GOLD); C(6, -22, 13, RED); S('M-4,-20 Q6,-8 18,-20', null, 3, WHITE); C(9, -40, 9, '#F6CDB0', 1.4); S('M1,-39 Q2,-24 11,-25 Q19,-27 18,-39 Q10,-33 1,-39Z', WHITE, 1.2); C(12, -41, 1.2, INK, 0); C(17, -38, 2, '#EE8F86', 0); S('M0,-43 Q2,-60 -11,-60 Q9,-64 18,-44Z', RED); B(-2, -47, 21, 5.4, 2.6, WHITE, 1.2); C(-12, -60, 3.6, WHITE, 1.2);
        S('M-42,-10 Q-48,-32 -38,-34 Q-33,-14 -10,-13 L16,-13 Q25,-15 28,-30 Q37,-28 33,-8 Q28,6 10,6 L-24,6 Q-39,6 -42,-10Z', '#C93A44'); S('M-37,-12 Q-31,-4 -10,-4 L14,-4 Q26,-5 30,-16', null, 2.2, GOLD); S('M-42,17 L26,17 Q41,17 40,3 M-24,6 L-24,17 M12,6 L12,17', null, 3, GOLD);
      });
    }
    function kiteAt(x, y, r, s, c1, c2) { at(x, y, r, s, function () { S('M0,-34 L25,-8 L0,26 L-25,-8Z', c1); S('M0,-34 L25,-8 L0,-8Z M0,26 L-25,-8 L0,-8Z', c2, 0); S('M0,-34 L0,26 M-25,-8 Q0,-20 25,-8', null, 1.2); g.beginPath(); g.moveTo(0, 26); for (var i = 1; i < 7; i++) g.lineTo(6 * sin(t * 5 + i), 26 + i * 8); ink(1.4, c1); for (i = 1; i < 4; i++) S('M0,' + (26 + i * 14) + ' l-6,-4 l0,8 Z M0,' + (26 + i * 14) + ' l6,-4 l0,8 Z', c2, 0.8); }); }

    function drawSky(dt) {
      var p = P.sky, W = p.w, H = p.h, i, j, b, small = W < 700, u; g = p.x; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      if (M.part === 'night') { g.fillStyle = WHITE; for (i = 0; i < stars.length; i++) { b = stars[i]; g.globalAlpha = 0.5 + 0.45 * sin(t * b[4] + b[3]); g.beginPath(); g.arc(b[0] * W, NAV + b[1] * (H - NAV), b[2], 0, TAU); g.fill(); } g.globalAlpha = 1; var hung = on.lights || on.toran; moonShape(W - (small ? 36 : clamp(W * 0.055, 56, 96)), NAV + (small ? 32 : 60) + (hung ? (small ? 26 : 40) : 0), small ? 17 : 27); }
      if (on.birds) for (i = 0; i < 7; i++) { var sd = i % 2 ? 1 : -1, rk = (i + 1) >> 1, bx = (t * 19 + W * 0.3) % (W + 360) - 140 - rk * 25, by = H * 0.26 + sd * rk * 13 + sin(t * 0.5) * 12, fl = sin(t * 5.4 + i * 0.8) * 5; g.beginPath(); g.moveTo(bx - 9, by - 3 - fl); g.quadraticCurveTo(bx - 4, by - 5, bx, by); g.quadraticCurveTo(bx + 4, by - 5, bx + 9, by - 3 - fl); ink(1.7, thread(0.6)); }
      if (on.powder) for (i = 0; i < 8; i++) {
        var k = Math.floor(t * 0.1 + i * 0.125), life = (t * 0.1 + i * 0.125) % 1, px = W * ((i * 0.618 + 0.09 + k * 0.31) % 1), py = H * (0.18 + 0.7 * ((i * 0.382 + k * 0.23) % 1)), c = [['238,77,139', '#EE4D8B'], ['255,192,46', '#FFC02E'], ['56,185,138', '#38B98A'], ['85,112,255', '#5570FF'], ['160,90,210', '#A05AD2']][i % 5], a = sin(life * Math.PI);
        halo(px, py, 80 + life * 150, c[0], 0.36 * a); g.globalAlpha = 0.75 * a; for (j = 0; j < 16; j++) { var an = j * 2.399 + i, rd = (0.3 + (j % 7) / 7) * (46 + life * 130); C(px + cos(an) * rd, py + sin(an) * rd * 0.8 + life * life * 34, 1.6 + (j % 3) * 1.3, c[1], 0); } g.globalAlpha = 1;
      }
      if (on.kites) { var KC = [['#DB4650', '#FFC24D'], ['#4F6BFF', '#FF9DB8'], ['#F08A2B', '#3FAE7C'], ['#3FAE7C', '#FFE08A'], ['#8E68CC', '#FFC24D']]; for (i = 0; i < (small ? 4 : 7); i++) { var kx = W * ((i * 0.618 + 0.13) % 1) + sin(t * 0.33 + i * 2) * 50, ky = H * (0.17 + 0.6 * ((i * 0.382 + 0.1) % 1)) + sin(t * 0.52 + i) * 28; g.beginPath(); g.moveTo(kx, ky); g.quadraticCurveTo(kx - 50, ky + 150, kx - 130 - i * 14, H + 30); ink(0.9, thread(0.28)); kiteAt(kx, ky, 0.3 * sin(t * 0.7 + i * 1.3) + 0.2, (small ? 0.62 : 0.8) + (i % 3) * 0.13, KC[i % 5][0], KC[i % 5][1]); } }
      if (on.bats) for (i = 0; i < (small ? 5 : 9); i++) { var sp = 24 + (i % 4) * 9, hx = ((i * 0.618 % 1) * (W + 160) + t * sp * (i % 2 ? 1 : -1)) % (W + 160); if (hx < 0) hx += W + 160; var hy = H * (0.16 + 0.6 * (i * 0.382 % 1)) + sin(t * 0.9 + i * 2) * 26, wf = 8 * sin(t * 9 + i); at(hx - 80, hy, 0, 0.75 + (i % 3) * 0.22, function () { g.beginPath(); g.moveTo(0, -5); g.lineTo(4, -11); g.lineTo(5, -4); g.quadraticCurveTo(16, -14 - wf, 30, -8 - wf); g.quadraticCurveTo(24, -3 - wf * 0.5, 23, 3 - wf * 0.3); g.quadraticCurveTo(16, -1, 12, 6); g.quadraticCurveTo(7, 3, 0, 11); g.quadraticCurveTo(-7, 3, -12, 6); g.quadraticCurveTo(-16, -1, -23, 3 - wf * 0.3); g.quadraticCurveTo(-24, -3 - wf * 0.5, -30, -8 - wf); g.quadraticCurveTo(-16, -14 - wf, -5, -4); g.lineTo(-4, -11); g.closePath(); g.globalAlpha = 0.5; g.fillStyle = '#4A4270'; g.fill(); g.globalAlpha = 1; }); }

      for (i = 0; i < bits.length; i++) {
        b = bits[i]; var q = b.k; b.y += q.v * b.z * dt; b.x += (q.w * 0.6 * b.z + cos(t * 0.8 + b.p) * q.w * 1.3) * dt; b.r += (q.still ? 0 : b.vr) * dt;
        if (b.y > H + 30) { b.y = -30; b.x = rnd(0, W); } else if (b.y < -40) { b.y = H + 30; b.x = rnd(0, W); } if (b.x > W + 30) b.x = -30; else if (b.x < -30) b.x = W + 30;
        if (q.glow) halo(b.x, b.y, b.s * 2.3, q.glow, 0.5 + 0.16 * sin(t * 1.7 + b.p));
        g.save(); g.globalAlpha = 0.6 + 0.36 * b.z; g.translate(b.x, b.y); g.rotate(q.still ? b.r + 0.1 * sin(t * 0.8 + b.p) : b.r); if (!q.still) g.scale(1, 0.28 + 0.72 * Math.abs(cos(t * b.f + b.p))); g.drawImage(b.img, -b.s, -b.s, b.s * 2, b.s * 2); g.restore();
      }
      if (on.fireflies) for (i = 0; i < clamp(W / 60, 9, 22); i++) { u = i * 2.399; var fq = 0.5 + 0.5 * sin(t * (0.9 + (i % 5) * 0.13) + u * 3), fx = (sin(u * 7.1 + t * 0.05) * 0.5 + 0.5) * W, fy = H * (0.35 + 0.6 * (0.5 + 0.5 * sin(u * 3.3 + t * 0.07))); halo(fx, fy, 17, '250,196,50', 0.95 * fq * fq); g.globalAlpha = fq; C(fx, fy, 1.9, '#FFE58A', 0); g.globalAlpha = 1; }

      if (on.fireworks) {
        nextShot -= dt; if (nextShot <= 0) { rockets.push({ x: rnd(0.08, 0.92) * W, y: rnd(0.14, 0.52) * H, r: rnd(80, 150) * clamp(W / 900, 0.66, 1), c: pick([['#F5A62B', '255,176,60'], ['#E84A5F', '240,80,100'], ['#4F6BFF', '90,120,255'], ['#2FA985', '60,190,150'], ['#A95ED0', '175,100,215']]), t: -0.34, w: Math.random() < 0.4 }); nextShot = rnd(0.7, 1.7); }
        for (i = rockets.length - 1; i >= 0; i--) {
          b = rockets[i]; b.t += dt / 2.6; if (b.t >= 1) { rockets.splice(i, 1); continue; }
          if (b.t < 0) { u = 1 + b.t / 0.34; var ry = H + (b.y - H) * (1 - Math.pow(1 - u, 1.8)); g.globalAlpha = 0.8; L([b.x, ry, b.x + 2 * sin(t * 30), ry + 26 * (1 - u) + 7], 2.4, b.c[0]); g.globalAlpha = 1; continue; }
          var grow = 1 - Math.pow(1 - b.t, 3.2), fade = Math.pow(1 - b.t, 1.15), n = 30; halo(b.x, b.y, b.r * (0.6 + grow), b.c[1], 0.42 * fade); g.globalAlpha = fade; g.lineCap = 'round';
          for (var ring = 0; ring < 3; ring++) { var R = b.r * (1 - ring * 0.29); g.beginPath(); for (j = 0; j < n; j++) { var ang = j / n * TAU + ring * 0.11, d1 = R * grow, d0 = R * Math.max(0, grow - 0.16 * (1 - b.t) - 0.03), dr = b.t * b.t * (b.w ? 74 : 34); g.moveTo(b.x + cos(ang) * d0, b.y + sin(ang) * d0 + dr * 0.8); g.lineTo(b.x + cos(ang) * d1, b.y + sin(ang) * d1 + dr); } ink(2.5 - b.t * 1.5, ring === 1 ? '#FFD98A' : b.c[0]); }
          g.globalAlpha = 1;
        }
      }
      if (on.sleigh) sleigh(W, H);

      if (flakes.length) {
        var wind = 17 * sin(t * 0.17) + 11 * sin(t * 0.43 + 1) + 8, fl0 = sprite('ball', 9, snowball);
        for (i = 0; i < flakes.length; i++) {
          b = flakes[i]; b.y += (24 + 66 * b.z) * dt; b.x += (wind * (0.4 + b.z) + cos(t * b.q + b.p) * (8 + 14 * b.z)) * dt; b.r += b.vr * dt;
          if (b.y > H + 20) { b.y = -20; b.x = rnd(-40, W); } if (b.x > W + 24) b.x = -24; else if (b.x < -24) b.x = W + 24;
          g.globalAlpha = dark ? (b.c ? 0.34 + 0.26 * b.z : 0.44 + 0.34 * b.z) : 0.62 + 0.38 * b.z;
          if (b.c) { g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.drawImage(sprite('cr' + b.c, 16, crystal(b.c)), -b.s, -b.s, b.s * 2, b.s * 2); g.restore(); } else g.drawImage(fl0, b.x - b.s, b.y - b.s, b.s * 2, b.s * 2);
        } g.globalAlpha = 1;
      }

      // hung along the top of the page
      var segs = Math.max(2, Math.round(W / (small ? 190 : 250))), step = W / segs;
      if (on.lights) {
        var LL = LIGHTS[on.lights], y0 = NAV + (on.toran ? 17 : 3), idx = 0; g.beginPath(); for (i = 0; i < segs; i++) { g.moveTo(i * step, y0); g.quadraticCurveTo((i + 0.5) * step, y0 + 48, (i + 1) * step, y0); } ink(1.4, thread(0.55));
        for (i = 0; i < segs; i++) for (j = 0; j < 7; j++, idx++) { u = (j + 0.5) / 7; var lx = (i + u) * step, ly = y0 + 96 * u * (1 - u), lc = LL[idx % LL.length], lo = 0.5 + 0.5 * sin(t * 1.9 + idx * 1.9); halo(lx, ly + 8, 27, lc[1], 0.34 + 0.6 * lo); B(lx - 2.4, ly - 1, 4.8, 4.6, 1, '#4C557F', 0); E(lx, ly + 8, 4.3, 5.9, lc[0], 1); C(lx - 1.3, ly + 5.8, 1.2, 'rgba(255,255,255,0.9)', 0); }
      }
      if (on.toran) for (i = 0; i < segs; i++) for (j = 0; j <= 12; j++) { u = j / 12; var tx = (i + u) * step, ty = NAV + 6 + 60 * u * (1 - u); if (j % 3 === 0) at(tx, ty + 4, 0.06 * sin(t * 1.3 + i + j), 1, function () { S('M0,0 Q-9,13 0,31 Q9,13 0,0Z', '#5BB077', 1.1); L([0, 4, 0, 25], 0.8, '#2F7D55'); }); mari(tx, ty, 7.4, j % 2 ? ORANGE : GOLD); }
    }

    /* ---- the ground and what stands on it ---- */
    function drawGround(p, flip) {
      var W = p.w, H = p.h, x, i, sc = SCENES[M.scene] || SCENES[M.season], G = (dark ? GROUND_NIGHT : GROUND)[sc.ground], small = W < 700, k = small ? 0.8 : clamp(W / 1440, 0.86, 1.12), pad = small ? 20 : clamp(W * 0.05, 20, 80), rise = sc.ground === 'snow' && M.snow ? Math.min(9, 2 + t * 0.12) : 0, base = H - (flip ? 52 : 40) - rise;
      g = p.x; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      function top(x) { var a = x / W * TAU; return base + 7 * sin(a * 1.5 + (flip ? 2 : 0.4)) + 3.5 * sin(a * 4.2 + 1); }
      function hill(dy) { g.beginPath(); g.moveTo(0, H); for (x = 0; x <= W + 8; x += 8) g.lineTo(x, top(x) + dy + (sc.ground === 'water' ? 1.6 * sin(x * 0.05 + t * 1.6 + dy) : 0)); g.lineTo(W, H); }
      if (flip) { g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H - 14); for (x = W; x >= 0; x -= 8) g.lineTo(x, H - 13 + 7 * sin(x * 0.021) + 4 * sin(x * 0.057 + 1)); g.lineTo(0, H - 9); g.closePath(); g.clip(); }
      // the back rise, then the ground itself; on the blue section it lies over the edge like a drift, elsewhere it melts into the page
      g.beginPath(); g.moveTo(0, H); for (x = 0; x <= W + 8; x += 8) g.lineTo(x, base - 15 + 10 * sin(x / W * TAU * 1.1 + (flip ? 4 : 1.6))); g.lineTo(W, H); g.fillStyle = shade(G, 0.55, base - 30, H, flip); g.fill();
      var body = shade(G, 1, base - 12, H, flip);
      hill(0); g.fillStyle = body; g.fill(); g.beginPath(); for (x = 0; x <= W + 8; x += 8) g[x ? 'lineTo' : 'moveTo'](x, top(x) + (sc.ground === 'water' ? 1.6 * sin(x * 0.05 + t * 1.6) : 0)); ink(1.7, thread(0.5));
      if (sc.ground === 'water') for (i = 1; i < 4; i++) { g.beginPath(); for (x = 0; x <= W; x += 10) g[x ? 'lineTo' : 'moveTo'](x, top(x) + i * 9 + 2 * sin(x * 0.045 + t * 1.4 + i * 2)); ink(1.1, 'rgba(90,150,190,0.35)'); }
      if (sc.ground === 'snow') for (i = 0; i < W / 46; i++) { x = (i * 197.3) % W; g.globalAlpha = 0.35 + 0.65 * Math.abs(sin(t * 1.3 + i * 2.1)); C(x, top(x) + 8 + (i * 13) % 22, 1.3, '#9FB9E6', 0); } g.globalAlpha = 1;
      if (flip) g.restore();
      for (i = 0; i < sc.at.length; i++) {
        var it = sc.at[i], fx = small ? it[4] : it[1]; if (fx === undefined) continue; if (flip) fx = 1 - fx;
        var X = pad + fx * (W - pad * 2), o = it[3]; if (it[0] === 'year') o.year = M.year; if (it[0] === 'menorah') o.lit = M.lit;
        if (sc.ground !== 'water' && it[0] !== 'crescent' && it[0] !== 'butterfly') { g.globalAlpha = 0.13; E(X + 6, top(X) + 5, 34 * it[2] * k, 5 * k, INK, 0); g.globalAlpha = 1; }
        g.save(); g.translate(X, top(X) + 4); g.scale(it[2] * k, it[2] * k); g.lineJoin = 'round'; ART[it[0]](o); g.restore(); g.globalAlpha = 1;
      }
    }
    function shade(G, a, y0, y1, flip) { var k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, 'rgba(' + hex(G[0]) + ',' + a + ')'); k.addColorStop(flip ? 1 : 0.5, 'rgba(' + G[1] + ',' + (flip ? a : a * 0.75) + ')'); if (!flip) k.addColorStop(1, 'rgba(' + G[1] + ',0)'); return k; }
    function hex(h) { return parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16); }

    /* ---- running ---- */
    function all(dt) { if (on.aurora && P.aurora.w && (reduced || beat % 2 === 0)) drawAurora(); drawSky(dt); if (P.clouds.seen && P.clouds.w) drawClouds(dt); if (P.g1.seen && P.g1.w) drawGround(P.g1, false); if (P.g2.seen && P.g2.w) drawGround(P.g2, true); }
    function still() { t = 6; if (on.fireworks && !rockets.length) [0.2, 0.52, 0.84].forEach(function (x, i) { rockets.push({ x: P.sky.w * x, y: P.sky.h * (0.28 + (i % 2) * 0.16), r: 110 * clamp(P.sky.w / 900, 0.66, 1), c: [['#F5A62B', '255,176,60'], ['#4F6BFF', '90,120,255'], ['#E84A5F', '240,80,100']][i], t: 0.34 }); }); nextShot = 9; all(0); }
    function frame(ms) {
      if (reduced) return; root.requestAnimationFrame(frame);
      var dt = last ? (ms - last) / 1000 : 1 / 60; beat++; if (half && beat % 2) return; last = ms;
      slow += ((dt > (half ? 1 / 20 : 1 / 40) ? 1 : 0) - slow) * 0.02; if (slow > 0.5 && !half && beat > 200) { half = true; slow = 0; }      // a weak device gets an even half rate, never an uneven full one
      dt = clamp(dt, 0.001, 0.05); t += dt; all(dt);
    }
    this.handle = function (m) {
      switch (m.type) {
        case 'size': if (P[m.name].w === m.w && P[m.name].h === m.h) break; size(m.name, m.w, m.h); if (m.name === 'sky') compose(); if (m.name === 'clouds') cloudy(); if (reduced) still(); break;
        case 'moment': M = m.moment; dark = M.part === 'night'; compose(); if (reduced) still(); break;
        case 'see': P[m.name].seen = m.v; break;
        case 'nav': NAV = m.h; break;
        case 'reduced': if (reduced === m.v) break; reduced = m.v; if (reduced) still(); else { last = 0; root.requestAnimationFrame(frame); } break;
        case 'start': if (reduced) still(); else root.requestAnimationFrame(frame); break;
        case 'font': if (reduced) still(); break;
      }
    };
  }
  Weather.scenes = Object.keys(SCENES);

  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var w = null;
    root.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'init') {
        try { w = new Weather(m.canvases, m); root.postMessage({ type: 'ready' }); } catch (err) { root.postMessage({ type: 'error', message: String(err && err.message || err) }); return; }
        if (root.FontFace && root.fonts) new FontFace('Bricolage Grotesque', 'url(../fonts/bricolage-grotesque-latin-wdth.woff2)', { weight: '200 800' }).load().then(function (f) { root.fonts.add(f); w.handle({ type: 'font' }); }, function () { /* the system font will do */ });
      } else if (w) w.handle(m);
    };
  } else root.Weather = Weather;
})(typeof self !== 'undefined' ? self : this);
