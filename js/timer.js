/* Timer page */
(function () {
  'use strict';
  var C = window.CubeCore, SVG = window.CubeSVG;
  var KEY = 'cc-timer';
  var data = load();
  var state = 'idle'; // idle | ready | inspecting | running | stopped
  var t0 = 0, raf = 0, inspStart = 0, inspTimer = 0, beeped = {}, inspPenalty = 0, readyFromInspection = false;
  var currentScramble = '', scrambleQueue = [], $ = function (id) { return document.getElementById(id); };
  var els = {};

  function load() {
    var d;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (!d || !d.sessions || !d.sessions.length) d = { sessions: [{ id: 's1', name: 'Session 1', times: [] }], current: 's1', settings: { inspection: 15, sound: true, penalties: true, hide: false } };
    d.settings = Object.assign({ inspection: 15, sound: true, penalties: true, hide: false }, d.settings || {});
    return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { } }
  function session() { return data.sessions.find(function (s) { return s.id === data.current; }) || data.sessions[0]; }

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
    els.session.innerHTML = data.sessions.map(function (s) { return '<option value="' + s.id + '"' + (s.id === data.current ? ' selected' : '') + '>' + s.name.replace(/</g, '&lt;') + '</option>'; }).join('');
    els.sdel.disabled = data.sessions.length < 2;
  }

  /* ---------- scrambles ---------- */
  function showScramble(s, kind) {
    currentScramble = s;
    els.scr.textContent = s;
    els.kind.textContent = kind || '';
    els.prev.innerHTML = SVG.net(C.colors(C.apply(C.solvedState(), s)), { width: 220, label: 'What the cube looks like after this scramble' });
  }
  function nextScramble() {
    if (scrambleQueue.length) { showScramble(scrambleQueue.shift(), 'random-state'); refill(); return; }
    showScramble(C.randomMoveScramble(25), window.CubeWorker && window.CubeWorker.isReady() ? 'random-state' : 'random moves');
    refill();
  }
  var filling = false;
  function refill() {
    if (!window.CubeWorker || filling || scrambleQueue.length >= 3 || typeof Worker === 'undefined') return;
    filling = true;
    window.CubeWorker.scramble(3).then(function (list) {
      filling = false; scrambleQueue = scrambleQueue.concat(list);
      if (els.kind.textContent === 'random moves' && state === 'idle') nextScramble();
    }).catch(function () { filling = false; });
  }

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
  window.CCTimer.press = press; window.CCTimer.release = release; window.CCTimer.getState = function () { return state; };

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
    renderSessions(); renderTimes();
    nextScramble();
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
    els.clear.addEventListener('click', function () { if (confirm('Clear all times in "' + session().name + '"? This cannot be undone.')) { session().times = []; save(); renderTimes(); } });
    els.exp.addEventListener('click', function () {
      var rows = [['#', 'time', 'penalty', 'final', 'scramble', 'date']];
      session().times.forEach(function (t, i) { rows.push([i + 1, (t.ms / 1000).toFixed(2), t.pen || '', fmt(value(t)), t.scr || '', new Date(t.at).toISOString()]); });
      var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = session().name.replace(/[^\w-]+/g, '_') + '.csv'; a.click();
    });
    els.session.addEventListener('change', function () { data.current = els.session.value; save(); renderTimes(); els.session.blur(); });
    $('session-new').addEventListener('click', function () {
      var name = prompt('Name for the new session:', 'Session ' + (data.sessions.length + 1)); if (!name) return;
      var id = 's' + Date.now(); data.sessions.push({ id: id, name: name.slice(0, 40), times: [] }); data.current = id; save(); renderSessions(); renderTimes();
    });
    $('session-rename').addEventListener('click', function () { var s = session(); var name = prompt('Rename session:', s.name); if (!name) return; s.name = name.slice(0, 40); save(); renderSessions(); });
    els.sdel.addEventListener('click', function () {
      if (data.sessions.length < 2) return;
      var s = session(); if (!confirm('Delete session "' + s.name + '" and its ' + s.times.length + ' times?')) return;
      data.sessions = data.sessions.filter(function (x) { return x !== s; }); data.current = data.sessions[0].id; save(); renderSessions(); renderTimes();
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
