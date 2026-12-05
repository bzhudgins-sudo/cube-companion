#!/usr/bin/env python3
"""Wrap src/<page>.html bodies with the shared <head>. Run: python3 tools/build.py"""
import os, re, hashlib, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = {
  'index': ("Beginner's Guide", "Learn to solve the Rubik's Cube step by step."),
  'speedcubing': ('Speedcubing Guide (CFOP)', 'Learn the CFOP speedcubing method.'),
  'algorithms': ('Algorithms (F2L, OLL, PLL)', 'Every F2L, OLL and PLL case.'),
  'notation': ('Notation', 'How to read cube moves.'),
  'timer': ('Timer', 'Speedcubing timer with scrambles and stats.'),
  'solver': ('Solver', 'Enter your cube colours and get a solution.'),
  'faq': ('FAQ', 'Common cube questions.'),
  'about': ('About', 'About Cube Companion.'),
  'puzzles': ('My Puzzles', 'Guides and timers for 2x2, 3x3, 4x4, 5x5, Pyraminx, Square-1 and Megaminx.'),
  '2x2': ('2x2 Guide (Ortega)', 'Learn to solve the 2x2 with the Ortega method.'),
  '4x4': ('4x4 Guide', 'Solve the 4x4 by reduction, including parity.'),
  '5x5': ('5x5 Guide', 'Solve the 5x5 by reduction.'),
  'pyraminx': ('Pyraminx Guide', 'Solve the Pyraminx, then learn L4E.'),
  'square-1': ('Square-1 Guide', 'Solve the Square-1: cube shape, colours, parity.'),
  'megaminx': ('Megaminx Guide', 'Solve the Megaminx up to a 4-look last layer.'),
}
PUZ = ['js/puzzles/geo.js', 'js/puzzles/defs.js', 'js/puzzles/sq1.js', 'js/puzzle-ui.js']
GUIDES = ['index', 'speedcubing', 'puzzles', '2x2', '4x4', '5x5', 'pyraminx', 'square-1', 'megaminx', 'about']
SCRIPTS = {
  'common': ['js/cube-core.js', 'js/cube-svg.js', 'js/cube3d.js', 'js/app.js'],
  'algorithms': ['js/algdata.js', 'js/algorithms.js'],
  'speedcubing': ['js/algdata.js'],
  'notation': ['js/notation.js'],
  'timer': ['js/worker-client.js', 'js/puzzles/geo.js', 'js/puzzles/defs.js', 'js/puzzles/sq1.js', 'js/puzzles/scramble.js', 'js/puzzle-ui.js', 'js/timer.js'],
  'solver': ['js/worker-client.js', 'js/solver.js'],
}
HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title} · Cube Companion</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#2563eb">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Cube Companion">
<link rel="stylesheet" href="css/app.css?v={ver}">
<script>try{{var t=localStorage.getItem('cc-theme');if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
{scripts}
</head>
<body class="page-{name}">
{body}
</body>
</html>
"""
def main():
    h = hashlib.sha1()
    for f in sorted(glob.glob(os.path.join(ROOT, 'js', '*.js')) + glob.glob(os.path.join(ROOT, 'js', 'puzzles', '*.js')) + glob.glob(os.path.join(ROOT, 'css', '*.css'))):
        h.update(open(f, 'rb').read())
    ver = h.hexdigest()[:8]
    for name, (title, desc) in PAGES.items():
        body = open(os.path.join(ROOT, 'src', name + '.html')).read()
        js = SCRIPTS['common'][:2] + SCRIPTS.get(name, []) + SCRIPTS['common'][2:]
        if name in ('algorithms', 'speedcubing'):
            js = SCRIPTS['common'][:2] + ['js/algdata.js'] + SCRIPTS['common'][2:] + [s for s in SCRIPTS.get(name, []) if s != 'js/algdata.js']
        else:
            js = SCRIPTS['common'] + SCRIPTS.get(name, [])
        if name in GUIDES: js = js + ['js/gates.js']
        if name in ('puzzles', '2x2', '4x4', '5x5', 'pyraminx', 'square-1', 'megaminx'): js = js + PUZ
        scripts = '\n'.join('<script src="%s?v=%s" defer></script>' % (s, ver) for s in js)
        out = HEAD.format(title=title, desc=desc, ver=ver, scripts=scripts, name=name, body=body.strip())
        open(os.path.join(ROOT, name + '.html'), 'w').write(out)
    # service worker version stamp
    sw = os.path.join(ROOT, 'sw.js')
    if os.path.exists(sw):
        s = open(sw).read()
        s = re.sub(r"const VERSION = '[^']*';", "const VERSION = 'cc-%s';" % ver, s)
        s = re.sub(r"\?v=[0-9a-f]{8}", "?v=" + ver, s)
        open(sw, 'w').write(s)
    print('built', len(PAGES), 'pages, version', ver)
if __name__ == '__main__':
    main()
