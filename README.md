# Cube Companion

An ad-free, offline Rubik's Cube learning app: beginner's guide, CFOP speedcubing intro, full F2L/OLL/PLL algorithm sheets, interactive notation, a speedcubing timer, and a cube solver. Inspired by SolveTheCube.com. Guide text and diagrams are original; solver uses cube.js (MIT).

## Run locally
    python3 -m http.server 8765
Then open http://127.0.0.1:8765/

## Rebuild pages after editing src/
    python3 tools/build.py

## Tests
    NODE_PATH=/path/to/node_modules node tests/run-tests.js   # needs puppeteer-core + Chrome
