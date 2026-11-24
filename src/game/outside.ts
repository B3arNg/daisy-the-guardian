// The front of Daisy's house, used behind the sign-in form. 320x180 logical pixels, shaded
// with the same ramps as the room (src/game/palette.ts). Static colours are daytime colours;
// dawn, dusk and night come from a multiply tint, with lit windows and lamps drawn after it.
import { aaEllipse, bevel, dither, dot, ellipse, floorShadow, hash, hline, line, rect, shade, shadedRing, speckle, sprite, vline, type Ctx } from './pixel';
import { CLAY, GOLD, GRASS, LEAF, PAPER, ROSE, STEEL, WOOD, mix } from './palette';
import type { DayPart } from './stats';

export const OUT_W = 320;
export const OUT_H = 180;
export const HOUSE_FOCUS_X = 106;
/** Extra sky rows above the scene so tall or wide screens can be covered without stretching. */
export const SKY_EXTRA = 120;

const SKY: Record<DayPart, string[]> = {
  day: ['#5aa9df', '#6db8e6', '#82c4ec', '#9bd1f1', '#b6def5', '#d2ebf8'],
  dawn: ['#6e64a8', '#9a86c8', '#c98fb6', '#e59ab0', '#f6b98e', '#fbd9a8'],
  dusk: ['#3d3470', '#5d4c8e', '#8a568e', '#b05f8e', '#e9806a', '#f5b06c'],
  night: ['#0d1030', '#13173d', '#191f4a', '#1f2756', '#262f63', '#2d3870'],
};

const WINDOW = { x: 82, y: 96, r: 15 };
const DOOR = { x: 114, y: 102, w: 24, h: 38 };
const LANTERN = { x: 145, y: 104 };
const HOUSE = { x0: 52, x1: 162, y0: 74, y1: 141 };

export function drawSkyExtension(ctx: Ctx, part: DayPart) {
  rect(ctx, 0, 0, OUT_W, SKY_EXTRA, SKY[part][0]);
  if (part === 'night') {
    for (let i = 0; i < 70; i++) {
      dot(ctx, Math.floor(hash(i, 51) * OUT_W), Math.floor(hash(i, 52) * SKY_EXTRA), hash(i, 53) > 0.8 ? '#ffffff' : '#8f9ad0');
    }
  }
}

export function drawOutsideStatic(ctx: Ctx, part: DayPart) {
  drawSky(ctx, part);
  drawHills(ctx);
  drawTree(ctx, 290, 76);
  drawGround(ctx);
  drawPath(ctx);
  drawHouse(ctx);
  drawBushes(ctx);
  drawFence(ctx);
  drawMailbox(ctx);
}

function drawSky(ctx: Ctx, part: DayPart) {
  const bands = SKY[part];
  const bh = 20;
  bands.forEach((c, i) => {
    rect(ctx, 0, i * bh, OUT_W, bh, c);
    if (i > 0) dither(ctx, 0, i * bh - 1, OUT_W, 2, bands[i - 1], i);
  });
  rect(ctx, 0, bands.length * bh, OUT_W, OUT_H, bands[bands.length - 1]);
  if (part === 'night') {
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(hash(i, 11) * OUT_W);
      const y = Math.floor(hash(i, 12) * 95);
      dot(ctx, x, y, hash(i, 13) > 0.8 ? '#ffffff' : '#8f9ad0');
    }
    aaEllipse(ctx, 30, 22, 10, 10, '#f6f1d2', '#a6a9c8');
    aaEllipse(ctx, 34, 20, 8, 8, bands[1]);
    dot(ctx, 25, 24, '#d6cfae');
    dot(ctx, 27, 28, '#d6cfae');
  } else {
    const sx = part === 'day' ? 34 : 24;
    const sy = part === 'day' ? 26 : 92;
    for (let a = 0; a < 12; a++) {
      const an = (a / 12) * Math.PI * 2;
      dot(ctx, Math.round(sx + Math.cos(an) * 16), Math.round(sy + Math.sin(an) * 16), part === 'day' ? '#fff6c4' : '#ffd9a0');
    }
    aaEllipse(ctx, sx, sy, 12, 12, part === 'day' ? '#ffe46e' : '#ffbe6a', part === 'day' ? '#ffd45e' : '#ffa860');
    aaEllipse(ctx, sx - 1, sy - 1, 10, 10, part === 'day' ? '#fff1a0' : '#ffd08a');
    aaEllipse(ctx, sx - 4, sy - 4, 3, 3, '#ffffff');
    // clouds
    for (const [cx, cy, s] of [[210, 34, 1], [120, 18, 0.8], [292, 22, 0.7]] as const) drawCloud(ctx, cx, cy, s, part);
  }
}

function drawCloud(ctx: Ctx, cx: number, cy: number, s: number, part: DayPart) {
  const light = part === 'day' ? '#ffffff' : '#fde6cf';
  const mid = part === 'day' ? '#e6f2fb' : '#f3cdb9';
  const dark = part === 'day' ? '#bcd6ec' : '#d99f96';
  aaEllipse(ctx, cx, cy + 2, Math.round(16 * s), Math.round(4 * s), dark);
  aaEllipse(ctx, cx - 4, cy, Math.round(12 * s), Math.round(5 * s), mid);
  aaEllipse(ctx, cx + 6, cy - 2, Math.round(8 * s), Math.round(5 * s), mid);
  aaEllipse(ctx, cx - 6, cy - 1, Math.round(8 * s), Math.round(4 * s), light);
  aaEllipse(ctx, cx + 4, cy - 4, Math.round(5 * s), Math.round(3 * s), light);
}

function drawHills(ctx: Ctx) {
  for (let x = 0; x < OUT_W; x++) {
    const h1 = Math.round(28 + Math.sin(x / 31) * 8 + Math.sin(x / 13) * 3);
    vline(ctx, x, 126 - h1, h1, '#86b97a');
    dot(ctx, x, 126 - h1, '#a6cf8e');
    const h2 = Math.round(14 + Math.sin(x / 23 + 1) * 5);
    vline(ctx, x, 130 - h2, h2, GRASS[4]);
    dot(ctx, x, 130 - h2, GRASS[5]);
  }
  speckle(ctx, 0, 100, OUT_W, 26, ['#78ad6d'], 0.03, 61, 2);
  // small round trees on the far hill
  for (let i = 0; i < 9; i++) {
    const tx = 8 + Math.floor(hash(i, 71) * 300);
    const ty = Math.round(126 - (28 + Math.sin(tx / 31) * 8 + Math.sin(tx / 13) * 3)) + 2;
    aaEllipse(ctx, tx, ty, 3, 3, '#5e9658');
    dot(ctx, tx - 1, ty - 2, '#93c27f');
    dot(ctx, tx + 1, ty + 2, '#467a47');
  }
}

function drawTree(ctx: Ctx, x: number, y: number) {
  floorShadow(ctx, x, y + 58, 20, 3, 0.25);
  // trunk with bark
  rect(ctx, x - 4, y + 10, 8, 49, WOOD[2]);
  vline(ctx, x - 4, y + 10, 49, WOOD[1]);
  vline(ctx, x - 3, y + 10, 49, WOOD[3]);
  vline(ctx, x + 3, y + 10, 49, WOOD[1]);
  speckle(ctx, x - 2, y + 14, 5, 42, [WOOD[1], WOOD[3]], 0.15, 81, 1);
  line(ctx, x, y + 26, x - 9, y + 16, WOOD[2]);
  line(ctx, x + 1, y + 22, x + 10, y + 12, WOOD[2]);
  // canopy: clusters lit from the upper left
  const blobs: [number, number, number][] = [
    [x - 14, y + 6, 12], [x + 12, y + 4, 13], [x, y - 6, 15], [x - 6, y + 12, 10], [x + 8, y + 14, 10], [x - 18, y - 6, 9], [x + 18, y - 8, 9],
  ];
  for (const [bx, by, r] of blobs) aaEllipse(ctx, bx + 1, by + 2, r, r - 1, LEAF[1]);
  for (const [bx, by, r] of blobs) aaEllipse(ctx, bx, by, r, r - 1, LEAF[3]);
  for (const [bx, by, r] of blobs) aaEllipse(ctx, bx - 2, by - 2, r - 4, r - 5, LEAF[4]);
  for (const [bx, by, r] of blobs) aaEllipse(ctx, bx - 4, by - 4, Math.max(1, r - 9), Math.max(1, r - 10), LEAF[5]);
  // leaf texture inside each cluster only
  blobs.forEach(([bx, by, r], k) => {
    for (let i = 0; i < r * 3; i++) {
      const a = hash(i, k, 84) * Math.PI * 2, d = Math.sqrt(hash(i, k, 85)) * (r - 2);
      const px = Math.round(bx + Math.cos(a) * d), py = Math.round(by + Math.sin(a) * d * 0.9);
      dot(ctx, px, py, Math.sin(a) > 0.2 ? LEAF[2] : LEAF[5]);
    }
  });
  // a few apples
  for (const [ax, ay] of [[x - 10, y + 2], [x + 14, y + 8], [x + 4, y - 10]]) {
    rect(ctx, ax, ay, 2, 2, ROSE[3]);
    dot(ctx, ax, ay, ROSE[5]);
  }
}

function drawGround(ctx: Ctx) {
  rect(ctx, 0, 130, OUT_W, 50, GRASS[3]);
  hline(ctx, 0, 130, OUT_W, GRASS[4]);
  dither(ctx, 0, 131, OUT_W, 2, GRASS[4], 1);
  // tufts
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(hash(i, 21) * OUT_W);
    const y = 134 + Math.floor(hash(i, 22) * 44);
    dot(ctx, x, y, GRASS[4]);
    dot(ctx, x + 1, y - 1, GRASS[5]);
    dot(ctx, x + 2, y, GRASS[4]);
    dot(ctx, x + 1, y + 1, GRASS[2]);
  }
  // flowers
  for (let i = 0; i < 36; i++) {
    const x = Math.floor(hash(i, 23) * OUT_W);
    const y = 136 + Math.floor(hash(i, 24) * 42);
    const c = [ROSE[5], GOLD[4], '#ffffff', '#b9a4ec'][i % 4];
    dot(ctx, x, y, c);
    dot(ctx, x, y + 1, GRASS[2]);
  }
}

function drawPath(ctx: Ctx) {
  const cx = DOOR.x + DOOR.w / 2;
  const halfAt = (y: number) => Math.round(10 + (y - 142) * 0.55);
  for (let y = 142; y < OUT_H; y++) hline(ctx, cx - halfAt(y), y, halfAt(y) * 2, '#a7845c');
  for (let i = 0; i < 160; i++) {
    const py = 142 + Math.floor(hash(i, 91, 1) * 38);
    const half = halfAt(py);
    dot(ctx, Math.round(cx - half + hash(i, 91, 2) * half * 2), py, '#8f6f4c');
  }
  // irregular flagstones, larger toward the viewer
  const stones = ['#c9b391', '#bba483', '#d6c3a0'];
  let y = 144;
  for (let row = 0; y < OUT_H - 2; row++) {
    const s = 3 + Math.floor((y - 142) / 9);
    const half = halfAt(y + s / 2) - 2;
    let x = cx - half + Math.floor(hash(row, 3, 7) * 3);
    for (let i = 0; x < cx + half - 2; i++) {
      const w = s + 1 + Math.floor(hash(row, i, 8) * s);
      const ww = Math.min(w, cx + half - x);
      if (ww >= 3) {
        const c = stones[Math.floor(hash(row, i, 9) * stones.length)];
        rect(ctx, x + 1, y, ww - 2, s, c);
        rect(ctx, x, y + 1, ww, s - 2, c);
        hline(ctx, x + 1, y, ww - 2, mix(c, '#fff4dc', 0.45));
        hline(ctx, x + 1, y + s - 1, ww - 2, mix(c, '#5a4030', 0.35));
        dot(ctx, x + ww - 1, y + s - 2, mix(c, '#5a4030', 0.35));
      }
      x += w + 1;
    }
    y += s + 1;
  }
}

function drawHouse(ctx: Ctx) {
  const { x0, x1, y0, y1 } = HOUSE;
  floorShadow(ctx, (x0 + x1) / 2, y1 + 1, (x1 - x0) / 2 + 4, 2, 0.3);
  // clapboard walls
  rect(ctx, x0, y0, x1 - x0, y1 - y0, WOOD[1]);
  for (let y = y0 + 1; y < y1 - 1; y += 5) {
    hline(ctx, x0 + 1, y, x1 - x0 - 2, WOOD[5]);
    rect(ctx, x0 + 1, y + 1, x1 - x0 - 2, 3, WOOD[4]);
    hline(ctx, x0 + 1, y + 4, x1 - x0 - 2, WOOD[2]);
    speckle(ctx, x0 + 1, y + 1, x1 - x0 - 2, 3, [WOOD[3]], 0.04, y, 4);
  }
  // corner trims
  for (const tx of [x0 + 1, x1 - 5]) {
    rect(ctx, tx, y0, 4, y1 - y0 - 1, PAPER[2]);
    vline(ctx, tx, y0, y1 - y0 - 1, PAPER[3]);
    vline(ctx, tx + 3, y0, y1 - y0 - 1, PAPER[1]);
  }
  // shadow under the eaves
  shade(ctx, x0 + 1, y0, x1 - x0 - 2, 4, 0.3);
  shade(ctx, x0 + 1, y0 + 4, x1 - x0 - 2, 2, 0.14);
  // stone foundation
  for (let x = x0; x < x1; x += 6) bevel(ctx, x, y1 - 4, 6, 4, ['#4b3d3d', '#7d6b66', '#a4918a', '#c9b7ac'], 2, { outline: '#5a4a48' });
  drawChimney(ctx);
  drawRoof(ctx);
  drawRoundWindow(ctx);
  drawDoor(ctx);
  // lantern
  vline(ctx, LANTERN.x, LANTERN.y - 9, 4, STEEL[1]);
  hline(ctx, LANTERN.x - 2, LANTERN.y - 5, 5, STEEL[1]);
  rect(ctx, LANTERN.x - 3, LANTERN.y - 4, 7, 2, STEEL[2]);
  rect(ctx, LANTERN.x - 3, LANTERN.y - 2, 7, 8, STEEL[1]);
  rect(ctx, LANTERN.x - 2, LANTERN.y - 1, 5, 6, '#f2e2b0');
  vline(ctx, LANTERN.x, LANTERN.y - 1, 6, STEEL[2]);
  hline(ctx, LANTERN.x - 3, LANTERN.y + 6, 7, STEEL[2]);
}

function drawChimney(ctx: Ctx) {
  rect(ctx, 136, 34, 13, 28, CLAY[1]);
  for (let y = 35, r = 0; y < 61; y += 3, r++) {
    for (let x = 137 + (r % 2) * 2; x < 148; x += 4) {
      rect(ctx, x, y, 3, 2, CLAY[3]);
      dot(ctx, x, y, CLAY[4]);
    }
  }
  rect(ctx, 134, 31, 17, 4, STEEL[1]);
  hline(ctx, 134, 31, 17, STEEL[3]);
  hline(ctx, 135, 32, 15, STEEL[2]);
}

function drawRoof(ctx: Ctx) {
  const cx = 107;
  // shingles row by row, offset like real tiles
  for (let y = 30, row = 0; y <= 75; y++) {
    const t = (y - 30) / 45;
    const half = Math.round(8 + t * 59);
    const local = (y - 30) % 5;
    if (local === 0 && y > 30) row++;
    for (let x = cx - half; x < cx + half; x++) {
      const shingle = ((x + row * 3 + 100) % 6);
      let c = ROSE[3];
      if (local === 0) c = ROSE[4];
      else if (local === 4) c = ROSE[1];
      else if (shingle === 0) c = ROSE[2];
      else if (local === 1 && shingle < 3) c = ROSE[5];
      dot(ctx, x, y, c);
    }
    dot(ctx, cx - half - 1, y, ROSE[0]);
    dot(ctx, cx + half, y, ROSE[0]);
  }
  // fascia boards along the gable and eave
  for (let i = 0; i <= 45; i++) {
    const half = Math.round(8 + (i / 45) * 59);
    dot(ctx, cx - half - 1, 30 + i, PAPER[3]);
    dot(ctx, cx - half - 2, 30 + i, PAPER[1]);
    dot(ctx, cx + half, 30 + i, PAPER[2]);
    dot(ctx, cx + half + 1, 30 + i, PAPER[0]);
  }
  hline(ctx, cx - 9, 29, 18, PAPER[3]);
  hline(ctx, cx - 9, 28, 18, PAPER[1]);
  rect(ctx, 39, 75, 137, 2, PAPER[2]);
  hline(ctx, 39, 75, 137, PAPER[3]);
  hline(ctx, 39, 77, 137, PAPER[0]);
  // little attic vent
  aaEllipse(ctx, cx, 50, 5, 5, WOOD[1]);
  aaEllipse(ctx, cx, 50, 4, 4, WOOD[3]);
  for (let y = 47; y <= 53; y += 2) hline(ctx, cx - 3, y, 7, WOOD[1]);
}

function drawRoundWindow(ctx: Ctx) {
  const { x, y, r } = WINDOW;
  shade(ctx, x - r, y - r + 2, r * 2 + 4, r * 2 + 2, 0.12);
  aaEllipse(ctx, x, y, r + 2, r + 2, WOOD[1]);
  shadedRing(ctx, x, y, r - 1, r + 1, WOOD[6], WOOD[4], WOOD[2]);
  aaEllipse(ctx, x, y, r - 1, r - 1, '#f6e3b8');
  // flower box
  rect(ctx, 64, 113, 37, 6, WOOD[1]);
  hline(ctx, 65, 113, 35, WOOD[5]);
  rect(ctx, 65, 114, 35, 4, WOOD[3]);
  vline(ctx, 82, 114, 4, WOOD[2]);
  for (let i = 0; i < 9; i++) {
    const fx = 66 + i * 4;
    vline(ctx, fx, 109, 4, LEAF[2]);
    dot(ctx, fx + 1, 111, LEAF[4]);
    const c = [ROSE[4], GOLD[4], ROSE[6], '#b9a4ec'][i % 4];
    dot(ctx, fx, 108, c);
    dot(ctx, fx - 1, 109, c);
    dot(ctx, fx + 1, 109, c);
    dot(ctx, fx, 109, GOLD[5]);
  }
}

function drawDoor(ctx: Ctx) {
  const { x, y, w, h } = DOOR;
  // stone step
  bevel(ctx, x - 4, y + h, w + 8, 3, ['#4b3d3d', '#7d6b66', '#a4918a', '#c9b7ac'], 2, { outline: '#5a4a48' });
  // frame with an arch
  rect(ctx, x - 3, y - 1, w + 6, h + 1, PAPER[1]);
  vline(ctx, x - 3, y - 1, h + 1, PAPER[3]);
  aaEllipse(ctx, x + w / 2, y, w / 2 + 3, 8, PAPER[1]);
  aaEllipse(ctx, x + w / 2, y, w / 2 + 2, 7, PAPER[3]);
  aaEllipse(ctx, x + w / 2, y, w / 2, 6, WOOD[1]);
  rect(ctx, x, y, w, h, WOOD[1]);
  // planks, clipped to the arched opening
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.ellipse(x + w / 2, y + 0.5, w / 2 - 0.5, 5.5, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let px = x + 1; px < x + w - 1; px += 6) {
    rect(ctx, px, y - 6, 5, h + 6, WOOD[2]);
    vline(ctx, px, y - 6, h + 6, WOOD[3]);
    speckle(ctx, px + 1, y, 4, h - 2, [WOOD[1]], 0.06, px, 3);
  }
  ctx.restore();
  // iron hinges
  for (const hy of [y + 6, y + h - 8]) {
    hline(ctx, x + 1, hy, 9, STEEL[1]);
    hline(ctx, x + 1, hy + 1, 9, STEEL[2]);
    dot(ctx, x + 8, hy, STEEL[3]);
  }
  // little window in the door
  aaEllipse(ctx, x + w / 2, y + 5, 3, 3, WOOD[0]);
  aaEllipse(ctx, x + w / 2, y + 5, 2, 2, '#d6eef7');
  // brass knob
  rect(ctx, x + w - 6, y + 20, 2, 2, GOLD[3]);
  dot(ctx, x + w - 6, y + 20, GOLD[5]);
  dot(ctx, x + w - 5, y + 22, GOLD[1]);
  // paw plaque above the door
  bevel(ctx, x + 4, y - 18, 16, 8, WOOD, 4, { outline: WOOD[1] });
  sprite(ctx, ['.k.k.', 'k...k', '.kkk.', '.kkk.'], { k: WOOD[1] }, x + 10, y - 16);
  // doormat
  rect(ctx, x - 1, y + h - 1, w + 2, 2, CLAY[3]);
  hline(ctx, x - 1, y + h - 1, w + 2, CLAY[4]);
}

function drawBushes(ctx: Ctx) {
  for (const [bx, by, r] of [[58, 138, 7], [100, 139, 6], [156, 139, 6], [168, 140, 5]] as const) {
    aaEllipse(ctx, bx + 1, by + 1, r, r - 2, LEAF[1]);
    aaEllipse(ctx, bx, by, r, r - 2, LEAF[3]);
    aaEllipse(ctx, bx - 2, by - 2, r - 3, r - 4, LEAF[4]);
    dot(ctx, bx - 3, by - 3, LEAF[5]);
    dot(ctx, bx + 2, by - 1, ROSE[5]);
    dot(ctx, bx - 1, by + 1, ROSE[5]);
  }
}

function drawFence(ctx: Ctx) {
  for (let x = 172; x < OUT_W; x += 11) {
    shade(ctx, x + 2, 140, 5, 2, 0.25);
    sprite(ctx, [
      '..k..',
      '.kwk.',
      'kwwmk',
      'kwwmk',
    ], { k: '#6f6460', w: PAPER[4], m: PAPER[2] }, x, 117);
    rect(ctx, x, 121, 5, 19, '#6f6460');
    rect(ctx, x + 1, 121, 3, 19, PAPER[3]);
    vline(ctx, x + 1, 121, 19, PAPER[4]);
    vline(ctx, x + 3, 121, 19, PAPER[1]);
  }
  for (const ry of [125, 133]) {
    rect(ctx, 170, ry, OUT_W - 170, 3, '#6f6460');
    hline(ctx, 170, ry + 1, OUT_W - 170, PAPER[3]);
    hline(ctx, 170, ry, OUT_W - 170, PAPER[4]);
  }
}

function drawMailbox(ctx: Ctx) {
  rect(ctx, 196, 120, 3, 21, WOOD[1]);
  vline(ctx, 197, 120, 21, WOOD[3]);
  sprite(ctx, [
    '..kkkkkkkkkk..',
    '.kRRRRRRRRRRk.',
    'kRHHRRRRRRRrrk',
    'kRHRRRRRRRRrrk',
    'kRRRRRRRRRRrrk',
    'kRRRRRRRRRRrrk',
    'kkkkkkkkkkkkkk',
  ], { k: ROSE[1], R: ROSE[3], H: ROSE[5], r: ROSE[2] }, 190, 112);
  vline(ctx, 205, 105, 8, STEEL[1]);
  rect(ctx, 206, 105, 4, 3, GOLD[3]);
  hline(ctx, 206, 105, 4, GOLD[5]);
}

/** Smoke, lit window with Daisy peeking, lamp light and fireflies. */
export function drawOutsideDynamic(ctx: Ctx, part: DayPart, t: number, daisy: HTMLImageElement | null, blink: boolean) {
  const night = part === 'night';
  // chimney smoke puffs, shaded
  for (let i = 0; i < 4; i++) {
    const p = (t / 2400 + i / 4) % 1;
    const sx = 142 + Math.round(Math.sin(p * 6 + i) * 3 + p * 10);
    const sy = Math.round(28 - p * 26);
    const r = 2 + Math.round(p * 3);
    aaEllipse(ctx, sx + 1, sy + 1, r, r, night ? 'rgba(150,150,190,0.22)' : 'rgba(190,205,225,0.7)');
    aaEllipse(ctx, sx, sy, r, r, night ? 'rgba(210,210,230,0.2)' : 'rgba(255,255,255,0.8)');
  }
  if (part !== 'day') {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = part === 'night' ? '#6a6ea8' : part === 'dusk' ? '#e2b8a6' : '#f2dccd';
    ctx.fillRect(0, -SKY_EXTRA, OUT_W, OUT_H + SKY_EXTRA);
    ctx.restore();
  }
  // the window glass and Daisy are drawn after the tint so they stay bright
  const lit = night || part === 'dusk';
  aaEllipse(ctx, WINDOW.x, WINDOW.y, WINDOW.r - 1, WINDOW.r - 1, lit ? '#ffd98a' : '#f6e3b8');
  aaEllipse(ctx, WINDOW.x - 3, WINDOW.y - 3, WINDOW.r - 6, WINDOW.r - 6, lit ? '#ffe7a8' : '#fbefcf');
  if (daisy && daisy.complete && daisy.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(WINDOW.x + 0.5, WINDOW.y + 0.5, WINDOW.r - 1, 0, Math.PI * 2);
    ctx.clip();
    const peek = Math.round(Math.sin(t / 900) * 1.5);
    ctx.drawImage(daisy, blink ? 40 : 0, 0, 40, 54, WINDOW.x - 20, WINDOW.y - 13 + peek, 40, 54);
    // glass glint over Daisy
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(WINDOW.x - 9 + i, WINDOW.y - 6 - i, 1, 1);
    ctx.restore();
  }
  if (lit) {
    rect(ctx, LANTERN.x - 2, LANTERN.y - 1, 5, 6, '#ffd27a');
    dot(ctx, LANTERN.x - 1, LANTERN.y, '#fff2b8');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [cx, cy, r] of [[WINDOW.x, WINDOW.y, 30], [LANTERN.x, LANTERN.y + 2, 22]] as const) {
      for (const [f, alpha] of [[1, 0.05], [0.7, 0.06], [0.42, 0.07]] as const) {
        ellipse(ctx, cx, cy, Math.round(r * f), Math.round(r * f), `rgba(255,190,110,${alpha})`);
      }
    }
    ctx.restore();
    for (let i = 0; i < 10; i++) {
      const fx = Math.round(180 + hash(i, 41) * 130 + Math.sin(t / 1300 + i) * 8);
      const fy = Math.round(110 + hash(i, 42) * 50 + Math.cos(t / 1700 + i * 2) * 6);
      const s = Math.sin(t / 400 + i * 3);
      if (s > -0.2) {
        dot(ctx, fx, fy, '#fff6a0');
        if (s > 0.7) {
          dot(ctx, fx + 1, fy, 'rgba(255,240,140,0.5)');
          dot(ctx, fx - 1, fy, 'rgba(255,240,140,0.5)');
          dot(ctx, fx, fy - 1, 'rgba(255,240,140,0.5)');
        }
      }
    }
  }
}
