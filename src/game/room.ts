// Daisy's room, drawn on a 320x180 logical canvas in a hand-shaded pixel-art style:
// hue-shifted ramps (src/game/palette.ts), one light source (the window, upper left),
// coloured outlines, bevels, contact shadows and texture instead of flat fills.
// Static parts are cached in a layer (redrawn when the minute, logs or time of day change);
// the window sky, Daisy, the bowl, particles, markers and lighting are drawn every frame.
import {
  aaEllipse, bevel, digits, digitsWidth, dither, dot, ellipse, floorShadow, hash, hline, line, rect, shade,
  shadedRing, speckle, sprite, vline, type Ctx,
} from './pixel';
import { HEART, SPARKLE, TREATS, ZED } from './sprites';
import {
  CLAY, CREAM, GOLD, INK, LEAF, MINT, NAVY, PAPER, ROSE, STEEL, WALL, WOOD, mix, rampOf,
} from './palette';
import { EMOTION_META, isCoreEmotion, type CoreEmotion } from './emotionMeta';
import type { DayBucket, DayPart, EmotionLog } from './stats';

export const ROOM_W = 320;
export const ROOM_H = 180;
export const FLOOR_Y = 118;

export type HotspotId = 'kitchen' | 'shelf' | 'calendar';
export interface Rect { x: number; y: number; w: number; h: number }

export const HOTSPOTS: Record<HotspotId, Rect> = {
  kitchen: { x: 4, y: 44, w: 104, h: 90 },
  calendar: { x: 203, y: 19, w: 37, h: 42 },
  shelf: { x: 245, y: 26, w: 72, h: 55 },
};

export const BOWL = { x: 160, y: 160 };
export const BED = { x: 282, y: 140 };
export const LAMP = { x: 239, y: 75 };
export const WALK = { minX: 64, maxX: 232, minY: 146, maxY: 172 };
export const SHELF_SLOTS = 12;
export const WHEEL = { x: 46, y: 139, r: 25 };

const WIN = { x: 128, y: 18, w: 60, h: 48 };
const GLASS = { x: WIN.x + 5, y: WIN.y + 5, w: WIN.w - 10, h: WIN.h - 10 };

// ---------- static layer ----------

export interface StaticInput {
  now: Date;
  logs: readonly EmotionLog[]; // newest first
  week: readonly DayBucket[]; // oldest first, 7 days
}

export function drawStatic(ctx: Ctx, input: StaticInput) {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);
  drawWall(ctx);
  drawWainscot(ctx);
  drawFloor(ctx);
  drawRug(ctx);
  drawFridge(ctx);
  drawHangingPlant(ctx);
  drawCounter(ctx);
  drawRail(ctx);
  drawClock(ctx, input.now);
  drawWindowFrame(ctx);
  drawCurtains(ctx);
  drawFloorPlant(ctx);
  drawCalendar(ctx, input.now, input.week);
  drawShelf(ctx, input.logs);
  drawLamp(ctx);
  drawBed(ctx);
}

// ----- wall -----

function drawWall(ctx: Ctx) {
  rect(ctx, 0, 0, ROOM_W, 96, WALL[4]);
  // soft vertical stripes with a tiny flower motif
  for (let x = 0; x < ROOM_W; x += 22) {
    rect(ctx, x + 14, 6, 8, 90, WALL[3]);
    vline(ctx, x + 14, 6, 90, mix(WALL[3], WALL[2], 0.5));
    vline(ctx, x + 21, 6, 90, mix(WALL[4], WALL[3], 0.5));
  }
  for (let y = 12, row = 0; y < 92; y += 13, row++) {
    for (let x = 4 + (row % 2) * 11; x < ROOM_W; x += 22) {
      dot(ctx, x + 1, y, WALL[2]);
      dot(ctx, x, y + 1, WALL[2]);
      dot(ctx, x + 2, y + 1, WALL[2]);
      dot(ctx, x + 1, y + 2, WALL[2]);
      dot(ctx, x + 1, y + 1, GOLD[4]);
      dot(ctx, x + 3, y + 3, mix(LEAF[4], WALL[3], 0.45));
    }
  }
  speckle(ctx, 0, 6, ROOM_W, 90, [mix(WALL[4], WALL[3], 0.5)], 0.02, 7);
  // ceiling beam
  rect(ctx, 0, 0, ROOM_W, 6, WOOD[2]);
  hline(ctx, 0, 1, ROOM_W, WOOD[3]);
  hline(ctx, 0, 4, ROOM_W, WOOD[1]);
  hline(ctx, 0, 5, ROOM_W, WOOD[0]);
  for (let x = 30; x < ROOM_W; x += 64) {
    vline(ctx, x, 0, 5, WOOD[1]);
    vline(ctx, x + 1, 0, 5, WOOD[4]);
    dot(ctx, x - 4, 2, WOOD[5]);
    dot(ctx, x + 5, 2, WOOD[5]);
  }
  speckle(ctx, 0, 2, ROOM_W, 2, [WOOD[1]], 0.08, 3, 3);
  // shadow under the beam
  hline(ctx, 0, 6, ROOM_W, WALL[2]);
  dither(ctx, 0, 7, ROOM_W, 2, WALL[2]);
  dither(ctx, 0, 9, ROOM_W, 1, WALL[3], 1);
}

function drawWainscot(ctx: Ctx) {
  // cap rail
  hline(ctx, 0, 95, ROOM_W, WALL[1]);
  hline(ctx, 0, 96, ROOM_W, WOOD[1]);
  hline(ctx, 0, 97, ROOM_W, WOOD[6]);
  hline(ctx, 0, 98, ROOM_W, WOOD[5]);
  hline(ctx, 0, 99, ROOM_W, WOOD[3]);
  hline(ctx, 0, 100, ROOM_W, WOOD[1]);
  // frame and raised panels
  rect(ctx, 0, 101, ROOM_W, 12, WOOD[3]);
  for (let x = 4; x < ROOM_W; x += 34) {
    // recessed groove around the panel
    hline(ctx, x - 1, 102, 30, WOOD[1]);
    vline(ctx, x - 1, 102, 10, WOOD[1]);
    hline(ctx, x - 1, 112, 31, WOOD[5]);
    vline(ctx, x + 29, 102, 11, WOOD[5]);
    // raised face
    rect(ctx, x, 103, 29, 9, WOOD[4]);
    hline(ctx, x, 103, 29, WOOD[5]);
    vline(ctx, x, 103, 9, WOOD[5]);
    hline(ctx, x, 111, 29, WOOD[2]);
    vline(ctx, x + 28, 103, 9, WOOD[2]);
    speckle(ctx, x + 2, 105, 25, 5, [WOOD[3]], 0.08, x, 4);
  }
  // baseboard
  hline(ctx, 0, 113, ROOM_W, WOOD[1]);
  hline(ctx, 0, 114, ROOM_W, WOOD[4]);
  rect(ctx, 0, 115, ROOM_W, 2, WOOD[2]);
  hline(ctx, 0, 117, ROOM_W, WOOD[0]);
}

// ----- floor -----

const PLANK_TONES = [WOOD[3], mix(WOOD[3], WOOD[2], 0.35), mix(WOOD[3], WOOD[4], 0.25)];

function drawFloor(ctx: Ctx) {
  for (let row = 0, y = FLOOR_Y; y < ROOM_H; row++, y += 8) {
    const offset = (row * 37) % 56;
    // plank segments between seams
    for (let sx = offset - 56, seg = 0; sx < ROOM_W; sx += 56, seg++) {
      const tone = PLANK_TONES[Math.floor(hash(seg, row, 11) * PLANK_TONES.length)];
      const x0 = Math.max(0, sx), x1 = Math.min(ROOM_W, sx + 56);
      rect(ctx, x0, y + 1, x1 - x0, 7, tone);
      hline(ctx, x0, y + 1, x1 - x0, mix(tone, WOOD[5], 0.45));
      hline(ctx, x0, y + 7, x1 - x0, mix(tone, WOOD[1], 0.35));
      // grain
      speckle(ctx, x0, y + 2, x1 - x0, 5, [mix(tone, WOOD[1], 0.3)], 0.05, seg * 13 + row, 5);
      speckle(ctx, x0, y + 2, x1 - x0, 4, [mix(tone, WOOD[5], 0.35)], 0.02, seg * 7 + row + 50, 3);
      if (hash(seg, row, 5) > 0.7) {
        const kx = x0 + 6 + Math.floor(hash(seg, row, 6) * Math.max(1, x1 - x0 - 12));
        hline(ctx, kx, y + 4, 2, WOOD[1]);
        dot(ctx, kx - 1, y + 4, mix(tone, WOOD[1], 0.4));
        dot(ctx, kx + 2, y + 4, mix(tone, WOOD[1], 0.4));
      }
      if (sx >= 0 && sx < ROOM_W) {
        vline(ctx, sx, y + 1, 7, WOOD[1]);
        vline(ctx, sx + 1, y + 1, 7, mix(tone, WOOD[5], 0.3));
      }
    }
    hline(ctx, 0, y, ROOM_W, WOOD[1]);
  }
  // ambient occlusion where floor meets wall
  shade(ctx, 0, FLOOR_Y, ROOM_W, 3, 0.28);
  shade(ctx, 0, FLOOR_Y + 3, ROOM_W, 2, 0.12);
}

function drawRug(ctx: Ctx) {
  const { x, y } = BOWL;
  floorShadow(ctx, x, y + 2, 64, 12, 0.18);
  aaEllipse(ctx, x, y, 64, 13, NAVY[1], mix(NAVY[1], WOOD[3], 0.5));
  aaEllipse(ctx, x, y, 62, 12, NAVY[3]);
  // stitched border
  for (let a = 0; a < Math.PI * 2; a += 0.075) {
    dot(ctx, Math.round(x + Math.cos(a) * 60), Math.round(y + Math.sin(a) * 11), NAVY[4]);
  }
  aaEllipse(ctx, x, y, 57, 10, ROSE[3], NAVY[2]);
  aaEllipse(ctx, x, y, 55, 9, '#ead2a0');
  speckle(ctx, x - 50, y - 8, 100, 17, ['#dcc08a'], 0.18, 41);
  // diamond motifs
  for (let i = -40; i <= 40; i += 16) {
    const c = i % 32 === 0 ? ROSE[3] : NAVY[3];
    sprite(ctx, ['..a..', '.aba.', 'abcba', '.aba.', '..a..'], { a: c, b: '#ead2a0', c: GOLD[3] }, x + i - 2, y - 2);
  }
  // the near half of the rug is a touch darker
  for (let dy = 3; dy <= 12; dy++) {
    const half = Math.round(62 * Math.sqrt(Math.max(0, 1 - (dy * dy) / 150)));
    shade(ctx, x - half, y + dy, half * 2 + 1, 1, 0.08);
  }
  // fringe
  for (let i = -5; i <= 5; i += 2) {
    hline(ctx, x - 68, y + i, 4, PAPER[2]);
    dot(ctx, x - 68, y + i, PAPER[1]);
    hline(ctx, x + 65, y + i, 4, PAPER[2]);
    dot(ctx, x + 68, y + i, PAPER[1]);
  }
}

// ----- kitchen -----

function drawFridge(ctx: Ctx) {
  const x = 6, y = 46, w = 31, h = 87;
  shade(ctx, x + w, y + 3, 3, 64, 0.16); // shadow on the wall
  floorShadow(ctx, x + w / 2, y + h, 17, 2, 0.3);
  rect(ctx, x, y + 2, w, h - 2, CREAM[0]);
  rect(ctx, x + 2, y, w - 4, 2, CREAM[0]);
  dot(ctx, x + 1, y + 1, CREAM[0]);
  dot(ctx, x + w - 2, y + 1, CREAM[0]);
  rect(ctx, x + 1, y + 2, w - 2, h - 3, CREAM[4]);
  rect(ctx, x + 2, y + 1, w - 4, 1, CREAM[5]);
  vline(ctx, x + 1, y + 2, h - 4, CREAM[5]);
  vline(ctx, x + 2, y + 3, h - 6, CREAM[5]);
  rect(ctx, x + w - 6, y + 2, 2, h - 4, CREAM[3]);
  rect(ctx, x + w - 4, y + 2, 2, h - 4, CREAM[2]);
  hline(ctx, x + 1, y + h - 2, w - 2, CREAM[2]);
  // door seam
  hline(ctx, x, y + 28, w, CREAM[1]);
  hline(ctx, x + 1, y + 29, w - 6, CREAM[5]);
  // chrome handles
  for (const [hy, hh] of [[y + 9, 13], [y + 35, 20]] as const) {
    rect(ctx, x + 22, hy, 2, hh, STEEL[3]);
    vline(ctx, x + 22, hy + 1, hh - 2, STEEL[5]);
    dot(ctx, x + 23, hy, STEEL[1]);
    dot(ctx, x + 23, hy + hh - 1, STEEL[1]);
    dot(ctx, x + 24, hy + 1, CREAM[2]);
    dot(ctx, x + 24, hy + hh - 2, CREAM[2]);
  }
  // little brand plate
  rect(ctx, x + 6, y + 4, 8, 2, GOLD[3]);
  hline(ctx, x + 6, y + 4, 8, GOLD[5]);
  // magnets
  aaEllipse(ctx, x + 7, y + 15, 2, 2, ROSE[3]);
  dot(ctx, x + 6, y + 14, ROSE[5]);
  bevel(ctx, x + 11, y + 18, 4, 4, NAVY, 3);
  // the child's drawing of Daisy, taped on
  shade(ctx, x + 5, y + 39, 13, 15, 0.15);
  rect(ctx, x + 4, y + 38, 13, 15, PAPER[3]);
  hline(ctx, x + 4, y + 52, 13, PAPER[1]);
  vline(ctx, x + 16, y + 38, 15, PAPER[2]);
  dot(ctx, x + 16, y + 52, PAPER[1]);
  rect(ctx, x + 8, y + 36, 5, 3, mix(GOLD[4], '#ffffff', 0.3));
  aaEllipse(ctx, x + 10, y + 46, 3, 3, '#c98a4e');
  dot(ctx, x + 9, y + 45, INK);
  dot(ctx, x + 11, y + 45, INK);
  dot(ctx, x + 7, y + 42, ROSE[4]);
  dot(ctx, x + 13, y + 42, ROSE[4]);
  hline(ctx, x + 6, y + 50, 9, LEAF[4]);
  // feet
  rect(ctx, x + 2, y + h, 3, 1, CREAM[0]);
  rect(ctx, x + w - 5, y + h, 3, 1, CREAM[0]);
}

function drawHangingPlant(ctx: Ctx) {
  // macrame ropes
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    dot(ctx, Math.round(15 + t * 7), 6 + i, i % 3 === 0 ? WOOD[2] : WOOD[3]);
    dot(ctx, Math.round(29 - t * 7), 6 + i, i % 3 === 0 ? WOOD[2] : WOOD[3]);
  }
  // pot
  rect(ctx, 16, 22, 13, 6, CLAY[3]);
  hline(ctx, 15, 21, 15, CLAY[1]);
  hline(ctx, 15, 22, 15, CLAY[5]);
  vline(ctx, 17, 23, 4, CLAY[4]);
  rect(ctx, 26, 23, 2, 5, CLAY[2]);
  hline(ctx, 17, 28, 11, CLAY[1]);
  // foliage on top and trailing vines with leaf pairs
  aaEllipse(ctx, 22, 20, 7, 3, LEAF[3], LEAF[2]);
  dot(ctx, 19, 18, LEAF[5]);
  dot(ctx, 23, 18, LEAF[4]);
  dot(ctx, 26, 19, LEAF[4]);
  const vines: [number, number][] = [[15, 16], [18, 20], [22, 12], [26, 18], [29, 14]];
  for (const [vx, len] of vines) {
    for (let j = 0; j < len; j++) {
      const x = vx + Math.round(Math.sin((j + vx) / 3) * 1);
      dot(ctx, x, 28 + j, LEAF[1]);
      if (j % 3 === 1) {
        dot(ctx, x - 1, 28 + j, LEAF[3]);
        dot(ctx, x - 2, 28 + j, LEAF[4]);
        dot(ctx, x + 1, 29 + j, LEAF[3]);
        dot(ctx, x + 2, 29 + j, LEAF[2]);
      }
    }
  }
}

function drawCounter(ctx: Ctx) {
  const x = 37, w = 70;
  floorShadow(ctx, x + w / 2, 133, 37, 2, 0.32);
  // cabinet body
  rect(ctx, x, 91, w, 42, MINT[0]);
  rect(ctx, x + 1, 92, w - 2, 40, MINT[3]);
  shade(ctx, x + 1, 92, w - 2, 2, 0.25); // shadow under the worktop
  // drawer
  bevel(ctx, x + 3, 95, w - 6, 7, MINT, 3, { outline: MINT[1] });
  rect(ctx, x + w / 2 - 6, 98, 12, 1, GOLD[3]);
  hline(ctx, x + w / 2 - 6, 97, 12, GOLD[5]);
  // doors with raised panels
  for (const dx of [x + 3, x + w / 2 + 1]) {
    const dw = w / 2 - 4;
    bevel(ctx, dx, 104, dw, 24, MINT, 3, { outline: MINT[1] });
    rect(ctx, dx + 4, 108, dw - 8, 16, MINT[2]);
    hline(ctx, dx + 4, 108, dw - 8, MINT[1]);
    vline(ctx, dx + 4, 108, 16, MINT[1]);
    hline(ctx, dx + 4, 123, dw - 8, MINT[4]);
    vline(ctx, dx + dw - 5, 108, 16, MINT[4]);
    rect(ctx, dx + 5, 109, dw - 10, 14, MINT[3]);
    hline(ctx, dx + 5, 109, dw - 10, MINT[4]);
  }
  // brass knobs
  for (const kx of [x + w / 2 - 4, x + w / 2 + 3]) {
    rect(ctx, kx, 114, 2, 3, GOLD[3]);
    dot(ctx, kx, 114, GOLD[5]);
    dot(ctx, kx + 1, 116, GOLD[1]);
  }
  // toe kick
  rect(ctx, x + 1, 129, w - 2, 3, MINT[1]);
  hline(ctx, x + 1, 129, w - 2, MINT[0]);
  // butcher-block worktop
  rect(ctx, x - 3, 85, w + 6, 7, WOOD[1]);
  hline(ctx, x - 2, 85, w + 4, WOOD[6]);
  hline(ctx, x - 2, 86, w + 4, WOOD[5]);
  rect(ctx, x - 2, 87, w + 4, 4, WOOD[4]);
  for (let i = x + 2; i < x + w; i += 7) vline(ctx, i, 87, 4, WOOD[3]);
  hline(ctx, x - 2, 87, w + 4, WOOD[5]);
  hline(ctx, x - 2, 90, w + 4, WOOD[2]);
  drawCounterProps(ctx);
}

function drawCounterProps(ctx: Ctx) {
  // cutting board with a loaf of bread
  rect(ctx, 42, 82, 22, 3, WOOD[2]);
  hline(ctx, 42, 82, 22, WOOD[5]);
  hline(ctx, 43, 83, 20, WOOD[4]);
  aaEllipse(ctx, 63, 83, 1, 1, WOOD[1]);
  sprite(ctx, [
    '...kkkkkkkk...',
    '.kkHHHhhhhhkk.',
    'kHHHhhhhhhhhck',
    'khhhshhhshhhck',
    'khhhhhhhhhhcck',
    '.kccccccccccc.',
  ], { k: '#5b2a1c', H: '#f0b768', h: '#d58a43', s: '#a8582c', c: '#ad6332' }, 45, 76);
  // ceramic bowl with a stripe
  aaEllipse(ctx, 77, 80, 8, 2, STEEL[2]);
  aaEllipse(ctx, 77, 80, 7, 1, '#d9c9b4');
  sprite(ctx, [
    'kwwwwwwwwwwwwwk',
    'kwSSSSSSSSSSSsk',
    '.kbbbbbbbbbbbk.',
    '.kwSSSSSSSSSsk.',
    '..kwSSSSSSSsk..',
    '...kkkkkkkkk...',
  ], { k: STEEL[1], w: STEEL[5], S: STEEL[4], s: STEEL[3], b: NAVY[3] }, 70, 80);
  vline(ctx, 82, 75, 5, WOOD[3]);
  dot(ctx, 82, 74, WOOD[5]);
  // jar of sunflower seeds
  rect(ctx, 89, 71, 12, 3, WOOD[3]);
  hline(ctx, 89, 70, 12, WOOD[1]);
  hline(ctx, 89, 71, 12, WOOD[5]);
  rect(ctx, 89, 74, 12, 11, '#55717a');
  rect(ctx, 90, 74, 10, 10, '#d6e7e6');
  rect(ctx, 90, 77, 10, 7, '#ead9a6');
  for (let sy = 77; sy < 84; sy += 2) {
    for (let sx = 90 + ((sy >> 1) % 2); sx < 100; sx += 2) {
      dot(ctx, sx, sy, '#4a362e');
      dot(ctx, sx, sy + 1, '#a8916c');
    }
  }
  vline(ctx, 91, 75, 8, '#ffffff');
  vline(ctx, 98, 75, 8, '#b7cfd0');
  // mug
  sprite(ctx, [
    '.kkkkk..',
    '.kRRrkkk',
    '.kRRrk.k',
    '.kRRrkkk',
    '..kkk...',
  ], { k: ROSE[1], R: ROSE[4], r: ROSE[3] }, 64, 80);
}

function drawRail(ctx: Ctx) {
  hline(ctx, 42, 53, 46, GOLD[1]);
  hline(ctx, 42, 54, 46, GOLD[4]);
  dot(ctx, 41, 53, GOLD[1]);
  dot(ctx, 88, 53, GOLD[1]);
  // cast-iron pan
  vline(ctx, 51, 55, 4, STEEL[0]);
  aaEllipse(ctx, 51, 64, 6, 5, STEEL[0]);
  aaEllipse(ctx, 51, 64, 5, 4, STEEL[1]);
  aaEllipse(ctx, 51, 64, 3, 3, STEEL[2]);
  dot(ctx, 49, 62, STEEL[3]);
  dot(ctx, 48, 63, STEEL[3]);
  // wooden spoon, ladle, whisk
  vline(ctx, 63, 55, 8, WOOD[4]);
  aaEllipse(ctx, 63, 65, 1, 2, WOOD[4], WOOD[2]);
  vline(ctx, 70, 55, 8, STEEL[3]);
  aaEllipse(ctx, 70, 64, 2, 2, STEEL[2]);
  dot(ctx, 69, 63, STEEL[5]);
  vline(ctx, 77, 55, 5, WOOD[3]);
  for (const [a, b] of [[75, 66], [77, 67], [79, 66]]) line(ctx, 77, 60, a, b, STEEL[4]);
  hline(ctx, 76, 66, 3, STEEL[2]);
}

function drawClock(ctx: Ctx, now: Date) {
  const cx = 94, cy = 30;
  aaEllipse(ctx, cx + 1, cy + 1, 9, 9, mix(WALL[2], WALL[3], 0.3));
  aaEllipse(ctx, cx, cy, 9, 9, WOOD[1], mix(WOOD[1], WALL[4], 0.5));
  shadedRing(ctx, cx, cy, 7, 8, WOOD[5], WOOD[4], WOOD[2]);
  aaEllipse(ctx, cx, cy, 6, 6, PAPER[4], PAPER[2]);
  // face shading toward the bottom right
  for (let i = 0; i < 6; i++) dot(ctx, cx + 2 + Math.round(Math.cos(i / 5) * 3), cy + 4 - i, PAPER[2]);
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    dot(ctx, Math.round(cx + Math.sin(a) * 5), Math.round(cy - Math.cos(a) * 5), h % 3 === 0 ? INK : PAPER[1]);
  }
  const m = now.getMinutes();
  const hr = (now.getHours() % 12) + m / 60;
  const ma = (m / 60) * Math.PI * 2 - Math.PI / 2;
  const ha = (hr / 12) * Math.PI * 2 - Math.PI / 2;
  line(ctx, cx, cy, cx + Math.cos(ma) * 4, cy + Math.sin(ma) * 4, INK);
  line(ctx, cx, cy, cx + Math.cos(ha) * 3, cy + Math.sin(ha) * 3, ROSE[2]);
  dot(ctx, cx, cy, GOLD[3]);
}

// ----- window, curtains -----

function drawWindowFrame(ctx: Ctx) {
  // shadow cast on the wall
  shade(ctx, WIN.x + 2, WIN.y + 3, WIN.w, WIN.h, 0.14);
  bevel(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WOOD, 4, { hi: 2, lo: 2 });
  // inner frame edge, deeper on top and left (sill and frame thickness)
  rect(ctx, GLASS.x - 1, GLASS.y - 1, GLASS.w + 2, GLASS.h + 2, WOOD[1]);
  // sill
  rect(ctx, WIN.x - 5, WIN.y + WIN.h - 1, WIN.w + 10, 6, WOOD[1]);
  hline(ctx, WIN.x - 4, WIN.y + WIN.h - 1, WIN.w + 8, WOOD[6]);
  rect(ctx, WIN.x - 4, WIN.y + WIN.h, WIN.w + 8, 3, WOOD[4]);
  hline(ctx, WIN.x - 4, WIN.y + WIN.h + 3, WIN.w + 8, WOOD[2]);
  shade(ctx, WIN.x - 4, WIN.y + WIN.h + 5, WIN.w + 8, 2, 0.18);
  // potted cactus on the sill
  rect(ctx, 175, 59, 7, 5, CLAY[3]);
  hline(ctx, 174, 58, 9, CLAY[5]);
  hline(ctx, 174, 59, 9, CLAY[2]);
  vline(ctx, 176, 60, 4, CLAY[4]);
  vline(ctx, 181, 60, 4, CLAY[1]);
  sprite(ctx, [
    '..p..',
    '.kgk.',
    'kkGgk',
    'kGGgk',
    '.kGgkk',
    '.kGgGk',
    '.kGgk.',
  ], { k: LEAF[1], g: LEAF[3], G: LEAF[4], p: ROSE[5] }, 176, 51);
}

function curtainWidth(y: number) {
  if (y < 40) return 15;
  if (y < 50) return Math.round(15 - ((y - 40) / 10) * 8);
  return Math.round(7 + ((y - 50) / 28) * 7);
}

const FOLD = [3, 4, 5, 4, 3, 2, 1, 2];

function curtainRow(ctx: Ctx, y: number, clipX0 = -1, clipX1 = 999) {
  const w = curtainWidth(y);
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 117 : 199 - w;
    for (let i = 0; i < w; i++) {
      const x = x0 + i;
      if (x < clipX0 || x >= clipX1) continue;
      const col = side === 0 ? i : w - 1 - i;
      const tone = FOLD[(col + (y > 50 ? 1 : 0)) % FOLD.length];
      dot(ctx, x, y, ROSE[tone]);
    }
    const edge = side === 0 ? x0 + w - 1 : x0;
    if (edge >= clipX0 && edge < clipX1) dot(ctx, edge, y, ROSE[1]);
    const outer = side === 0 ? x0 : x0 + w - 1;
    if (outer >= clipX0 && outer < clipX1) dot(ctx, outer, y, ROSE[2]);
  }
}

function drawCurtains(ctx: Ctx) {
  // brass rod with finials
  hline(ctx, 112, 12, 92, GOLD[1]);
  hline(ctx, 112, 13, 92, GOLD[4]);
  hline(ctx, 112, 14, 92, GOLD[2]);
  for (const fx of [110, 205]) {
    aaEllipse(ctx, fx, 13, 2, 2, GOLD[3], GOLD[1]);
    dot(ctx, fx - 1, 12, GOLD[5]);
  }
  for (let y = 15; y < 80; y++) curtainRow(ctx, y);
  // scalloped hem
  for (let i = 0; i < 14; i++) {
    if (i % 3 !== 1) {
      dot(ctx, 117 + i, 80, ROSE[1]);
      dot(ctx, 185 + i, 80, ROSE[1]);
    }
  }
  // rings at the top
  for (let x = 118; x < 133; x += 3) dot(ctx, x, 15, GOLD[3]);
  for (let x = 185; x < 199; x += 3) dot(ctx, x, 15, GOLD[3]);
  drawTiebacks(ctx);
}

function drawTiebacks(ctx: Ctx) {
  for (const tx of [117, 191]) {
    rect(ctx, tx, 46, 8, 3, GOLD[3]);
    hline(ctx, tx, 46, 8, GOLD[5]);
    hline(ctx, tx, 48, 8, GOLD[1]);
    const tassel = tx === 117 ? tx + 7 : tx;
    vline(ctx, tassel, 49, 4, GOLD[3]);
    hline(ctx, tassel - 1, 53, 3, GOLD[2]);
  }
}

function drawFloorPlant(ctx: Ctx) {
  floorShadow(ctx, 114, 132, 10, 2, 0.3);
  sprite(ctx, [
    '.........gG.........',
    '.....g..gGGg...g....',
    '....gHg.gGHg..gHg...',
    '...gGGHggGGg.gHGg...',
    '..gGGHGGgGGggHGGGg..',
    '..gGHGGdgGGgdGGHGg..',
    '.gGGHGddgHGgdGGHGGg.',
    '.gGHGGdgGHHGgdGGHGg.',
    'gGGHGdgGGHHGGgdGHGGg',
    'gGHGGdgGHGGHGgdGGHGg',
    '.gGGdgGHGddGHGgdGGg.',
    '..gddgGHGdgdGHGgddg.',
    '...gdgGGdg.gdGGgdg..',
    '....gggdg...gdggg...',
    '.....ggg.....ggg....',
    '..kkkkkkkkkkkkkkk...',
    '..kRRRRRRRRRRRRRk...',
    '..kOoooooooooooak...',
    '...kOoooooooooak....',
    '...kOooooooooaak....',
    '...kOooooooooaak....',
    '....kOooooooaak.....',
    '....kOooooooaak.....',
    '....kkkkkkkkkkk.....',
  ], {
    g: LEAF[1], d: LEAF[2], G: LEAF[3], H: LEAF[4], k: CLAY[1], R: CLAY[5], O: CLAY[4], o: CLAY[3], a: CLAY[2],
  }, 103, 109);
}

// ----- calendar -----

function drawCalendar(ctx: Ctx, now: Date, week: readonly DayBucket[]) {
  const x = 206, y = 24, w = 31, h = 35;
  // nail and string
  dot(ctx, x + 15, y - 5, STEEL[1]);
  dot(ctx, x + 15, y - 6, STEEL[4]);
  line(ctx, x + 15, y - 4, x + 6, y, PAPER[0]);
  line(ctx, x + 15, y - 4, x + 24, y, PAPER[0]);
  shade(ctx, x + 2, y + 2, w, h, 0.16);
  rect(ctx, x, y, w, h, PAPER[0]);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, PAPER[3]);
  vline(ctx, x + w - 2, y + 7, h - 8, PAPER[2]);
  hline(ctx, x + 1, y + h - 2, w - 2, PAPER[2]);
  // folded corner
  sprite(ctx, ['...k', '..kp', '.kpp', 'kkkk'], { k: PAPER[0], p: PAPER[1] }, x + w - 5, y + h - 5);
  // red header with binding rings
  rect(ctx, x + 1, y + 1, w - 2, 7, ROSE[3]);
  hline(ctx, x + 1, y + 1, w - 2, ROSE[4]);
  hline(ctx, x + 1, y + 7, w - 2, ROSE[1]);
  for (const rx of [x + 6, x + 24]) {
    rect(ctx, rx, y - 1, 2, 4, STEEL[1]);
    dot(ctx, rx, y - 1, STEEL[4]);
  }
  const month = String(now.getMonth() + 1);
  digits(ctx, month, x + Math.floor((w - digitsWidth(month)) / 2), y + 2, ROSE[6]);
  const day = String(now.getDate());
  const dx = x + Math.floor((w - digitsWidth(day, 2)) / 2);
  digits(ctx, day, dx + 1, y + 11, PAPER[1], 2);
  digits(ctx, day, dx, y + 10, INK, 2);
  hline(ctx, x + 3, y + 22, w - 6, PAPER[2]);
  week.forEach((d, i) => {
    const cx = x + 2 + i * 4;
    const meta = d.dominant && isCoreEmotion(d.dominant) ? EMOTION_META[d.dominant] : null;
    if (meta) {
      const r = rampOf(meta.color);
      rect(ctx, cx, y + 24, 3, 5, r[2]);
      hline(ctx, cx, y + 24, 3, r[3]);
      hline(ctx, cx, y + 28, 3, r[1]);
    } else {
      rect(ctx, cx, y + 24, 3, 5, PAPER[2]);
    }
    if (i === week.length - 1) hline(ctx, cx - 1, y + 30, 5, ROSE[3]);
  });
}

// ----- shelf with jars -----

const JAR = [
  '..lllll..',
  '.lLLLLll.',
  '.kkkkkkk.',
  'kwgggggk.',
  'kwgggggvk',
  'kwffffFvk',
  'kwfFffFvk',
  'kwffffFFk',
  'kfftttFFk',
  'kFfffFFFk',
  '.kkkkkkk.',
];

function drawJar(ctx: Ctx, x: number, y: number, color: string) {
  const r = rampOf(color);
  sprite(ctx, JAR, {
    l: WOOD[2], L: WOOD[5], k: '#4b5f6b', w: '#ffffff', g: '#dcecef', v: '#b5cdd3',
    f: r[2], F: r[1], t: r[3],
  }, x, y);
  dot(ctx, x + 1, y + 1, WOOD[1]);
}

function drawShelf(ctx: Ctx, logs: readonly EmotionLog[]) {
  const x = 248, w = 66;
  for (const py of [44, 76]) {
    // brackets
    for (const bx of [x + 4, x + w - 8]) {
      sprite(ctx, ['kkkk', 'kbbk', '.kbk', '..kk'], { k: WOOD[1], b: WOOD[3] }, bx, py + 4);
    }
    shade(ctx, x + 2, py + 4, w, 3, 0.18);
    rect(ctx, x, py, w, 4, WOOD[1]);
    hline(ctx, x + 1, py, w - 2, WOOD[6]);
    hline(ctx, x + 1, py + 1, w - 2, WOOD[5]);
    hline(ctx, x + 1, py + 2, w - 2, WOOD[4]);
    speckle(ctx, x + 2, py + 2, w - 4, 1, [WOOD[3]], 0.15, py, 3);
  }
  logs.slice(0, SHELF_SLOTS).forEach((log, i) => {
    const plank = i < 6 ? 44 : 76;
    const jx = x + 3 + (i % 6) * 10;
    const meta = isCoreEmotion(log.core_emotion) ? EMOTION_META[log.core_emotion] : EMOTION_META.Joy;
    shade(ctx, jx + 1, plank - 1, 8, 1, 0.25);
    drawJar(ctx, jx, plank - 11, meta.color);
  });
  if (logs.length === 0) {
    // an empty shelf gets a little paper label
    rect(ctx, x + 22, 34, 22, 9, PAPER[0]);
    rect(ctx, x + 23, 35, 20, 7, PAPER[3]);
    hline(ctx, x + 25, 37, 16, PAPER[1]);
    hline(ctx, x + 25, 39, 10, PAPER[1]);
  }
}

// ----- lamp, bed -----

function drawLamp(ctx: Ctx) {
  const { x } = LAMP;
  floorShadow(ctx, x + 1, 133, 8, 1, 0.3);
  aaEllipse(ctx, x + 1, 131, 6, 2, GOLD[1], GOLD[0]);
  hline(ctx, x - 3, 130, 9, GOLD[4]);
  rect(ctx, x, 74, 2, 56, GOLD[2]);
  vline(ctx, x, 74, 56, GOLD[4]);
  dot(ctx, x, 100, GOLD[5]);
  rect(ctx, x - 1, 101, 4, 2, GOLD[2]);
  // pleated shade
  for (let i = 0; i < 13; i++) {
    const half = 4 + Math.floor(i / 3);
    const y = 61 + i;
    for (let j = -half; j <= half + 1; j++) {
      const t = (j + half) / (2 * half + 1);
      const pleat = (j + 20) % 3 === 0;
      const tone = t < 0.25 ? 5 : t > 0.75 ? 3 : 4;
      dot(ctx, x + j, y, pleat ? GOLD[tone - 1] : GOLD[tone]);
    }
    dot(ctx, x - half - 1, y, GOLD[1]);
    dot(ctx, x + half + 2, y, GOLD[1]);
  }
  hline(ctx, x - 4, 60, 10, GOLD[1]);
  hline(ctx, x - 8, 74, 18, GOLD[1]);
  hline(ctx, x - 7, 73, 16, ROSE[3]);
}

function drawBed(ctx: Ctx) {
  const { x, y } = BED;
  floorShadow(ctx, x, y + 11, 32, 3, 0.3);
  aaEllipse(ctx, x, y, 31, 12, WOOD[1], mix(WOOD[1], WOOD[3], 0.5));
  aaEllipse(ctx, x, y, 30, 11, WOOD[4]);
  // weave
  for (let j = -10; j <= 10; j += 3) {
    const half = Math.round(29 * Math.sqrt(Math.max(0, 1 - (j * j) / 121)));
    for (let i = -half; i < half; i++) {
      const brick = ((i + (Math.abs(j) % 6 === 0 ? 0 : 2)) & 3) === 0;
      dot(ctx, x + i, y + j, brick ? WOOD[2] : WOOD[5]);
    }
  }
  // inside
  aaEllipse(ctx, x, y - 3, 26, 7, WOOD[1]);
  aaEllipse(ctx, x, y - 3, 25, 6, ROSE[4]);
  aaEllipse(ctx, x - 3, y - 4, 19, 4, ROSE[5]);
  dither(ctx, x - 22, y - 1, 44, 2, ROSE[3]);
  aaEllipse(ctx, x - 15, y - 6, 7, 3, PAPER[4], PAPER[2]);
  hline(ctx, x - 19, y - 4, 9, PAPER[2]);
  // knitted blanket over the rim
  sprite(ctx, [
    'kkkkkkkkkk',
    'kNnNnNnNnk',
    'knNnNnNnNk',
    'kNnNnNnNnk',
    '.kkkkkkkk.',
  ], { k: NAVY[1], N: NAVY[4], n: NAVY[3] }, x + 10, y - 3);
  drawBedFront(ctx);
}

/** The front rim of the basket, drawn again over Daisy when she sleeps in it. */
export function drawBedFront(ctx: Ctx) {
  const { x, y } = BED;
  for (let i = -30; i <= 30; i++) {
    const t = i / 30;
    const top = Math.round(y + 1 + Math.sqrt(Math.max(0, 1 - t * t)) * 3);
    const bottom = Math.round(y + Math.sqrt(Math.max(0, 1 - t * t)) * 11);
    for (let yy = top; yy <= bottom; yy++) {
      const brick = (((i + (yy % 2) * 2) & 3) === 0);
      dot(ctx, x + i, yy, brick ? WOOD[2] : yy === top ? WOOD[6] : WOOD[4]);
    }
    if (Math.abs(i) > 26) vline(ctx, x + i, top, bottom - top, WOOD[3]);
  }
  hline(ctx, x - 20, y + 11, 41, WOOD[1]);
}

// ----- wheel -----

/** Hamster wheel; `angle` turns the rungs and spokes while Daisy runs. */
export function drawWheel(ctx: Ctx, angle: number) {
  const { x, y, r } = WHEEL;
  floorShadow(ctx, x, y + r + 6, 18, 2, 0.3);
  // A-frame stand
  line(ctx, x, y, x - 14, y + r + 5, STEEL[1]);
  line(ctx, x + 1, y, x - 13, y + r + 5, STEEL[4]);
  line(ctx, x, y, x + 14, y + r + 5, STEEL[1]);
  line(ctx, x + 1, y, x + 15, y + r + 5, STEEL[3]);
  rect(ctx, x - 17, y + r + 5, 34, 2, STEEL[1]);
  hline(ctx, x - 16, y + r + 5, 32, STEEL[4]);
  for (let i = 0; i < 6; i++) {
    const a = angle + (i * Math.PI) / 3;
    line(ctx, x, y, x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3), ROSE[2]);
  }
  shadedRing(ctx, x, y, r - 1, r + 1, ROSE[5], ROSE[3], ROSE[1]);
  shadedRing(ctx, x, y, r - 3, r - 2, ROSE[4], ROSE[2], ROSE[1]);
  for (let i = 0; i < 20; i++) {
    const a = angle + (i * Math.PI * 2) / 20;
    dot(ctx, Math.round(x + Math.cos(a) * (r - 1)), Math.round(y + Math.sin(a) * (r - 1)), STEEL[5]);
  }
  aaEllipse(ctx, x, y, 2, 2, GOLD[2]);
  dot(ctx, x - 1, y - 1, GOLD[5]);
}

/** Lower front of the rim, drawn over Daisy's feet when she is inside. */
export function drawWheelFront(ctx: Ctx) {
  const { x, y, r } = WHEEL;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - r - 2, y + r - 6, r * 2 + 4, 10);
  ctx.clip();
  shadedRing(ctx, x, y, r - 1, r + 1, ROSE[5], ROSE[3], ROSE[1]);
  ctx.restore();
}

// ---------- per-frame layers ----------

const SKY: Record<DayPart, string[]> = {
  day: ['#6fb7e6', '#86c6ee', '#a3d5f3', '#c2e4f7', '#ddf0fa'],
  dawn: ['#8a7cc0', '#c690b8', '#eba3a6', '#f6bd91', '#fbdcab'],
  dusk: ['#4a3e82', '#7c4d8d', '#b2598a', '#e47c6a', '#f4ad6b'],
  night: ['#11143a', '#171c48', '#1d2556', '#242e66', '#2c3973'],
};

export function drawWindow(ctx: Ctx, part: DayPart, t: number) {
  const { x, y, w, h } = GLASS;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const bands = SKY[part];
  const bh = Math.ceil(h / bands.length);
  bands.forEach((c, i) => {
    rect(ctx, x, y + i * bh, w, bh, c);
    if (i > 0) dither(ctx, x, y + i * bh - 1, w, 2, bands[i - 1], i);
  });
  if (part === 'night') {
    for (let i = 0; i < 16; i++) {
      const sx = x + Math.floor(hash(i, 5) * w);
      const sy = y + Math.floor(hash(i, 6) * (h - 12));
      const tw = Math.sin(t / 600 + i * 1.7);
      dot(ctx, sx, sy, tw > 0.6 ? '#ffffff' : '#9aa6d8');
      if (tw > 0.92) {
        dot(ctx, sx - 1, sy, '#6d79b8');
        dot(ctx, sx + 1, sy, '#6d79b8');
      }
    }
    aaEllipse(ctx, x + 12, y + 9, 5, 5, '#f6f1d2', '#9ea4c8');
    aaEllipse(ctx, x + 14, y + 8, 4, 4, bands[0]);
    dot(ctx, x + 9, y + 10, '#d8d2b0');
  } else {
    const sun = part === 'day' ? { sx: x + w - 12, sy: y + 9 } : { sx: x + 14, sy: y + h - 12 };
    for (let a = 0; a < 8; a++) {
      const an = (a / 8) * Math.PI * 2 + t / 4000;
      dot(ctx, Math.round(sun.sx + Math.cos(an) * 8), Math.round(sun.sy + Math.sin(an) * 8), part === 'day' ? '#fff6c4' : '#ffd9a0');
    }
    aaEllipse(ctx, sun.sx, sun.sy, 5, 5, part === 'day' ? '#fff3a8' : '#ffcf7a', part === 'day' ? '#ffe9a0' : '#ffb870');
    aaEllipse(ctx, sun.sx - 1, sun.sy - 1, 2, 2, '#ffffff');
    const light = part === 'day' ? '#ffffff' : '#fde6cf';
    const dark = part === 'day' ? '#cfe3f2' : '#e7b8a6';
    for (let i = 0; i < 2; i++) {
      const cx = x + ((Math.floor(t / 180) + i * 31) % (w + 24)) - 12;
      const cy = y + 12 + i * 9;
      aaEllipse(ctx, cx, cy, 7, 2, dark);
      aaEllipse(ctx, cx - 1, cy - 1, 6, 2, light);
      aaEllipse(ctx, cx + 3, cy - 2, 4, 2, light);
    }
  }
  // distant hills and trees
  const hill = part === 'night' ? ['#18263a', '#203448', '#2a4258'] : part === 'day' ? ['#4f8f4a', '#6aa85a', '#8cc46d'] : ['#5e4d66', '#7a6178', '#97788a'];
  for (let i = 0; i < w; i++) {
    const hy = Math.round(7 + Math.sin((i + 3) / 7) * 2 + Math.sin(i / 3.1));
    vline(ctx, x + i, y + h - hy, hy, hill[1]);
    dot(ctx, x + i, y + h - hy, hill[2]);
    const hy2 = Math.round(3 + Math.sin(i / 5 + 2) * 1.5);
    vline(ctx, x + i, y + h - hy2, hy2, hill[0]);
  }
  for (const tx of [x + 8, x + 37]) {
    aaEllipse(ctx, tx, y + h - 10, 3, 3, hill[0]);
    dot(ctx, tx - 1, y + h - 12, hill[2]);
  }
  // glass reflections
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(x + 4 + i, y + 12 - i, 1, 1);
    ctx.fillRect(x + 6 + i, y + 12 - i, 1, 1);
    ctx.fillRect(x + w / 2 + 4 + i, y + h / 2 + 10 - i, 1, 1);
  }
  ctx.restore();
  // mullions
  rect(ctx, x + w / 2 - 1, y, 3, h, WOOD[1]);
  vline(ctx, x + w / 2, y, h, WOOD[5]);
  rect(ctx, x, y + h / 2 - 1, w, 3, WOOD[1]);
  hline(ctx, x, y + h / 2, w, WOOD[5]);
  // shadow of the top frame on the glass
  shade(ctx, x, y, w, 1, 0.3);
  shade(ctx, x, y, 1, h, 0.25);
  // curtains overlap the window edges
  for (let yy = WIN.y; yy < WIN.y + WIN.h + 6; yy++) curtainRow(ctx, yy, WIN.x - 4, WIN.x + WIN.w + 4);
  drawTiebacks(ctx);
}

export function drawBowl(ctx: Ctx, treat: CoreEmotion | null, bite: number) {
  const { x, y } = BOWL;
  floorShadow(ctx, x, y + 3, 10, 1, 0.3);
  sprite(ctx, [
    '.kkkkkkkkkkkkkkkk.',
    'kwwwwwwwwwwwwwwwwk',
    'kiiiiiiiiiiiiiiiik',
    '.kRRRRRRRRRRRRRrk.',
    '.kRWRRRRRRRRRRRrk.',
    '..kRRRRRRRRRRRrk..',
    '...kkkkkkkkkkkk...',
  ], { k: ROSE[1], w: ROSE[6], i: ROSE[2], R: ROSE[4], r: ROSE[3], W: ROSE[6] }, x - 9, y - 4);
  if (treat) {
    const t = TREATS[treat];
    const rows = bite > 0 ? t.rows.slice(0, Math.max(2, t.rows.length - bite)) : t.rows;
    sprite(ctx, rows, t.palette, x - 5, y - 3 - t.rows.length + (t.rows.length - rows.length));
  }
}

export function drawTreatSprite(ctx: Ctx, treat: CoreEmotion, x: number, y: number) {
  const t = TREATS[treat];
  sprite(ctx, t.rows, t.palette, x, y);
}

export interface Particle {
  kind: 'heart' | 'sparkle' | 'zed' | 'crumb';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color?: string;
}

export function drawParticles(ctx: Ctx, list: readonly Particle[]) {
  for (const p of list) {
    if (p.kind === 'heart') sprite(ctx, HEART, { r: ROSE[4], R: ROSE[6] }, p.x - 2, p.y - 2);
    else if (p.kind === 'sparkle') sprite(ctx, SPARKLE, { y: GOLD[5], Y: '#ffffff' }, p.x - 1, p.y - 1);
    else if (p.kind === 'zed') sprite(ctx, ZED, { z: '#ffffff' }, p.x - 1, p.y - 1);
    else dot(ctx, p.x, p.y, p.color ?? WOOD[5]);
  }
}

/** Animated corner brackets around a hovered or focused object. */
export function drawMarker(ctx: Ctx, r: Rect, t: number) {
  const o = Math.round((Math.sin(t / 180) + 1) * 1);
  const x0 = r.x - 2 - o, y0 = r.y - 2 - o, x1 = r.x + r.w + 1 + o, y1 = r.y + r.h + 1 + o;
  const L = 5;
  for (const [col, d] of [[INK, 1], ['#fff6d8', 0]] as const) {
    hline(ctx, x0 + d, y0 + d, L, col); vline(ctx, x0 + d, y0 + d, L, col);
    hline(ctx, x1 - L + 1 + d, y0 + d, L, col); vline(ctx, x1 + d, y0 + d, L, col);
    hline(ctx, x0 + d, y1 + d, L, col); vline(ctx, x0 + d, y1 - L + 1 + d, L, col);
    hline(ctx, x1 - L + 1 + d, y1 + d, L, col); vline(ctx, x1 + d, y1 - L + 1 + d, L, col);
  }
}

// ---------- lighting ----------

const TINT: Record<DayPart, string | null> = {
  day: null,
  dawn: '#f5dccb',
  dusk: '#e9bfa6',
  night: '#5d6199',
};

let glowCache: HTMLCanvasElement | null = null;
/** Lamp light as stepped rings (posterised, no gradient), added on top with 'lighter'. */
function glow() {
  if (glowCache) return glowCache;
  const r = 64;
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d')!;
  for (const [f, a] of [[1, 0.05], [0.72, 0.06], [0.46, 0.07], [0.24, 0.08]] as const) {
    ellipse(g, r, r, Math.round(r * f), Math.round(r * f * 0.8), `rgba(255,196,120,${a})`);
  }
  glowCache = c;
  return c;
}

export function drawLighting(ctx: Ctx, part: DayPart) {
  const tint = TINT[part];
  if (tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    ctx.restore();
  }
  if (part === 'night' || part === 'dusk') {
    const g = glow();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(g, LAMP.x - g.width / 2, LAMP.y - g.height / 2 + 16);
    ctx.restore();
  } else {
    // sunlight patch from the window on the floor, in two posterised steps
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let y = FLOOR_Y + 2; y < FLOOR_Y + 30; y++) {
      const k = (y - FLOOR_Y) * 0.9;
      ctx.fillStyle = part === 'day' ? 'rgba(255,236,190,0.09)' : 'rgba(255,200,150,0.09)';
      ctx.fillRect(Math.round(WIN.x - 4 + k), y, WIN.w + 8, 1);
      ctx.fillRect(Math.round(WIN.x + 6 + k), y, WIN.w - 12, 1);
    }
    ctx.restore();
  }
}
