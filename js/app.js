/* Cube Companion - shared page behaviour */
(function () {
  'use strict';
  var C = window.CubeCore, SVG = window.CubeSVG;
  var NAV = [
    ['index.html', 'Beginner\'s Guide'], ['speedcubing.html', 'Speedcubing'], ['algorithms.html', 'Algorithms'],
    ['puzzles.html', 'My Puzzles'], ['notation.html', 'Notation'], ['timer.html', 'Timer'], ['solver.html', 'Solver'], ['faq.html', 'FAQ'], ['about.html', 'About']
  ];
  var here = (location.pathname.split('/').pop() || 'index.html');
  if (here.indexOf('.') < 0) here = 'index.html';

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- header, menu, footer ---------- */
  function buildChrome() {
    var links = NAV.map(function (n) { return '<a href="' + n[0] + '"' + (n[0] === here ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('');
    var header = el('<header class="site-header"><div class="bar">' +
      '<button class="menu-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-menu"><span></span><span></span><span></span></button>' +
      '<a class="brand" href="index.html"><span class="logo" aria-hidden="true"></span>Cube Companion</a>' +
      '<nav class="top-links" aria-label="Main">' + links + '</nav>' +
      '<button class="theme-btn" type="button" aria-label="Switch theme" title="Light / dark theme"><span class="sun">☀︎</span><span class="moon">☾</span></button>' +
      '</div></header>');
    document.body.insertBefore(header, document.body.firstChild);
    // the drawer lives outside the header: the header's backdrop-filter would otherwise trap position:fixed
    var drawer = el('<nav id="site-menu" class="drawer" aria-label="Menu"><div class="drawer-head"><span class="brand"><span class="logo" aria-hidden="true"></span>Cube Companion</span><button type="button" class="drawer-close" aria-label="Close menu">✕</button></div>' + links + '</nav>');
    var shade = el('<div class="drawer-shade"></div>');
    document.body.insertBefore(shade, header.nextSibling);
    document.body.insertBefore(drawer, header.nextSibling);
    var btn = header.querySelector('.menu-btn');
    function setMenu(open) { document.body.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
    shade.addEventListener('click', function () { setMenu(false); });
    drawer.querySelector('.drawer-close').addEventListener('click', function () { setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    header.querySelector('.theme-btn').addEventListener('click', function () {
      var cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('cc-theme', next); } catch (e) { }
    });
    var foot = el('<footer class="site-footer"><nav aria-label="Site map">' + links + '</nav>' +
      '<p>Ad-free, works offline. Guides written for this app; algorithms are standard cubing notation. Inspired by SolveTheCube.com.</p></footer>');
    document.body.appendChild(foot);
    var top = el('<button type="button" class="to-top" aria-label="Back to top">↑</button>');
    document.body.appendChild(top);
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    window.addEventListener('scroll', function () { top.classList.toggle('show', window.scrollY > 400); }, { passive: true });
  }

  /* ---------- in-page section bar ---------- */
  function buildSectionBar() {
    var main = document.querySelector('main[data-sections]'); if (!main) return;
    var heads = Array.prototype.slice.call(main.querySelectorAll('h2[id]'));
    if (!heads.length) return;
    var bar = el('<nav class="section-bar" aria-label="Sections"><div class="track"></div></nav>');
    var track = bar.firstChild;
    heads.forEach(function (h) { var a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.dataset.short || h.textContent; track.appendChild(a); });
    main.parentNode.insertBefore(bar, main);
    var links = track.querySelectorAll('a');
    function onScroll() {
      var cur = -1;
      heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < 140) cur = i; });
      links.forEach(function (a, i) { a.classList.toggle('active', i === cur); a.classList.toggle('visited', i < cur); });
      if (cur >= 0) { var a = links[cur]; var l = a.offsetLeft - track.clientWidth / 2 + a.clientWidth / 2; if (Math.abs(track.scrollLeft - l) > 4) track.scrollLeft = l; }
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- algorithm display ---------- */
  function tokenize(alg) { // -> list of {type:'move'|'open'|'close', text, trig}
    var out = [], i = 0, s = String(alg), re = /^([URFDLBMESxyzurfdlb]w?(?:2'|2|'|3)?)/;
    while (i < s.length) {
      var ch = s[i];
      if (ch === ' ') { i++; continue; }
      if (ch === '[') { var t = s[i + 1]; out.push({ type: 'open', trig: { r: 'red', b: 'blue', g: 'green' }[t] }); i += 3; continue; }
      if (ch === '(') { out.push({ type: 'open' }); i++; continue; }
      if (ch === ')' || ch === ']') { out.push({ type: 'close' }); i++; continue; }
      var m = re.exec(s.slice(i));
      if (m) { out.push({ type: 'move', text: m[1] }); i += m[1].length; continue; }
      i++;
    }
    return out;
  }
  function stepsHTML(alg) {
    var idx = 0, html = '';
    tokenize(alg).forEach(function (t) {
      if (t.type === 'open') html += '<span class="grp' + (t.trig ? ' trig ' + t.trig : '') + '">(';
      else if (t.type === 'close') html += ')</span>';
      else { html += '<span class="mv" tabindex="' + (idx === 0 ? 0 : -1) + '" data-i="' + idx + '">' + esc(t.text) + '</span>'; idx++; }
    });
    return '<span class="steps">' + html + '</span>';
  }
  window.CC = window.CC || {};
  window.CC.stepsHTML = stepsHTML;

  function viewOf(node) { return { setup: node.dataset.setup || '', show: node.dataset.show || 'all', view: node.dataset.view || 'iso' }; }
  function drawState(state, v, size, label) {
    if (v.view === 'oll') {
      var only = C.colors(state, null, { onlyColor: C.COLOR_OF[state[4]] }), m = C.colors(state, v.show);
      return SVG.topdown(only.map(function (c, i) { return m[i] === 'X' ? 'X' : c; }), { size: size, label: label });
    }
    if (v.view === 'pll') return SVG.topdown(C.colors(state), { size: size, label: label, arrows: SVG.pllArrows(state, v.setup) });
    if (v.view === 'll') return SVG.topdown(C.colors(state, v.show), { size: size, label: label });
    return SVG.iso(C.colors(state, v.show), { size: size, label: label, under: v.view === 'under' });
  }
  window.CC.drawState = drawState;

  function renderAlg(node) {
    var v = viewOf(node), alg = node.dataset.alg;
    var start = startState(node, alg, v);
    node._start = start; node._v = v;
    var label = node.dataset.label ? '<span class="case-label">' + esc(node.dataset.label) + '</span>' : '';
    var cap = node.dataset.caption ? '<span class="caption">' + esc(node.dataset.caption) + '</span>' : '';
    node.innerHTML = '<button type="button" class="diagram" title="Watch it in 3D" aria-label="Watch this algorithm in 3D">' + drawState(start, v, node.dataset.size || 96, 'Case before the algorithm') + '<span class="play-badge" aria-hidden="true">▶</span></button>' +
      '<div class="alg-text">' + label + stepsHTML(alg) + cap + '</div>';
    node.classList.add('rendered');
  }
  function swapStickers(state, spec) {
    if (!spec) return state;
    state = state.slice();
    spec.split(/[\s,]+/).forEach(function (cyc) { // a-b swaps two stickers, a-b-c cycles them (a->b->c->a)
      var ix = cyc.split('-').map(Number), vals = ix.map(function (i) { return state[i]; });
      ix.forEach(function (i, k) { state[ix[(k + 1) % ix.length]] = vals[k]; });
    });
    return state;
  }
  function startState(node, alg, v) {
    var st = node.dataset.caseFrom ? C.caseState(node.dataset.caseFrom, v.setup)
      : node.dataset.case ? C.caseState(node.dataset.case, v.setup)
      : (node.dataset.moves !== undefined ? C.apply(C.apply(C.solvedState(), v.setup), node.dataset.moves) : C.caseState(alg || '', v.setup));
    if (node.dataset.then) st = C.apply(st, node.dataset.then);
    return swapStickers(st, node.dataset.swap);
  }
  window.CC.startState = startState;
  function renderPic(node) {
    var v = viewOf(node);
    var state = startState(node, '', v);
    var cap = node.dataset.caption ? '<figcaption>' + esc(node.dataset.caption) + '</figcaption>' : '';
    node.innerHTML = drawState(state, v, node.dataset.size || 104, node.dataset.caption || 'Cube diagram') + cap;
  }
  function renderAll(rootEl) {
    (rootEl || document).querySelectorAll('.alg[data-alg]').forEach(renderAlg);
    (rootEl || document).querySelectorAll('.pic').forEach(renderPic);
  }
  window.CC.renderAll = renderAll;

  /* ---------- move popups ---------- */
  var popup, popTarget = null, popShownAt = 0;
  function showPopup(span) {
    var alg = span.closest('.alg'); if (!alg || !alg._start) return;
    var i = Number(span.dataset.i), moves = C.parse(alg.dataset.alg).slice(0, i + 1);
    var st = C.apply(alg._start, moves), v = alg._v;
    var show = (v.view === 'iso' || v.view === 'under') ? v.show : 'all';
    popup.innerHTML = '<div class="pop-move">' + esc(span.textContent) + '</div>' + SVG.iso(C.colors(st, show), { size: 110, under: v.view === 'under', label: 'Cube after ' + span.textContent });
    popup.classList.add('show');
    document.querySelectorAll('.mv.hl').forEach(function (m) { m.classList.remove('hl'); });
    span.classList.add('hl');
    var r = span.getBoundingClientRect(), pw = popup.offsetWidth;
    var left = Math.max(6, Math.min(r.left + r.width / 2 - pw / 2 + window.scrollX, window.scrollX + document.documentElement.clientWidth - pw - 6));
    popup.style.left = left + 'px'; popup.style.top = (r.bottom + window.scrollY + 8) + 'px';
    popTarget = span; popShownAt = Date.now();
  }
  function hidePopup() { if (!popup) return; popup.classList.remove('show'); document.querySelectorAll('.mv.hl').forEach(function (m) { m.classList.remove('hl'); }); popTarget = null; }
  function setupPopups() {
    popup = el('<div class="move-popup" role="tooltip" aria-live="polite"></div>');
    document.body.appendChild(popup);
    document.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; var s = e.target.closest('.alg .mv'); if (s) showPopup(s); });
    document.addEventListener('pointerout', function (e) { if (e.pointerType !== 'mouse') return; var s = e.target.closest('.alg .mv'); if (s && !s.contains(e.relatedTarget)) hidePopup(); });
    document.addEventListener('click', function (e) {
      var s = e.target.closest('.alg .mv');
      if (s) { if (popTarget === s && Date.now() - popShownAt > 400) hidePopup(); else showPopup(s); return; }
      if (!e.target.closest('.move-popup')) hidePopup();
    });
    document.addEventListener('focusin', function (e) { var s = e.target.closest && e.target.closest('.alg .mv'); if (s) showPopup(s); });
    document.addEventListener('keydown', function (e) {
      var s = document.activeElement && document.activeElement.closest && document.activeElement.closest('.alg .mv');
      if (!s) return;
      var all = Array.prototype.slice.call(s.closest('.steps').querySelectorAll('.mv')), i = all.indexOf(s);
      var n = e.key === 'ArrowRight' ? all[i + 1] : e.key === 'ArrowLeft' ? all[i - 1] : null;
      if (e.key === 'Escape') { hidePopup(); return; }
      if (n) { e.preventDefault(); all.forEach(function (m) { m.tabIndex = -1; }); n.tabIndex = 0; n.focus(); }
    });
    window.addEventListener('scroll', function () { if (popTarget && !popTarget.matches(':hover')) { /* keep for touch */ } }, { passive: true });
  }

  /* ---------- 3D modal ---------- */
  var modal, modalPlayer;
  function openPlayer(alg, start, title, mask) {
    if (!modal) {
      modal = el('<div class="modal" role="dialog" aria-modal="true" aria-label="3D player"><div class="modal-card"><div class="modal-head"><h3></h3><button type="button" class="modal-close" aria-label="Close">✕</button></div><div class="modal-body"></div><p class="hint">Drag the cube to look around. Tap a move to jump to it.</p></div></div>');
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) { if (e.target === modal || e.target.closest('.modal-close')) closePlayer(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) closePlayer(); });
      modalPlayer = new window.CubePlayer(modal.querySelector('.modal-body'), {});
    }
    modal.querySelector('h3').textContent = title || 'Algorithm';
    modalPlayer.cube.mask = mask || null;
    modalPlayer.load(alg, start);
    modal.classList.add('open');
    document.body.classList.add('modal-open');
    setTimeout(function () { modalPlayer.play(); }, 350);
  }
  function closePlayer() { if (!modal) return; modalPlayer.stop(); modal.classList.remove('open'); document.body.classList.remove('modal-open'); }
  window.CC.openPlayer = openPlayer;
  function setupDiagramClicks() {
    document.addEventListener('click', function (e) {
      var d = e.target.closest('.alg .diagram'); if (!d) return;
      var alg = d.closest('.alg');
      var title = alg.dataset.label ? alg.dataset.label : 'Algorithm';
      var mask = (alg._v.view === 'iso' || alg._v.view === 'under') ? alg._v.show : null;
      openPlayer(alg.dataset.alg, alg._start, title, mask);
    });
  }

  /* ---------- service worker ---------- */
  function showUpdateBanner() {
    if (document.querySelector('.sw-update')) return;
    var bar = document.createElement('button');
    bar.type = 'button';
    bar.className = 'sw-update';
    bar.setAttribute('role', 'status');
    bar.textContent = 'Update available — tap to refresh';
    bar.addEventListener('click', function () { location.reload(); });
    document.body.appendChild(bar);
  }
  function registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'cc-update' && navigator.serviceWorker.controller) showUpdateBanner();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner();
      reg.addEventListener('updatefound', function () {
        var sw = reg.installing; if (!sw) return;
        sw.addEventListener('statechange', function () {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner();
        });
      });
      var check = function () { try { reg.update(); } catch (err) { } };
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
      window.addEventListener('pageshow', check);
    }).catch(function () { });
  }

  document.addEventListener('DOMContentLoaded', function () {
    buildChrome();
    buildSectionBar();
    renderAll();
    setupPopups();
    setupDiagramClicks();
    registerSW();
    document.querySelectorAll('[data-player]').forEach(function (n) {
      var setup = n.dataset.setup || '', alg = n.dataset.player;
      var start = n.dataset.anchor === 'start' ? C.apply(C.solvedState(), setup) : C.caseState(alg, setup);
      n._player = new window.CubePlayer(n, { alg: alg, start: start, mask: n.dataset.show || null });
    });
    document.documentElement.classList.add('js-ready');
  });
})();
