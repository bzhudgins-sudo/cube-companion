# Cube Companion

An ad-free, offline Rubik's Cube learning app: beginner's guide, CFOP speedcubing intro, full F2L/OLL/PLL algorithm sheets, interactive notation, a speedcubing timer, and a cube solver. Inspired by SolveTheCube.com. Guide text and diagrams are original; solver uses cube.js (MIT).

## Run locally
    python3 -m http.server 8765
Then open http://127.0.0.1:8765/

## Rebuild pages after editing src/
    python3 tools/build.py

## Tests
    NODE_PATH=/path/to/node_modules node tests/run-tests.js   # needs puppeteer-core + Chrome

## Extra puzzles (added Dec 2026)
- `puzzles.html` (My Puzzles) plus guides: `2x2.html` (Ortega), `4x4.html` and `5x5.html` (reduction and parity), `pyraminx.html` (layer by layer, intro to L4E), `square-1.html` (cube shape via star, then colours, corners, edges, parity, middle), `megaminx.html` (star to 4-look last layer).
- Spoiler gates: `js/gates.js`. Guide steps stay hidden behind progressive "Reveal" hints, and what you've revealed is saved in localStorage (`cc-revealed`). The global setting `cc-spoilers` = hide/show is on My Puzzles and About. The 3x3 guides have an optional "try first" gate (`cc-gate-<page>`), off by default.
- Puzzle models: `js/puzzles/geo.js` (geometric engine), `defs.js` (NxN, Pyraminx, Megaminx), `sq1.js` (Square-1), `scramble.js`. Diagrams use `js/puzzle-ui.js` (`.pz` widgets). Every algorithm solves the case it draws.
- Timer: puzzle selector with separate sessions per puzzle (storage v2; old 3x3 times migrate automatically). 2x2 and Pyraminx get random-state scrambles from `js/puzzle-worker.js`. 4x4, 5x5, Megaminx and Square-1 use random-move scrambles in WCA notation.
- Algorithm checks: `tools/geo-analyze.js`, `tools/minx-layers.js`, `tools/sq1-analyze.js` (all used by the tests).
