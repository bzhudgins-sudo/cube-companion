/* Background worker: random-state scrambles for 2x2 and Pyraminx (builds the distance tables once). */
importScripts('puzzles/geo.js', 'puzzles/defs.js', 'puzzles/sq1.js', 'puzzles/scramble.js');
onmessage = function (e) {
  var d = e.data || {};
  try {
    if (d.type === 'scramble') {
      var out = [];
      for (var i = 0; i < (d.count || 1); i++) out.push(self.PuzzleScramble.generate(d.puzzle));
      postMessage({ type: 'scramble', puzzle: d.puzzle, scrambles: out });
    }
  } catch (err) { postMessage({ type: 'error', puzzle: d.puzzle, message: String(err && err.message || err) }); }
};
