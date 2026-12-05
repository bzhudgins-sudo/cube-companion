/* Background worker: Kociemba two-phase solver + random-state scrambles (cubejs, MIT). */
importScripts('../vendor/cubejs/cube.js', '../vendor/cubejs/solve.js');
var ready = false;
function init() { if (!ready) { var t = Date.now(); Cube.initSolver(); ready = true; postMessage({ type: 'ready', ms: Date.now() - t }); } }
onmessage = function (e) {
  var d = e.data || {};
  try {
    init();
    if (d.type === 'scramble') {
      var out = [];
      for (var i = 0; i < (d.count || 1); i++) out.push(Cube.scramble());
      postMessage({ type: 'scramble', id: d.id, scrambles: out });
    } else if (d.type === 'solve') {
      var t0 = Date.now();
      var cube = Cube.fromString(d.facelets);
      var sol = cube.isSolved() ? '' : cube.solve(d.maxDepth || 22);
      postMessage({ type: 'solve', id: d.id, solution: sol, ms: Date.now() - t0 });
    } else if (d.type === 'init') {
      postMessage({ type: 'ready' });
    }
  } catch (err) {
    postMessage({ type: 'error', id: d.id, message: String(err && err.message || err) });
  }
};
