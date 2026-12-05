/* Shared client for cube-worker.js */
(function () {
  'use strict';
  var worker = null, nextId = 1, waiting = {}, readyCbs = [], isReady = false;
  function get() {
    if (worker) return worker;
    worker = new Worker('js/cube-worker.js');
    worker.onmessage = function (e) {
      var d = e.data;
      if (d.type === 'ready') { isReady = true; readyCbs.splice(0).forEach(function (f) { f(d); }); return; }
      var w = waiting[d.id]; if (!w) return; delete waiting[d.id];
      if (d.type === 'error') w.reject(new Error(d.message)); else w.resolve(d);
    };
    worker.onerror = function (e) { Object.keys(waiting).forEach(function (k) { waiting[k].reject(new Error(e.message || 'Worker error')); delete waiting[k]; }); };
    return worker;
  }
  function call(msg) {
    return new Promise(function (resolve, reject) { var id = nextId++; msg.id = id; waiting[id] = { resolve: resolve, reject: reject }; get().postMessage(msg); });
  }
  window.CubeWorker = {
    warm: function () { get().postMessage({ type: 'init' }); },
    onReady: function (f) { if (isReady) f({}); else readyCbs.push(f); },
    isReady: function () { return isReady; },
    scramble: function (n) { return call({ type: 'scramble', count: n || 1 }).then(function (d) { return d.scrambles; }); },
    solve: function (facelets) { return call({ type: 'solve', facelets: facelets }); }
  };
})();
