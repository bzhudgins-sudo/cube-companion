/* Cube Companion - lightweight CSS-3D cube and algorithm player (no libraries). */
(function (root) {
  'use strict';
  var C = root.CubeCore;
  var FACE_TF = {
    '0,0,1': 'translateZ(var(--h))', '0,0,-1': 'rotateY(180deg) translateZ(var(--h))',
    '1,0,0': 'rotateY(90deg) translateZ(var(--h))', '-1,0,0': 'rotateY(-90deg) translateZ(var(--h))',
    '0,1,0': 'rotateX(90deg) translateZ(var(--h))', '0,-1,0': 'rotateX(-90deg) translateZ(var(--h))'
  };
  function Cube3D(container, opts) {
    opts = opts || {};
    this.el = document.createElement('div');
    this.el.className = 'c3d-scene';
    this.cube = document.createElement('div');
    this.cube.className = 'c3d-cube';
    this.el.appendChild(this.cube);
    container.appendChild(this.el);
    this.rx = -26; this.ry = -36;
    this.cubies = {}; this.faceEls = new Array(54);
    var self = this;
    for (var x = -1; x <= 1; x++) for (var y = -1; y <= 1; y++) for (var z = -1; z <= 1; z++) {
      var cb = document.createElement('div'); cb.className = 'c3d-cubie';
      cb.dataset.pos = [x, y, z].join(',');
      cb._base = 'translate3d(calc(' + x + ' * var(--s)), calc(' + (-y) + ' * var(--s)), calc(' + z + ' * var(--s)))';
      cb.style.transform = cb._base;
      Object.keys(FACE_TF).forEach(function (n) {
        var f = document.createElement('div'); f.className = 'c3d-face'; f.style.transform = FACE_TF[n]; f.dataset.n = n;
        cb.appendChild(f);
      });
      this.cube.appendChild(cb); this.cubies[cb.dataset.pos] = cb;
    }
    C.STICKERS.forEach(function (s, i) {
      var cb = self.cubies[s.pos.join(',')];
      self.faceEls[i] = cb.querySelector('[data-n="' + s.normal.join(',') + '"]');
      self.faceEls[i].classList.add('st');
    });
    this.applyView();
    this.state = C.solvedState();
    this.mask = null;
    this.render();
    // drag to look around
    var drag = null;
    this.el.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, rx: self.rx, ry: self.ry }; self.el.setPointerCapture(e.pointerId); });
    this.el.addEventListener('pointermove', function (e) {
      if (!drag) return;
      self.ry = drag.ry + (e.clientX - drag.x) * 0.5;
      self.rx = Math.max(-85, Math.min(85, drag.rx - (e.clientY - drag.y) * 0.5));
      self.applyView();
    });
    ['pointerup', 'pointercancel'].forEach(function (t) { self.el.addEventListener(t, function () { drag = null; }); });
  }
  Cube3D.prototype.applyView = function () { this.cube.style.transform = 'rotateX(' + this.rx + 'deg) rotateY(' + this.ry + 'deg)'; };
  Cube3D.prototype.setState = function (state) { this.state = state.slice(); this.render(); };
  Cube3D.prototype.render = function () {
    var cols = C.colors(this.state, this.mask);
    for (var i = 0; i < 54; i++) { this.faceEls[i].style.background = C.HEX[cols[i]]; }
  };
  Cube3D.prototype.animate = function (move, ms) {
    var self = this;
    var t = C.MOVES[move.base];
    var q = t[2] * move.amount, layers = t[1], axis = t[0];
    var next = C.applyMove(this.state, move);
    if (!ms) { this.setState(next); return Promise.resolve(); }
    var ax = [0, 0, 0]; ax[axis] = 1;
    var css = 'rotate3d(' + ax[0] + ',' + (-ax[1]) + ',' + ax[2] + ',' + (-90 * q) + 'deg) ';
    var moving = [];
    Object.keys(this.cubies).forEach(function (k) {
      var p = k.split(',').map(Number);
      if (layers.indexOf(p[axis]) >= 0) moving.push(self.cubies[k]);
    });
    return new Promise(function (resolve) {
      moving.forEach(function (cb) { cb.style.transition = 'none'; cb.style.transform = 'rotate3d(1,0,0,0deg) ' + cb._base; });
      // force layout so the transition starts from 0
      void self.cube.offsetWidth;
      moving.forEach(function (cb) { cb.style.transition = 'transform ' + ms + 'ms ease-in-out'; cb.style.transform = css + cb._base; });
      setTimeout(function () {
        moving.forEach(function (cb) { cb.style.transition = 'none'; cb.style.transform = cb._base; });
        self.setState(next);
        resolve();
      }, ms + 20);
    });
  };

  /* Player: cube + controls + clickable move list.
     opts: alg, start (state array), mask, controls (bool), speed */
  function Player(container, opts) {
    opts = opts || {};
    var self = this;
    this.wrap = document.createElement('div'); this.wrap.className = 'player';
    container.appendChild(this.wrap);
    this.cube = new Cube3D(this.wrap);
    this.cube.mask = opts.mask || null;
    this.speed = opts.speed || 1;
    this.busy = false; this.playing = false;
    this.ctrl = document.createElement('div'); this.ctrl.className = 'player-controls';
    if (opts.controls !== false) {
      this.ctrl.innerHTML =
        '<button type="button" data-a="start" aria-label="Go to start" title="Start">⏮</button>' +
        '<button type="button" data-a="back" aria-label="Step back" title="Step back">◀</button>' +
        '<button type="button" data-a="play" class="play" aria-label="Play" title="Play">▶</button>' +
        '<button type="button" data-a="fwd" aria-label="Step forward" title="Step forward">▶|</button>' +
        '<button type="button" data-a="end" aria-label="Go to end" title="End">⏭</button>' +
        '<label class="speed">Speed <select aria-label="Playback speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select></label>';
      this.wrap.appendChild(this.ctrl);
      this.ctrl.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var a = b.dataset.a;
        if (a === 'play') self.togglePlay();
        else { self.stop(); if (a === 'start') self.jump(0); if (a === 'end') self.jump(self.moves.length); if (a === 'back') self.step(-1); if (a === 'fwd') self.step(1); }
      });
      this.ctrl.querySelector('select').addEventListener('change', function (e) { self.speed = Number(e.target.value); });
    }
    this.list = document.createElement('div'); this.list.className = 'player-moves';
    this.wrap.appendChild(this.list);
    this.list.addEventListener('click', function (e) {
      var m = e.target.closest('[data-i]'); if (!m) return;
      self.stop(); self.jump(Number(m.dataset.i) + 1);
    });
    this.load(opts.alg || '', opts.start);
  }
  Player.prototype.load = function (alg, start) {
    this.stop();
    this.alg = alg;
    this.moves = C.parse(alg);
    this.start = (start || C.solvedState()).slice();
    this.pos = 0;
    this.cube.setState(this.start);
    var html = '', i = 0;
    var self = this;
    // keep the original grouping characters for display
    String(alg).replace(/\[([rgb]):/g, '(').replace(/\]/g, ')').split(/(\s+|\(|\))/).forEach(function (tok) {
      if (!tok || /^\s+$/.test(tok)) return;
      if (tok === '(' || tok === ')') { html += '<span class="paren">' + tok + '</span>'; return; }
      var parsed = C.parse(tok);
      parsed.forEach(function (m) { html += '<button type="button" class="pm" data-i="' + i + '">' + C.moveToString(m) + '</button>'; i++; });
    });
    this.list.innerHTML = html || '<span class="muted">No moves</span>';
    this.highlight();
  };
  Player.prototype.highlight = function () {
    var p = this.pos;
    this.list.querySelectorAll('.pm').forEach(function (b) { b.classList.toggle('done', Number(b.dataset.i) < p); b.classList.toggle('current', Number(b.dataset.i) === p - 1); });
    var pb = this.ctrl.querySelector('.play');
    if (pb) { pb.textContent = this.playing ? '⏸' : '▶'; pb.setAttribute('aria-label', this.playing ? 'Pause' : 'Play'); }
  };
  Player.prototype.dur = function () { return Math.round(380 / this.speed); };
  Player.prototype.step = function (dir) {
    var self = this;
    if (this.busy) return Promise.resolve();
    if (dir > 0 && this.pos >= this.moves.length) return Promise.resolve(false);
    if (dir < 0 && this.pos <= 0) return Promise.resolve(false);
    this.busy = true;
    var m = dir > 0 ? this.moves[this.pos] : C.invert([this.moves[this.pos - 1]])[0];
    return this.cube.animate(m, this.dur()).then(function () { self.pos += dir; self.busy = false; self.highlight(); return true; });
  };
  Player.prototype.jump = function (n) {
    if (this.busy) return;
    this.pos = Math.max(0, Math.min(n, this.moves.length));
    this.cube.setState(C.apply(this.start, this.moves.slice(0, this.pos)));
    this.highlight();
  };
  Player.prototype.togglePlay = function () { if (this.playing) this.stop(); else this.play(); };
  Player.prototype.play = function () {
    var self = this;
    if (this.pos >= this.moves.length) this.jump(0);
    this.playing = true; this.highlight();
    (function loop() {
      if (!self.playing) return;
      self.step(1).then(function (moved) {
        if (!moved || self.pos >= self.moves.length) { self.playing = false; self.highlight(); return; }
        setTimeout(loop, 40);
      });
    })();
  };
  Player.prototype.stop = function () { this.playing = false; this.highlight(); };

  root.Cube3D = Cube3D; root.CubePlayer = Player;
})(this);
