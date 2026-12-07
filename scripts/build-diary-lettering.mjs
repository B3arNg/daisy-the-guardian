// Original proportional pixel lettering for the room's paper. The shipped OTF is
// the build input; regenerating it only needs a local copy of opentype.js 2.x.
// node scripts/build-diary-lettering.mjs path/to/opentype.mjs
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const { Font, Glyph, Path } = await import(process.argv[2]
  ? pathToFileURL(path.resolve(process.argv[2])).href : 'opentype.js');

// Rows start at the top of each letter. Baseline, bowls and terminals are shared
// across the alphabet; the short i, l, t and wide m, w keep their own bearings.
const alphabet = {
  a: '.###. ....# .#### #...# #..## .##.#',
  b: '##... .#... .###. .#..# .#..# .#..# .#..# ####.',
  c: '.###. #...# #.... #.... #...# .###.',
  d: '...## ....# .#### #...# #...# #...# #..## .##.#',
  e: '.###. #...# ##### #.... #...# .###.',
  f: '..## .#.. .#.. #### .#.. .#.. .#.. ###.',
  g: '.#### #...# #...# .#### ....# #...# .###.',
  h: '##... .#... .###. .#..# .#..# .#..# .#..# ##..#',
  i: '.#. ... ##. .#. .#. .#. .#. ###',
  j: '..# ... .## ..# ..# ..# ..# ..# #.# .#.',
  k: '##... .#... .#..# .#.#. .##.. .#.#. .#.#. ##..#',
  l: '##. .#. .#. .#. .#. .#. .#. ###',
  m: '##.##.. #.#..#. #.#..#. #.#..#. #.#..#. #.#..##',
  n: '####. #...# #...# #...# #...# #...#',
  o: '.###. #...# #...# #...# #...# .###.',
  p: '####. #...# #...# #...# #...# ####. #.... ##...',
  q: '.#### #...# #...# #...# #...# .#### ....# ...##',
  r: '##.# #.#. #... #... #... ##..',
  s: '.### #... .##. ...# ...# ###.',
  t: '.#.. .#.. #### .#.. .#.. .#.. .#.# ..#.',
  u: '#...# #...# #...# #...# #..## .##.#',
  v: '#...# #...# #...# .#.#. .#.#. ..#..',
  w: '#.....# #..#..# #..#..# #.#.#.# .#.#.#. .#...#.',
  x: '#...# .#.#. ..#.. ..#.. .#.#. #...#',
  y: '#...# #...# #...# #...# #..## .##.# ....# .###.',
  z: '#### ...# ..#. .#.. #... ####',
  A: '..##.. ..##.. .#..#. .#..#. .####. #....# #....# ##..##',
  B: '#####. .#...# .#...# .####. .#...# .#...# .#...# #####.',
  C: '..#### .#...# #..... #..... #..... #..... .#...# ..###.',
  D: '####.. .#..#. .#...# .#...# .#...# .#...# .#..#. ####..',
  E: '###### .#...# .#.... .####. .#.... .#.... .#...# ######',
  F: '###### .#...# .#.... .####. .#.... .#.... .#.... ###...',
  G: '..###. .#...# #..... #..... #..### #....# .#...# ..####',
  H: '##..## .#..#. .#..#. .####. .#..#. .#..#. .#..#. ##..##',
  I: '### .#. .#. .#. .#. .#. .#. ###',
  J: '...### ....#. ....#. ....#. ....#. ....#. #...#. .###..',
  K: '##..## .#..#. .#.#.. .##... .###.. .#..#. .#..#. ##..##',
  L: '###... .#.... .#.... .#.... .#.... .#.... .#...# ######',
  M: '##...## ##...## #.#.#.# #.#.#.# #..#..# #.....# #.....# ##...##',
  N: '##..## ##...# #.#..# #.#..# #..#.# #..#.# #...## ##...#',
  O: '..##.. .#..#. #....# #....# #....# #....# .#..#. ..##..',
  P: '#####. .#...# .#...# .#...# .####. .#.... .#.... ###...',
  Q: '..##.. .#..#. #....# #....# #....# #..#.# .#..#. ..##.#',
  R: '#####. .#...# .#...# .####. .#.#.. .#..#. .#..#. ##..##',
  S: '.#### #...# #.... .##.. ...#. ....# #...# ####.',
  T: '####### #..#..# ...#... ...#... ...#... ...#... ...#... ..###..',
  U: '##..## #....# #....# #....# #....# #....# .#..#. ..##..',
  V: '##...## #.....# .#...#. .#...#. ..#.#.. ..#.#.. ...#... ...#...',
  W: '##...## #.....# #.....# #..#..# #..#..# #.#.#.# .#...#. .#...#.',
  X: '##..## .#..#. ..##.. ..##.. ..##.. .#..#. .#..#. ##..##',
  Y: '##...## .#...#. ..#.#.. ...#... ...#... ...#... ...#... ..###..',
  Z: '###### #...#. ...#.. ..#... ..#... .#.... #....# ######',
  0: '.###. #...# #..## #.#.# ##..# #...# #...# .###.',
  1: '..#. .##. ..#. ..#. ..#. ..#. ..#. .###',
  2: '.###. #...# ....# ...#. ..#.. .#... #...# #####',
  3: '####. ....# ....# ..##. ....# ....# #...# .###.',
  4: '...#. ..##. .#.#. #..#. ##### ...#. ...#. ..###',
  5: '##### #.... #.... ####. ....# ....# #...# .###.',
  6: '..##. .#... #.... ####. #...# #...# #...# .###.',
  7: '##### #...# ...#. ...#. ..#.. ..#.. .#... .#...',
  8: '.###. #...# #...# .###. #...# #...# #...# .###.',
  9: '.###. #...# #...# .#### ....# ....# ...#. .##..',
  '.': '#', ',': '.# .# #.', ':': '# . . #', ';': '.# .. .. .# .# #.',
  '!': '# # # # # . . #', '?': '.###. #...# ....# ...#. ..#.. ..... ..... ..#..',
  '-': '###', '–': '#####', '—': '########', '_': '#####', '/': '....# ....# ...#. ...#. ..#.. ..#.. .#... #....',
  '(': '..# .#. #.. #.. #.. #.. .#. ..#', ')': '#.. .#. ..# ..# ..# ..# .#. #..',
  '“': '.#..# #..#. ##.##', '”': '##.## .#..# #..#.', '"': '#.# #.#',
  "'": '# #', '’': '.# .# #.', '‘': '.# #. ##', '…': '#.#.#', '·': '#',
  '&': '..##.. .#..#. .#..#. ..##.. .##..# #..##. #..##. .##..#',
  '+': '..#.. ..#.. ##### ..#.. ..#..', '=': '#### .... ####',
  '%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
};
const descenders = { g: 1, j: 2, p: 2, q: 2, y: 2, ',': 2, ';': 2, '_': 1 };
const lifted = { '-': 3, '–': 3, '—': 3, '·': 3, '“': 5, '”': 5, '‘': 5, '’': 5, '"': 6, "'": 6, '+': 1, '=': 2 };
const step = 64;
const pixelsPerEm = 14;
function shape(letter, marks) {
  const rows = alphabet[letter].split(' ');
  const width = Math.max(...rows.map(row => row.length));
  const top = rows.length - 1 - (descenders[letter] ?? 0) + (lifted[letter] ?? 0);
  const cells = new Map();
  const pixel = (x, y) => cells.set(x + ',' + y, { x, y });
  rows.forEach((row, index) => [...row].forEach((p, x) => {
    if (p === '#' && !(letter === 'i' && index === 0 && /[\u0300\u0301\u0303\u0309]/u.test(marks))) pixel(x, top - index);
  }));
  const center = Math.floor((width - 1) / 2);
  const cap = letter === letter.toUpperCase();
  const crown = cap ? 7 : 5;
  let above = crown + 2;
  const hat = marks.includes('\u0302'), cup = marks.includes('\u0306');
  if (hat) { pixel(center-1, above); pixel(center, above+1); pixel(center+1, above); }
  if (cup) { pixel(center-2, above+1); pixel(center-1, above); pixel(center, above); pixel(center+1, above); pixel(center+2, above+1); }
  if (hat || cup) above += 2;
  if (marks.includes('\u031b')) { pixel(width-1, crown); pixel(width, crown+1); pixel(width, crown+2); }
  if (marks.includes('\u0301')) {
    const x = center + (hat || cup ? 1 : 0); pixel(x, above); pixel(x+1, above+1);
  }
  if (marks.includes('\u0300')) {
    const x = center - (hat || cup ? 1 : 0); pixel(x, above); pixel(x-1, above+1);
  }
  if (marks.includes('\u0309')) {
    pixel(center, above+2); pixel(center+1, above+2); pixel(center+1, above+1); pixel(center, above);
  }
  if (marks.includes('\u0303')) {
    pixel(center-1, above); pixel(center, above+1); pixel(center+1, above); pixel(center+2, above+1);
  }
  if (marks.includes('\u0323')) pixel(center, -2);
  if (marks.includes('bar')) {
    const y = cap ? 4 : 6;
    for (let x=cap ? 0 : width-3; x<=(cap ? 3 : width); x++) pixel(x,y);
  }
  // Trace the contour, including the counters. Touching squares drawn separately
  // leave hairlines at fractional CSS scales in long strokes and accents.
  const edges = new Map();
  function edge(x, y, endX, endY) {
    const from = `${x},${y}`;
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from).push([endX, endY]);
  }
  for (const { x, y } of cells.values()) {
    if (!cells.has(`${x-1},${y}`)) edge(x, y, x, y+1);
    if (!cells.has(`${x},${y+1}`)) edge(x, y+1, x+1, y+1);
    if (!cells.has(`${x+1},${y}`)) edge(x+1, y+1, x+1, y);
    if (!cells.has(`${x},${y-1}`)) edge(x+1, y, x, y);
  }
  const outline = new Path();
  while (edges.size) {
    const first = edges.keys().next().value;
    const [startX, startY] = first.split(',').map(Number);
    outline.moveTo(startX*step, startY*step);
    let from = first;
    do {
      const exits = edges.get(from);
      const [nextX, nextY] = exits.pop();
      if (!exits.length) edges.delete(from);
      outline.lineTo(nextX*step, nextY*step);
      from = `${nextX},${nextY}`;
    } while (from !== first);
    outline.close();
  }
  const right = Math.max(width, ...[...cells.values()].map(cell => cell.x + 1));
  return { path: outline, advanceWidth: (right + 1)*step };
}

const glyphs = [new Glyph({ name: '.notdef', ...shape('?', '') })];
function add(char, glyph) {
  const unicode = char.codePointAt(0);
  glyphs.push(new Glyph({ name: 'uni' + unicode.toString(16).padStart(4, '0'), unicode, ...glyph }));
}
for (const char of [' ', '\u00a0']) add(char, { advanceWidth: 3*step, path: new Path() });
for (const letter of Object.keys(alphabet)) add(letter, shape(letter, ''));
for (const base of 'aăâeêioôơuưyAĂÂEÊIOÔƠUƯY') {
  for (const tone of ['', '\u0301', '\u0300', '\u0309', '\u0303', '\u0323']) {
    const char = (base + tone).normalize('NFC');
    if (Object.hasOwn(alphabet, char)) continue;
    const [letter, ...marks] = char.normalize('NFD');
    add(char, shape(letter, marks.join('')));
  }
}
add('Đ', shape('D', 'bar')); add('đ', shape('d', 'bar'));
const font = new Font({ familyName: 'Daisy Ink', styleName: 'Regular', unitsPerEm: pixelsPerEm*step,
  ascender: 14*step, descender: -3*step, glyphs, description: 'Original lettering for the paper in Daisy’s room.' });
writeFileSync(new URL('../public/game/diary-ink.otf', import.meta.url), Buffer.from(font.toArrayBuffer()));
