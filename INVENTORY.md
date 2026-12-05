# SolveTheCube.com inventory (crawled Dec 5, 2026)

Source: sitemap.xml lists 7 pages. `/solver` is a 404, so the original site has **no solver**.
Raw crawl is saved in `crawl/` for reference only. It is not deployed.

Legend: [ ] todo, [x] built (in our own words and with our own diagrams)

## Global site chrome
- [x] Header with slide-out menu (Beginner's Guide, Speedcubing, Algorithms, Notation, Timer, FAQ, Contact)
- [x] Light/dark theme toggle (remembers the choice and follows the system setting)
- [x] Sticky in-page section navbar (Step 1-7, etc.) that highlights the current section
- [x] Back-to-top button
- [x] Move popups: hover or tap any move in an algorithm to see the cube state after that move
- [x] Footer sitemap
- [-] Google ads and trackers (removed on purpose)
- [-] Disqus comments (third-party tracker, removed)
- [-] PayPal donate button (it belongs to the original author; we credit them on the About page instead)

## 1. Beginner's Guide (/)
- [x] Intro
- [x] Step 1: White cross (3 edge-insert cases, plus a fix for swapped cross edges)
- [x] Step 2: White corners (3 orientation cases, a corner stuck in the top layer, a misoriented corner in place)
- [x] Step 3: Second layer (turn the cube over, left and right insert, stuck-edge case, flipped-edge case)
- [x] Step 4: Yellow cross (L, line, dot, cross cases, unsolvable cases)
- [x] Step 5: Yellow edges (adjacent and opposite swaps)
- [x] Step 6: Position yellow corners (corner 3-cycle)
- [x] Step 7: Orient yellow corners (R' D' R D repeats, worked example)
- [x] Interactive 3D example solve with playback controls and an alg viewer
- [x] "Now what?" section

## 2. Speedcubing Guide (/speedcubing) - CFOP
- [x] Intro and what CFOP means
- [x] Step 1: Cross on the bottom (examples, efficient cross, inspection)
- [x] Step 2: F2L (pairing basics, empty slots, using unsolved slots)
- [x] Tips for better F2L: 5 algorithmic cases, avoiding rotations, two hands, lookahead
- [x] Step 3: OLL edges (EOLL, dot algorithm, Sledgehammer trigger)
- [x] Step 4: OLL corners (OCLL, 7 algorithms)
- [x] Step 5: PLL corners (headlights, 2 algorithms)
- [x] Step 6: PLL edges (Ua, Ub, H, Z)
- [x] Moving on to full CFOP

## 3. Algorithms (/algorithms)
- [x] F2L: 41 cases in 6 groups
- [x] OLL: 57 cases, sortable by Shape, Trigger, or Number, with jump-links for each group
- [x] Coloured trigger highlighting (R U R' U' red, R' F R F' blue, R U R' U green)
- [x] PLL: 21 cases (edges only, corners only, edges and corners)
- [x] Sticky table-of-contents box

## 4. Notation (/notation)
- [x] Face turns U D L R F B, with ' and 2
- [x] Checkerboard example
- [x] Interactive 3D cube with move buttons (18 face moves) and Reset
- [x] Advanced: x y z rotations, M E S slices (with buttons)
- [x] Wide moves u d l r f b (with buttons)

## 5. Timer (/timer)
- [x] Tap or press Space to start and stop
- [x] Inspection time 0 / 3 / 5 / 10 / 15 s, with countdown
- [x] Sound toggle (inspection beeps)
- [x] Scramble shown (WCA orientation: white on top, green in front)
- [x] Times list with delete and Clear times
- [x] Stats: average, best, worst, trimmed average
- [x] Fullscreen button
- [x] Saved in localStorage

## 6. FAQ (/faq)
- [x] Algorithm doesn't work
- [x] Unsolvable cube: how to check and fix
- [x] Step 7 troubleshooting
- [x] Which cube to buy
- [x] YouTube channel? (replaced with "Does this app need the internet?")
- [x] PDFs? (replaced with a printing note)

## 7. Contact (/contact)
- [x] Turned into an About page with credit to the original site

## Extras (not on the original)
- [x] Kociemba two-phase solver with colour input (cubejs, MIT)
- [x] Random-state scrambles in the timer (via the solver)
- [x] ao5 / ao12 / ao50 / ao100 and best ao5 / ao12, +2 / DNF, multiple sessions, CSV export
- [x] "Learned" checkmarks on algorithm cases
- [x] Tap any diagram to watch that algorithm in 3D
- [x] Installable offline PWA

## Dec 2026 additions: extra puzzles
| Item | Status |
|---|---|
| My Puzzles page (7 puzzles, previews, guide and timer links, spoiler setting) | done |
| 2x2 guide: notation, first face, 7 OLL, 5 PBL (Ortega) | done, algs simulated |
| 4x4 guide: notation, centres, edge pairing, 3x3 stage, OLL and PLL parity | done, algs simulated |
| 5x5 guide: notation, centres, edges, 3x3 stage, edge parity | done, algs simulated |
| Pyraminx guide: tips, centres, bottom edges, 3 last-layer algs, L4E intro | done (L4E is intro-level only, not the full case list) |
| Square-1 guide: notation, 5 star-to-cube algs, separation (4), corners (3), edges (3), parity (2), middle | done, algs simulated |
| Megaminx guide: star, corners, columns, side edges, upper pairs, EO, CO, CP, EP (4LLL) | done, algs computer-found or checked |
| Spoiler gates (progressive, remembered, global show-all, optional on 3x3 guides) | done |
| Timer puzzle selector, per-puzzle sessions, scrambles and previews | done |
| Random-state scrambles | 2x2 and Pyraminx (also 3x3). Square-1, 4x4, 5x5 and Megaminx are random-move |
