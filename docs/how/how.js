/* Animated explainer of the video controls and keyboard shortcuts (section #how).
   Self-contained: the fragment how/how.html is already inside #how when this runs (or appears later).
   Safe to load twice: each fragment root starts once. Only real controls and keys of src/video/overlay.js. */
(function () {
  'use strict';

  // Phosphor Regular paths, the same as src/video/overlay.js (MIT, @phosphor-icons/core)
  var P = {
    play: 'M232.4,114.49,88.32,26.35a16,16,0,0,0-16.2-.3A15.86,15.86,0,0,0,64,39.87V216.13A15.94,15.94,0,0,0,80,232a16.07,16.07,0,0,0,8.36-2.35L232.4,141.51a15.81,15.81,0,0,0,0-27ZM80,215.94V40l143.83,88Z',
    pause: 'M200,32H160a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm0,176H160V48h40ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Zm0,176H56V48H96Z',
    back: 'M224,128a96,96,0,0,1-94.71,96H128A95.38,95.38,0,0,1,62.1,197.8a8,8,0,0,1,11-11.63A80,80,0,1,0,71.43,71.39a3.07,3.07,0,0,1-.26.25L44.59,96H72a8,8,0,0,1,0,16H24a8,8,0,0,1-8-8V56a8,8,0,0,1,16,0V85.8L60.25,60A96,96,0,0,1,224,128Z',
    fwd: 'M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z',
    caretL: 'M165.66,202.34a8,8,0,0,1-11.32,11.32l-80-80a8,8,0,0,1,0-11.32l80-80a8,8,0,0,1,11.32,11.32L91.31,128Z',
    caretR: 'M181.66,133.66l-80,80a8,8,0,0,1-11.32-11.32L164.69,128,90.34,53.66a8,8,0,0,1,11.32-11.32l80,80A8,8,0,0,1,181.66,133.66Z',
    vol: 'M155.51,24.81a8,8,0,0,0-8.42.88L77.25,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H77.25l69.84,54.31A8,8,0,0,0,160,224V32A8,8,0,0,0,155.51,24.81ZM32,96H72v64H32ZM144,207.64,88,164.09V91.91l56-43.55Zm54-106.08a40,40,0,0,1,0,52.88,8,8,0,0,1-12-10.58,24,24,0,0,0,0-31.72,8,8,0,0,1,12-10.58ZM248,128a79.9,79.9,0,0,1-20.37,53.34,8,8,0,0,1-11.92-10.67,64,64,0,0,0,0-85.33,8,8,0,1,1,11.92-10.67A79.83,79.83,0,0,1,248,128Z',
    mute: 'M53.92,34.62A8,8,0,1,0,42.08,45.38L73.55,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H77.25l69.84,54.31A8,8,0,0,0,160,224V175.09l42.08,46.29a8,8,0,1,0,11.84-10.76ZM32,96H72v64H32ZM144,207.64,88,164.09V95.89l56,61.6Zm42-63.77a24,24,0,0,0,0-31.72,8,8,0,1,1,12-10.57,40,40,0,0,1,0,52.88,8,8,0,0,1-12-10.59Zm-80.16-76a8,8,0,0,1,1.4-11.23l39.85-31A8,8,0,0,1,160,32v74.83a8,8,0,0,1-16,0V48.36l-26.94,21A8,8,0,0,1,105.84,67.91ZM248,128a79.9,79.9,0,0,1-20.37,53.34,8,8,0,0,1-11.92-10.67,64,64,0,0,0,0-85.33,8,8,0,1,1,11.92-10.67A79.83,79.83,0,0,1,248,128Z',
    repeat: 'M24,128A72.08,72.08,0,0,1,96,56H204.69L194.34,45.66a8,8,0,0,1,11.32-11.32l24,24a8,8,0,0,1,0,11.32l-24,24a8,8,0,0,1-11.32-11.32L204.69,72H96a56.06,56.06,0,0,0-56,56,8,8,0,0,1-16,0Zm200-8a8,8,0,0,0-8,8,56.06,56.06,0,0,1-56,56H51.31l10.35-10.34a8,8,0,0,0-11.32-11.32l-24,24a8,8,0,0,0,0,11.32l24,24a8,8,0,0,0,11.32-11.32L51.31,200H160a72.08,72.08,0,0,0,72-72A8,8,0,0,0,224,120Z',
    fsIn: 'M216,48V88a8,8,0,0,1-16,0V56H168a8,8,0,0,1,0-16h40A8,8,0,0,1,216,48ZM88,200H56V168a8,8,0,0,0-16,0v40a8,8,0,0,0,8,8H88a8,8,0,0,0,0-16Zm120-40a8,8,0,0,0-8,8v32H168a8,8,0,0,0,0,16h40a8,8,0,0,0,8-8V168A8,8,0,0,0,208,160ZM88,40H48a8,8,0,0,0-8,8V88a8,8,0,0,0,16,0V56H88a8,8,0,0,0,0-16Z',
    camera: 'M208,56H180.28L166.65,35.56A8,8,0,0,0,160,32H96a8,8,0,0,0-6.65,3.56L75.71,56H48A24,24,0,0,0,24,80V192a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V80A24,24,0,0,0,208,56Zm8,136a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H80a8,8,0,0,0,6.66-3.56L100.28,48h55.43l13.63,20.44A8,8,0,0,0,176,72h32a8,8,0,0,1,8,8ZM128,88a44,44,0,1,0,44,44A44.05,44.05,0,0,0,128,88Zm0,72a28,28,0,1,1,28-28A28,28,0,0,1,128,160Z',
    download: 'M224,144v64a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V144a8,8,0,0,1,16,0v56H208V144a8,8,0,0,1,16,0Zm-101.66,5.66a8,8,0,0,0,11.32,0l40-40a8,8,0,0,0-11.32-11.32L136,124.69V32a8,8,0,0,0-16,0v92.69L93.66,98.34a8,8,0,0,0-11.32,11.32Z'
  };

  var DICT = {
    ar: {
      eb: 'تحت كل ريل', h: 'أزرار التحكّم واختصاراتها', or: 'أو', click: 'اضغط', drag: 'اسحب',
      png: 'PNG بجودة المقطع الأصلية',
      play: ['تشغيل وإيقاف', ''],
      back: ['رجوع 5 ثوانٍ', 'Shift+J: 10 ثوانٍ'],
      fwd: ['تقديم 5 ثوانٍ', 'Shift+L: 10 ثوانٍ'],
      fbk: ['فريم للخلف', 'مع Shift: 10 فريمات'],
      ffw: ['فريم للأمام', 'مع Shift: 10 فريمات'],
      spd: ['أبطأ، أسرع، والرجوع إلى 1×', 'كل ضغطة 0.25، من 0.25× إلى 3×'],
      shot: ['لقطة للفريم الحالي', 'ضغطة: ملف PNG بجودة المقطع الأصلية. ومع Ctrl أو ⌘، أو بالزر الأيمن: نسخ إلى الحافظة'],
      full: ['ملء الشاشة', 'Esc للخروج، والشريط يبقى ظاهرًا'],
      mute: ['كتم الصوت وتشغيله', ''],
      vol: ['مستوى الصوت', 'بالسحب، بلا اختصار'],
      loop: ['تكرار المقطع', 'بالزر فقط'],
      reel: ['الريل السابق والتالي', 'مع Shift: 5 ثوانٍ للخلف وللأمام'],
      jump: ['القفز إلى 0% – 90% من الريل', '5 = منتصف الريل'],
      grid: ['فتح شبكة الريلز وإغلاقها', 'ريلز الحساب مرتبة حسب التميّز'],
      tPlay: 'تشغيل', tPause: 'إيقاف مؤقت', tSec: '{x} ث', tFrame: '{x} فريم', tMuted: 'كتم', tVol: 'الصوت {x}',
      tLoopOn: 'تكرار: يعمل', tLoopOff: 'تكرار: متوقف', tNext: 'الريل التالي', tPrev: 'الريل السابق', tShot: 'حُفظت اللقطة', tCopy: 'نُسخت اللقطة، الصقها في أي مكان', clip: 'في الحافظة — جاهزة للصق', tFull: 'ملء الشاشة', tFullOff: 'خروج من ملء الشاشة'
    },
    en: {
      eb: 'Under every reel', h: 'Video controls and their shortcuts', or: 'or', click: 'Click', drag: 'Drag',
      png: 'PNG in the original video quality',
      play: ['Play / pause', ''],
      back: ['Back 5 seconds', 'Shift+J: 10 seconds'],
      fwd: ['Forward 5 seconds', 'Shift+L: 10 seconds'],
      fbk: ['Previous frame', 'With Shift: 10 frames'],
      ffw: ['Next frame', 'With Shift: 10 frames'],
      spd: ['Slower, faster, back to 1×', 'Each press 0.25, from 0.25× to 3×'],
      shot: ['Screenshot of the current frame', 'Click: PNG in the original video quality · Ctrl/⌘+click or right-click: copy to clipboard'],
      full: ['Fullscreen', 'Esc to exit, the bar stays available'],
      mute: ['Mute / unmute', ''],
      vol: ['Volume', 'Drag, no shortcut'],
      loop: ['Loop', 'Button only'],
      reel: ['Previous / next reel', 'With Shift: back / forward 5 seconds'],
      jump: ['Jump to 0% – 90% of the reel', '5 = the middle of the reel'],
      grid: ['Open / close the reels grid', 'The account’s reels sorted by outlier score'],
      tPlay: 'Play', tPause: 'Paused', tSec: '{x} s', tFrame: '{x} frame', tMuted: 'Muted', tVol: 'Volume {x}',
      tLoopOn: 'Loop: on', tLoopOff: 'Loop: off', tNext: 'Next reel', tPrev: 'Previous reel', tShot: 'Screenshot saved', tCopy: 'Screenshot copied — paste with Ctrl/⌘+V', clip: 'On the clipboard — ready to paste', tFull: 'Fullscreen', tFullOff: 'Exit fullscreen'
    }
  };

  var W = 420, H = 747, DUR = 27, FPS = 30, T0 = 12;
  function K(x) { return { k: x }; }
  var OR = { s: 'or' }, PLUS = { s: '+' }, DOTS = { s: '…' };
  function MS(x) { return { m: x }; }

  // steps in the order of the bar (left to right), then the keys that act on the whole reel
  var STEPS = [
    { id: 'play', c: 'play', keys: [K('Space'), OR, K('K')] },
    { id: 'back', c: 'back', keys: [K('J'), OR, K('Shift'), PLUS, K('←')] },
    { id: 'fwd', c: 'fwd', keys: [K('L'), OR, K('Shift'), PLUS, K('→')] },
    { id: 'fbk', c: 'fbk', keys: [K('↓'), OR, K(',')] },
    { id: 'ffw', c: 'ffw', keys: [K('↑'), OR, K('.')] },
    { id: 'spd', c: 'spd', keys: [K('['), K(']'), K('\\')] },
    { id: 'shot', c: 'shot', keys: [MS('click'), OR, K('Ctrl/⌘'), PLUS, MS('click')] },
    { id: 'full', c: 'full', keys: [MS('click'), K('Esc')] },
    { id: 'mute', c: 'mute', keys: [K('M')] },
    { id: 'vol', c: 'vol', keys: [MS('drag')] },
    { id: 'loop', c: 'loop', keys: [MS('click')] },
    { id: 'reel', c: 'reel', keys: [K('←'), K('→')] },
    { id: 'jump', c: 'scrub', keys: [K('0'), DOTS, K('5'), DOTS, K('9')] },
    { id: 'grid', c: 'reel', keys: [K('Alt'), PLUS, K('Shift'), PLUS, K('R')] }
  ];

  // cubic-bezier(.75,0,.25,1): the page's easing, solved for x
  function bez(x1, y1, x2, y2) {
    function a(p1, p2) { return 1 - 3 * p2 + 3 * p1; }
    function b(p1, p2) { return 3 * p2 - 6 * p1; }
    function c(p1) { return 3 * p1; }
    function at(t, p1, p2) { return ((a(p1, p2) * t + b(p1, p2)) * t + c(p1)) * t; }
    function slope(t, p1, p2) { return 3 * a(p1, p2) * t * t + 2 * b(p1, p2) * t + c(p1); }
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      var t = x;
      for (var i = 0; i < 8; i++) { var s = slope(t, x1, x2); if (Math.abs(s) < 1e-6) break; t -= (at(t, x1, x2) - x) / s; }
      if (t < 0 || t > 1) { var lo = 0, hi = 1; t = x; for (var j = 0; j < 30; j++) { var v = at(t, x1, x2); if (Math.abs(v - x) < 1e-6) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } }
      return at(t, y1, y2);
    };
  }
  var EASE = bez(.75, 0, .25, 1);
  function LIN(x) { return x; }

  function ltr(t) { return '⁦' + t + '⁩'; }
  function fmt(t) { t = Math.max(0, Math.floor(t + 1e-6)); var m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  function Stop() {}

  function init(root) {
    root.__hw = true;
    var RA = window.RA || { lang: document.documentElement.lang === 'en' ? 'en' : 'ar', on: function () {} };
    function lang() { var l = (window.RA && window.RA.lang) || document.documentElement.lang; return l === 'en' ? 'en' : 'ar'; }
    function tr(k, v) { var d = DICT[lang()], s = k in d ? d[k] : DICT.ar[k]; return typeof s === 'string' ? s.replace('{x}', v == null ? '' : v) : s; }
    var q = function (s) { return root.querySelector(s); };
    var box = q('.hw-box'), stage = q('.hw-stage'), reel = q('.hw-reel'), ring = q('.hw-ring');
    var cap = q('.hw-cap'), ttl = q('.hw-ttl'), note = q('.hw-note'), keysEl = q('.hw-keys');
    var toastEl = q('.hw-toast'), toastSpan = q('.hw-toast span'), fileEl = q('.hw-file'), fileName = q('.hw-fn b'), fileSub = q('.hw-fs');
    var flashEl = q('.hw-flash'), gridEl = q('.hw-grid'), list = q('.hw-list');
    var ui = {
      prog: q('.hw-scrub .hw-prog'), knob: q('.hw-scrub .hw-knob'), time: q('.hw-time'),
      volProg: q('.hw-vol .hw-prog'), volKnob: q('.hw-vol .hw-knob')
    };
    function ctl(name) { return name === 'reel' ? reel : name === 'scrub' ? q('.hw-scrub') : q('[data-c="' + name + '"]'); }

    // icons
    var SVGNS = 'http://www.w3.org/2000/svg';
    Array.prototype.forEach.call(root.querySelectorAll('svg[data-ic]'), function (s) {
      if (s.firstChild) return;
      var p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', P[s.getAttribute('data-ic')] || ''); s.appendChild(p);
      s.setAttribute('aria-hidden', 'true');
    });
    var playPath = q('[data-c="play"] path'), mutePath = q('[data-c="mute"] path');

    // ---------- the mock's state, painted in one place
    var S;
    function base() { return { t: T0, playing: false, rate: 1, muted: false, vol: 1, loop: false, reel: 0, grid: false }; }
    S = base();
    var last = {};
    function paint() {
      var r = Math.min(1, Math.max(0, S.t / DUR)), pct = (r * 100).toFixed(2) + '%';
      if (pct !== last.pct) { ui.prog.style.width = pct; ui.knob.style.left = pct; last.pct = pct; }
      var ts = fmt(S.t) + ' / ' + fmt(DUR);
      if (ts !== last.ts) { ui.time.textContent = ts; last.ts = ts; }
      if (S.playing !== last.playing) { playPath.setAttribute('d', S.playing ? P.pause : P.play); last.playing = S.playing; }
      if (S.rate !== last.rate) { var sp = ctl('spd'); sp.textContent = (Math.round(S.rate * 100) / 100) + '×'; sp.classList.toggle('act', Math.abs(S.rate - 1) > 0.001); last.rate = S.rate; }
      var v = S.muted ? 0 : S.vol, vp = (v * 100).toFixed(1) + '%';
      if (vp !== last.vp) { ui.volProg.style.width = vp; ui.volKnob.style.left = vp; last.vp = vp; }
      var m = S.muted || S.vol === 0;
      if (m !== last.muted) { mutePath.setAttribute('d', m ? P.mute : P.vol); last.muted = m; }
      if (S.loop !== last.loop) { ctl('loop').classList.toggle('act', S.loop); last.loop = S.loop; }
      if (S.reel !== last.reel) { reel.setAttribute('data-reel', String(S.reel)); last.reel = S.reel; }
      if (S.grid !== last.grid) { gridEl.classList.toggle('in', S.grid); last.grid = S.grid; }
    }

    // ---------- scale the fixed stage to the box
    var sc = 1;
    function fit() { var w = box.clientWidth; if (!w) return; sc = w / W; stage.style.transform = 'scale(' + sc + ')'; }
    fit();
    if (window.ResizeObserver) new ResizeObserver(function () { fit(); placeRing(ringOn, true); }).observe(box);
    else window.addEventListener('resize', function () { fit(); placeRing(ringOn, true); });

    // ---------- clock: only runs while visible and not hovered
    var visible = true, held = false, clock = 0, prev = null, tasks = [], looping = false;
    function active() { return visible && !held && !document.hidden; }
    function frame(ts) {
      if (!root.isConnected) { tasks = []; looping = false; run++; return; }
      if (prev == null) prev = ts;
      var dt = Math.min(ts - prev, 1000); prev = ts;
      if (active()) clock += dt;
      var keep = [];
      for (var i = 0; i < tasks.length; i++) if (!tasks[i](clock)) keep.push(tasks[i]);
      tasks = keep; // promise callbacks run after this frame, so new tasks are added after this line
      if (tasks.length) requestAnimationFrame(frame); else { looping = false; prev = null; }
    }
    function addTask(f) { tasks.push(f); if (!looping) { looping = true; prev = null; requestAnimationFrame(frame); } }

    var run = 0;
    function w(ms, my) {
      return new Promise(function (res, rej) {
        var c0 = null;
        addTask(function (c) { if (my !== run) { rej(new Stop()); return true; } if (c0 == null) c0 = c; if (c - c0 >= ms) { res(); return true; } return false; });
      });
    }
    function tween(key, to, ms, ease, my) {
      var from = S[key];
      return new Promise(function (res, rej) {
        var c0 = null;
        addTask(function (c) {
          if (my !== run) { rej(new Stop()); return true; }
          if (c0 == null) c0 = c;
          var k = Math.min(1, (c - c0) / ms);
          S[key] = from + (to - from) * ease(k); paint();
          if (k >= 1) { S[key] = to; paint(); res(); return true; }
          return false;
        });
      });
    }

    // ---------- pieces of the motion
    var ringOn = null;
    function placeRing(name, instant) {
      if (!name) { ring.classList.remove('on'); return; }
      var x, y, ww, hh, rad;
      if (name === 'reel') { x = 4; y = 4; ww = W - 8; hh = H - 8; rad = 14; }
      else {
        var el = ctl(name), r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), pad = name === 'scrub' ? 2 : 3;
        x = (r.left - s.left) / sc - pad; y = (r.top - s.top) / sc - pad; ww = r.width / sc + pad * 2; hh = r.height / sc + pad * 2; rad = 10;
        if (name === 'scrub') { x -= 2; ww += 4; }
      }
      var first = !ring.classList.contains('on');
      if (instant || first) ring.classList.add('notr');
      ring.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      ring.style.width = ww.toFixed(1) + 'px'; ring.style.height = hh.toFixed(1) + 'px'; ring.style.borderRadius = rad + 'px';
      if (instant || first) { void ring.offsetWidth; ring.classList.remove('notr'); }
      ring.classList.add('on');
      ringOn = name;
    }
    function keyHTML(tokens, big) {
      var out = [];
      tokens.forEach(function (t) {
        var el;
        if (t.k) { el = document.createElement(big ? 'span' : 'kbd'); if (big) el.className = 'hw-k'; el.textContent = t.k; }
        else if (t.m) { el = document.createElement('span'); el.className = big ? 'hw-k mouse' : 'ms'; el.textContent = tr(t.m); }
        else { el = document.createElement('em'); if (t.s === 'or') { el.className = 'w'; el.textContent = tr('or'); } else el.textContent = t.s; }
        out.push(el);
      });
      return out;
    }
    var capKeys = [];
    function fillCap(st) {
      var d = tr(st.id);
      ttl.textContent = d[0]; note.textContent = d[1] || ' ';
      keysEl.textContent = '';
      capKeys = [];
      keyHTML(st.keys, true).forEach(function (el) { keysEl.appendChild(el); if (el.classList.contains('hw-k')) capKeys.push(el); });
      cap.setAttribute('dir', lang() === 'ar' ? 'rtl' : 'ltr');
    }
    async function showCap(st, my) {
      if (cap.classList.contains('in')) { cap.classList.add('out'); await w(560, my); }
      cap.classList.add('notr'); cap.classList.remove('in', 'out'); void cap.offsetWidth; cap.classList.remove('notr');
      fillCap(st); void cap.offsetWidth;
      cap.classList.add('in');
    }
    var toastTimer = 0;
    function toast(text) {
      toastSpan.textContent = text; toastSpan.setAttribute('dir', lang() === 'ar' ? 'rtl' : 'ltr');
      toastEl.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 1100);
    }
    // press keycaps (indexes into the visible keys) and the control itself
    async function press(idx, control, my) {
      idx.forEach(function (i) { if (capKeys[i]) capKeys[i].classList.add('dn'); });
      var c = control ? ctl(control) : null; if (c && c !== reel) c.classList.add('dn');
      await w(240, my);
      idx.forEach(function (i) { if (capKeys[i]) capKeys[i].classList.remove('dn'); });
      if (c) c.classList.remove('dn');
    }
    function sec(x) { return tr('tSec', ltr((x > 0 ? '+' : '−') + Math.abs(x))); }
    function fr(x) { return tr('tFrame', ltr((x > 0 ? '+' : '−') + Math.abs(x))); }
    function clampT(t) { return Math.min(DUR, Math.max(0, t)); }
    async function seek(d, my) { toast(sec(d)); await tween('t', clampT(S.t + d), 650, EASE, my); }
    async function step(f, my) { S.playing = false; toast(fr(f)); await tween('t', clampT(Math.round((S.t + f / FPS) * FPS) / FPS), 350, EASE, my); }
    async function speed(next, my) { S.rate = next; paint(); toast(ltr((Math.round(next * 100) / 100) + '×')); }
    function shotName() { var t = S.t, mm = Math.floor(t / 60), ss = t - mm * 60; return 'instagram_' + mm + 'm' + (ss < 10 ? '0' : '') + ss.toFixed(2).replace('.', 's') + '.png'; }

    // ---------- what happens on the mock for each step (k = the keycaps shown, by position among keys)
    var RUN = {
      play: async function (my) {
        await w(500, my); await press([0], 'play', my); S.playing = true; paint(); toast(tr('tPlay'));
        await tween('t', S.t + 2, 2000, LIN, my);
        await press([1], 'play', my); S.playing = false; paint(); toast(tr('tPause')); await w(1300, my);
      },
      back: async function (my) {
        await w(500, my); await press([0], 'back', my); await seek(-5, my); await w(900, my);
        await press([1, 2], 'back', my); await seek(-5, my); await w(1100, my);
      },
      fwd: async function (my) {
        await w(500, my); await press([0], 'fwd', my); await seek(5, my); await w(900, my);
        await press([1, 2], 'fwd', my); await seek(5, my); await w(1100, my);
      },
      fbk: async function (my) {
        await w(500, my); await press([0], 'fbk', my); await step(-1, my); await w(900, my);
        await press([1], 'fbk', my); await step(-1, my); await w(1100, my);
      },
      ffw: async function (my) {
        await w(500, my); await press([0], 'ffw', my); await step(1, my); await w(900, my);
        await press([1], 'ffw', my); await step(1, my); await w(1100, my);
      },
      spd: async function (my) {
        await w(500, my);
        await press([1], 'spd', my); await speed(1.25, my); await w(800, my);
        await press([1], 'spd', my); await speed(1.5, my); await w(800, my);
        await press([0], 'spd', my); await speed(1.25, my); await w(800, my);
        await press([2], 'spd', my); await speed(1, my); await w(1100, my);
      },
      shot: async function (my) {
        await w(500, my); await press([0], 'shot', my);
        flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on');
        fileName.textContent = shotName(); fileSub.textContent = tr('png');
        fileEl.classList.add('in'); toast(tr('tShot'));
        await w(2200, my); fileEl.classList.remove('in'); await w(700, my);
        // Ctrl/⌘ + click: the same frame goes to the clipboard, no file
        await press([1, 2], 'shot', my);
        flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on');
        fileName.textContent = shotName(); fileSub.textContent = tr('clip');
        fileEl.classList.add('in'); toast(tr('tCopy'));
        await w(2200, my); fileEl.classList.remove('in'); await w(700, my);
      },
      full: async function (my) {
        await w(500, my); await press([0], 'full', my); box.classList.add('hw-fsm'); ctl('full').classList.add('act'); toast(tr('tFull')); await w(1800, my);
        await press([1], null, my); box.classList.remove('hw-fsm'); ctl('full').classList.remove('act'); toast(tr('tFullOff')); await w(1200, my);
      },
      mute: async function (my) {
        await w(500, my); await press([0], 'mute', my); S.muted = true; paint(); toast(tr('tMuted')); await w(1300, my);
        await press([0], 'mute', my); S.muted = false; paint(); toast(tr('tVol', ltr(Math.round(S.vol * 100) + '%'))); await w(1100, my);
      },
      vol: async function (my) {
        await w(500, my); var k = capKeys[0]; if (k) k.classList.add('dn');
        await tween('vol', 0.4, 1000, EASE, my); await w(400, my);
        await tween('vol', 0.8, 800, EASE, my);
        if (k) k.classList.remove('dn'); await w(1000, my);
      },
      loop: async function (my) {
        await w(500, my); await press([0], 'loop', my); S.loop = true; paint(); toast(tr('tLoopOn')); await w(1400, my);
        await press([0], 'loop', my); S.loop = false; paint(); toast(tr('tLoopOff')); await w(1100, my);
      },
      reel: async function (my) {
        await w(500, my); await press([1], null, my); S.reel = 1; S.t = 0; paint(); toast(tr('tNext')); await w(1700, my);
        await press([0], null, my); S.reel = 0; S.t = 0; paint(); toast(tr('tPrev')); await w(1500, my);
      },
      jump: async function (my) {
        await w(500, my);
        await press([1], null, my); toast(ltr('50%')); await tween('t', DUR * 0.5, 650, EASE, my); await w(700, my);
        await press([2], null, my); toast(ltr('90%')); await tween('t', DUR * 0.9, 650, EASE, my); await w(700, my);
        await press([0], null, my); toast(ltr('0%')); await tween('t', 0, 650, EASE, my); await w(1000, my);
      },
      grid: async function (my) {
        await w(500, my); await press([0, 1, 2], null, my); S.grid = true; paint(); await w(2200, my);
        await press([0, 1, 2], null, my); S.grid = false; paint(); await w(1200, my);
      }
    };
    // the mock as each step expects it on entry (moved there smoothly, never a jump)
    var ENTRY = { play: { t: T0 }, back: { t: 14 }, fwd: { t: 4 }, fbk: { t: 14 }, ffw: { t: 14 - 2 / FPS } };
    async function enter(i, my) {
      var st = STEPS[i], e = ENTRY[st.id] || {}, jobs = [];
      S.playing = false; S.grid = false; S.loop = false; S.muted = false; S.rate = 1; S.reel = 0;
      if (st.id === 'play' || st.id === 'vol') jobs.push(tween('vol', 1, 600, EASE, my));
      fileEl.classList.remove('in');
      box.classList.remove('hw-fsm'); ctl('full').classList.remove('act');
      paint();
      if (e.t != null && Math.abs(S.t - e.t) > 1e-3) jobs.push(tween('t', e.t, 700, EASE, my));
      await Promise.all(jobs);
    }

    // ---------- list (click to jump)
    var rows = [];
    function buildList() {
      list.textContent = ''; rows = [];
      STEPS.forEach(function (st, i) {
        var d = tr(st.id), li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button';
        var t = document.createElement('span'); t.className = 't'; t.textContent = d[0];
        if (d[1]) { var sm = document.createElement('small'); sm.textContent = d[1]; t.appendChild(sm); }
        var ks = document.createElement('span'); ks.className = 'ks';
        keyHTML(st.keys, false).forEach(function (el) { ks.appendChild(el); });
        b.appendChild(t); b.appendChild(ks);
        if (i === cur) b.className = 'on';
        b.addEventListener('click', function () { if (!reduced) start(i); });
        li.appendChild(b); list.appendChild(li); rows.push(b);
      });
    }
    function mark(i) { rows.forEach(function (b, j) { b.className = j === i ? 'on' : ''; }); }
    function texts() {
      var a = root.querySelector('[data-hw="eb"]'), b = root.querySelector('[data-hw="h"]');
      if (a) a.textContent = tr('eb'); if (b) b.textContent = tr('h');
    }

    // ---------- player
    var cur = 0, reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    async function start(i) {
      var my = ++run; cur = i;
      try {
        for (;;) {
          mark(cur);
          placeRing(STEPS[cur].c);
          await Promise.all([showCap(STEPS[cur], my), enter(cur, my)]);
          await RUN[STEPS[cur].id](my);
          cur = (cur + 1) % STEPS.length;
        }
      } catch (err) { if (!(err instanceof Stop)) throw err; }
    }

    texts(); buildList(); paint();
    function onLang() {
      texts(); buildList(); mark(cur);
      if (!reduced && STEPS[cur]) fillCap(STEPS[cur]);
    }
    if (RA && typeof RA.on === 'function') RA.on(onLang);
    else if (window.MutationObserver) new MutationObserver(onLang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    if (reduced) return;
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(box);
    box.addEventListener('mouseenter', function () { held = true; });
    box.addEventListener('mouseleave', function () { held = false; });
    start(0);
  }

  function boot() {
    var found = false;
    Array.prototype.forEach.call(document.querySelectorAll('#how [data-hw-root]'), function (r) {
      found = true;
      if (!r.__hw) { try { init(r); } catch (e) { if (window.console) console.error(e); } }
    });
    return found;
  }
  if (!boot() && window.MutationObserver && !window.__hwHowWatch) {
    window.__hwHowWatch = true;
    var mo = new MutationObserver(function () { if (boot()) { mo.disconnect(); window.__hwHowWatch = false; } });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
