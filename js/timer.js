/* Timer page */
(function () {
  'use strict';
  var C = window.CubeCore, SVG = window.CubeSVG;
  var KEY = 'cc-timer';
  var data;
  var state = 'idle'; // idle | ready | inspecting | running | stopped
  var t0 = 0, raf = 0, inspStart = 0, inspTimer = 0, beeped = {}, inspPenalty = 0, readyFromInspection = false;
  var currentScramble = '', scrambleQueue = [], $ = function (id) { return document.getElementById(id); };
  var els = {};

  var PUZZLES = ['333', '222', '444', '555', 'pyram', 'sq1', 'minx'];
  var NAMES = { '222': '2x2', '333': '3x3', '444': '4x4', '555': '5x5', pyram: 'Pyraminx', sq1: 'Square-1', minx: 'Megaminx' };
  function freshSessions() { return { sessions: [{ id: 's1', name: 'Session 1', times: [] }], current: 's1' }; }
  function load() {
    var d;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (!d) d = {};
    if (!d.byPuzzle) { // v1 (3x3 only) -> v2 (sessions per puzzle)
      var old = d.sessions && d.sessions.length ? { sessions: d.sessions, current: d.current } : freshSessions();
      d = { v: 2, puzzle: '333', byPuzzle: { '333': old }, settings: d.settings || {} };
    }
    if (PUZZLES.indexOf(d.puzzle) < 0) d.puzzle = '333';
    PUZZLES.forEach(function (id) { var b = d.byPuzzle[id]; if (!b || !b.sessions || !b.sessions.length) d.byPuzzle[id] = freshSessions(); });
    d.settings = Object.assign({ inspection: 15, sound: true, penalties: true, hide: false }, d.settings || {});
    return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { } }
  data = load();
  function P() { return data.byPuzzle[data.puzzle]; }
  function session() { var b = P(); return b.sessions.find(function (s) { return s.id === b.current; }) || b.sessions[0]; }

  /* ---------- stats ---------- */
  function value(t) { return t.pen === 'dnf' ? Infinity : t.ms + (t.pen === '+2' ? 2000 : 0); }
  function fmt(ms) {
    if (ms === Infinity) return 'DNF';
    if (ms == null || isNaN(ms)) return '–';
    var cs = Math.floor(ms / 10), s = Math.floor(cs / 100), m = Math.floor(s / 60);
    var c = String(cs % 100).padStart(2, '0');
    return m ? m + ':' + String(s % 60).padStart(2, '0') + '.' + c : s + '.' + c;
  }
  function trimmedMean(vals, trim) {
    if (vals.length < 3 && trim > 0) return null;
    var v = vals.slice().sort(function (a, b) { return a - b; });
    v = v.slice(trim, v.length - trim);
    if (v.some(function (x) { return x === Infinity; })) return Infinity;
    return v.reduce(function (a, b) { return a + b; }, 0) / v.length;
  }
  function trimFor(n) { return n <= 12 ? 1 : Math.ceil(n * 0.05); }
  function aoN(times, n, end) { // average of n ending at index end (exclusive)
    if (end < n) return null;
    return trimmedMean(times.slice(end - n, end).map(value), trimFor(n));
  }
  function stats(times) {
    var vals = times.map(value), ok = vals.filter(function (v) { return v !== Infinity; });
    var r = { count: times.length, solved: ok.length };
    r.mean = ok.length ? ok.reduce(function (a, b) { return a + b; }, 0) / ok.length : null;
    r.best = ok.length ? Math.min.apply(null, ok) : (times.length ? Infinity : null);
    r.worst = times.length ? Math.max.apply(null, vals) : null;
    r.trimmed = times.length >= 3 ? trimmedMean(vals, 1) : null;
    [5, 12, 50, 100].forEach(function (n) {
      r['ao' + n] = aoN(times, n, times.length);
      var best = null;
      for (var e = n; e <= times.length; e++) { var a = aoN(times, n, e); if (a != null && (best == null || a < best)) best = a; }
      r['bestAo' + n] = best;
    });
    return r;
  }
  window.CCTimer = { stats: stats, fmt: fmt, value: value };

  /* ---------- rendering ---------- */
  function renderStats() {
    var s = session(), st = stats(s.times);
    var rows = [['Solves', st.count ? st.solved + ' / ' + st.count : '0'], ['Mean', fmt(st.mean)], ['Best', fmt(st.best)], ['Worst', fmt(st.worst)],
      ['Trimmed average', fmt(st.trimmed), 'Mean with the best and worst times removed'],
      ['Current ao5', fmt(st.ao5)], ['Best ao5', fmt(st.bestAo5)], ['Current ao12', fmt(st.ao12)], ['Best ao12', fmt(st.bestAo12)],
      ['Current ao50', fmt(st.ao50)], ['Current ao100', fmt(st.ao100)]];
    els.stats.querySelector('tbody').innerHTML = rows.map(function (r) { return '<tr' + (r[2] ? ' title="' + r[2] + '"' : '') + '><th>' + r[0] + '</th><td class="v" data-stat="' + r[0] + '">' + r[1] + '</td></tr>'; }).join('');
    els.count.textContent = st.count ? '(' + st.count + ')' : '';
  }
  function renderTimes() {
    var s = session(), list = s.times, st = stats(list);
    var html = '';
    for (var i = list.length - 1; i >= 0; i--) {
      var t = list[i], isBest = value(t) === st.best && st.best !== Infinity;
      html += '<li data-i="' + i + '"' + (isBest ? ' class="best"' : '') + '><div class="row"><span class="t" title="' + (t.scr ? t.scr.replace(/"/g, '') : '') + '">' + fmt(value(t)) + (t.pen === '+2' ? '<small>+</small>' : '') + '</span>' +
        '<button type="button" class="pen" data-pen="+2" aria-pressed="' + (t.pen === '+2') + '" aria-label="Toggle plus two penalty">+2</button>' +
        '<button type="button" class="pen" data-pen="dnf" aria-pressed="' + (t.pen === 'dnf') + '" aria-label="Toggle DNF">DNF</button>' +
        '<button type="button" class="del" aria-label="Delete time" title="Delete">✕</button></div></li>';
    }
    els.times.innerHTML = html;
    els.empty.style.display = list.length ? 'none' : '';
    els.clear.disabled = !list.length; els.exp.disabled = !list.length;
    renderStats();
  }
  function renderSessions() {
    els.session.innerHTML = P().sessions.map(function (s) { return '<option value="' + s.id + '"' + (s.id === P().current ? ' selected' : '') + '>' + s.name.replace(/</g, '&lt;') + '</option>'; }).join('');
    els.sdel.disabled = P().sessions.length < 2;
  }

  /* ---------- scrambles ---------- */
  var queues = {}, PS = window.PuzzleScramble;
  function preview(id, scr) {
    try {
      if (id === '333') return SVG.net(C.colors(C.apply(C.solvedState(), scr)), { width: 220, label: 'What the cube looks like after this scramble' });
      var UI = window.PuzzleUI, m = UI.get(id), st = m.apply(m.solved(), scr);
      var opts = { label: 'What the ' + NAMES[id] + ' looks like after this scramble' };
      if (id === 'sq1') opts.size = 110; else if (id === 'minx') { opts.view = 'net'; opts.netSize = 360; } else if (id === 'pyram') { opts.view = 'net'; opts.netSize = 230; } else { opts.view = 'net'; opts.netSize = 230; }
      return UI.draw(id, st, opts);
    } catch (e) { return ''; }
  }
  function showScramble(s, kind) {
    currentScramble = s;
    els.scr.textContent = s;
    els.scr.className = 'scramble-text' + (data.puzzle === 'minx' ? ' minx' : s.length > 120 ? ' long' : '');
    els.kind.textContent = kind || '';
    els.prev.innerHTML = preview(data.puzzle, s);
  }
  function nextScramble() {
    var id = data.puzzle, q = queues[id] || (queues[id] = []);
    if (id === '333') {
      if (q.length) { showScramble(q.shift(), 'random-state'); refill(); return; }
      showScramble(C.randomMoveScramble(25), window.CubeWorker && window.CubeWorker.isReady() ? 'random-state' : 'random moves');
      refill(); return;
    }
    var info = PS.PUZZLES[id];
    if (info.kind === 'random-state') {
      if (q.length) { showScramble(q.shift(), 'random-state'); refill(); return; }
      showScramble(PS.quick(id), 'random moves (random-state loading…)'); refill(); return;
    }
    showScramble(PS.generate(id), info.kind);
  }
  var filling = {}, pworker = null, pwaiting = {};
  function puzzleWorker() {
    if (pworker || typeof Worker === 'undefined') return pworker;
    try { pworker = new Worker('js/puzzle-worker.js'); } catch (e) { return null; }
    pworker.onmessage = function (e) {
      var d = e.data || {}; if (d.type !== 'scramble') return;
      filling[d.puzzle] = false;
      queues[d.puzzle] = (queues[d.puzzle] || []).concat(d.scrambles || []);
      if (d.puzzle === data.puzzle && /loading/.test(els.kind.textContent) && state === 'idle') nextScramble();
    };
    pworker.onerror = function () { pworker = null; };
    return pworker;
  }
  function refill() {
    var id = data.puzzle, q = queues[id] || (queues[id] = []);
    if (filling[id] || q.length >= 3 || typeof Worker === 'undefined') return;
    if (id === '333') {
      if (!window.CubeWorker) return;
      filling[id] = true;
      window.CubeWorker.scramble(3).then(function (list) {
        filling[id] = false; queues[id] = queues[id].concat(list);
        if (data.puzzle === '333' && els.kind.textContent === 'random moves' && state === 'idle') nextScramble();
      }).catch(function () { filling[id] = false; });
      return;
    }
    if (PS.PUZZLES[id].kind !== 'random-state') return;
    var w = puzzleWorker(); if (!w) return;
    filling[id] = true; w.postMessage({ type: 'scramble', puzzle: id, count: 3 });
  }
  function setPuzzle(id) {
    if (PUZZLES.indexOf(id) < 0 || state === 'running' || state === 'inspecting') return;
    data.puzzle = id; save();
    document.querySelectorAll('.puzzle-pick button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.puzzle === id ? 'true' : 'false'); });
    var hint = document.getElementById('orient-hint'); if (hint) hint.textContent = ORIENT[id] || '';
    if (history.replaceState) history.replaceState(null, '', '#' + id);
    renderSessions(); renderTimes(); els.val.textContent = '0.00'; status('Tap or press Space to start');
    nextScramble();
  }
  var ORIENT = {
    '333': 'Scramble with white on top and green in front.', '222': 'Scramble with white on top and green in front (2x2 scrambles only use R, U and F).',
    '444': 'Scramble with white on top and green in front.', '555': 'Scramble with white on top and green in front.',
    pyram: 'Scramble with yellow on the bottom and green facing you. Lowercase letters are tip turns.',
    sq1: 'Scramble with the slash line on your right, front of the puzzle facing you, top and bottom in cube shape.',
    minx: 'Scramble with white on top and green in front. R++ / D++ turn almost the whole puzzle two fifths; U turns the top face.'
  };

  /* ---------- sound ---------- */
  var actx = null;
  function beep(long) {
    if (!data.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = long ? 660 : 880; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, actx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + (long ? 0.6 : 0.15));
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + (long ? 0.65 : 0.2));
    } catch (e) { }
  }
  function unlockAudio() { if (data.settings.sound && !actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (actx && actx.state === 'suspended') actx.resume(); }

  /* ---------- timer state machine ---------- */
  function setClass() {
    var b = els.btn;
    ['ready', 'inspecting', 'running', 'overtime'].forEach(function (c) { b.classList.remove(c); });
    if (state === 'ready') b.classList.add('ready');
    if (state === 'inspecting') b.classList.add('inspecting');
    if (state === 'running') b.classList.add('running');
    document.body.classList.toggle('timing', state === 'running' || state === 'inspecting');
  }
  function status(t) { els.status.textContent = t; }
  function tick() {
    if (state !== 'running') return;
    els.val.textContent = data.settings.hide ? 'Solving…' : fmt(performance.now() - t0);
    raf = requestAnimationFrame(tick);
  }
  function startInspection() {
    state = 'inspecting'; inspStart = performance.now(); beeped = {}; inspPenalty = 0; setClass();
    status('Inspecting — tap or press Space to start the solve');
    var total = data.settings.inspection;
    clearInterval(inspTimer);
    inspTimer = setInterval(function () {
      var el = (performance.now() - inspStart) / 1000, left = Math.ceil(total - el);
      if (left > 0) { els.val.textContent = String(left); }
      else if (el < total + 2) { els.val.textContent = '+2'; els.btn.classList.add('overtime'); inspPenalty = data.settings.penalties ? 1 : 0; }
      else { els.val.textContent = 'DNF'; inspPenalty = data.settings.penalties ? 2 : 0; }
      [3, 2, 1].forEach(function (n) { if (left === n && !beeped[n]) { beeped[n] = 1; beep(false); } });
      if (left <= 0 && !beeped[0]) { beeped[0] = 1; beep(true); }
    }, 50);
    els.val.textContent = String(total);
  }
  function startSolve() {
    clearInterval(inspTimer);
    state = 'running'; t0 = performance.now(); setClass();
    status('Tap anywhere or press any key to stop');
    tick();
  }
  function stopSolve() {
    var ms = Math.round(performance.now() - t0);
    cancelAnimationFrame(raf);
    state = 'stopped'; setClass();
    var pen = inspPenalty === 2 ? 'dnf' : inspPenalty === 1 ? '+2' : null;
    var rec = { ms: ms, pen: pen, scr: currentScramble, at: Date.now() };
    session().times.push(rec); save();
    els.val.textContent = fmt(value(rec));
    status(pen ? (pen === 'dnf' ? 'DNF — you went more than 2 s over inspection' : '+2 penalty for going over inspection') : 'Nice! Tap or press Space for the next solve');
    renderTimes();
    nextScramble();
    setTimeout(function () { if (state === 'stopped') state = 'idle'; }, 300);
  }
  function cancelInspection() { clearInterval(inspTimer); state = 'idle'; setClass(); els.val.textContent = '0.00'; status('Inspection cancelled'); }

  // "press" = finger down / key down; "release" = finger up / key up
  function press() {
    unlockAudio();
    if (state === 'running') { stopSolve(); return 'stopped'; }
    if (state === 'idle' || state === 'stopped') { state = 'ready'; readyFromInspection = false; setClass(); status('Release to start'); return; }
    if (state === 'inspecting') { readyFromInspection = true; els.btn.classList.add('ready'); return; }
  }
  function release() {
    if (state === 'ready') {
      if (data.settings.inspection > 0) startInspection(); else startSolve();
      return;
    }
    if (state === 'inspecting' && readyFromInspection) { readyFromInspection = false; startSolve(); }
  }
  window.CCTimer.press = press; window.CCTimer.getPuzzle = function () { return data.puzzle; }; window.CCTimer.setPuzzle = function (id) { setPuzzle(id); }; window.CCTimer.data = function () { return data; }; window.CCTimer.release = release; window.CCTimer.getState = function () { return state; };

  function isTyping(t) { return t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA'); }

  document.addEventListener('DOMContentLoaded', function () {
    els = { btn: $('time'), val: $('time-value'), status: $('timer-status'), scr: $('scramble'), kind: document.querySelector('.scr-kind'), prev: $('scramble-preview'),
      stats: $('stats'), count: $('session-count'), times: $('times'), empty: $('times-empty'), clear: $('cleartimes'), exp: $('export'),
      session: $('session'), sdel: $('session-delete'), insp: $('inspection'), sound: $('soundToggle'), pen: $('penaltyToggle'), hide: $('hideToggle') };
    els.insp.value = String(data.settings.inspection);
    els.sound.checked = !!data.settings.sound; els.pen.checked = !!data.settings.penalties; els.hide.checked = !!data.settings.hide;
    [['insp', 'inspection', function (v) { return Number(v); }], ['sound', 'sound'], ['pen', 'penalties'], ['hide', 'hide']].forEach(function (c) {
      els[c[0]].addEventListener('change', function (e) { data.settings[c[1]] = c[2] ? c[2](e.target.value) : e.target.checked; save(); e.target.blur(); });
    });
    var pick = document.getElementById('puzzle-pick');
    if (pick) {
      pick.innerHTML = PUZZLES.map(function (id) { return '<button type="button" data-puzzle="' + id + '" aria-pressed="false">' + NAMES[id] + '</button>'; }).join('');
      pick.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { setPuzzle(b.dataset.puzzle); b.blur(); } });
    }
    var fromHash = location.hash.slice(1);
    if (PUZZLES.indexOf(fromHash) >= 0) data.puzzle = fromHash;
    setPuzzle(data.puzzle);
    window.addEventListener('hashchange', function () { var h = location.hash.slice(1); if (PUZZLES.indexOf(h) >= 0 && h !== data.puzzle) setPuzzle(h); });
    if (window.CubeWorker && typeof Worker !== 'undefined') { window.CubeWorker.warm(); refill(); }
    $('new-scramble').addEventListener('click', function (e) { nextScramble(); e.currentTarget.blur(); });

    // pointer input on the big button
    var pointerDown = false;
    els.btn.addEventListener('pointerdown', function (e) { if (e.button && e.button !== 0) return; e.preventDefault(); pointerDown = true; press(); });
    els.btn.addEventListener('pointerup', function (e) { if (!pointerDown) return; pointerDown = false; e.preventDefault(); release(); });
    els.btn.addEventListener('pointercancel', function () { pointerDown = false; if (state === 'ready') { state = 'idle'; setClass(); status('Tap or press Space to start'); } });
    els.btn.addEventListener('click', function (e) { e.preventDefault(); });
    els.btn.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
    // while running, a tap anywhere stops
    document.addEventListener('pointerdown', function (e) { if (state === 'running' && e.target !== els.btn && !els.btn.contains(e.target)) { e.preventDefault(); stopSolve(); } }, true);
    // keyboard
    var spaceDown = false;
    document.addEventListener('keydown', function (e) {
      if (isTyping(e.target)) return;
      if (state === 'running') { e.preventDefault(); stopSolve(); return; }
      if (e.code === 'Escape' && state === 'inspecting') { cancelInspection(); return; }
      if (e.code === 'Space') { e.preventDefault(); if (e.repeat || spaceDown) return; spaceDown = true; press(); }
    });
    document.addEventListener('keyup', function (e) {
      if (e.code !== 'Space' || isTyping(e.target)) return;
      e.preventDefault(); if (!spaceDown) return; spaceDown = false; release();
    });

    // times list actions
    els.times.addEventListener('click', function (e) {
      var li = e.target.closest('li'); if (!li) return;
      var i = Number(li.dataset.i), t = session().times[i];
      if (e.target.closest('.del')) { if (confirm('Delete this time (' + fmt(value(t)) + ')?')) { session().times.splice(i, 1); save(); renderTimes(); } return; }
      var p = e.target.closest('.pen'); if (p) { t.pen = t.pen === p.dataset.pen ? null : p.dataset.pen; save(); renderTimes(); }
    });
    els.clear.addEventListener('click', function () { if (confirm('Clear all ' + NAMES[data.puzzle] + ' times in "' + session().name + '"? This cannot be undone.')) { session().times = []; save(); renderTimes(); } });
    els.exp.addEventListener('click', function () {
      var rows = [['#', 'puzzle', 'time', 'penalty', 'final', 'scramble', 'date']];
      session().times.forEach(function (t, i) { rows.push([i + 1, NAMES[data.puzzle], (t.ms / 1000).toFixed(2), t.pen || '', fmt(value(t)), t.scr || '', new Date(t.at).toISOString()]); });
      var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = NAMES[data.puzzle] + '_' + session().name.replace(/[^\w-]+/g, '_') + '.csv'; a.click();
    });
    els.session.addEventListener('change', function () { P().current = els.session.value; save(); renderTimes(); els.session.blur(); });
    $('session-new').addEventListener('click', function () {
      var name = prompt('Name for the new session:', 'Session ' + (P().sessions.length + 1)); if (!name) return;
      var id = 's' + Date.now(); P().sessions.push({ id: id, name: name.slice(0, 40), times: [] }); P().current = id; save(); renderSessions(); renderTimes();
    });
    $('session-rename').addEventListener('click', function () { var s = session(); var name = prompt('Rename session:', s.name); if (!name) return; s.name = name.slice(0, 40); save(); renderSessions(); });
    els.sdel.addEventListener('click', function () {
      if (P().sessions.length < 2) return;
      var s = session(); if (!confirm('Delete session "' + s.name + '" and its ' + s.times.length + ' times?')) return;
      P().sessions = P().sessions.filter(function (x) { return x !== s; }); P().current = P().sessions[0].id; save(); renderSessions(); renderTimes();
    });
    // fullscreen
    var fs = $('fullscreen'), wrap = $('timer-wrap');
    fs.addEventListener('click', function () {
      var on = document.fullscreenElement || document.webkitFullscreenElement;
      if (!on) { (wrap.requestFullscreen || wrap.webkitRequestFullscreen || function () { document.body.classList.toggle('pseudo-fs'); }).call(wrap); }
      else { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
    });
    if (!(wrap.requestFullscreen || wrap.webkitRequestFullscreen)) fs.style.display = 'none';
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) { document.addEventListener(ev, function () { fs.setAttribute('aria-label', (document.fullscreenElement || document.webkitFullscreenElement ? 'Exit' : 'Enter') + ' fullscreen mode'); }); });
  });
})();
