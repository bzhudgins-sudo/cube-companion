/* Algorithms page: builds F2L / OLL / PLL tables from AlgData */
(function () {
  'use strict';
  var A = window.AlgData;
  var KEY = 'cc-learned';
  var learned = {};
  try { learned = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(learned)); } catch (e) { } }

  function card(id, alg, opts) {
    var d = document.createElement('div');
    d.className = 'alg' + (learned[id] ? ' is-learned' : '');
    d.dataset.alg = alg; d.dataset.setup = 'x2'; d.dataset.id = id;
    if (opts.view) d.dataset.view = opts.view;
    if (opts.show) d.dataset.show = opts.show;
    if (opts.label) d.dataset.label = opts.label;
    return d;
  }
  function addLearned(d) {
    var id = d.dataset.id;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'learned';
    b.setAttribute('aria-pressed', learned[id] ? 'true' : 'false');
    b.textContent = learned[id] ? '✓ Learned' : 'Learned?';
    b.setAttribute('aria-label', 'Mark ' + (d.dataset.label || id) + ' as learned');
    d.appendChild(b);
  }
  function section(container, toc, key, title, cards) {
    var h = document.createElement('h3'); h.id = key; h.textContent = title;
    var grid = document.createElement('div'); grid.className = 'algs';
    cards.forEach(function (c) { grid.appendChild(c); });
    container.appendChild(h); container.appendChild(grid);
    if (toc) { var a = document.createElement('a'); a.href = '#' + key; a.textContent = title; toc.appendChild(a); }
  }
  function renderCards(scope) { window.CC.renderAll(scope); scope.querySelectorAll('.alg').forEach(addLearned); }

  function buildF2L() {
    var list = document.getElementById('f2l-list'), toc = document.getElementById('f2l-toc'), n = 0;
    A.F2L_GROUPS.forEach(function (g, gi) {
      var cards = g[2].map(function (alg) { n++; return card('f2l-' + n, alg, { show: 'wcross f2l', label: 'F2L ' + n }); });
      section(list, toc, 'f2l-' + g[0], (gi + 1) + '. ' + g[1], cards);
    });
    renderCards(list);
  }
  function ollCard(num) { return card('oll-' + num, A.OLL[num], { view: 'oll', label: 'OLL ' + num }); }
  function buildOLL(mode) {
    var list = document.getElementById('oll-list'), toc = document.getElementById('oll-toc');
    list.innerHTML = ''; toc.innerHTML = '';
    if (mode === 'number') {
      var nums = Object.keys(A.OLL).map(Number).sort(function (a, b) { return a - b; });
      section(list, null, 'oll-all', 'All 57 cases', nums.map(ollCard));
    } else if (mode === 'trigger') {
      A.OLL_TRIGGERS.forEach(function (t) { section(list, toc, 'oll-' + t[0], t[1], t[2].map(ollCard)); });
      list.querySelectorAll('h3').forEach(function (h, i) { var t = A.OLL_TRIGGERS[i]; if (t[0] !== 'others') h.innerHTML = t[1].split('. ')[0] + '. <span class="trig-chip ' + t[0] + '">' + t[1].split('. ')[1] + '</span>'; });
    } else {
      A.OLL_SHAPES.forEach(function (s) { section(list, toc, 'oll-' + s[0], s[1], s[2].map(ollCard)); });
    }
    renderCards(list);
    progress();
  }
  function buildPLL() {
    var list = document.getElementById('pll-list'), toc = document.getElementById('pll-toc');
    A.PLL_GROUPS.forEach(function (g) { section(list, toc, 'pll-' + g[0], g[1], g[2].map(function (p) { return card('pll-' + p[0], p[1], { view: 'pll', label: p[0] + ' perm' }); })); });
    renderCards(list);
  }
  function progress() {
    var totals = { f2l: 41, oll: 57, pll: 21 };
    Object.keys(totals).forEach(function (k) {
      var n = Object.keys(learned).filter(function (id) { return learned[id] && id.indexOf(k + '-') === 0; }).length;
      var el = document.querySelector('[data-progress="' + k + '"]');
      if (el) el.textContent = 'Learned: ' + n + ' of ' + totals[k];
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    buildF2L();
    var mode = 'shape';
    try { mode = localStorage.getItem('cc-oll-sort') || 'shape'; } catch (e) { }
    buildOLL(mode);
    document.querySelectorAll('[data-sort]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sort === mode ? 'true' : 'false'); });
    buildPLL();
    progress();
    document.querySelector('.seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sort]'); if (!b) return;
      document.querySelectorAll('[data-sort]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      try { localStorage.setItem('cc-oll-sort', b.dataset.sort); } catch (e2) { }
      buildOLL(b.dataset.sort);
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.alg .learned'); if (!b) return;
      var d = b.closest('.alg'), id = d.dataset.id;
      learned[id] = !learned[id]; if (!learned[id]) delete learned[id];
      save();
      b.setAttribute('aria-pressed', learned[id] ? 'true' : 'false'); b.textContent = learned[id] ? '✓ Learned' : 'Learned?';
      d.classList.toggle('is-learned', !!learned[id]);
      progress();
    });
  });
})();
