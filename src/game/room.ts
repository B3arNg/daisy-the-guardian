// Daisy's room, drawn on a 320x180 logical canvas.
// Static parts are cached in a layer (redrawn when the minute, logs or time of day change);
// the window sky, Daisy, the bowl, particles, markers and lighting are drawn every frame.
import {
  box, digits, digitsWidth, dither, dot, ellipse, hash, hline, line, rect, sprite, vline, type Ctx,
} from './pixel';
import {
  HEART, INK, JAR, LADLE, PAN, PAN_PALETTE, PLANT, PLANT_PALETTE, SPARKLE, SPATULA, TREATS, ZED, jarPalette, MUG,
} from './sprites';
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

const C = {
  ink: INK,
  beam: '#5a3422',
  wall: '#f1d6ae',
  wallStripe: '#eccb9e',
  wallDot: '#e2b48a',
  wallShadow: '#d9b088',
  woodLight: '#e0a96d',
  wood: '#c98f5a',
  woodMid: '#9a6038',
  woodDark: '#6b4026',
  floorA: '#b9794a',
  floorB: '#b07144',
  floorSeam: '#87512f',
  floorGrain: '#a5673d',
  paper: '#fffaf0',
  paperShade: '#efe3cc',
  red: '#e05a5a',
};

// ---------- static layer ----------

export interface StaticInput {
  now: Date;
  logs: readonly EmotionLog[]; // newest first
  week: readonly DayBucket[]; // oldest first, 7 days
}

export function drawStatic(ctx: Ctx, input: StaticInput) {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);
  drawWall(ctx);
  drawFloor(ctx);
  drawRug(ctx);
  drawFridge(ctx);
  drawHangingPlant(ctx);
  drawCounter(ctx);
  drawRail(ctx);
  drawClock(ctx, input.now);
  drawCurtainRod(ctx);
  drawWindowSill(ctx);
  drawCurtains(ctx);
  sprite(ctx, PLANT, PLANT_PALETTE, 104, 110);
  drawCalendar(ctx, input.now, input.week);
  drawShelf(ctx, input.logs);
  drawLamp(ctx);
  drawBed(ctx);
}

function drawWall(ctx: Ctx) {
  rect(ctx, 0, 0, ROOM_W, 96, C.wall);
  for (let x = 0; x < ROOM_W; x += 20) rect(ctx, x + 12, 5, 6, 91, C.wallStripe);
  for (let y = 12; y < 92; y += 14) {
    for (let x = 4; x < ROOM_W; x += 20) {
      const ox = (y / 14) % 2 ? 0 : 0;
      dot(ctx, x + ox + 1, y, C.wallDot);
      dot(ctx, x + ox, y + 1, C.wallDot);
      dot(ctx, x + ox + 2, y + 1, C.wallDot);
      dot(ctx, x + ox + 1, y + 2, C.wallDot);
    }
  }
  rect(ctx, 0, 0, ROOM_W, 4, C.beam);
  hline(ctx, 0, 4, ROOM_W, C.ink);
  dither(ctx, 0, 5, ROOM_W, 2, C.wallShadow);
  // wainscot
  rect(ctx, 0, 96, ROOM_W, 18, C.wood);
  hline(ctx, 0, 96, ROOM_W, C.ink);
  hline(ctx, 0, 97, ROOM_W, C.woodLight);
  hline(ctx, 0, 99, ROOM_W, C.woodMid);
  for (let x = 6; x < ROOM_W; x += 34) {
    box(ctx, x, 101, 28, 11, C.wood, C.woodMid);
    hline(ctx, x + 1, 102, 26, '#d79c64');
  }
  rect(ctx, 0, 114, ROOM_W, 4, '#7a4a2b');
  hline(ctx, 0, 114, ROOM_W, C.woodMid);
  hline(ctx, 0, 117, ROOM_W, C.ink);
}

function drawFloor(ctx: Ctx) {
  for (let row = 0, y = FLOOR_Y; y < ROOM_H; row++, y += 8) {
    rect(ctx, 0, y, ROOM_W, 8, row % 2 ? C.floorB : C.floorA);
    hline(ctx, 0, y, ROOM_W, C.floorSeam);
    hline(ctx, 0, y + 1, ROOM_W, '#c7864f');
    for (let x = (row * 29) % 52; x < ROOM_W; x += 52) vline(ctx, x, y + 1, 7, C.floorSeam);
    for (let i = 0; i < 40; i++) {
      const gx = Math.floor(hash(i, row, 3) * ROOM_W);
      const gy = y + 3 + Math.floor(hash(i, row, 7) * 4);
      hline(ctx, gx, gy, 2 + Math.floor(hash(i, row, 9) * 4), C.floorGrain);
    }
  }
  dither(ctx, 0, FLOOR_Y, ROOM_W, 2, C.floorSeam, 1);
}

function drawRug(ctx: Ctx) {
  const { x, y } = BOWL;
  ellipse(ctx, x, y, 64, 13, C.ink);
  ellipse(ctx, x, y, 63, 12, '#4b6aa3');
  ellipse(ctx, x, y, 58, 10, '#6e8fc9');
  ellipse(ctx, x, y, 53, 8, '#e8c37a');
  ellipse(ctx, x, y, 44, 5, '#d9a95a');
  for (let i = -36; i <= 36; i += 12) {
    dot(ctx, x + i, y - 1, '#b9473f');
    hline(ctx, x + i - 1, y, 3, '#b9473f');
    dot(ctx, x + i, y + 1, '#b9473f');
  }
  for (let i = -4; i <= 4; i += 2) {
    dot(ctx, x - 65, y + i, '#e8c37a');
    dot(ctx, x + 65, y + i, '#e8c37a');
  }
}

function drawFridge(ctx: Ctx) {
  const x = 6, y = 46, w = 31, h = 87;
  box(ctx, x, y, w, h, '#f1ece4', C.ink);
  rect(ctx, x + w - 4, y + 1, 3, h - 2, '#d6cdbf');
  hline(ctx, x + 1, y + 1, w - 5, '#ffffff');
  hline(ctx, x, y + 28, w, C.ink);
  hline(ctx, x + 1, y + 29, w - 2, '#d6cdbf');
  rect(ctx, x + 22, y + 10, 2, 12, '#9aa4ad');
  rect(ctx, x + 22, y + 36, 2, 18, '#9aa4ad');
  vline(ctx, x + 22, y + 10, 12, '#c8d0d6');
  vline(ctx, x + 22, y + 36, 18, '#c8d0d6');
  // magnets and a child's drawing of Daisy
  rect(ctx, x + 5, y + 8, 3, 3, '#e05a5a');
  rect(ctx, x + 11, y + 14, 3, 3, '#6f9be0');
  box(ctx, x + 4, y + 40, 12, 14, C.paper, '#c9b99c');
  ellipse(ctx, x + 10, y + 48, 3, 3, '#c98a4e');
  dot(ctx, x + 9, y + 47, C.ink);
  dot(ctx, x + 11, y + 47, C.ink);
  dot(ctx, x + 7, y + 44, '#f0a3b5');
  dot(ctx, x + 13, y + 44, '#f0a3b5');
  rect(ctx, x + 9, y + 39, 3, 2, '#5fb582');
  rect(ctx, x + 2, y + h - 1, 4, 1, C.ink);
  rect(ctx, x + w - 6, y + h - 1, 4, 1, C.ink);
}

function drawCounter(ctx: Ctx) {
  const x = 37, w = 70;
  // cabinet
  box(ctx, x, 91, w, 42, '#8fbf9f', C.ink);
  hline(ctx, x + 1, 92, w - 2, '#a9d3b6');
  box(ctx, x + 3, 94, w - 6, 7, '#8fbf9f', '#6f9f80');
  rect(ctx, x + w / 2 - 5, 97, 10, 1, '#f6d27a');
  box(ctx, x + 3, 103, w / 2 - 5, 25, '#8fbf9f', '#6f9f80');
  box(ctx, x + w / 2 + 2, 103, w / 2 - 5, 25, '#8fbf9f', '#6f9f80');
  hline(ctx, x + 4, 104, w / 2 - 7, '#a9d3b6');
  hline(ctx, x + w / 2 + 3, 104, w / 2 - 7, '#a9d3b6');
  rect(ctx, x + w / 2 - 5, 114, 2, 3, '#f6d27a');
  rect(ctx, x + w / 2 + 4, 114, 2, 3, '#f6d27a');
  rect(ctx, x + 1, 129, w - 2, 3, '#5d7f68');
  // countertop
  box(ctx, x - 2, 85, w + 4, 7, '#efe7da', C.ink);
  hline(ctx, x - 1, 86, w + 2, '#ffffff');
  hline(ctx, x - 1, 90, w + 2, '#cfc3b0');
  // cutting board with a loaf
  box(ctx, 43, 81, 20, 5, '#d9a066', C.ink);
  hline(ctx, 44, 82, 18, '#e8b77d');
  ellipse(ctx, 52, 79, 6, 3, '#c98a4e');
  hline(ctx, 47, 77, 10, '#e0a96d');
  dot(ctx, 50, 78, '#9a6038');
  dot(ctx, 54, 78, '#9a6038');
  // mixing bowl
  ellipse(ctx, 77, 81, 8, 4, C.ink);
  ellipse(ctx, 77, 81, 7, 3, '#e8eef2');
  rect(ctx, 70, 77, 15, 2, C.ink);
  hline(ctx, 71, 77, 13, '#ffffff');
  hline(ctx, 71, 81, 13, '#e0614f');
  // seed jar
  box(ctx, 90, 73, 11, 13, '#e9d9a0', '#55717a');
  rect(ctx, 89, 71, 13, 3, '#9a6038');
  hline(ctx, 89, 70, 13, C.ink);
  for (let i = 0; i < 12; i++) dot(ctx, 91 + Math.floor(hash(i, 1) * 9), 76 + Math.floor(hash(i, 2) * 8), '#4a3626');
  vline(ctx, 91, 75, 9, '#ffffff');
  sprite(ctx, MUG, { k: C.ink, R: '#e05a5a' }, 64, 80);
}

function drawRail(ctx: Ctx) {
  hline(ctx, 42, 54, 46, C.ink);
  hline(ctx, 42, 55, 46, C.woodMid);
  sprite(ctx, PAN, PAN_PALETTE, 46, 52);
  sprite(ctx, LADLE, { k: C.ink, w: '#c8d0d6' }, 62, 55);
  sprite(ctx, SPATULA, { k: C.ink, w: '#e0a96d' }, 70, 55);
  sprite(ctx, LADLE, { k: C.ink, w: '#c8d0d6' }, 78, 55);
}

function drawClock(ctx: Ctx, now: Date) {
  const cx = 94, cy = 30;
  ellipse(ctx, cx, cy, 9, 9, C.ink);
  ellipse(ctx, cx, cy, 8, 8, C.woodMid);
  ellipse(ctx, cx, cy, 6, 6, '#fff8ec');
  dot(ctx, cx, cy - 5, C.ink);
  dot(ctx, cx, cy + 5, C.ink);
  dot(ctx, cx - 5, cy, C.ink);
  dot(ctx, cx + 5, cy, C.ink);
  const m = now.getMinutes();
  const hr = (now.getHours() % 12) + m / 60;
  const ma = (m / 60) * Math.PI * 2 - Math.PI / 2;
  const ha = (hr / 12) * Math.PI * 2 - Math.PI / 2;
  line(ctx, cx, cy, cx + Math.cos(ma) * 5, cy + Math.sin(ma) * 5, C.ink);
  line(ctx, cx, cy, cx + Math.cos(ha) * 3, cy + Math.sin(ha) * 3, '#e05a5a');
  dot(ctx, cx, cy, C.ink);
}

const WIN = { x: 128, y: 18, w: 60, h: 48 };
const GLASS = { x: WIN.x + 4, y: WIN.y + 4, w: WIN.w - 8, h: WIN.h - 8 };

function drawCurtainRod(ctx: Ctx) {
  hline(ctx, 112, 12, 92, C.ink);
  hline(ctx, 112, 13, 92, C.woodMid);
  rect(ctx, 110, 11, 3, 4, C.ink);
  rect(ctx, 203, 11, 3, 4, C.ink);
}

function drawWindowSill(ctx: Ctx) {
  box(ctx, WIN.x - 4, WIN.y + WIN.h, WIN.w + 8, 5, '#b77845', C.ink);
  hline(ctx, WIN.x - 3, WIN.y + WIN.h + 1, WIN.w + 6, '#d9955a');
  dither(ctx, WIN.x - 3, WIN.y + WIN.h + 5, WIN.w + 6, 2, C.wallShadow);
  // small cactus pot on the sill
  rect(ctx, 175, 58, 6, 6, '#c8643b');
  hline(ctx, 174, 58, 8, '#e07a4c');
  rect(ctx, 177, 51, 3, 7, '#5fa35a');
  dot(ctx, 176, 53, '#5fa35a');
  dot(ctx, 175, 52, '#5fa35a');
  dot(ctx, 180, 55, '#5fa35a');
  dot(ctx, 181, 54, '#5fa35a');
  dot(ctx, 178, 50, '#f0a3b5');
}

function curtainWidth(y: number) {
  if (y < 40) return 14;
  if (y < 50) return Math.round(14 - ((y - 40) / 10) * 7);
  return Math.round(7 + ((y - 50) / 28) * 6);
}

function drawCurtains(ctx: Ctx) {
  for (let y = 14; y < 80; y++) {
    const w = curtainWidth(y);
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 118 : 198 - w;
      hline(ctx, x0, y, w, '#d8606b');
      for (let i = 0; i < w; i++) {
        const col = side === 0 ? i : w - 1 - i;
        if (col % 4 === 2) dot(ctx, x0 + i, y, '#b8475a');
        if (col % 4 === 0) dot(ctx, x0 + i, y, '#ec8a8f');
      }
      dot(ctx, side === 0 ? x0 + w - 1 : x0, y, C.ink);
    }
  }
  hline(ctx, 118, 79, 13, C.ink);
  hline(ctx, 185, 79, 13, C.ink);
  rect(ctx, 118, 47, 8, 3, '#f2c46d');
  rect(ctx, 190, 47, 8, 3, '#f2c46d');
}

function drawCalendar(ctx: Ctx, now: Date, week: readonly DayBucket[]) {
  const x = 206, y = 24, w = 31, h = 35;
  dot(ctx, x + 15, y - 4, C.ink);
  line(ctx, x + 15, y - 4, x + 5, y, C.ink);
  line(ctx, x + 15, y - 4, x + 25, y, C.ink);
  rect(ctx, x + 1, y + 2, w, h, C.wallShadow);
  box(ctx, x, y, w, h, C.paper, C.ink);
  rect(ctx, x + 1, y + 1, w - 2, 6, C.red);
  dot(ctx, x + 6, y, '#3b2418');
  dot(ctx, x + 24, y, '#3b2418');
  const month = String(now.getMonth() + 1);
  digits(ctx, month, x + Math.floor((w - digitsWidth(month)) / 2), y + 1, '#fff2e0');
  const day = String(now.getDate());
  digits(ctx, day, x + Math.floor((w - digitsWidth(day, 2)) / 2), y + 10, C.ink, 2);
  hline(ctx, x + 2, y + 22, w - 4, C.paperShade);
  week.forEach((d, i) => {
    const cx = x + 2 + i * 4;
    const color = d.dominant && isCoreEmotion(d.dominant) ? EMOTION_META[d.dominant].color : '#e6d9bf';
    rect(ctx, cx, y + 25, 3, 5, color);
    if (d.logs.length > 1) dot(ctx, cx + 1, y + 24, color);
    if (i === week.length - 1) hline(ctx, cx, y + 31, 3, C.red);
  });
}

function drawShelf(ctx: Ctx, logs: readonly EmotionLog[]) {
  const x = 248, w = 66;
  for (const py of [44, 76]) {
    rect(ctx, x + 4, py + 3, 3, 4, C.woodDark);
    rect(ctx, x + w - 7, py + 3, 3, 4, C.woodDark);
    dot(ctx, x + 5, py + 7, C.woodDark);
    dot(ctx, x + w - 6, py + 7, C.woodDark);
    box(ctx, x, py, w, 4, C.woodMid, C.ink);
    hline(ctx, x + 1, py + 1, w - 2, C.wood);
    dither(ctx, x, py + 4, w, 1, C.wallShadow);
  }
  const shown = logs.slice(0, SHELF_SLOTS);
  shown.forEach((log, i) => {
    const plank = i < 6 ? 44 : 76;
    const jx = x + 3 + (i % 6) * 10;
    const meta = isCoreEmotion(log.core_emotion) ? EMOTION_META[log.core_emotion] : EMOTION_META.Joy;
    sprite(ctx, JAR, jarPalette(meta.color, meta.dark), jx, plank - 11);
  });
  if (logs.length === 0) {
    // an empty shelf gets a tiny label
    box(ctx, x + 22, 34, 22, 9, C.paper, '#c9b99c');
    hline(ctx, x + 25, 37, 16, '#c9b99c');
    hline(ctx, x + 25, 39, 10, '#c9b99c');
  }
}

function drawLamp(ctx: Ctx) {
  const { x } = LAMP;
  ellipse(ctx, x, 132, 6, 1, C.ink);
  vline(ctx, x, 74, 57, C.ink);
  vline(ctx, x + 1, 74, 57, '#8a5532');
  for (let i = 0; i < 12; i++) {
    const half = 4 + Math.floor(i / 3);
    hline(ctx, x - half, 62 + i, half * 2 + 2, i === 11 ? '#d9a046' : '#f2c46d');
    dot(ctx, x - half - 1, 62 + i, C.ink);
    dot(ctx, x + half + 2, 62 + i, C.ink);
  }
  hline(ctx, x - 4, 61, 10, C.ink);
  hline(ctx, x - 8, 74, 18, C.ink);
}

function drawBed(ctx: Ctx) {
  const { x, y } = BED;
  ellipse(ctx, x, y, 31, 12, C.ink);
  ellipse(ctx, x, y, 30, 11, '#c08a4e');
  for (let j = -10; j <= 10; j += 3) {
    for (let i = -28; i <= 28; i += 4) dot(ctx, x + i + ((j / 3) % 2 ? 2 : 0), y + j, '#9a6a38');
  }
  ellipse(ctx, x, y - 3, 26, 7, C.ink);
  ellipse(ctx, x, y - 3, 25, 6, '#f0a3b5');
  dither(ctx, x - 20, y - 2, 40, 3, '#d9849b');
  ellipse(ctx, x - 15, y - 6, 7, 3, '#fff4e6');
  drawBedFront(ctx);
}

/** The front rim of the basket, drawn again over Daisy when she sleeps in it. */
export function drawBedFront(ctx: Ctx) {
  const { x, y } = BED;
  for (let i = -30; i <= 30; i++) {
    const t = i / 30;
    const yy = Math.round(y + 1 + Math.sqrt(Math.max(0, 1 - t * t)) * 3);
    vline(ctx, x + i, yy, Math.round(y + Math.sqrt(Math.max(0, 1 - t * t)) * 11) - yy + 1, '#c08a4e');
    dot(ctx, x + i, yy, '#d9a066');
    if (i % 4 === 0) dot(ctx, x + i, yy + 3, '#9a6a38');
  }
  ellipse(ctx, x, y + 11, 22, 0, C.ink);
}

function drawHangingPlant(ctx: Ctx) {
  line(ctx, 15, 5, 22, 21, C.ink);
  line(ctx, 29, 5, 22, 21, C.ink);
  ellipse(ctx, 22, 25, 7, 4, C.ink);
  ellipse(ctx, 22, 25, 6, 3, '#e0a96d');
  hline(ctx, 16, 23, 13, '#f0c48c');
  const vines = [[14, 14], [17, 18], [21, 11], [25, 17], [29, 13]];
  for (const [vx, len] of vines) {
    for (let j = 0; j < len; j++) {
      const x = vx + (j % 4 === 1 ? 1 : j % 4 === 3 ? -1 : 0);
      dot(ctx, x, 27 + j, '#3f7d45');
      if (j % 3 === 0) {
        dot(ctx, x - 1, 27 + j, '#5fa35a');
        dot(ctx, x + 1, 28 + j, '#86c26f');
      }
    }
  }
  ellipse(ctx, 22, 21, 6, 2, '#5fa35a');
  dot(ctx, 19, 19, '#86c26f');
  dot(ctx, 24, 19, '#86c26f');
}

function ring(ctx: Ctx, cx: number, cy: number, r0: number, r1: number, color: string) {
  ctx.fillStyle = color;
  for (let y = -r1; y <= r1; y++) {
    for (let x = -r1; x <= r1; x++) {
      const d = Math.hypot(x, y);
      if (d >= r0 && d < r1 + 0.5) ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

/** Hamster wheel; `angle` turns the rungs and spokes while Daisy runs. */
export function drawWheel(ctx: Ctx, angle: number) {
  const { x, y, r } = WHEEL;
  line(ctx, x, y, x - 14, y + r + 5, C.ink);
  line(ctx, x + 1, y, x - 13, y + r + 5, '#9aa4ad');
  line(ctx, x, y, x + 14, y + r + 5, C.ink);
  line(ctx, x + 1, y, x + 15, y + r + 5, '#c8d0d6');
  rect(ctx, x - 17, y + r + 5, 34, 2, C.ink);
  hline(ctx, x - 16, y + r + 5, 32, '#9aa4ad');
  for (let i = 0; i < 6; i++) {
    const a = angle + (i * Math.PI) / 3;
    line(ctx, x, y, x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3), '#b8475a');
  }
  ring(ctx, x, y, r - 1, r + 1, C.ink);
  ring(ctx, x, y, r - 3, r - 1, '#e05a5a');
  ring(ctx, x, y, r - 4, r - 3, C.ink);
  for (let i = 0; i < 20; i++) {
    const a = angle + (i * Math.PI * 2) / 20;
    dot(ctx, Math.round(x + Math.cos(a) * (r - 2)), Math.round(y + Math.sin(a) * (r - 2)), '#f6c0b0');
  }
  ellipse(ctx, x, y, 2, 2, C.ink);
  dot(ctx, x, y, '#f6d27a');
}

/** Lower front of the rim, drawn over Daisy's feet when she is inside. */
export function drawWheelFront(ctx: Ctx) {
  const { x, y, r } = WHEEL;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - r - 2, y + r - 6, r * 2 + 4, 10);
  ctx.clip();
  ring(ctx, x, y, r - 1, r + 1, C.ink);
  ring(ctx, x, y, r - 3, r - 1, '#e05a5a');
  ctx.restore();
}

// ---------- per-frame layers ----------

const SKY: Record<DayPart, string[]> = {
  day: ['#7cc4ec', '#94d0f0', '#b0dcf4', '#cde9f8'],
  dawn: ['#9a86c8', '#e59ab0', '#f6b98e', '#fbd9a8'],
  dusk: ['#5d4c8e', '#b05f8e', '#e9806a', '#f5b06c'],
  night: ['#151a3a', '#1c2350', '#252e62', '#2f3a74'],
};

export function drawWindow(ctx: Ctx, part: DayPart, t: number) {
  const { x, y, w, h } = GLASS;
  const bands = SKY[part];
  const bh = Math.ceil(h / bands.length);
  bands.forEach((c, i) => {
    rect(ctx, x, y + i * bh, w, bh, c);
    if (i > 0) dither(ctx, x, y + i * bh - 1, w, 2, bands[i - 1], i);
  });
  if (part === 'night') {
    for (let i = 0; i < 14; i++) {
      const sx = x + Math.floor(hash(i, 5) * w);
      const sy = y + Math.floor(hash(i, 6) * (h - 12));
      const tw = Math.sin(t / 600 + i * 1.7) > 0.6;
      dot(ctx, sx, sy, tw ? '#ffffff' : '#9aa6d8');
    }
    ellipse(ctx, x + 12, y + 9, 5, 5, '#f4f0d0');
    ellipse(ctx, x + 14, y + 8, 4, 4, bands[0]);
  } else {
    const sun = part === 'day' ? { sx: x + w - 12, sy: y + 9 } : { sx: x + 14, sy: y + h - 12 };
    ellipse(ctx, sun.sx, sun.sy, 5, 5, part === 'day' ? '#fff3b0' : '#ffd27a');
    ellipse(ctx, sun.sx, sun.sy, 3, 3, part === 'day' ? '#ffe066' : '#ffb84d');
    const cloud = part === 'day' ? '#ffffff' : '#fde2c8';
    for (let i = 0; i < 2; i++) {
      const cx = x + ((Math.floor(t / 180) + i * 31) % (w + 24)) - 12;
      const cy = y + 12 + i * 9;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ellipse(ctx, cx, cy, 7, 2, cloud);
      ellipse(ctx, cx + 4, cy - 2, 4, 2, cloud);
      ctx.restore();
    }
  }
  // distant hills and a tree line
  const hill = part === 'night' ? ['#1b2a3a', '#22364a'] : part === 'day' ? ['#6aa25a', '#86bf6c'] : ['#6b5a6e', '#8a6f78'];
  for (let i = 0; i < w; i++) {
    const hy = Math.round(6 + Math.sin(i / 7) * 2 + Math.sin(i / 3.1) * 1);
    vline(ctx, x + i, y + h - hy, hy, hill[1]);
    const hy2 = Math.round(3 + Math.sin(i / 5 + 2) * 1.5);
    vline(ctx, x + i, y + h - hy2, hy2, hill[0]);
  }
  // frame and mullions
  rect(ctx, WIN.x, WIN.y, WIN.w, 4, C.woodMid);
  rect(ctx, WIN.x, WIN.y + WIN.h - 4, WIN.w, 4, C.woodMid);
  rect(ctx, WIN.x, WIN.y, 4, WIN.h, C.woodMid);
  rect(ctx, WIN.x + WIN.w - 4, WIN.y, 4, WIN.h, C.woodMid);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(WIN.x + 0.5, WIN.y + 0.5, WIN.w - 1, WIN.h - 1);
  ctx.strokeRect(GLASS.x - 0.5, GLASS.y - 0.5, GLASS.w + 1, GLASS.h + 1);
  rect(ctx, x + w / 2 - 1, y, 2, h, C.woodMid);
  rect(ctx, x, y + h / 2 - 1, w, 2, C.woodMid);
  hline(ctx, WIN.x + 1, WIN.y + 1, WIN.w - 2, C.woodLight);
  dot(ctx, x + 2, y + 2, '#ffffff');
  dot(ctx, x + 3, y + 3, '#ffffff');
  dot(ctx, x + w / 2 + 2, y + h / 2 + 2, '#ffffff');
  // redraw the curtains over the window edges
  for (let yy = WIN.y; yy < WIN.y + WIN.h; yy++) {
    const cw = curtainWidth(yy);
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 118 : 198 - cw;
      if ((side === 0 && x0 + cw <= WIN.x) || (side === 1 && x0 >= WIN.x + WIN.w)) continue;
      hline(ctx, x0, yy, cw, '#d8606b');
      for (let i = 0; i < cw; i++) {
        const col = side === 0 ? i : cw - 1 - i;
        if (col % 4 === 2) dot(ctx, x0 + i, yy, '#b8475a');
        if (col % 4 === 0) dot(ctx, x0 + i, yy, '#ec8a8f');
      }
      dot(ctx, side === 0 ? x0 + cw - 1 : x0, yy, C.ink);
    }
  }
  rect(ctx, 118, 47, 8, 3, '#f2c46d');
  rect(ctx, 190, 47, 8, 3, '#f2c46d');
}

export function drawBowl(ctx: Ctx, treat: CoreEmotion | null, bite: number) {
  const { x, y } = BOWL;
  ellipse(ctx, x, y + 2, 10, 2, 'rgba(60,30,20,0.35)');
  rect(ctx, x - 9, y - 3, 18, 5, C.ink);
  rect(ctx, x - 8, y - 2, 16, 3, '#e0614f');
  hline(ctx, x - 8, y - 3, 16, '#f6f0e6');
  hline(ctx, x - 7, y + 2, 14, C.ink);
  hline(ctx, x - 7, y, 14, '#b9473f');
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
    if (p.kind === 'heart') sprite(ctx, HEART, { r: '#e0614f' }, p.x - 2, p.y - 2);
    else if (p.kind === 'sparkle') sprite(ctx, SPARKLE, { y: '#fff3b0', Y: '#ffffff' }, p.x - 1, p.y - 1);
    else if (p.kind === 'zed') sprite(ctx, ZED, { z: '#ffffff' }, p.x - 1, p.y - 1);
    else dot(ctx, p.x, p.y, p.color ?? '#c98a4e');
  }
}

/** Animated corner brackets around a hovered or focused object. */
export function drawMarker(ctx: Ctx, r: Rect, t: number) {
  const o = Math.round((Math.sin(t / 180) + 1) * 1);
  const x0 = r.x - 2 - o, y0 = r.y - 2 - o, x1 = r.x + r.w + 1 + o, y1 = r.y + r.h + 1 + o;
  const L = 5;
  for (const [col, d] of [[C.ink, 1], ['#fff6d8', 0]] as const) {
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
    // sunlight patch from the window on the floor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = part === 'day' ? 'rgba(255,240,200,0.10)' : 'rgba(255,200,150,0.10)';
    for (let y = FLOOR_Y + 2; y < FLOOR_Y + 30; y++) {
      const k = (y - FLOOR_Y) * 0.9;
      ctx.fillRect(Math.round(WIN.x - 4 + k), y, WIN.w + 8, 1);
    }
    ctx.restore();
  }
}
