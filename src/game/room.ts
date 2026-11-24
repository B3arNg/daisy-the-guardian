// Daisy's room at runtime. The static art (walls, furniture, window frame, curtains) is the
// bitmap exported from art/room.aseprite (npm run art) and drawn by RoomScene; this module draws
// what changes: the sky behind the window glass, clock hands, calendar date and week, jars on
// the shelf, the wheel, the bowl, particles, the hover marker and the time-of-day lighting.
import {
  aaEllipse, digits, digitsWidth, dither, dot, ellipse, floorShadow, hash, hline, line, rect, shade,
  shadedRing, sprite, vline, type Ctx,
} from './pixel';
import { HEART, SPARKLE, TREATS, ZED } from './sprites';
import { GOLD, INK, PAPER, ROSE, STEEL, WOOD, rampOf } from './palette';
import { EMOTION_META, isCoreEmotion, type CoreEmotion } from './emotionMeta';
import type { DayBucket, DayPart, EmotionLog } from './stats';

export const ROOM_W = 320;
export const ROOM_H = 180;
export const FLOOR_Y = 118;

/** Bitmaps exported from art/room.aseprite. */
export const ROOM_ART = { base: '/game/room.png', bedFront: '/game/room-bed-front.png' };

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

// ---------- live decor (redrawn when the minute or the logs change) ----------

export interface LiveInput {
  now: Date;
  logs: readonly EmotionLog[]; // newest first
  week: readonly DayBucket[]; // oldest first, 7 days
}

export function drawLiveDecor(ctx: Ctx, { now, logs, week }: LiveInput) {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);
  drawClockHands(ctx, now);
  drawCalendarInk(ctx, now, week);
  drawJars(ctx, logs);
}

function drawClockHands(ctx: Ctx, now: Date) {
  const cx = 94, cy = 30;
  const m = now.getMinutes();
  const hr = (now.getHours() % 12) + m / 60;
  const ma = (m / 60) * Math.PI * 2 - Math.PI / 2;
  const ha = (hr / 12) * Math.PI * 2 - Math.PI / 2;
  line(ctx, cx, cy, cx + Math.cos(ma) * 4, cy + Math.sin(ma) * 4, INK);
  line(ctx, cx, cy, cx + Math.cos(ha) * 3, cy + Math.sin(ha) * 3, ROSE[2]);
  dot(ctx, cx, cy, GOLD[3]);
}

function drawCalendarInk(ctx: Ctx, now: Date, week: readonly DayBucket[]) {
  const x = 206, y = 24, w = 31;
  const month = String(now.getMonth() + 1);
  digits(ctx, month, x + Math.floor((w - digitsWidth(month)) / 2), y + 2, ROSE[6]);
  const day = String(now.getDate());
  const dx = x + Math.floor((w - digitsWidth(day, 2)) / 2);
  digits(ctx, day, dx + 1, y + 11, PAPER[1], 2);
  digits(ctx, day, dx, y + 10, INK, 2);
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

function drawJars(ctx: Ctx, logs: readonly EmotionLog[]) {
  const x = 248;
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

/** Sky, sun or moon, clouds and hills inside the window glass; drawn before the room bitmap. */
export function drawWindowSky(ctx: Ctx, part: DayPart, t: number) {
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
  ctx.restore();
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
