/* ============================================================================
   portrait.js — the photograph, made of grains.

   When the page opens, hundreds of thousands of grains spiral in and settle into
   the photo. Each one keeps the photo's own colour at its own spot, so what they
   add up to is the photo itself, not a filter over it. At the shoulders they lie
   thinner and thinner, and a few keep drifting off: there is no frame and no edge.

   How it stays light:
   - It is drawn by the graphics chip (WebGL 2), from a worker. A grain's place,
     colour and path are all worked out in the shader from its number, so the
     processor sends one number per frame, not a list of positions.
   - Grain n sits at a fixed point of an even scatter (the R2 sequence, in whole
     numbers), and any first part of that scatter is even too. A slower machine
     simply draws fewer, larger grains.
   - Once settled, the picture is kept as a texture. From then on a frame is that
     one picture and a pinch of dust, and off screen it is nothing at all.
   - The canvas is part of the page and scrolls with it.

   How thickly the grains lie is the transparency of assets/portrait.webp.
   Without WebGL 2, or without scripts, that same file is shown as it is.
   ========================================================================== */
(function (root) {
  'use strict';

  var HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
  var GRAIN = HEAD + [
    'uniform sampler2D photo;',
    'uniform vec2 res; uniform vec4 box; uniform float dpr, size, t, night, idle; uniform int mode; uniform uint first; uniform vec4 ptr;',
    'out vec3 c;',
    'const float TAU = 6.2831853;',
    'uint mix32(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }',
    'float f(uint x) { return float(x >> 8) * 5.9604645e-8; }',
    'void main() {',
    '  uint i = uint(gl_VertexID) + first, h = mix32(i + 77u), k = mix32(h + 13u), m = mix32(k + 29u), n = mix32(m + 53u);',
    '  float h1 = f(h), h2 = f(k), h3 = f(m), h4 = f(n), h5 = f(mix32(n + 91u));',
    '  vec2 uv = vec2(f(i * 3242174889u), f(i * 2447445414u));',
    '  if (mode == 2) uv = vec2(f(mix32(i * 2u)), f(mix32(i * 2u + 1u)));',
    '  vec4 p = textureLod(photo, uv, 0.0);',
    '  vec2 home = box.xy + uv * box.zw, pos = home; float s = size; bool on = h1 * 0.985 + 0.008 < p.a;',
    '  vec3 dust = night > 0.5 ? (h2 < 0.35 ? vec3(0.573, 0.627, 1.0) : vec3(0.80, 0.84, 0.95)) : (h2 < 0.35 ? vec3(0.173, 0.243, 0.961) : vec3(0.18, 0.20, 0.30));',
    '  c = p.rgb * (1.0 + (h3 - 0.5) * 0.10);',

    '  if (mode == 0) {',                                  // coming together
    '    vec2 mid = box.xy + vec2(0.49, 0.40) * box.zw, rel = home - mid;',
    '    float wait = 0.10 + 0.55 * smoothstep(0.05, 0.85, length((uv - vec2(0.49, 0.36)) * vec2(0.9, 1.0))) + 0.85 * h4;',
    '    float e = clamp((t - wait) / (1.35 + 0.55 * h5), 0.0, 1.0), q = 1.0 - e; float ee = 1.0 - q * q * q * q;',
    '    float r0 = length(rel) + 0.001, a0 = atan(rel.y, rel.x), far = box.z * (0.42 + 0.95 * sqrt(h2));',
    '    float a = a0 + (1.0 - ee) * (1.5 + 1.3 * h3 + idle * (0.6 + 0.8 * h5)), r = mix(far, r0, ee);',
    '    pos = mid + vec2(cos(a), sin(a) * mix(0.80, 1.0, ee)) * r;',
    '    pos += vec2(sin(h4 * 40.0 + t * 2.1), cos(h5 * 40.0 + t * 1.7)) * 14.0 * (1.0 - ee);',
    '    c = mix(dust, c, smoothstep(0.93, 0.998, ee)); s = mix(size * (0.75 + 0.5 * h5), size, ee);',
    '    vec2 rim = min(pos, res - pos); on = on && smoothstep(0.0, 0.18, e) > h3 && smoothstep(0.0, 70.0, min(rim.x, rim.y)) > h4 * 0.98;',
    '    if (ee < 0.999) on = on && h5 < mix(0.34, 1.0, smoothstep(0.90, 0.995, ee));',      // thin on the way in, whole on arrival
    '  }',
    '  if (mode == 2) {',                                  // dust lifting off the thin parts
    '    float life = fract(t * (0.035 + 0.05 * h3) + h4), out1 = 1.0 - (1.0 - life) * (1.0 - life);',
    '    on = p.a > 0.03 && p.a < 0.86 && h5 < 0.75 * sin(life * 3.1416);',
    '    pos += vec2(-0.75 + 1.0 * h1, -1.0) * out1 * box.z * (0.05 + 0.13 * h3) + vec2(sin(t * 0.6 + h4 * 30.0), cos(t * 0.5 + h5 * 30.0)) * 5.0;',
    '    c = mix(c, dust, smoothstep(0.1, 0.8, life)); s = size * (0.9 + 0.9 * h2) * (1.0 - 0.45 * life);',
    '    vec2 there = (pos - box.xy) / box.zw; if (life > 0.12 && there.x > 0.0 && there.x < 1.0 && there.y < 1.0 && textureLod(photo, there, 3.0).a > 0.4) on = false;',
    '  }',
    '  if (mode == 3) {',                                  // coming loose under the cursor, each its own way, so the picture never tears or bends
    '    vec2 d = pos - ptr.xy; float l = length(d) + 0.001, g = exp(-l * l / (ptr.z * ptr.z * 0.42)) * ptr.w;',
    '    if (l > ptr.z * 1.9) on = false;',
    '    float w = h4 * TAU + t * (h5 - 0.5) * 3.0, far = h3 * h3; pos += vec2(cos(w), sin(w)) * g * (2.0 + 26.0 * far * far);',
    '    c = mix(c, dust, g * smoothstep(0.72, 0.95, h3) * 0.8);',
    '  }',
    '  gl_Position = on ? vec4(pos.x / res.x * 2.0 - 1.0, 1.0 - pos.y / res.y * 2.0, 0.0, 1.0) : vec4(3.0, 3.0, 3.0, 1.0);',
    '  gl_PointSize = max(1.0, s * dpr);',
    '}'].join('\n');
  var GRAIN_F = HEAD + 'in vec3 c; uniform float disc; out vec4 o; void main() { if (disc > 0.5 && distance(gl_PointCoord, vec2(0.5)) > 0.5) discard; o = vec4(c, 1.0); }';
  var KEPT = HEAD + 'void main() { vec2 p = vec2(float((gl_VertexID & 1) * 4) - 1.0, float((gl_VertexID & 2) * 2) - 1.0); gl_Position = vec4(p, 0.0, 1.0); }';
  // the settled picture; `show` brings it in grain by grain, and it steps aside where the cursor loosens the grains
  var KEPT_F = HEAD + [
    'uniform sampler2D kept; uniform vec2 res; uniform float dpr, show; uniform vec4 ptr; out vec4 o;',
    'float r(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'void main() { ivec2 at = ivec2(gl_FragCoord.xy); o = texelFetch(kept, at, 0); float n = r(gl_FragCoord.xy); if (o.a < 0.5 || n > show) discard;',
    '  if (ptr.w > 0.001) { vec2 p = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr; if (distance(p, ptr.xy) < ptr.z * (1.25 + 0.5 * n)) discard; } }'].join('\n');

  var FULL = 3.45;          // seconds until the last grain is home
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function Portrait(canvas, opts, say) {
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false });
    if (!gl) { say({ type: 'plain' }); return; }

    function program(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
      return { p: p, u: u };
    }
    var grain = program(GRAIN, GRAIN_F), kept = program(KEPT, KEPT_F), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    var photo = gl.createTexture(), store = gl.createTexture(), fbo = gl.createFramebuffer();
    var W = 1, H = 1, dpr = 1, box = [0, 0, 1, 1], night = 0, reduced = !!opts.reduced;
    var total = 0, size = 1, live = 0, liveSize = 1, baked = 0, show = 0, begun = 0, done = false, t = 0, last = 0, seen = true, awake = true, loaded = false, queued = false, beat = 0, wait = true, idle = 0;
    var ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false, w: 0 }, gaps = [], cut = 0, told = false;

    function sized(m) {
      W = Math.max(1, m.w); H = Math.max(1, m.h); box = m.box;
      dpr = Math.min(m.dpr || 1, 2, Math.sqrt(4.4e6 / (W * H)));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); dpr = canvas.width / W;
      // about 1.6 grains to a pixel of the frame, so none of it shows through where they lie whole
      var area = box[2] * box[3] * dpr * dpr;
      total = Math.round(clamp(area * 1.6, 2e5, 2.4e6)); size = Math.max(1.55 / dpr, 0.8);
      gl.bindTexture(gl.TEXTURE_2D, store); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, store, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      baked = 0; fewer();
    }
    // on the way in there is no need for quite so many
    function fewer() { live = Math.round(Math.min(total, W < 700 ? 6e5 : 1.2e6) / Math.pow(2.2, cut)); liveSize = Math.min(size * Math.sqrt(total / live), 1.9); }

    function grains(mode, from, n, s) {
      var u = grain.u; gl.useProgram(grain.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, photo); gl.uniform1i(u.photo, 0);
      gl.uniform2f(u.res, W, H); gl.uniform4f(u.box, box[0], box[1], box[2], box[3]); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.size, s); gl.uniform1f(u.t, t); gl.uniform1f(u.night, night); gl.uniform1f(u.idle, idle);
      gl.uniform1f(u.disc, s * dpr > 2.6 ? 1 : 0); gl.uniform1i(u.mode, mode); gl.uniform1ui(u.first, from); gl.uniform4f(u.ptr, ptr.x, ptr.y, radius(), ptr.w);
      gl.drawArrays(gl.POINTS, 0, n);
    }
    function radius() { return clamp(box[2] * 0.17, 46, 105); }
    function picture() {
      gl.useProgram(kept.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, store); gl.uniform1i(kept.u.kept, 0);
      gl.uniform2f(kept.u.res, W, H); gl.uniform1f(kept.u.dpr, dpr); gl.uniform1f(kept.u.show, show); gl.uniform4f(kept.u.ptr, ptr.x, ptr.y, radius(), ptr.w);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // the settled picture is laid down a part at a time, so no single frame has to do it all
    function lay(n) {
      n = Math.min(n, total - baked); if (n <= 0) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, canvas.width, canvas.height); grains(1, baked, n, size); gl.bindFramebuffer(gl.FRAMEBUFFER, null); baked += n;
    }

    function frame(now) {
      queued = false; if (!loaded || !seen || !awake) { last = 0; return; }
      var gap = last ? now - last : 16.7, dt = Math.min(gap, 50) / 1000; last = now;
      if (reduced) { lay(total); show = 1; t = 9; ptr.w = 0; paint(); done = true; hello(); return; }
      beat++;
      // until enough of the picture is on the screen the grains only hang in the air, turning slowly
      if (wait && !done) { t = Math.min(t + dt, 0.95); idle -= dt * 0.22 * clamp(t / 0.95, 0, 1); } else t += dt;

      // the first dozen frames say whether this machine wants fewer grains
      if (!done && cut < 4 && beat > 3) { gaps.push(gap); if (gaps.length === 6) { gaps.sort(function (a, b) { return a - b; }); if (gaps[3] > 25) { cut++; fewer(); if (cut === 4) { wait = false; t = Math.max(t, FULL - 0.35); } } gaps = []; } }     // far too slow: no flight, the picture just grains in
      if (baked < total) lay(cut > 1 ? 9e4 : 2e5);
      if (!done && t > FULL - 0.35 && baked >= total) { show = Math.min(1, show + dt / 0.6); if (show === 1) { done = true; begun = t; } }

      var want = ptr.on && done && cut < 3 ? 1 : 0, ease = 1 - Math.exp(-dt * (want ? 7 : 4.5));
      ptr.w += (want - ptr.w) * ease; if (ptr.w < 0.004 && !want) ptr.w = 0;
      var follow = 1 - Math.exp(-dt * 13); ptr.x += (ptr.tx - ptr.x) * follow; ptr.y += (ptr.ty - ptr.y) * follow;

      // settled and left alone, only the dust moves, and half the frames are enough for that
      if (!(done && !ptr.w && beat % 2)) { paint(); hello(); }
      go();
    }
    function hello() { if (!told) { told = true; say({ type: 'shown' }); } }
    function paint() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!done) grains(0, 0, live, liveSize);
      if (show > 0) picture();
      if (done && ptr.w) grains(3, 0, live, liveSize);
      if (done && !reduced) grains(2, 0, cut > 2 ? 2e4 : 6e4, size * 1.1);
    }
    function go() { if (queued) return; queued = true; if (root.requestAnimationFrame) root.requestAnimationFrame(frame); else setTimeout(function () { frame(performance.now()); }, 16); }

    this.handle = function (m) {
      switch (m.type) {
        case 'size': var first = W === 1; sized(m); if (!first && done) { show = 0; lay(total); show = 1; paint(); } go(); break;
        case 'photo':
          gl.bindTexture(gl.TEXTURE_2D, photo); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, m.v); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          loaded = true; go(); break;
        case 'pointer': if (m.on && !ptr.on && !ptr.w) { ptr.x = m.x; ptr.y = m.y; } ptr.on = m.on; if (m.on) { ptr.tx = m.x; ptr.ty = m.y; } break;
        case 'night': night = m.v ? 1 : 0; if (reduced) go(); break;
        case 'see': seen = m.v; go(); break;
        case 'come': wait = false; go(); break;
        case 'awake': awake = m.v; go(); break;
        case 'reduced': reduced = !!m.v; if (!reduced) { t = 9; } go(); break;
        case 'full': cut = 0; fewer(); break;
        case 'at': cut = 0; fewer(); t = m.t; seen = true; done = false; show = m.show || 0; lay(total); paint(); gl.finish(); if (m.dust) grains(2, 0, 6e4, size * 1.1); loaded = false; break;      // a still, for checking
      }
    };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); loaded = false; say({ type: 'plain' }); });
  }

  /* ---- worker ---- */
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var p = null;
    root.onmessage = function (e) {
      var m = e.data;
      if (m.type !== 'init') { if (p && p.handle) p.handle(m); return; }
      try { p = new Portrait(m.canvas, m, function (x) { root.postMessage(x); }); } catch (err) { root.postMessage({ type: 'plain', why: String(err) }); return; }
      if (!p.handle) return;
      root.postMessage({ type: 'ready' });
      fetch(m.src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(function () { return createImageBitmap(b); }); })
        .then(function (v) { p.handle({ type: 'photo', v: v }); }).catch(function (err) { root.postMessage({ type: 'plain', why: String(err) }); });
    };
    return;
  }

  /* ---- page ---- */
  var doc = document, html = doc.documentElement, fig = doc.getElementById('portrait'); if (!fig) return;
  var canvas = fig.querySelector('.grains'), img = fig.querySelector('img'), send = null, over = false, came = false;
  function plain() { fig.classList.remove('is-made'); fig.classList.add('is-plain'); send = null; }          // the photo as it is
  if (!canvas || !root.Worker || !root.OffscreenCanvas || !canvas.transferControlToOffscreen || !root.createImageBitmap) { plain(); return; }
  function size() {
    var a = canvas.getBoundingClientRect(), b = fig.getBoundingClientRect(); if (!a.width || !send) return;
    var key = [a.width, a.height, b.width, root.devicePixelRatio].map(Math.round).join(); if (key === size.was) return; size.was = key;
    send({ type: 'size', w: a.width, h: a.height, dpr: root.devicePixelRatio || 1, box: [b.left - a.left, b.top - a.top, b.width, b.height] });
  }
  try {
    var w = new Worker('js/portrait.js'), off = canvas.transferControlToOffscreen(), mq = root.matchMedia('(prefers-reduced-motion: reduce)');
    var late = setTimeout(plain, 6000);
    w.onerror = plain;
    w.onmessage = function (e) {
      if (e.data.type === 'plain') { clearTimeout(late); plain(); if (e.data.why && root.console) console.warn('Portrait:', e.data.why); }
      else if (e.data.type === 'shown') { clearTimeout(late); fig.classList.remove('is-plain'); fig.classList.add('is-made'); }
      else if (e.data.type === 'ready') { send = function (m) { w.postMessage(m); }; size(); night(); if (came) send({ type: 'come' }); }
    };
    w.postMessage({ type: 'init', canvas: off, src: img.currentSrc || img.src, reduced: mq.matches }, [off]);
    var night = function () { if (send) send({ type: 'night', v: html.hasAttribute('data-night') }); };
    new MutationObserver(night).observe(html, { attributes: true, attributeFilter: ['data-night'] });
    var wait = 0; new ResizeObserver(function () { clearTimeout(wait); wait = setTimeout(size, 160); }).observe(fig);
    new IntersectionObserver(function (x) { if (send) send({ type: 'see', v: x[x.length - 1].isIntersecting }); }, { rootMargin: '40px 0px' }).observe(canvas);
    // the grains come together once most of the picture, or the top half of it, has room on the screen
    var come = new IntersectionObserver(function (x) { var l = x[x.length - 1]; if (l.intersectionRatio < 0.58 && l.boundingClientRect.top > 0) return; come.disconnect(); if (send) send({ type: 'come' }); else came = true; }, { threshold: [0, 0.2, 0.4, 0.58, 0.8, 1] }); come.observe(fig);
    doc.addEventListener('visibilitychange', function () { if (send) send({ type: 'awake', v: !doc.hidden }); });
    if (mq.addEventListener) mq.addEventListener('change', function (e) { if (send) send({ type: 'reduced', v: e.matches }); });
    root.addEventListener('pointermove', function (e) {
      if (!send || e.pointerType === 'touch' || !fig.classList.contains('is-made')) return;
      var b = canvas.getBoundingClientRect(), f = fig.getBoundingClientRect(), m = 60, inside = e.clientX > f.left - m && e.clientX < f.right + m && e.clientY > f.top - m && e.clientY < f.bottom + m;
      if (inside || over) send({ type: 'pointer', on: inside, x: e.clientX - b.left, y: e.clientY - b.top });
      over = inside;
    }, { passive: true });
    html.addEventListener('mouseleave', function () { if (over && send) { over = false; send({ type: 'pointer', on: false }); } });
    if (root.__portraitTest) root.__portraitTest(function (m) { send(m); });
  } catch (err) { plain(); }
})(typeof self !== 'undefined' ? self : this);
