// Daisy's room at runtime, 256x144 logical pixels. The painted room is the bitmap exported from
// art/room.aseprite (npm run art): `room.png`, the basket front drawn over a sleeping Daisy
// (`room-bed-front.png`) and the window glass mask (`room-glass-mask.png`). This module draws
// what changes: the dusk and night sky behind the glass, clock hands, calendar date and week,
// jars on the shelves, the treat in the bowl, particles, the hover marker and the lighting.
import { digits, digitsWidth, dither, dot, ellipse, hash, hline, line, rect, shade, sprite, type Ctx } from './pixel';
import { HEART, SPARKLE, TREATS, ZED } from './sprites';
import { GOLD, INK, PAPER, ROSE, WOOD, rampOf } from './palette';
import { EMOTION_META, isCoreEmotion, type CoreEmotion } from './emotionMeta';
import type { DayBucket, DayPart, EmotionLog } from './stats';

export const ROOM_W = 256;
export const ROOM_H = 144;
export const FLOOR_Y = 100;

/** Bitmaps exported from art/room.aseprite. */
export const ROOM_ART = {
  base: '/game/room.png',
  eveningFloor: '/game/room-evening-floor.png',
  bedFront: '/game/room-bed-front.png',
  glassMask: '/game/room-glass-mask.png',
};

export type HotspotId = 'kitchen' | 'shelf' | 'calendar';
export interface Rect { x: number; y: number; w: number; h: number }

export type RoomObject = HotspotId | 'lamp';
export const HOTSPOTS: Record<RoomObject, Rect> = {
  lamp: { x: 197, y: 40, w: 21, h: 67 },
  kitchen: { x: 4, y: 40, w: 98, h: 70 },
  calendar: { x: 172, y: 36, w: 24, h: 32 },
  shelf: { x: 219, y: 30, w: 37, h: 44 },
};

/** Painted food bowl (centre of its rim). */
export const BOWL = { x: 175, y: 102 };
/** Where Daisy stands to eat, to the left of the bowl. */
export const EAT = { x: 160, y: 112 };
/** Daisy's feet when she sleeps in the basket. */
export const BED = { x: 236, y: 111 };
/** Daisy's feet when she runs in the painted wheel. */
const DRUM = { x: 34, y: 105, rx: 27, ry: 31 };
export const WHEEL = { x: DRUM.x, y: DRUM.y + DRUM.ry - 1 };
export const LAMP = { x: 208, y: 53 };
export const WALK = { minX: 60, maxX: 212, minY: 113, maxY: 138 };
export const SHELF_SLOTS = 10;

const CLOCK = { x: 72, y: 27 };
const CAL = { x: 174, y: 40, w: 20 };
const SHELVES = [40, 62];
const GLASS = { x: 116, y: 26, w: 52, h: 52 };

// ---------- live decor (redrawn when the minute or the logs change) ----------

export interface LiveInput {
  now: Date;
  logs: readonly EmotionLog[]; // newest first
  week: readonly DayBucket[]; // oldest first, 7 days
}

export function drawLiveDecor(ctx: Ctx, { now, logs, week }: LiveInput) {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);
  drawWheelBody(ctx);
  drawClockHands(ctx, now);
  drawCalendarInk(ctx, now, week);
  drawJars(ctx, logs);
}

function drawClockHands(ctx: Ctx, now: Date) {
  const { x, y } = CLOCK;
  const m = now.getMinutes();
  const hr = (now.getHours() % 12) + m / 60;
  const ma = (m / 60) * Math.PI * 2 - Math.PI / 2;
  const ha = (hr / 12) * Math.PI * 2 - Math.PI / 2;
  line(ctx, x, y, x + Math.cos(ma) * 4.5, y + Math.sin(ma) * 4.5, '#6b4a3a');
  line(ctx, x, y, x + Math.cos(ha) * 3, y + Math.sin(ha) * 3, '#8a3a32');
  dot(ctx, x, y, GOLD[2]);
}

function drawCalendarInk(ctx: Ctx, now: Date, week: readonly DayBucket[]) {
  const { x, y, w } = CAL;
  const month = String(now.getMonth() + 1);
  digits(ctx, month, x + Math.floor((w - digitsWidth(month)) / 2), y, '#fff1e0');
  const day = String(now.getDate());
  const dx = x + Math.floor((w - digitsWidth(day, 2)) / 2);
  digits(ctx, day, dx, y + 8, '#5a3a32', 2);
  week.forEach((d, i) => {
    const cx = x + 3 + i * 2;
    const meta = d.dominant && isCoreEmotion(d.dominant) ? EMOTION_META[d.dominant] : null;
    rect(ctx, cx, y + 20, 2, 3, meta ? rampOf(meta.color)[2] : '#e6d6b8');
    if (meta) dot(ctx, cx, y + 20, rampOf(meta.color)[3]);
    if (i === week.length - 1) hline(ctx, cx, y + 23, 2, ROSE[3]);
  });
}

const JAR = [
  '.llll.',
  'kkkkkk',
  'kwgggk',
  'kwfffk',
  'kffFFk',
  'kFFFFk',
  '.kkkk.',
];

function drawJars(ctx: Ctx, logs: readonly EmotionLog[]) {
  logs.slice(0, SHELF_SLOTS).forEach((log, i) => {
    const plank = SHELVES[i < 5 ? 0 : 1];
    const jx = 222 + (i % 5) * 7;
    const meta = isCoreEmotion(log.core_emotion) ? EMOTION_META[log.core_emotion] : EMOTION_META.Joy;
    const r = rampOf(meta.color);
    shade(ctx, jx + 1, plank - 1, 5, 1, 0.22);
    sprite(ctx, JAR, { l: WOOD[3], k: '#6d7d86', w: '#ffffff', g: '#dcecef', f: r[3], F: r[2] }, jx, plank - 7);
  });
  if (logs.length === 0) {
    rect(ctx, 228, 33, 14, 6, PAPER[1]);
    rect(ctx, 229, 34, 12, 4, PAPER[3]);
    hline(ctx, 230, 35, 9, PAPER[1]);
  }
}

// ---------- per-frame layers ----------

const SKY: Record<DayPart, string[]> = {
  day: [],
  dawn: ['#8a7cc0', '#c690b8', '#eba3a6', '#f6bd91', '#fbdcab'],
  dusk: ['#4a3e82', '#7c4d8d', '#b2598a', '#e47c6a', '#f4ad6b'],
  night: ['#11143a', '#171c48', '#1d2556', '#242e66', '#2c3973'],
};

/**
 * Sky seen through the window at dawn, dusk and night, drawn into `ctx` (a scratch canvas) and
 * later clipped to the glass mask. The painted daytime sky in the bitmap is used as is.
 */
export function drawWindowSky(ctx: Ctx, part: DayPart, t: number) {
  if (part === 'day') return false;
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
      const sy = y + Math.floor(hash(i, 6) * (h - 18));
      dot(ctx, sx, sy, Math.sin(t / 600 + i * 1.7) > 0.6 ? '#ffffff' : '#9aa6d8');
    }
    ellipse(ctx, x + 16, y + 12, 4, 4, '#f6f1d2');
    ellipse(ctx, x + 18, y + 11, 3, 3, bands[0]);
  } else {
    ellipse(ctx, x + 14, y + h - 18, 4, 4, '#ffcf7a');
  }
  const hill = part === 'night' ? ['#18263a', '#203448'] : ['#5e4d66', '#7a6178'];
  for (let i = 0; i < w; i++) {
    const hy = Math.round(12 + Math.sin((i + 3) / 7) * 2 + Math.sin(i / 3.1));
    rect(ctx, x + i, y + h - 14 - hy + 12, 1, hy, hill[1]);
    const hy2 = Math.round(6 + Math.sin(i / 5 + 2) * 1.5);
    rect(ctx, x + i, y + h - 14 - hy2 + 12, 1, hy2, hill[0]);
  }
  return true;
}

// Closed back and recessed running surface, behind the hamster.
function drawWheelBody(ctx: Ctx) {
  const { x, y, rx, ry } = DRUM;
  ellipse(ctx, x - 3, y, rx + 2, ry + 1, '#683c33');
  ellipse(ctx, x - 3, y - 1, rx + 1, ry, '#b86452');
  ellipse(ctx, x, y, rx + 1, ry + 1, '#784337');
  ellipse(ctx, x, y - 1, rx, ry, '#e8a076');
  ellipse(ctx, x, y, rx - 1, ry - 1, '#a45846');
  ellipse(ctx, x, y, rx - 2, ry - 2, '#75483e');
  ellipse(ctx, x - 1, y - 1, rx - 4, ry - 5, '#925e4c');
  ellipse(ctx, x - 3, y - 2, rx - 6, ry - 7, '#b77a5b');
}

export function drawWheelTread(ctx: Ctx, angle: number) {
  const { x, y, rx, ry } = DRUM;
  for (let i = 0; i < 18; i++) {
    const phase = angle + i * (Math.PI * 2 / 18);
    const dx = Math.cos(phase), dy = Math.sin(phase);
    if (i % 3 === 0) {
      line(ctx, x - 3, y - 2, x - 3 + (rx - 7) * dx, y - 2 + (ry - 8) * dy, '#9c654f');
    }
    line(ctx, x - 2 + (rx - 5) * dx, y - 1 + (ry - 5) * dy,
      x + (rx - 3) * dx, y + (ry - 3) * dy, '#d99a72');
  }
  ellipse(ctx, x - 3, y - 2, 3, 3, '#85513f');
  dot(ctx, x - 4, y - 3, '#efbf87');
}

// The near lip crosses the paws only while Daisy occupies the drum.
export function drawWheelLip(ctx: Ctx) {
  const { x, y, rx, ry } = DRUM;
  for (let dx = -rx + 1; dx < rx; dx++) {
    const curve = Math.sqrt(1 - (dx / rx) ** 2);
    const edge = Math.round(y + ry * curve);
    rect(ctx, x + dx, edge - 3, 1, 2, '#df9770');
    rect(ctx, x + dx, edge - 1, 1, 2, '#a45846');
  }
}

export function drawTreatInBowl(ctx: Ctx, treat: CoreEmotion, bite: number) {
  const t = TREATS[treat];
  const rows = bite > 0 ? t.rows.slice(0, Math.max(2, t.rows.length - bite)) : t.rows;
  sprite(ctx, rows, t.palette, BOWL.x - 5, BOWL.y - t.rows.length + (t.rows.length - rows.length));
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
    if (p.kind === 'heart') sprite(ctx, HEART, { r: ROSE[4] }, p.x - 2, p.y - 2);
    else if (p.kind === 'sparkle') sprite(ctx, SPARKLE, { y: GOLD[5], Y: '#ffffff' }, p.x - 1, p.y - 1);
    else if (p.kind === 'zed') sprite(ctx, ZED, { z: '#ffffff' }, p.x - 1, p.y - 1);
    else dot(ctx, p.x, p.y, p.color ?? WOOD[5]);
  }
}

/** Animated corner brackets around a hovered or focused object. */
export function drawMarker(ctx: Ctx, r: Rect, t: number) {
  const o = Math.round((Math.sin(t / 180) + 1) * 1);
  const x0 = r.x - 2 - o, y0 = r.y - 2 - o, x1 = r.x + r.w + 1 + o, y1 = r.y + r.h + 1 + o;
  const L = 4;
  for (const [col, d] of [[INK, 1], ['#fff6d8', 0]] as const) {
    hline(ctx, x0 + d, y0 + d, L, col); rect(ctx, x0 + d, y0 + d, 1, L, col);
    hline(ctx, x1 - L + 1 + d, y0 + d, L, col); rect(ctx, x1 + d, y0 + d, 1, L, col);
    hline(ctx, x0 + d, y1 + d, L, col); rect(ctx, x0 + d, y1 - L + 1 + d, 1, L, col);
    hline(ctx, x1 - L + 1 + d, y1 + d, L, col); rect(ctx, x1 + d, y1 - L + 1 + d, 1, L, col);
  }
}

// ---------- lighting ----------

const TINT: Record<DayPart, string | null> = {
  day: null,
  dawn: '#f5dccb',
  dusk: '#e9bfa6',
  night: '#5d6199',
};

// The shade is centred at (208, 53) in the 256 x 144 painting.
const LIGHT_RADIUS = 100;
const lightingCache = new Map<DayPart, HTMLCanvasElement>();

function litRoomFilter(part: DayPart) {
  const cached = lightingCache.get(part);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = ROOM_W;
  canvas.height = ROOM_H;
  const g = canvas.getContext('2d')!;
  const tint = TINT[part] ?? '#ffffff';
  const field = g.createRadialGradient(LAMP.x, LAMP.y, 0, LAMP.x, LAMP.y, LIGHT_RADIUS);
  // Allow the original paint colours to show through near the bulb. At the edge
  // the room receives only the ambient tint for the current time of day.
  field.addColorStop(0, '#fffaf0');
  field.addColorStop(0.22, '#fff2df');
  field.addColorStop(1, tint);
  g.fillStyle = field;
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  lightingCache.set(part, canvas);
  return canvas;
}

let warmLight: CanvasGradient | null = null;

export function drawLighting(ctx: Ctx, part: DayPart, lampOn: boolean) {
  const tint = TINT[part];
  if (!lampOn && !tint) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  if (lampOn) {
    if (tint) ctx.drawImage(litRoomFilter(part), 0, 0);
    if (!warmLight) {
      warmLight = ctx.createRadialGradient(LAMP.x, LAMP.y, 0, LAMP.x, LAMP.y, LIGHT_RADIUS);
      warmLight.addColorStop(0, 'rgba(255,210,137,0.52)');
      warmLight.addColorStop(0.36, 'rgba(255,205,132,0.19)');
      warmLight.addColorStop(1, 'rgba(255,205,132,0)');
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = warmLight;
  } else {
    ctx.fillStyle = tint!;
  }
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  ctx.restore();
}
