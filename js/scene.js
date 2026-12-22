/* ============================================================================
   scene.js — "the figure"

   One body of points that reshapes itself into whatever is being read: loose dust
   around the portrait, the six projects together, each project's own drawing, the
   skills, and a paper plane at the end. Plain 2D canvas with its own small perspective
   projection, no WebGL.

   How it works
   - Every shape (SHAPES) is drawn with strokes and halftone fills, sampled to dots.
   - Every dot in the body has a place in every shape. Dots travel in short runs
     (CHUNK) matched to the nearest run of the next shape, so lines bend into lines
     instead of dissolving into a cloud.
   - Each dot is on a critically damped spring to its place, so a change of mind
     half-way (scrolling back, hovering something else) just redirects it, and the
     figure always finishes as a whole shape wherever the page is left.
   - The page (main.js) sends "stops": the free space beside each section. The
     figure fits itself to that space, lives inside it while the section is read, and
     flies to the next one when the reading moves on.

   Runs in a Web Worker on OffscreenCanvas, so scrolling never waits for it; browsers
   without that run the same code on the page. Nothing is drawn while the figure is off
   screen. Motion is time-based, the same at 60, 120 or 240 Hz.
   ========================================================================== */
(function (root) {
  'use strict';

  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  /* ---- palette (kept in step with css/site.css) ---- */
  var INK = '16,19,38', COBALT = '44,62,245', PAPER = '233,235,240', WHITE = '255,255,255';

  /* ---- deterministic randomness, so the figure is the same on every visit ---- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var MUL = 1;     // sampling multiplier: the small copies in the orbit are drawn with fewer dots
  var S = 0.16;    // outline spacing, in shape units

  /* ---- shape-drawing helpers ---- */
  function cr(a, b, c, d, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  }
  function v3(p, z) { return [p[0], p[1], p.length > 2 ? p[2] : (z || 0)]; }
  function len3(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  // even samples along a dense path
  function resample(path, step, closed) {
    var pts = closed ? path.concat([path[0]]) : path, cum = [0], i;
    for (i = 1; i < pts.length; i++) cum.push(cum[i - 1] + len3(pts[i - 1], pts[i]));
    var L = cum[cum.length - 1], n = Math.max(closed ? 3 : 2, Math.round(L / (step * MUL))), out = [], seg = 1;
    for (var j = 0; j < n; j++) {
      var s = closed ? L * j / n : L * j / (n - 1);
      while (seg < cum.length - 1 && cum[seg] < s) seg++;
      out.push(lerp3(pts[seg - 1], pts[seg], clamp((s - cum[seg - 1]) / ((cum[seg] - cum[seg - 1]) || 1), 0, 1)));
    }
    return out;
  }
  function spline(ctrl, closed, per) {
    var out = [], n = ctrl.length, segs = closed ? n : n - 1;
    for (var s = 0; s < segs; s++) {
      var p0 = ctrl[closed ? (s - 1 + n) % n : Math.max(0, s - 1)], p1 = ctrl[s], p2 = ctrl[(s + 1) % n], p3 = ctrl[closed ? (s + 2) % n : Math.min(n - 1, s + 2)];
      for (var j = 0; j < per; j++) {
        var t = j / per;
        out.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t), cr(p0[2], p1[2], p2[2], p3[2], t)]);
      }
    }
    if (!closed) out.push(ctrl[n - 1].slice());
    return out;
  }
  function bezier(p0, p1, p2, p3, n) {
    var out = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1], a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2]]);
    }
    return out;
  }
  function circlePath(cx, cy, z, r, step) {
    var n = Math.max(8, Math.round(TAU * r / (step * MUL))), out = [];
    for (var i = 0; i < n; i++) out.push([cx + r * Math.cos(TAU * i / n), cy + r * Math.sin(TAU * i / n), z]);
    return out;
  }
  function arcPath(cx, cy, z, r, a0, a1, step) {
    var n = Math.max(2, Math.round(Math.abs(a1 - a0) * r / (step * MUL))), out = [];
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); }
    return out;
  }
  // rounded rectangle, counter-clockwise from the bottom edge, with an optional speech-bubble tail on it
  function rrPath(cx, cy, z, w, h, r, step, tail) {
    var L = cx - w / 2, Rt = cx + w / 2, B = cy - h / 2, T = cy + h / 2, p = [];
    r = Math.min(r, w / 2, h / 2);
    var seg = Math.max(2, Math.round(r * Math.PI / 2 / (step * MUL)));
    function corner(ox, oy, a0) {
      for (var i = 0; i <= seg; i++) { var a = a0 + (Math.PI / 2) * i / seg; p.push([ox + r * Math.cos(a), oy + r * Math.sin(a), z]); }
    }
    p.push([L + r, B, z]);
    if (tail) { p.push([tail.x - 0.5, B, z]); p.push([tail.x + tail.dx, B - tail.dy, z]); p.push([tail.x + 0.4, B, z]); }
    p.push([Rt - r, B, z]);
    corner(Rt - r, B + r, -Math.PI / 2);
    corner(Rt - r, T - r, 0);
    corner(L + r, T - r, Math.PI / 2);
    corner(L + r, B + r, Math.PI);
    p.pop();   // the last point repeats the first
    return p;
  }

  /* One shape's drawing kit. `tone` 1 is the accent (what the project is about), 0 is ink.
     `part` marks dots that move on their own (a needle, a hook). */
  function Kit() {
    var pts = [], edges = [], at = {}, runs = [];
    var kit = {
      pts: pts, edges: edges, runs: runs, tone: 0, part: 0, size: 1,
      add: function (x, y, z, joined, size) {
        if (joined) {
          var key = Math.round(x * 40) + ',' + Math.round(y * 40) + ',' + Math.round(z * 40) + ',' + kit.part;
          if (at[key] !== undefined) return at[key];
          at[key] = pts.length;
        }
        pts.push([x, y, z, size === undefined ? kit.size : size, kit.tone, kit.part]);
        return pts.length - 1;
      },
      chain: function (samples, closed) {
        var idx = [], i;
        for (i = 0; i < samples.length; i++) idx.push(kit.add(samples[i][0], samples[i][1], samples[i][2], true));
        for (i = 1; i < idx.length; i++) if (idx[i - 1] !== idx[i]) edges.push([idx[i - 1], idx[i]]);
        if (closed && idx.length > 2) edges.push([idx[idx.length - 1], idx[0]]);
        return idx;
      },
      // a polyline with its corners kept exactly
      poly: function (path, z, step, closed) {
        var n = path.length, segs = closed ? n : n - 1, out = [], s, j;
        for (s = 0; s < segs; s++) {
          var a = v3(path[s], z), b = v3(path[(s + 1) % n], z), m = Math.max(1, Math.round(len3(a, b) / (step * MUL)));
          for (j = 0; j < m; j++) out.push(lerp3(a, b, j / m));
        }
        if (!closed) out.push(v3(path[n - 1], z));
        return kit.chain(out, closed);
      },
      curve: function (dense, step, closed) { return kit.chain(resample(dense, step, closed), closed); },
      line: function (a, b, z, step) { return kit.poly([a, b], z, step, false); },
      ring: function (cx, cy, z, r, step) { return kit.poly(circlePath(cx, cy, z, r, step), z, step, true); },
      dot: function (x, y, z, size) { return kit.add(x, y, z, true, size); },
      // halftone: a hex lattice whose dot size is the shade, from 0 (nothing) to about 1.2
      fill: function (shade, x0, x1, y0, y1, z, step) {
        step *= MUL;
        var dy = step * 0.866, row = 0;
        for (var y = y0; y <= y1; y += dy, row++) {
          for (var x = x0 + ((row & 1) ? step / 2 : 0); x <= x1; x += step) {
            var v = shade(x, y);
            if (v > 0.16) kit.add(x, y, z, false, Math.min(v, 1.25));
          }
        }
      },
      // a signal that keeps travelling along a path once the shape has formed
      run: function (path, speed, gap, phase) { runs.push({ path: resampleRaw(path, 0.1), speed: speed, gap: gap || 0, phase: phase || 0 }); }
    };
    return kit;
  }
  function resampleRaw(path, step) { var m = MUL; MUL = 1; var r = resample(path.map(function (p) { return v3(p, 0); }), step, false); MUL = m; return r; }
  function inPoly(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if ((poly[i][1] > y) !== (poly[j][1] > y) && x < (poly[j][0] - poly[i][0]) * (y - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c;
    }
    return c;
  }
  // distance to the inside edge of a rounded box, for shading that keeps clear of the outline
  function inBox(x, y, cx, cy, w, h, m) { return Math.abs(x - cx) < w / 2 - m && Math.abs(y - cy) < h / 2 - m; }

  var SHAPES = {};

  // PolicyPilot AI: a policy document, the sheet behind it, one clause picked out, and the check that it was decided
  SHAPES.doc = function (k) {
    k.poly([[-2.55, 3.95], [-2.55, 4.5], [2.1, 4.5], [3.95, 2.65], [3.95, -3.4], [3.35, -3.4]], -1.1, S, false);
    k.fill(function (x, y) { return x > 3.36 ? 0.62 : 0; }, 3.4, 3.9, -3.2, 2.4, -1.1, 0.2);
    k.poly([[3.2, -4], [-3.2, -4], [-3.2, 3.8], [1.4, 3.8], [3.2, 2], [3.2, -4]], 0, S, false);
    k.poly([[1.4, 3.8], [1.4, 2], [3.2, 2]], 0, S, false);
    k.fill(function (x, y) { return x - 1.4 + (y - 2) < 1.62 ? 0.9 - (x - 1.4 + y - 2) * 0.28 : 0; }, 1.58, 3.1, 2.18, 3.7, 0, 0.2);
    k.line([-2.4, 2.8], [0.3, 2.8], 0, S);
    k.line([-2.4, 1.3], [2.4, 1.3], 0, S);
    k.line([-2.4, 0.5], [1.7, 0.5], 0, S);
    k.line([-2.4, -1.5], [2.4, -1.5], 0, S);
    k.line([-2.4, -2.3], [0.9, -2.3], 0, S);
    k.line([-2.4, -3.1], [0.6, -3.1], 0, S);
    k.tone = 1;
    k.poly(rrPath(0, -0.5, 0.35, 5.7, 0.95, 0.22, S), 0.35, S, true);
    k.line([-2.4, -0.5], [2.4, -0.5], 0.35, S);
    k.size = 1.15;
    k.ring(3, -3, 1.2, 1.5, S);
    k.size = 1.5;
    k.poly([[2.25, -3.0], [2.8, -3.6], [3.85, -2.4]], 1.2, 0.15, false);
    k.run([[-2.4, -0.5, 0.35], [2.4, -0.5, 0.35], [3, -1.5, 0.9], [3, -1.5, 1.2]], 3.4, 3);
  };

  // Fisherman: a fish, and the hook that is after it
  SHAPES.fish = function (k) {
    var dx = 0.45;
    var body = [[2.4, 0.45], [1.2, 1.2], [-0.4, 1.95], [-2.2, 1.85], [-3.6, 1.05], [-4.5, 0], [-3.6, -1.05], [-2.2, -1.65], [-0.4, -1.85], [1.2, -1.1], [2.4, -0.45]].map(function (p) { return [p[0] + 0.3 + dx, p[1], 0]; });
    var outline = spline(body, false, 12);
    k.curve(outline, S, false);
    var tail = [[2.7 + dx, 0.45], [4.5 + dx, 2.0], [3.8 + dx, 0], [4.5 + dx, -2.0], [2.7 + dx, -0.45]];
    k.poly(tail, 0, S, false);
    k.fill(function (x, y) { return inPoly(tail, x, y) ? 0.35 + Math.abs(y) * 0.3 : 0; }, 2.8 + dx, 4.4 + dx, -1.7, 1.7, 0, 0.21);
    var fin = [[-0.5 + dx, 1.98], [0.5 + dx, 3.1], [1.6 + dx, 1.25]], fin2 = [[-0.6 + dx, -1.88], [0.2 + dx, -2.8], [0.9 + dx, -1.36]];
    k.poly(fin, -0.3, S, false); k.poly(fin2, -0.3, S, false);
    k.fill(function (x, y) { return inPoly(fin, x, y) || inPoly(fin2, x, y) ? 0.6 : 0; }, -0.4 + dx, 1.4 + dx, -2.6, 3, -0.3, 0.21);
    k.curve(arcPath(-2.5 + dx, 0, 0, 1.5, -0.86, 0.86, S), S, false);
    // scales: heavier toward the back and the belly, the way a printed fish is shaded
    k.fill(function (x, y) {
      if (!inPoly(outline, x, y) || Math.hypot(x + 2.5 - dx, y) < 1.72 && x < -0.9 + dx) return 0;
      if (x < -1.4 + dx) return 0;
      var edge = Math.abs(y) / 1.9;
      return 0.32 + 0.75 * edge * edge + (y < 0 ? 0.14 : 0);
    }, -1.4 + dx, 2.8 + dx, -1.72, 1.8, 0, 0.27);
    k.ring(-3.4 + dx, 0.5, 0.3, 0.3, 0.13); k.dot(-3.4 + dx, 0.5, 0.3, 1.7);
    k.line([-4.05 + dx, -0.4], [-3.4 + dx, -0.32], 0, 0.14);
    k.tone = 1; k.part = 1; k.size = 1.2;
    k.line([-5.2, 4.4], [-5.2, -1.0], 0, S);
    k.curve(arcPath(-4.68, -1.0, 0, 0.52, Math.PI, 2 * Math.PI, 0.14), 0.14, false);
    k.line([-4.16, -1.0], [-4.16, -0.35], 0, 0.14);
    k.line([-4.16, -0.35], [-4.46, -0.66], 0, 0.13);
  };
  SHAPES.fish.live = function (p, t) {      // the fish swims, the line bobs
    if (p[3] === 1) { p[1] += Math.sin(t * 1.1) * 0.14; return; }
    var w = clamp((p[0] + 1.5) / 6, 0, 1);
    p[1] += Math.sin(t * 1.1 + 0.9) * 0.08;
    p[2] += Math.sin(t * 2.6 - p[0] * 0.55) * 1.25 * w * w + Math.sin(t * 2.6 - p[0] * 0.55) * 0.08;
  };

  // AthenaAero: range rings and a sweep, scattered detections, and the one clean track fused from them
  SHAPES.radar = function (k) {
    var cx = -3.6, cy = -3.5, a0 = 0.06, a1 = 1.2, rmax = 8.4;
    function polar(r, a) { return [cx + r * Math.cos(a), cy + r * Math.sin(a), 0]; }
    [2.8, 5.6, rmax].forEach(function (r) { k.curve(arcPath(cx, cy, 0, r, a0, a1, S), S, false); });
    [a0, a1].forEach(function (a) { k.line([cx, cy], polar(rmax, a), 0, S); });
    k.ring(cx, cy, 0, 0.36, 0.14);
    k.part = 1;
    k.fill(function (x, y) {
      var a = Math.atan2(y - cy, x - cx), r = Math.hypot(x - cx, y - cy);
      return r > 0.7 && r < rmax - 0.2 && a > 0.42 && a < 0.8 ? 0.2 + (a - 0.42) * 2.1 : 0;
    }, cx, cx + rmax, cy, cy + rmax, -0.4, 0.27);
    k.part = 0;
    var ctrl = [[3.0, 0.22], [4.2, 0.44], [5.2, 0.66], [6.3, 0.8], [7.3, 0.98]].map(function (p) { return polar(p[0], p[1]); });
    var track = spline(ctrl, false, 12), i;
    for (i = 0; i < track.length; i += 1) {
      k.add(track[i][0] + 0.7 * Math.sin(i * 12.9898), track[i][1] + 0.7 * Math.sin(i * 78.233 + 1.7), 0.7 * Math.sin(i * 37.7), false, 0.7);
    }
    k.tone = 1; k.size = 1.35;
    k.curve(track, S, false);
    k.size = 1;
    var h = ctrl[ctrl.length - 1], ell = [];
    for (var e = 0; e < 40; e++) {
      var t = TAU * e / 40, ex = 1.05 * Math.cos(t), ey = 0.58 * Math.sin(t), ca = Math.cos(1.0), sa = Math.sin(1.0);
      ell.push([h[0] + ex * ca - ey * sa, h[1] + ex * sa + ey * ca, 0.3]);
    }
    k.curve(ell, 0.15, true);
    k.dot(h[0], h[1], 0.3, 2.1);
    k.run(track, 2.4, 0.8);
  };
  SHAPES.radar.live = function (p, t) {     // the sweep goes back and forth across the field of view
    if (p[3] !== 1) return;
    var cx = -3.6, cy = -3.5, a = Math.sin(t * 0.7) * 0.36, c = Math.cos(a), s = Math.sin(a), x = p[0] - cx, y = p[1] - cy;
    p[0] = cx + x * c - y * s; p[1] = cy + x * s + y * c;
  };

  // Offline UPI Mesh: five phones passing a payment from hand to hand
  var PHONES = [[-4.3, -1.0, 0.8], [-2.15, 1.9, -0.6], [0.1, -1.6, 0.8], [2.3, 1.6, -0.6], [4.5, -1.3, 0.8]];
  SHAPES.mesh = function (k) {
    var hw = 0.86, hh = 1.6;
    PHONES.forEach(function (p, i) {
      k.part = i + 1; k.tone = i === 0 || i === 4 ? 1 : 0;
      k.poly(rrPath(p[0], p[1], p[2], hw * 2, hh * 2, 0.32, S), p[2], S, true);
      k.line([p[0] - 0.24, p[1] - hh + 0.26], [p[0] + 0.24, p[1] - hh + 0.26], p[2], 0.12);
      k.fill(function (x, y) {
        if (!inBox(x, y, p[0], p[1] + 0.1, hw * 2, hh * 2 - 0.4, 0.2)) return 0;
        return i === 0 || i === 4 ? 0.95 : 0.3 + 0.4 * ((p[1] + hh - y) / (2 * hh));
      }, p[0] - hw, p[0] + hw, p[1] - hh, p[1] + hh, p[2], 0.22);
    });
    k.part = 0; k.tone = 0;
    [[0, 1], [1, 2], [2, 3], [3, 4], [0, 2], [2, 4], [1, 3]].forEach(function (l) {
      var a = PHONES[l[0]], b = PHONES[l[1]], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
      var te = Math.min(hw / Math.max(Math.abs(dx / d), 1e-6), hh / Math.max(Math.abs(dy / d), 1e-6)) + 0.14;
      var ux = dx / d, uy = dy / d;
      k.size = l[1] - l[0] === 1 ? 1 : 0.65;
      k.line([a[0] + ux * te, a[1] + uy * te, a[2]], [b[0] - ux * te, b[1] - uy * te, b[2]], 0, 0.2);
    });
    k.run(PHONES, 3.2, 1.2);
  };
  SHAPES.mesh.live = function (p, t) { if (p[3] > 0) { p[1] += Math.sin(t * 0.9 + p[3] * 1.7) * 0.09; } };

  // Dispatch Load Balancer: orders in, one balancer, four vehicles sharing the load
  SHAPES.balancer = function (k) {
    var hx = -1.7, i, hexp = [];
    var ysv = [3.3, 1.1, -1.1, -3.3], load = [0.92, 0.84, 0.95, 0.88];
    [-1.5, 0, 1.5].forEach(function (y) {
      k.curve(bezier([-5.2, y * 1.4, 0], [-4.0, y * 1.4, 0], [-3.9, 0, 0], [hx - 1.5, 0, 0], 24), S, false);
      k.poly([[-5.75, y * 1.4 - 0.22], [-5.31, y * 1.4 - 0.22], [-5.31, y * 1.4 + 0.22], [-5.75, y * 1.4 + 0.22]], 0, 0.14, true);
    });
    ysv.forEach(function (y, n) {
      k.tone = 0;
      k.poly(rrPath(3.4, y, 0, 3.7, 1.7, 0.24, S), 0, S, true);
      k.curve(bezier([hx + 1.5, 0, 0], [0.6, 0, 0], [0.2, y, 0], [1.45, y, 0], 24), S, false);
      k.fill(function (x, py) { return inBox(x, py, 3.4, y, 3.7, 1.7, 0.2) && x > 1.75 + 3.3 * load[n] ? 0.4 : 0; }, 1.7, 5.2, y - 0.7, y + 0.7, 0, 0.2);
      k.tone = 1;
      k.fill(function (x, py) { return inBox(x, py, 3.4, y, 3.7, 1.7, 0.2) && x <= 1.75 + 3.3 * load[n] ? 0.95 : 0; }, 1.7, 5.2, y - 0.62, y + 0.7, 0, 0.215);
    });
    k.tone = 1; k.size = 1.2;
    for (i = 0; i < 6; i++) hexp.push([hx + 1.45 * Math.cos(i * Math.PI / 3 + Math.PI), 1.45 * Math.sin(i * Math.PI / 3 + Math.PI)]);
    k.poly(hexp, 0.5, S, true);
    k.size = 1;
    k.fill(function (x, y) { var r = Math.hypot(x - hx, y); return r < 0.98 ? 1.15 - r * 0.8 : 0; }, hx - 1, hx + 1, -1, 1, 0.5, 0.21);
    ysv.forEach(function (y, n) {
      var inY = [-2.1, 0, 2.1][n % 3];
      k.run(bezier([-5.2, inY, 0], [-4.0, inY, 0], [-3.9, 0, 0], [hx - 1.5, 0, 0], 24).concat(bezier([hx + 1.5, 0, 0], [0.6, 0, 0], [0.2, y, 0], [1.45, y, 0], 24)), 4.2, 2.2, n * 0.27);
    });
  };

  // LazyForm: a short form, filled in step by step
  SHAPES.form = function (k) {
    k.poly(rrPath(0, 0, 0, 7.6, 8.8, 0.5, S), 0, S, true);
    var sx = [-2.4, 0, 2.4];
    sx.forEach(function (x, i) {
      k.tone = i < 2 ? 1 : 0;
      k.ring(x, 3.3, 0.3, 0.46, 0.14);
      if (i < 2) k.fill(function (a, b) { return Math.hypot(a - x, b - 3.3) < 0.3 ? 1 : 0; }, x - 0.3, x + 0.3, 3.0, 3.6, 0.3, 0.17);
      if (i < 2) { k.tone = i < 1 ? 1 : 0; k.line([x + 0.62, 3.3], [sx[i + 1] - 0.62, 3.3], 0.3, S); }
    });
    [[1.0, 1.95, 1.5, 4.3], [-1.0, -0.05, 2.1, 3.0]].forEach(function (f) {
      k.tone = 0;
      k.line([-3.0, f[1]], [-3.0 + f[2], f[1]], 0.3, S);
      k.poly(rrPath(0, f[0], 0.3, 6.2, 1.15, 0.28, S), 0.3, S, true);
      k.tone = 1; k.size = 1.25;
      k.line([-2.65, f[0]], [-2.65 + f[3], f[0]], 0.3, S);
      k.size = 1;
    });
    k.tone = 1;
    k.line([1.95, 0.68], [1.95, 1.32], 0.3, 0.13);
    k.poly(rrPath(0, -3.0, 0.3, 4.0, 1.2, 0.6, S), 0.3, S, true);
    k.fill(function (x, y) { return inBox(x, y, 0, -3.0, 4.0, 1.2, 0.2) && !(Math.abs(x) > 1.4 && Math.hypot(Math.abs(x) - 1.4, y + 3.0) > 0.42) ? 0.95 : 0; }, -1.9, 1.9, -3.5, -2.5, 0.3, 0.215);
    k.run([[-2.65, 1.0, 0.35], [1.8, 1.0, 0.35]], 4.4, 4.5, 0);
    k.run([[-2.65, -1.0, 0.35], [0.4, -1.0, 0.35]], 4.4, 6.0, 0.4);
  };

  // AI and ML systems: a small network
  SHAPES.net = function (k) {
    var layers = [[-3.6, [-2.2, 0, 2.2]], [0, [-3.3, -1.1, 1.1, 3.3]], [3.6, [-2.2, 0, 2.2]]], l;
    for (l = 0; l < 2; l++) layers[l][1].forEach(function (ya) { layers[l + 1][1].forEach(function (yb) {
      var xa = layers[l][0], xb = layers[l + 1][0], dx = xb - xa, dy = yb - ya, d = Math.hypot(dx, dy), g = 0.72 / d;
      k.size = 0.7;
      k.line([xa + dx * g, ya + dy * g], [xb - dx * g, yb - dy * g], 0, 0.21);
    }); });
    k.size = 1;
    layers.forEach(function (L, li) { L[1].forEach(function (y, yi) {
      k.tone = (li === 0 && yi === 0) || (li === 1 && yi === 2) || (li === 2 && yi === 1) ? 1 : 0;
      k.ring(L[0], y, 0.3, 0.55, S);
      k.fill(function (a, b) { return Math.hypot(a - L[0], b - y) < 0.4 ? (k.tone ? 1 : 0.55) : 0; }, L[0] - 0.4, L[0] + 0.4, y - 0.4, y + 0.4, 0.3, 0.19);
    }); });
    k.run([[-3.6, -2.2, 0.2], [0, 1.1, 0.2], [3.6, 0, 0.2]], 4.4, 1.2);
    k.run([[-3.6, 2.2, 0.2], [0, -1.1, 0.2], [3.6, 2.2, 0.2]], 4.4, 2.2, 0.5);
  };

  // Backend and APIs: a database, with a request going out
  SHAPES.db = function (k) {
    var rx = 2.7, ry = 0.75, ox = -1.2;
    function ell(y, a0, a1) {
      var d = [];
      for (var i = 0; i <= 48; i++) { var a = a0 + (a1 - a0) * i / 48; d.push([rx * Math.cos(a) + ox, y + ry * Math.sin(a), rx * 0.5 * -Math.sin(a)]); }
      return d;
    }
    k.curve(ell(2.6, 0, TAU - 0.0001), S, true);
    [0.9, -0.8, -2.5].forEach(function (y) { k.curve(ell(y, Math.PI, TAU), S, false); });
    k.line([ox - rx, 2.6], [ox - rx, -2.5], 0, S); k.line([ox + rx, 2.6], [ox + rx, -2.5], 0, S);
    k.fill(function (x, y) {
      var u = (x - ox) / rx; if (Math.abs(u) > 0.93) return 0;
      var drop = ry * Math.sqrt(1 - u * u), edge = Math.min(Math.abs(y + drop - 0.9), Math.abs(y + drop + 0.8), Math.abs(y + drop + 2.5), Math.abs(y + drop - 2.6));
      return y < 2.6 - drop && y > -2.5 - drop && edge > 0.14 ? clamp(0.1 + (u + 0.55) * 0.62, 0, 1) : 0;
    }, ox - rx, ox + rx, -3.2, 2.6, 0.8, 0.24);
    k.tone = 1; k.size = 1.2;
    [1.35, -0.35, -2.05].forEach(function (y) { k.dot(ox - 1.7, y - 0.42, 1.2, 1.9); });
    k.line([2.1, 0], [5.0, 0], 0, S);
    k.poly([[4.3, 0.65], [5.05, 0], [4.3, -0.65]], 0, 0.14, false);
    k.run([[2.1, 0, 0.1], [5.0, 0, 0.1]], 3.6, 1.4);
  };

  // Frontend: a browser window
  SHAPES.browser = function (k) {
    k.poly(rrPath(0, 0, 0, 9.0, 6.6, 0.4, S), 0, S, true);
    k.line([-4.5, 2.0], [4.5, 2.0], 0, S);
    [-3.9, -3.35, -2.8].forEach(function (x) { k.ring(x, 2.65, 0.2, 0.17, 0.1); });
    k.poly(rrPath(1.0, 2.65, 0.2, 5.6, 0.66, 0.33, S), 0.2, S, true);
    k.line([0.5, 1.1], [3.8, 1.1], 0.2, S); k.line([0.5, 0.3], [3.8, 0.3], 0.2, S); k.line([0.5, -0.5], [2.6, -0.5], 0.2, S);
    k.tone = 1;
    k.poly(rrPath(-2.05, -0.55, 0.5, 3.9, 3.6, 0.18, S), 0.5, S, true);
    k.fill(function (x, y) {
      if (!inBox(x, y, -2.05, -0.55, 3.9, 3.6, 0.2)) return 0;
      var hill = -1.1 + 0.75 * Math.sin((x + 3.0) * 1.35), sun = Math.hypot(x + 1.15, y - 0.45);
      return y < hill ? 1.05 : sun < 0.48 ? 1.05 : 0.22;
    }, -4.0, 0, -2.3, 1.2, 0.5, 0.215);
    k.poly(rrPath(1.6, -1.9, 0.4, 2.2, 0.9, 0.25, S), 0.4, S, true);
  };

  // Cloud and tools: a cloud with something on its way up
  SHAPES.cloud = function (k) {
    var circles = [[-2.7, -0.7, 1.6], [-0.9, 0.8, 2.2], [1.5, 0.5, 1.9], [3.1, -0.7, 1.6]], O = [0.1, -0.6], floor = -2.3, dense = [], i, j;
    for (i = 0; i < 360; i++) {
      var a = TAU * i / 360, dx = Math.cos(a), dy = Math.sin(a), best = 0;
      for (j = 0; j < circles.length; j++) {
        var c = circles[j], ox = O[0] - c[0], oy = O[1] - c[1], b = ox * dx + oy * dy, cc = ox * ox + oy * oy - c[2] * c[2], disc = b * b - cc;
        if (disc >= 0) { var t = -b + Math.sqrt(disc); if (t > best) best = t; }
      }
      if (dy < 0) {          // a flat base between the two outer lobes
        var tf = (floor - O[1]) / dy, xf = O[0] + dx * tf;
        best = xf > -2.7 && xf < 3.1 ? tf : Math.min(best, tf);
      }
      dense.push([O[0] + dx * best - 0.1, O[1] + dy * best, 0]);
    }
    k.curve(dense, S, true);
    k.fill(function (x, y) {
      if (!inPoly(dense, x, y) || !inPoly(dense, x + 0.16, y - 0.12) || !inPoly(dense, x - 0.16, y + 0.1)) return 0;
      if (Math.abs(x) < 1.05 && y < 1.15) return 0;
      return clamp(0.62 - (y + 1.2) * 0.26 + x * 0.05, 0, 1);
    }, -4.6, 4.8, -2.2, 3, 0, 0.25);
    k.tone = 1; k.size = 1.35;
    k.line([0, -3.7], [0, 0.6], 0.5, S);
    k.poly([[-0.85, -0.2], [0, 0.72], [0.85, -0.2]], 0.5, 0.14, false);
    k.run([[0, -3.7, 0.5], [0, 0.6, 0.5]], 3.2, 1.1);
  };

  // About: a dial, because the work is measured
  SHAPES.dial = function (k) {
    var a0 = -0.52, a1 = Math.PI + 0.52, R1 = 4.3, i;
    k.curve(arcPath(0, 0, 0, R1, a0, a1, S), S, false);
    k.curve(arcPath(0, 0, 0, 2.6, a0, a1, S), S, false);
    for (i = 0; i <= 20; i++) {
      var a = a0 + (a1 - a0) * i / 20, big = i % 5 === 0;
      k.line([Math.cos(a) * (R1 + 0.22), Math.sin(a) * (R1 + 0.22)], [Math.cos(a) * (R1 + (big ? 0.95 : 0.52)), Math.sin(a) * (R1 + (big ? 0.95 : 0.52))], 0, big ? 0.13 : 0.15);
    }
    k.fill(function (x, y) {
      var r = Math.hypot(x, y), a = Math.atan2(y, x); if (a < -Math.PI / 2) a += TAU;
      if (r < 2.78 || r > R1 - 0.18 || a < a0 || a > a1) return 0;
      return 0.18 + 0.95 * (1 - (a - a0) / (a1 - a0));
    }, -R1, R1, -2.4, R1, 0, 0.235);
    k.tone = 1; k.part = 1; k.size = 1.45;
    k.poly([[-0.62, 0], [3.7, 0]], 0.6, 0.15, false);
    k.part = 0; k.size = 1.2;
    k.ring(0, 0, 0.6, 0.42, 0.13);
    k.dot(0, 0, 0.7, 2.2);
  };
  SHAPES.dial.live = function (p, t) {
    if (p[3] !== 1) return;
    var a = 0.86 + 0.1 * Math.sin(t * 0.9) + 0.045 * Math.sin(t * 2.7), c = Math.cos(a), s = Math.sin(a), x = p[0];
    p[0] = x * c; p[1] = x * s;
  };

  // Contact: a paper plane, on its way
  SHAPES.plane = function (k) {
    var N = [4.9, 3.5, 0.6], A = [-3.7, 0.9, 1.2], B = [-0.7, -0.3, -0.3], C = [2.3, -2.9, 1.2], D = [-0.5, -2.9, -0.9], F = [0.75, -1.35, -0.4];
    k.poly([N, A, B], 0, S, true);
    k.poly([N, B, C], 0, S, true);
    k.poly([B, D, F], 0, S, false);
    k.fill(function (x, y) { return inPoly([N, B, C], x, y) && inPoly([N, B, C], x + 0.17, y) && inPoly([N, B, C], x - 0.17, y) && inPoly([N, B, C], x, y + 0.2) ? 0.95 - (x + y) * 0.07 : 0; }, -0.7, 4.8, -2.9, 3.4, 0.3, 0.23);
    k.fill(function (x, y) { return inPoly([B, D, F], x, y) ? 0.6 : 0; }, -0.7, 0.8, -2.9, -0.3, -0.5, 0.2);
    k.tone = 1;
    var trail = spline([[-1.2, -3.6, -0.6], [-2.6, -4.5, -0.8], [-4.4, -4.2, -0.6], [-4.9, -2.9, -0.2], [-3.9, -2.2, 0], [-3.1, -3.0, 0], [-3.9, -4.6, 0], [-6.0, -5.1, 0]], false, 16);
    var d = resample(trail, 0.42, false);
    for (var i = 0; i < d.length; i++) k.add(d[i][0], d[i][1], d[i][2], false, 1.25 - i / d.length * 0.6);
  };
  SHAPES.plane.live = function (p, t) { p[1] += Math.sin(t * 1.2 + p[0] * 0.12) * 0.16; p[2] += Math.sin(t * 0.8) * 0.2; };

  var PROJECTS = ['doc', 'fish', 'radar', 'mesh', 'balancer', 'form'];
  // page order, which is also the order the dots are matched in
  var ORDER = ['orbit', 'grid'].concat(PROJECTS, ['net', 'db', 'browser', 'cloud', 'dial', 'plane']);

  /* ==========================================================================
     Building the body
     ========================================================================== */
  var CHUNK = 6;
  /* In the introduction the dots are loose dust around the person in the photo. This is his outline: how far it is from the
     middle of his face, every ten degrees from lower right, over the head, to lower left, in tenths of the portrait's width. */
  var OUTLINE = [2.04,2.18,2.22,2.3,2.38,2.32,2.46,3.22,3.54,3.68,3.88,4.1,4.18,4.18,4.16,4.06,3.76,3.54,3.04,2.7,2.78,2.7,2.68,2.52,2.42,5.78,6.54], FACE = 1.05;

  function bounds(pts) {
    var b = [1e9, -1e9, 1e9, -1e9];
    pts.forEach(function (p) { if (p[0] < b[0]) b[0] = p[0]; if (p[0] > b[1]) b[1] = p[0]; if (p[1] < b[2]) b[2] = p[1]; if (p[1] > b[3]) b[3] = p[1]; });
    return { cx: (b[0] + b[1]) / 2, cy: (b[2] + b[3]) / 2, w: b[1] - b[0], h: b[3] - b[2] };
  }

  function buildBody() {
    var R = rng(20260611), defs = {};
    ORDER.slice(2).forEach(function (name) {
      var k = Kit(); SHAPES[name](k);
      defs[name] = { pts: k.pts, edges: k.edges, runs: k.runs, b: bounds(k.pts), live: SHAPES[name].live || null };
    });
    var biggest = 0;
    for (var n0 in defs) biggest = Math.max(biggest, defs[n0].pts.length);

    // the six small copies, as sparse as they need to be to fit the same number of dots
    var glyph;
    for (MUL = 1.6; MUL < 3.2; MUL += 0.1) {
      glyph = { pts: [], edges: [], runs: [], live: null };
      PROJECTS.forEach(function (name, g) {
        var k = Kit(); SHAPES[name](k);
        var b = bounds(k.pts), s = Math.min(1 / b.w, 1 / b.h), base = glyph.pts.length;
        k.pts.forEach(function (p) { glyph.pts.push([(p[0] - b.cx) * s, (p[1] - b.cy) * s, p[2] * s, p[3], p[4], g]); });
        k.edges.forEach(function (e) { glyph.edges.push([base + e[0], base + e[1]]); });
      });
      if (glyph.pts.length <= biggest * 1.12) break;
    }
    MUL = 1;
    defs.orbit = glyph; defs.grid = glyph;

    var K = Math.ceil(Math.max(biggest, glyph.pts.length) / CHUNK) + 2, N = K * CHUNK;
    var body = { N: N, K: K, shapes: {}, hash: new Float32Array(N) };
    var c, i, j;
    for (c = 0; c < K; c++) { var h = R(); for (i = 0; i < CHUNK; i++) body.hash[c * CHUNK + i] = h; }
    body.dust = new Float32Array(N * 4);       // angle, distance, depth and size of each dot around him; near half of them wait unseen
    for (i = 0; i < N; i++) {
      var deg = -34 + 248 * R(), at0 = (deg + 40) / 10, k0 = at0 | 0, rim = OUTLINE[k0] + (OUTLINE[k0 + 1] - OUTLINE[k0]) * (at0 - k0);
      var off = -Math.log(1 - R() * 0.96); body.dust[i * 4] = deg / 360 * TAU; body.dust[i * 4 + 1] = rim + 0.1 + off * 0.85; body.dust[i * 4 + 2] = -5.5 * R(); body.dust[i * 4 + 3] = R() < 0.48 ? 0 : (0.4 + 0.5 * R()) * (1 - off * 0.17);
    }

    // rough resting places, only used to match one shape's runs with the next one's
    function rough(name, p) {
      if (name === 'orbit' || name === 'grid') return [(p[5] % 2 ? 0.27 : -0.27) + p[0] * 0.4, 0.33 - Math.floor(p[5] / 2) * 0.33 + p[1] * 0.3];
      var d = defs[name], m = Math.max(d.b.w, d.b.h); return [(p[0] - d.b.cx) / m, (p[1] - d.b.cy) / m];
    }

    var prev = null;   // per dot: its rough place in the shape before
    ORDER.forEach(function (name) {
      var d = defs[name], n = d.pts.length, nC = Math.ceil(n / CHUNK);
      // source index of every slot in shape order; -1 - k marks a spare dot hidden behind dot k
      var src = new Int32Array(N);
      for (c = 0; c < K; c++) for (i = 0; i < CHUNK; i++) {
        var q = c < nC ? c * CHUNK + i : ((c * 37) % nC) * CHUNK + i;
        src[c * CHUNK + i] = c < nC && q < n ? q : -1 - Math.min(q, n - 1);
      }
      var perm = new Int32Array(K), flip = new Uint8Array(K);
      for (c = 0; c < K; c++) perm[c] = c;
      function at(slot) { var s = src[slot]; return rough(name, d.pts[s < 0 ? -1 - s : s]); }
      if (prev) {
        var cen = [], pc = [];
        for (c = 0; c < K; c++) {
          var a1 = at(c * CHUNK), a2 = at(c * CHUNK + CHUNK - 1);
          cen.push([(a1[0] + a2[0]) / 2, (a1[1] + a2[1]) / 2, a1, a2]);
          var p1 = prev[c * CHUNK], p2 = prev[c * CHUNK + CHUNK - 1];
          pc.push([(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, p1, p2]);
        }
        var cost = function (p, t) { var x = pc[p][0] - cen[t][0], y = pc[p][1] - cen[t][1]; return x * x + y * y; };
        for (j = 0; j < K * 260; j++) {
          var u = (R() * K) | 0, v = (R() * K) | 0;
          if (cost(u, perm[v]) + cost(v, perm[u]) < cost(u, perm[u]) + cost(v, perm[v])) { var tmp = perm[u]; perm[u] = perm[v]; perm[v] = tmp; }
        }
        for (c = 0; c < K; c++) {
          var t2 = cen[perm[c]], p0 = pc[c];
          var same = Math.hypot(p0[2][0] - t2[2][0], p0[2][1] - t2[2][1]) + Math.hypot(p0[3][0] - t2[3][0], p0[3][1] - t2[3][1]);
          var turned = Math.hypot(p0[2][0] - t2[3][0], p0[2][1] - t2[3][1]) + Math.hypot(p0[3][0] - t2[2][0], p0[3][1] - t2[2][1]);
          flip[c] = turned < same ? 1 : 0;
        }
      }
      if (name === 'grid') { perm = body.shapes.orbit.perm; flip = body.shapes.orbit.flip; }

      var sh = {
        name: name, live: d.live, b: d.b, perm: perm, flip: flip, glyphs: name === 'orbit' || name === 'grid',
        x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), s: new Float32Array(N), tone: new Float32Array(N), part: new Int8Array(N), edges: null, runs: d.runs
      };
      var dotOf = new Int32Array(n).fill(-1), next = new Array(N);
      for (c = 0; c < K; c++) for (i = 0; i < CHUNK; i++) {
        var slot = perm[c] * CHUNK + (flip[c] ? CHUNK - 1 - i : i), si = src[slot], id = c * CHUNK + i, pt = d.pts[si < 0 ? -1 - si : si];
        var ox = sh.glyphs ? 0 : d.b.cx, oy = sh.glyphs ? 0 : d.b.cy;
        sh.x[id] = pt[0] - ox; sh.y[id] = pt[1] - oy; sh.z[id] = pt[2];
        sh.s[id] = si < 0 ? 0 : pt[3]; sh.tone[id] = pt[4]; sh.part[id] = pt[5];
        if (si >= 0) dotOf[si] = id;
        next[id] = rough(name, pt);
      }
      var ed = new Uint32Array(d.edges.length * 2);
      d.edges.forEach(function (e, m) { ed[m * 2] = dotOf[e[0]]; ed[m * 2 + 1] = dotOf[e[1]]; });
      sh.edges = ed;
      if (!sh.glyphs) sh.runs.forEach(function (r) { if (r.done) return; r.done = true; r.path.forEach(function (p) { p[0] -= d.b.cx; p[1] -= d.b.cy; }); });
      body.shapes[name] = sh;
      prev = next;
    });
    return body;
  }

  /* ==========================================================================
     Engine
     ========================================================================== */
  var NEIGHBOURS = 12, QUERY = 120, CAM = 26;

  /* Two canvases take turns, so the drawing never has to chase the page:
     - home  sits inside the free space it is drawn for. The browser scrolls it with that space, stuck or not, so while
             a section is read the drawing and the page cannot drift apart by even a pixel.
     - fly   covers the screen, and is only shown for the second or so it takes to travel to the next section.
     The painting happens in a worker and the canvases belong to the page, so a change-over is a short conversation
     (`say` and `handle`), and both canvases show the same picture until it is finished: nothing blinks. */
  function Scene(fly, home, opts, say) {
    var ink = INK, accent = COBALT;           // lighter at night
    var W = opts.w, H = opts.h, dpr = opts.dpr || 1, reduced = !!opts.reduced;
    var F = fly.getContext('2d'), G = home.getContext('2d'), rF = 1, rG = 1;
    var body = buildBody(), N = body.N, K = body.K;

    var X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N);
    var VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
    var SZ = new Float32Array(N), TN = new Float32Array(N), OFF = new Float32Array(N);    // size, tone, distance from home
    var px = new Float32Array(N), py = new Float32Array(N), pr = new Float32Array(N), grp = new Int8Array(N);
    var target = new Array(N), dueAt = new Float32Array(N);       // the shape each dot is heading for, and when it leaves
    var R = rng(7);

    var stops = [], stop = 0, hold = null, scrollY = 0, edge = 1e9;
    var pointer = { x: 0, y: 0, on: false };
    var shape = null, prevShape = null, gridCols = 2;
    var offF = [0, 0], vF = [0, 0], offS = [0, 0], vS = [0, 0], scl = 0, sclV = 0;    // the flight between two stops: a quick and a slow follower
    var ry = 0, ryV = 0, rx = 0, rxV = 0, formed = 0;
    var started = false, t = 0, lastNow = 0, bornAt = 0, queued = false, pixelScale = 1, slow = 0, frames = 0;
    var mode = 'fly', both = 0, acked = false, homeStop = -1, hw = 0, hh = 0;      // fly, place, land, home, lift; and the home canvas

    function ratio(w, h) {
      var r = Math.min(dpr, 2) * pixelScale, area = w * h * r * r, cap = 2.6e6;
      return area > cap ? r * Math.sqrt(cap / area) : r;
    }
    function applySize() {
      rF = ratio(W, H); fly.width = Math.max(1, Math.round(W * rF)); fly.height = Math.max(1, Math.round(H * rF));
    }
    applySize();

    function spring(cur, goal, v, om, dt) {      // critically damped, independent of frame rate
      var x = om * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), ch = cur - goal, tmp = (v + om * ch) * dt;
      return [goal + (ch + tmp) * e, (v - om * tmp) * e];
    }

    /* The middle of a stop's free space on screen: the same arithmetic the browser does for `position: sticky`. */
    function anchor(s) {
      var top = s.sticky ? clamp(scrollY + s.stick, s.top, Math.max(s.top, s.bottom - s.h)) : s.top;
      return [s.x + s.w / 2, top - scrollY + s.sh / 2];
    }
    function gridFor(s) { return s.w > s.sh * 1.15 ? 3 : 2; }
    // how many pixels one shape unit is, so the shape fills the space it has been given
    function fit(s, sh) {
      if (sh.name === 'orbit') return s.w / 10;
      if (sh.name === 'grid') { var c = gridFor(s), r = 6 / c; return Math.min(s.w / (c * 4.3), s.sh / (r * 4.0)); }
      return Math.min(s.w / (sh.b.w + 0.9), s.sh / (sh.b.h + 0.9), 92);
    }
    // room around the free space, for shapes that move or turn, and for the dust around the portrait
    function homeSize(s) {
      if (s.shape === 'orbit') return [Math.ceil(s.w * 1.9), Math.ceil(s.w * 1.8)];
      var m = clamp(Math.min(s.w, s.sh) * 0.16, 26, 96); return [Math.ceil(s.w + m * 2), Math.ceil(s.sh + m * 2)];
    }

    function setShape(name) {
      var sh = body.shapes[name];
      if (!sh || sh === shape) return;
      prevShape = shape; shape = sh;
      var tall = sh.glyphs ? 12 : sh.b.h;
      for (var i = 0; i < N; i++) {
        // leave from the top down, a run at a time
        var first = i - i % CHUNK, down = sh.glyphs ? sh.part[first] / 6 : clamp(0.5 - sh.y[first] / tall, 0, 1);
        dueAt[i] = reduced || !prevShape ? 0 : t + down * 0.26 + body.hash[i] * 0.16;
        if (!target[i]) target[i] = sh;
      }
    }
    function setStop(i) {
      if (i === stop || !stops[i]) return;
      var from = stops[stop], a = from ? anchor(from) : null; stop = i;
      if (from && from.slot === stops[i].slot) { if (homeStop >= 0) homeStop = i; return; }      // same space, new shape: nothing to fly to
      if (mode === 'home' || (mode === 'land' && both > 1)) { mode = 'lift'; both = 0; acked = false; } else if (mode !== 'lift') mode = 'fly';
      var b = anchor(stops[i]);
      if (a) for (var k = 0; k < 2; k++) {
        var lim = k ? H : W;
        // arriving from far away (a jump link) starts just off screen rather than thousands of pixels out
        offF[k] = clamp(a[k] + offF[k], -0.5 * lim, 1.5 * lim) - b[k];
        offS[k] = clamp(a[k] + offS[k], -0.5 * lim, 1.5 * lim) - b[k];
      }
    }
    function choose() { if (stops.length) setShape(hold || stops[stop].shape); }

    function sized(sh, i) { return sh.name === 'orbit' ? body.dust[i * 4 + 3] : sh.s[i]; }
    var q = [0, 0, 0, 0];
    function goal(sh, i) {          // where dot i belongs right now, in q
      if (sh.name === 'orbit') {
        var a = body.dust[i * 4], far = body.dust[i * 4 + 1], own = i * 2.399;
        if (!reduced) { a += Math.sin(t * 0.11 + own) * 0.05; far += (Math.sin(t * 0.37 + own * 1.7) + 1) * 0.13; }
        q[0] = Math.cos(a) * far; q[1] = FACE + Math.sin(a) * far; q[2] = body.dust[i * 4 + 2];
        return;
      }
      if (sh.name === 'grid') {
        var g = sh.part[i], rows = 6 / gridCols, col = g % gridCols, row = (g / gridCols) | 0;
        q[0] = (col - (gridCols - 1) / 2) * 4.3 + sh.x[i] * 3.1; q[1] = ((rows - 1) / 2 - row) * 4.0 + sh.y[i] * 3.1 + (reduced ? 0 : Math.sin(t * 0.9 + g * 1.3) * 0.09); q[2] = sh.z[i] * 3.1;
        return;
      }
      q[0] = sh.x[i]; q[1] = sh.y[i]; q[2] = sh.z[i];
      if (sh.live && !reduced) {
        q[0] += sh.b.cx; q[1] += sh.b.cy; q[3] = sh.part[i]; sh.live(q, t); q[0] -= sh.b.cx; q[1] -= sh.b.cy;
      } else if (sh.name === 'dial' && sh.part[i] === 1) {
        q[0] += sh.b.cx; q[1] += sh.b.cy; q[3] = 1; sh.live(q, 0); q[0] -= sh.b.cx; q[1] -= sh.b.cy;
      }
    }

    var GR = 2 * 3 * 2, lists = [], len = new Int32Array(GR);   // group = side * 6 + depth * 2 + tone
    for (var gi = 0; gi < GR; gi++) lists.push(new Uint32Array(N));
    var D_ALPHA = [0.5, 0.78, 0.95];
    var nearI = new Int32Array(NEIGHBOURS), nearD = new Float32Array(NEIGHBOURS);

    /* One step of the change-over, once a frame. `left` is how much of the flight is still to go. */
    function handover(left) {
      if (mode === 'fly' && (reduced || left < 24)) { var z = homeSize(stops[stop]); mode = 'place'; say({ type: 'place', stop: stop, w: z[0], h: z[1] }); }
      else if (mode === 'land' || mode === 'lift') { both++; if (both === 2) say({ type: 'show', home: mode === 'land' }); if (acked && ++acked > 3) { mode = mode === 'land' ? 'home' : 'fly'; if (mode === 'home') F.clearRect(0, 0, W, H); else homeStop = -1; } }
    }
    function sizeHome(w, h) { hw = w; hh = h; rG = ratio(w, h); home.width = Math.round(w * rG); home.height = Math.round(h * rG); }

    function frame(now) {
      queued = false;
      if (!started || !stops.length) return;
      var dt = lastNow ? clamp((now - lastNow) / 1000, 0.0005, 0.05) : 1 / 60; lastNow = now; t = reduced ? 0 : t + dt; frames++;
      var i, s, st = stops[stop], view = anchor(st);

      // nothing to draw while the drawing is off screen: a phone reading the text below gets all its power back
      if (mode === 'home' && !reduced && (view[1] + hh / 2 < -60 || view[1] - hh / 2 > H + 60)) { schedule(); return; }
      governor(dt);

      var sT = fit(st, shape);
      if (reduced || !scl) { scl = sT; offF[0] = offF[1] = offS[0] = offS[1] = 0; ry = rx = 0; }
      else {
        s = spring(scl, sT, sclV, 6.5, dt); scl = s[0]; sclV = s[1];
        for (i = 0; i < 2; i++) {
          s = spring(offF[i], 0, vF[i], 7.5, dt); offF[i] = s[0]; vF[i] = s[1];
          s = spring(offS[i], 0, vS[i], 4.4, dt); offS[i] = s[0]; vS[i] = s[1];
        }
        // the figure turns a little as its section goes by, and leans toward the cursor
        var gain = shape.name === 'orbit' ? 0.12 : shape.glyphs ? 0.35 : 1;
        var turn = clamp((scrollY + H * 0.5 - st.mid) / H, -1, 1) * 0.42 + (pointer.on ? (pointer.x / W - 0.5) * 0.4 : 0) + Math.sin(t * 0.5) * 0.09;
        var lean = pointer.on ? (pointer.y / H - 0.5) * 0.24 : 0;
        s = spring(ry, turn * gain, ryV, 3.2, dt); ry = s[0]; ryV = s[1];
        s = spring(rx, lean * gain, rxV, 3.2, dt); rx = s[0]; rxV = s[1];
      }

      // as soon as what is left of the flight fits in the room around the space, the section's own canvas takes over
      handover(Math.max(Math.abs(offS[0]), Math.abs(offS[1]), Math.abs(offF[0]), Math.abs(offF[1])));
      // everything below is worked out around the middle of the free space, whichever canvas it ends up on
      var atHome = mode === 'home', x0 = atHome ? -hw / 2 : -view[0], x1b = atHome ? hw / 2 : W - view[0], y0 = atHome ? -hh / 2 : -view[1], y1b = atHome ? hh / 2 : H - view[1];

      /* ---- move every dot toward its place ---- */
      var born = reduced ? 1 : clamp((t - bornAt) / 1.6, 0, 1), arrived = 0, cr = Math.cos(ry), sr = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      len.fill(0);
      var edgeY = edge - scrollY - view[1], ptx = pointer.x - view[0], pty = pointer.y - view[1];
      var nNear = 0, worst = QUERY * QUERY, dotPx = clamp(scl * (shape.glyphs ? 0.038 : 0.045), 1.05, 3);

      for (i = 0; i < N; i++) {
        if (target[i] !== shape && t >= dueAt[i]) target[i] = shape;
        var sh = target[i], hs = body.hash[i];
        goal(sh, i);
        if (reduced) { X[i] = q[0]; Y[i] = q[1]; Z[i] = q[2]; SZ[i] = sized(sh, i); TN[i] = sh.tone[i]; OFF[i] = 0; arrived++; }
        else {
          var dx = q[0] - X[i], dy = q[1] - Y[i], dz = q[2] - Z[i], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          var om = (6.8 + hs * 1.7) * (0.35 + 0.65 * born), k = om * om, c = 2 * om;
          // a little sideways pull while far from home, the same way for all, so the body turns as it reshapes
          var arc = Math.min(d, 6) * 6;
          var ax = k * dx - c * VX[i] - (d > 0.4 ? dy / d * arc : 0), ay = k * dy - c * VY[i] + (d > 0.4 ? dx / d * arc : 0), az = k * dz - c * VZ[i];
          VX[i] += ax * dt; VY[i] += ay * dt; VZ[i] += az * dt;
          X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
          OFF[i] = d; if (d < 0.35) arrived++;
          var e = Math.min(1, dt * 6.5);
          SZ[i] += (sized(sh, i) - SZ[i]) * e; TN[i] += (sh.tone[i] - TN[i]) * e;
        }

        var x = X[i], y = Y[i], z = Z[i];
        var x1 = x * cr + z * sr, z1 = z * cr - x * sr, y1 = y * cx - z1 * sx, z2 = z1 * cx + y * sx;
        var f = CAM / Math.max(4, CAM - z2) * scl;
        var ox = offF[0] + (offS[0] - offF[0]) * hs, oy = offF[1] + (offS[1] - offF[1]) * hs;
        var sxp = ox + x1 * f, syp = oy - y1 * f;
        px[i] = sxp; py[i] = syp; grp[i] = -1;
        if (SZ[i] < 0.08 || sxp < x0 - 20 || sxp > x1b + 20 || syp < y0 - 20 || syp > y1b + 20) continue;
        var side = syp > edgeY ? 1 : 0;
        // on the move a dot is lighter, so text it passes behind stays easy to read
        pr[i] = dotPx * SZ[i] * (f / scl) * (1 - 0.42 * smooth((OFF[i] - 0.5) / 4)) * (0.3 + 0.7 * born);
        var depth = z2 < -2.4 ? 0 : z2 < -0.35 ? 1 : 2;
        var g2 = side * 6 + depth * 2 + (TN[i] > 0.5 ? 1 : 0);
        grp[i] = g2; lists[g2][len[g2]++] = i;

        if (pointer.on) {
          var qx = sxp - ptx, qy = syp - pty, qd = qx * qx + qy * qy;
          if (qd < worst) {
            var pos = nNear < NEIGHBOURS ? nNear++ : NEIGHBOURS - 1;
            while (pos > 0 && nearD[pos - 1] > qd) { nearD[pos] = nearD[pos - 1]; nearI[pos] = nearI[pos - 1]; pos--; }
            nearD[pos] = qd; nearI[pos] = i;
            if (nNear === NEIGHBOURS) worst = nearD[NEIGHBOURS - 1];
          }
        }
      }
      formed += (arrived / N - formed) * (reduced ? 1 : Math.min(1, dt * 8));

      if (mode !== 'home') paint(F, rF, W, H, view[0], view[1]);
      if (mode === 'home' || mode === 'land') paint(G, rG, hw, hh, hw / 2, hh / 2);
      else if (mode === 'lift' && stops[homeStop]) { var was = anchor(stops[homeStop]); paint(G, rG, hw, hh, hw / 2 + view[0] - was[0], hh / 2 + view[1] - was[1]); }

      if (!reduced || mode !== 'home') schedule();

      function paint(ctx, ratio, cw, chh, midX, midY) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, Math.ceil(cw * ratio) + 1, Math.ceil(chh * ratio) + 1);
      ctx.setTransform(ratio, 0, 0, ratio, midX * ratio, midY * ratio);
      var i;

      // hairlines knit back in as neighbouring dots come together
      var ed = shape.edges, tone, sd, any, lim2 = shape.glyphs ? 0.8 : 0.42; lim2 *= lim2;
      ctx.lineWidth = 0.9;
      if (shape.name !== 'orbit') for (sd = 0; sd < 2; sd++) for (tone = 0; tone < 2; tone++) {
        any = false; ctx.beginPath();
        for (i = 0; i < ed.length; i += 2) {
          var p = ed[i], r = ed[i + 1];
          if (grp[p] < 0 || grp[r] < 0 || target[p] !== shape || target[r] !== shape) continue;
          if ((grp[p] >= 6 ? 1 : 0) !== sd || (grp[p] & 1) !== tone) continue;
          var ex = X[p] - X[r], ey = Y[p] - Y[r], ez = Z[p] - Z[r];
          if (ex * ex + ey * ey + ez * ez > lim2) continue;
          ctx.moveTo(px[p], py[p]); ctx.lineTo(px[r], py[r]); any = true;
        }
        if (any) { ctx.strokeStyle = 'rgba(' + (sd ? (tone ? WHITE : PAPER) : (tone ? accent : ink)) + ',' + (tone ? 0.6 : 0.42) + ')'; ctx.stroke(); }
      }

      // on the way, each run of dots holds together as a strand
      if (formed < 0.97 && shape.name !== 'orbit') {
        ctx.strokeStyle = 'rgba(' + (edgeY < 0 ? PAPER : ink) + ',' + (0.3 * (1 - formed) * born).toFixed(3) + ')';
        ctx.beginPath();
        for (i = 0; i < N - 1; i++) {
          if (i % CHUNK === CHUNK - 1 || OFF[i] < 0.4 || grp[i] < 0 || grp[i + 1] < 0) continue;
          var tx = X[i] - X[i + 1], ty = Y[i] - Y[i + 1];
          if (tx * tx + ty * ty < 1) { ctx.moveTo(px[i], py[i]); ctx.lineTo(px[i + 1], py[i + 1]); }
        }
        ctx.stroke();
      }

      var fade = 0.5 + 0.5 * smooth(formed / 0.8);       // and is lighter, so it never fights the text it passes behind
      for (var g = 0; g < GR; g++) {
        var n = len[g]; if (!n) continue;
        var L = lists[g];
        ctx.globalAlpha = D_ALPHA[((g % 6) / 2) | 0] * fade;
        ctx.fillStyle = 'rgb(' + (g >= 6 ? (g & 1 ? WHITE : PAPER) : (g & 1 ? accent : ink)) + ')';
        ctx.beginPath();
        for (i = 0; i < n; i++) {
          var id = L[i], rr = pr[id];
          if (rr < 0.75) { rr = Math.max(rr, 0.4); ctx.rect(px[id] - rr, py[id] - rr, rr * 2, rr * 2); }
          else { ctx.moveTo(px[id] + rr, py[id]); ctx.arc(px[id], py[id], rr, 0, TAU); }
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // signals: a payment hopping between phones, orders on their way to a vehicle
      var ra = smooth((formed - 0.86) / 0.12);
      if (!reduced && ra > 0.02 && shape.runs.length) {
        for (i = 0; i < shape.runs.length; i++) {
          var run = shape.runs[i], m = run.path.length, T = (m - 1) * 0.1 / run.speed + run.gap;
          var u = ((t + run.phase * T) % T) * run.speed / 0.1;
          for (var w = 0; w < 7; w++) {
            var at = u - w * 1.6; if (at < 0 || at > m - 1) continue;
            var i0 = at | 0, fr = at - i0, p0 = run.path[i0], p1 = run.path[Math.min(i0 + 1, m - 1)];
            var lx = p0[0] + (p1[0] - p0[0]) * fr, ly = p0[1] + (p1[1] - p0[1]) * fr, lz = p0[2] + (p1[2] - p0[2]) * fr + 0.15;
            var rx1 = lx * cr + lz * sr, rz1 = lz * cr - lx * sr, ry1 = ly * cx - rz1 * sx, rz2 = rz1 * cx + ly * sx, rf = CAM / (CAM - rz2) * scl;
            var RX = offF[0] + rx1 * rf, RY = offF[1] - ry1 * rf;
            ctx.globalAlpha = ra * (1 - w / 7);
            ctx.fillStyle = 'rgb(' + (RY > edgeY ? WHITE : accent) + ')';
            ctx.beginPath(); ctx.arc(RX, RY, dotPx * (2.5 - w * 0.25), 0, TAU); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      // the cursor is a query: the dots nearest to it answer
      if (nNear > 2 && formed > 0.7 && shape.name !== 'orbit') {
        var col = pty > edgeY ? WHITE : accent;
        ctx.lineWidth = 1;
        for (i = 0; i < nNear; i++) {
          ctx.strokeStyle = 'rgba(' + col + ',' + (0.1 + 0.5 * (1 - Math.sqrt(nearD[i]) / QUERY)).toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(ptx, pty); ctx.lineTo(px[nearI[i]], py[nearI[i]]); ctx.stroke();
        }
        ctx.fillStyle = 'rgb(' + col + ')'; ctx.beginPath();
        for (i = 0; i < nNear; i++) { var ni = nearI[i], nr = Math.max(pr[ni] * 1.5, 2.4); ctx.moveTo(px[ni] + nr, py[ni]); ctx.arc(px[ni], py[ni], nr, 0, TAU); }
        ctx.fill();
      }
      }
    }

    // if frames keep missing, lower the resolution (invisible on soft dots); never back and forth
    function governor(dt) {
      if (reduced || frames < 160) return;
      slow += ((dt > 1 / 42 ? 1 : 0) - slow) * 0.02;
      if (slow > 0.4 && pixelScale > 0.5) { pixelScale *= 0.8; slow = 0; frames = 60; applySize(); }
    }

    function schedule() { if (!queued) { queued = true; if (root.requestAnimationFrame) root.requestAnimationFrame(frame); else setTimeout(function () { frame(performance.now()); }, 16); } }

    this.handle = function (m) {
      switch (m.type) {
        case 'size': W = m.w; H = m.h; dpr = m.dpr || dpr; applySize(); break;
        case 'layout':
          stops = m.stops; edge = m.edge; scrollY = m.y;
          stops.forEach(function (s) { if (s.shape === 'grid') gridCols = gridFor(s); });
          if (m.stop !== undefined) { if (!stops[stop]) stop = m.stop; setStop(m.stop); }
          choose();
          if (mode === 'home' && stops[stop]) { var z = homeSize(stops[stop]); if (Math.abs(z[0] - hw) > 1 || Math.abs(z[1] - hh) > 1) { mode = 'place'; say({ type: 'place', stop: stop, w: z[0], h: z[1] }); } }      // the space changed size
          break;
        case 'scroll': scrollY = m.y; if (!reduced) return; break;
        case 'stop': scrollY = m.y; setStop(m.stop); choose(); break;
        case 'placed': if (mode === 'place' && m.stop === stop) { sizeHome(m.w, m.h); homeStop = stop; mode = 'land'; both = 0; acked = false; } else if (mode === 'place') mode = 'fly'; break;
        case 'shown': if (m.home === (mode === 'land')) acked = 1; break;
        case 'hold': hold = m.shape; choose(); break;
        case 'pointer': pointer.x = m.x; pointer.y = m.y; pointer.on = m.on; break;
        case 'night': ink = m.v ? '222,227,246' : INK; accent = m.v ? '146,160,255' : COBALT; break;
        case 'reduced': reduced = !!m.v; break;
        case 'start':
          if (started) break;
          started = true; choose();
          for (var i = 0; i < N; i++) {         // the dots come in from all around and find their places
            var a = R() * TAU, r = 9 + R() * 16; X[i] = Math.cos(a) * r; Y[i] = Math.sin(a) * r; Z[i] = (R() - 0.5) * 18; target[i] = shape;
          }
          bornAt = t; break;
      }
      if (started) schedule();
    };
    }

  /* ---- worker entry ---- */
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var scene = null;
    root.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'init') {
        try { scene = new Scene(m.fly, m.home, m, function (o) { root.postMessage(o); }); root.postMessage({ type: 'ready' }); }
        catch (err) { root.postMessage({ type: 'error', message: String(err && err.message || err) }); }
      } else if (scene) scene.handle(m);
    };
  } else root.FigureScene = Scene;
})(typeof self !== 'undefined' ? self : this);
