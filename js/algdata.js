/* Algorithm data. Trigger markup: [r:...] red (R U R' U'), [b:...] blue (R' F R F'), [g:...] green (R U R' U).
   (...) is a plain group. Diagrams are generated from the algorithm itself. */
(function (root) {
  var F2L_GROUPS = [
    ['basic', 'Basic inserts', ["R U R'", "F' U' F", "U R U' R'", "U' F' U F"]],
    ['top', 'Corner and edge both in the top layer', [
      "(U' R U') (R' U R) U R'", "(U F' U) (F U' F') U' F", "(U' R U) (R' U R) U R'", "(U F' U') (F U' F') U' F",
      "d (R' U2 R) d' (R U R')", "U' (R U2 R') d (R' U' R)", "(R U' R' U) d (R' U' R)", "(F' U F U') d' (F U F')",
      "(U F' U2 F) (U F' U2 F)", "(U' R U2 R') (U' R U2 R')", "(U F' U' F) (U F' U2 F)", "(U' R U R') (U' R U2 R')"]],
    ['up', 'White sticker facing up, edge in the top layer', [
      "(R U2 R' U') (R U R')", "(F' U2 F U) (F' U' F)", "(U R U2 R') (U R U' R')", "(U' F' U2 F) (U' F' U F)",
      "U2 [g:R U R' U] (R U' R')", "U2 (F' U' F U') (F' U F)", "[r:R U R' U'] U' [r:R U R' U'] (R U R')", "y' (R' U' R U) U (R' U' R U) (R' U' R)"]],
    ['topmid', 'Corner in the top layer, edge in its slot', [
      "(U F' U F) (U F' U2 F)", "(U' R U' R') (U' R U2 R')", "(U F' U' F) (d' F U F')", "(U' R U R') (d R' U' R)",
      "(R U' R') (d R' U R)", "[r:R U R' U'] [r:R U R' U'] (R U R')"]],
    ['bottomtop', 'Corner in its slot, edge in the top layer', [
      "(U R U' R') (U' F' U F)", "(U' F' U F) (U R U' R')", "(F' U F) (U' F' U F)", "(R U' R') (U R U' R')",
      "(R U R') (U' R U R')", "(F' U' F) (U F' U' F)"]],
    ['bottommid', 'Corner and edge both in the slot', [
      "(R U' R' U) R U2 R' (U R U' R')", "(R U' R' U') [r:R U R' U'] (R U2 R')", "[r:R U R' U'] (R U' R') U d (R' U' R)",
      "(R U' R') d (R' U' R U') (R' U' R)", "(R U' R' d R' U2 R) (U R' U2 R)"]]
  ];
  var OLL = {
    27: "(R' U2 R) U (R' U R)", 26: "(R U2 R') U' (R U' R')", 25: "F' [r:r U R' U'] (r' F R)", 24: "[r:r U R' U'] [b:r' F R F']",
    22: "R U2 (R2' U' R2 U') (R2' U2 R)", 21: "(R U R') U (R U' R') U (R U2 R')", 23: "R2 D (R' U2 R) D' (R' U2 R')",
    1: "(R U2 R') [b:R' F R F'] U2 [b:R' F R F']", 2: "F [r:R U R' U'] F' f [r:R U R' U'] f'", 4: "f [r:R U R' U'] f' U F [r:R U R' U'] F'",
    3: "f [r:R U R' U'] f' U' F [r:R U R' U'] F'", 19: "M U [r:R U R' U'] M' [b:R' F R F']", 18: "F [g:R U R' U] y' R' U2 [b:R' F R F']",
    17: "[g:R U R' U] [b:R' F R F'] U2 [b:R' F R F']", 20: "M U [r:R U R' U'] M2 (U R U' r')",
    57: "[r:R U R' U'] M' (U R U' r')", 28: "M' U' M U2' M' U' M",
    55: "R U2 R2 (U' R U' R') U2 (F R F')", 52: "[g:R U R' U] R d' R U' R' F'", 51: "f [r:R U R' U'] [r:R U R' U'] f'",
    56: "F [r:R U R' U'] R F' [r:r U R' U'] r'", 45: "F [r:R U R' U'] F'", 33: "[r:R U R' U'] [b:R' F R F']",
    40: "R' F [r:R U R' U'] F' U R", 39: "L F' [r:L' U' L U] F U' L'", 14: "(R' F R) U (R' F' R) y' (R U' R')",
    13: "F (U R U' R2) F' (R U R U' R')", 16: "r U r' [r:R U R' U'] r U' r'", 15: "l' U' l [r:L' U' L U] l' U l",
    46: "R' U' [b:R' F R F'] U R", 34: "[r:R U R' U'] x D' R' U R U' D x'", 38: "[g:R U R' U] (R U' R' U') [b:R' F R F']",
    36: "[g:L' U' L U'] (L' U L U) [b:L F' L' F]", 44: "f [r:R U R' U'] f'", 43: "f' [r:L' U' L U] f",
    31: "R' U' F U R U' R' F' R", 32: "F U R U' F' r U R' U' r'", 35: "(R U2 R') [b:R' F R F'] (R U2 R')",
    37: "F R' F' R U R U' R'", 5: "r' U2 [g:R U R' U] r", 6: "r U2 R' U' R U' r'", 48: "F [r:R U R' U'] [r:R U R' U'] F'",
    47: "F' [r:L' U' L U] [r:L' U' L U] F", 50: "R' F R2 B' R2' F' R2 B R'", 49: "(R' F R' F') R2 U2 y [b:R' F R F']",
    53: "[g:l' U' L U'] (L' U L U') L' U2 l", 54: "[g:r U R' U] (R U' R' U) R U2' r'", 11: "F' [r:L' U' L U] F y F [r:R U R' U'] F'",
    12: "F [r:R U R' U'] F' U F [r:R U R' U'] F'", 7: "[g:r U R' U] R U2 r'", 8: "r' U' R U' R' U2 r",
    10: "[g:R U R' U] [b:R' F R F'] R U2 R'", 9: "[r:R U R' U'] R' F R2 U R' U' F'", 29: "[r:R U R' U'] R U' R' F' U' (F R U R')",
    42: "[b:R' F R F'] [b:R' F R F'] [r:R U R' U'] (R U R')", 41: "[g:R U R' U] R U2 R' F [r:R U R' U'] F'", 30: "[b:L F' L' F] L' U2 L d (R U R')"
  };
  var OLL_SHAPES = [
    ['cross', 'Crosses', [27, 26, 25, 24, 22, 21, 23]], ['dot', 'Dots', [1, 2, 4, 3, 19, 18, 17, 20]], ['corners', 'All corners', [57, 28]],
    ['line', 'Lines', [55, 52, 51, 56]], ['t', 'Ts', [45, 33]], ['z', 'Zs', [40, 39]], ['L', 'Big Ls', [14, 13, 16, 15]],
    ['c', 'Cs', [46, 34]], ['w', 'Ws', [38, 36]], ['p', 'Ps', [44, 43, 31, 32]], ['square', 'Squares', [35, 37, 5, 6]],
    ['l', 'Little Ls', [48, 47, 50, 49, 53, 54]], ['others', 'Other shapes', [11, 12, 7, 8, 10, 9, 29, 42, 41, 30]]
  ];
  var OLL_TRIGGERS = [
    ['red', "1. R U R' U'", [45, 48, 44, 51, 43, 47, 11, 12, 4, 3, 2, 16, 15, 40, 39, 57, 20, 56, 34, 9, 29, 25]],
    ['blue', "2. R' F R F'", [24, 33, 46, 1, 35, 19, 49, 30, 42]],
    ['green', "3. R U R' U", [38, 36, 52, 53, 17, 5, 18, 54, 7, 10, 41]],
    ['others', 'Other algorithms', [22, 21, 23, 27, 26, 31, 32, 37, 50, 14, 8, 55, 6, 28, 13]]
  ];
  var PLL_GROUPS = [
    ['edges', 'Edges only', [['H', "(M2 U M2) U2 (M2 U M2)"], ['Z', "R' U' R2 U [r:R U R' U'] R U R U' R U' R' U2"],
      ['Ua', "R2 U' (R' U' R) U R U (R U' R)"], ['Ub', "(R' U R' U') R' U' (R' U R) U R2"]]],
    ['corners', 'Corners only', [['Aa', "x z' R2 U2 (R' D' R) U2 (R' D R') z x'"], ['Ab', "x R2 D2 (R U R') D2 (R U' R) x'"],
      ['E', "R2 U R' U' y [r:R U R' U'] [r:R U R' U'] (R U R') y' (R U' R2')"]]],
    ['both', 'Edges and corners', [['T', "[r:R U R' U'] R' F R2 U' R' U' R U R' F'"], ['Y', "(F R U' R') U' (R U R' F') [r:R U R' U'] [b:R' F R F']"],
      ['F', "U' (R' U R U') R2 (F' U' F U) x [r:R U R' U'] R2 x'"], ['V', "(R' U R' U') y (R' D R' D') R2 y' (R' B' R B R)"],
      ['Ja', "L' U' L F [r:L' U' L U] L F' L2 U L U"], ['Jb', "R U R' F' [r:R U R' U'] R' F R2 U' R' U'"],
      ['Ra', "(L U2 L') U2 L F' [r:L' U' L U] L F L2 U"], ['Rb', "(R' U2 R) U2 R' F [r:R U R' U'] R' F' R2 U'"],
      ['Na', "[g:R U R' U] (R U R' F') [r:R U R' U'] R' F R2 U' R' U2 (R U' R')"], ['Nb', "(R' U R U') R' (F' U' F) (R U R' F) R' F' (R U' R)"],
      ['Ga', "y R2' u (R' U R' U') (R u' R2) y' (R' U R)"], ['Gb', "(R' U' R) y R2 u (R' U R U') (R u' R2)"],
      ['Gc', "y R2' u' R U' [g:R U R' u] R2 y (R U' R')"], ['Gd', "y2 (R U R') y' (R2 u' R) U' (R' U R') u R2"]]]
  ];
  var api = { F2L_GROUPS: F2L_GROUPS, OLL: OLL, OLL_SHAPES: OLL_SHAPES, OLL_TRIGGERS: OLL_TRIGGERS, PLL_GROUPS: PLL_GROUPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AlgData = api;
})(this);
