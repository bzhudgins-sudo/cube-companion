/* Cube Companion - spoiler gates: guide steps stay hidden behind "Reveal hint" buttons so you can try first.
   - .gate > .hint[data-label]   : hints revealed one at a time (progressive)
   - main[data-gate="auto"]      : every h2 section (except h2[data-nogate]) gets a one-step gate automatically
   Settings: localStorage cc-spoilers = 'hide' | 'show' ; revealed levels in cc-revealed {gateId: n} */
(function () {
  'use strict';
  var KEY = 'cc-revealed', SKEY = 'cc-spoilers';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }
  function mode() { try { return localStorage.getItem(SKEY) || 'hide'; } catch (e) { return 'hide'; } }
  function setMode(m) { try { localStorage.setItem(SKEY, m); } catch (e) { } document.documentElement.dataset.spoilers = m; refreshAll(); }
  var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
  // 3x3 guides: the gate is optional and off until switched on for that page
  function optional() { var m = document.querySelector('main'); return !!(m && m.hasAttribute('data-gate-optional')); }
  function pageOn() { if (!optional()) return true; try { return localStorage.getItem('cc-gate-' + page) === 'on'; } catch (e) { return false; } }
  function setPageOn(on) { try { localStorage.setItem('cc-gate-' + page, on ? 'on' : 'off'); } catch (e) { } refreshAll(); }

  function autoGate(main) {
    var heads = Array.prototype.slice.call(main.querySelectorAll(':scope > h2'));
    heads.forEach(function (h, idx) {
      if (h.hasAttribute('data-nogate')) return;
      // keep the first paragraph (the goal) visible; gate the rest of the section
      var nodes = [], n = h.nextElementSibling, keptIntro = false;
      while (n && n.tagName !== 'H2') {
        var next = n.nextElementSibling;
        if (!keptIntro && n.tagName === 'P') { keptIntro = true; n = next; continue; }
        nodes.push(n); n = next;
      }
      if (!nodes.length) return;
      var gate = document.createElement('div'); gate.className = 'gate auto'; gate.id = 'g-' + page + '-' + (h.id || idx);
      var hint = document.createElement('div'); hint.className = 'hint'; hint.dataset.label = 'Show this step';
      nodes[0].parentNode.insertBefore(gate, nodes[0]);
      nodes.forEach(function (x) { hint.appendChild(x); });
      gate.appendChild(hint);
    });
  }
  function setup(gate) {
    if (gate._setup) return; gate._setup = true;
    if (!gate.id) gate.id = 'g-' + page + '-' + Array.prototype.indexOf.call(document.querySelectorAll('.gate'), gate);
    var hints = Array.prototype.slice.call(gate.querySelectorAll(':scope > .hint'));
    hints.forEach(function (h, i) {
      var body = document.createElement('div'); body.className = 'hint-body';
      while (h.firstChild) body.appendChild(h.firstChild);
      var label = h.dataset.label || ('Hint ' + (i + 1));
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hint-btn';
      btn.innerHTML = '<span class="hb-icon" aria-hidden="true">' + (i === hints.length - 1 && hints.length > 1 ? '★' : '?') + '</span><span class="hb-text"></span>';
      btn.dataset.label = label;
      btn.addEventListener('click', function () {
        var st = load(), cur = st[gate.id] || 0;
        if (i === cur) { st[gate.id] = cur + 1; save(st); refresh(gate); var b = h.querySelector('.hint-body'); if (b) { b.classList.add('just-revealed'); } }
      });
      h.appendChild(btn); h.appendChild(body);
    });
    if (hints.length) {
      var reset = document.createElement('button'); reset.type = 'button'; reset.className = 'gate-reset'; reset.textContent = 'Hide these hints again';
      reset.addEventListener('click', function () { var st = load(); delete st[gate.id]; save(st); refresh(gate); });
      gate.appendChild(reset);
    }
    refresh(gate);
  }
  function refresh(gate) {
    var all = mode() === 'show' || !pageOn(), n = all ? 1e9 : (load()[gate.id] || 0);
    var hints = gate.querySelectorAll(':scope > .hint');
    hints.forEach(function (h, i) {
      var open = i < n, btn = h.querySelector('.hint-btn'), body = h.querySelector('.hint-body');
      h.classList.toggle('open', open); h.classList.toggle('next', i === n); h.classList.toggle('locked', i > n);
      body.hidden = !open;
      btn.hidden = open;
      btn.disabled = i > n;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.querySelector('.hb-text').textContent = i > n ? btn.dataset.label + ' (reveal the one above first)' : 'Reveal: ' + btn.dataset.label;
    });
    var reset = gate.querySelector('.gate-reset'); if (reset) reset.hidden = all || n === 0;
    gate.classList.toggle('all-open', n >= hints.length);
    if (n > 0 && window.PuzzleUI) window.PuzzleUI.renderAll(gate);
  }
  function refreshAll() { document.querySelectorAll('.gate').forEach(refresh); updateBars(); }
  function updateBars() {
    document.querySelectorAll('.spoiler-bar').forEach(function (bar) {
      var show = mode() === 'show';
      if (optional()) {
        var on = pageOn();
        bar.querySelector('.sb-text').textContent = show ? 'Spoilers are showing on every guide (see My Puzzles to change).' : on ? 'Try-it-first mode: steps on this guide are hidden until you tap "Reveal".' : 'Want to test yourself? Hide the steps on this guide until you reveal them.';
        var t = bar.querySelector('.sb-toggle'); t.textContent = on ? 'Show all steps' : 'Hide steps (try first)'; t.setAttribute('aria-pressed', on ? 'true' : 'false'); t.hidden = show;
        bar.querySelector('.sb-reset').hidden = show || !on;
        return;
      }
      bar.querySelector('.sb-text').textContent = show ? 'Spoilers are showing: every step is open.' : 'Try it yourself first: steps are hidden until you tap "Reveal".';
      bar.querySelector('.sb-toggle').textContent = show ? 'Hide steps (spoiler mode)' : 'Show everything';
      bar.querySelector('.sb-toggle').setAttribute('aria-pressed', show ? 'true' : 'false');
    });
  }
  function addBar(main) {
    var bar = document.createElement('div'); bar.className = 'spoiler-bar';
    bar.innerHTML = '<span class="sb-icon" aria-hidden="true">🙈</span><span class="sb-text"></span><button type="button" class="btn small sb-toggle"></button><button type="button" class="btn small sb-reset">Hide all on this page</button>';
    bar.querySelector('.sb-toggle').addEventListener('click', function () { if (optional()) setPageOn(!pageOn()); else setMode(mode() === 'show' ? 'hide' : 'show'); });
    bar.querySelector('.sb-reset').addEventListener('click', function () {
      var st = load(); document.querySelectorAll('.gate').forEach(function (g) { delete st[g.id]; }); save(st);
      if (mode() === 'show') setMode('hide'); else refreshAll();
    });
    var h1 = main.querySelector('h1'); var after = h1 && h1.nextElementSibling && h1.nextElementSibling.classList.contains('lead') ? h1.nextElementSibling : h1;
    if (after) after.parentNode.insertBefore(bar, after.nextSibling); else main.insertBefore(bar, main.firstChild);
  }
  window.CCGates = { mode: mode, setMode: setMode, pageOn: pageOn, setPageOn: setPageOn, refreshAll: refreshAll, reset: function () { save({}); refreshAll(); } };
  document.documentElement.dataset.spoilers = mode();
  document.addEventListener('DOMContentLoaded', function () {
    var main = document.querySelector('main'); if (!main) return;
    if (main.dataset.gate === 'auto') autoGate(main);
    var gates = document.querySelectorAll('.gate');
    if (gates.length) addBar(main);
    gates.forEach(setup);
    updateBars();
    // settings switches anywhere on the page
    document.querySelectorAll('input[data-spoiler-setting]').forEach(function (cb) {
      cb.checked = mode() === 'show';
      cb.addEventListener('change', function () { setMode(cb.checked ? 'show' : 'hide'); });
    });
    // opening a #link inside a gate reveals that gate's content
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t && t.closest('.hint-body') && t.closest('.hint-body').hidden) { /* leave hidden: the user chose spoiler mode */ } }
  });
})();
