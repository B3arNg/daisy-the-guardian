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
import type { lampBeam } from './lamp';
import { AXLE, type RockingMotion, type RoomPoint } from './roomMotion';
import { PLANTS, type PlantId } from './plants';

export const ROOM_W = 256;
export const ROOM_H = 144;
export const FLOOR_Y = 100;

/** Bitmaps exported from art/room.aseprite. */
export const ROOM_ART = {
  base: '/game/room.png',
  lampLight: '/game/room-lamp-light.png',
  lampShade: '/game/room-lamp-shade.png',
  lampShadeLight: '/game/room-lamp-shade-light.png',
  lampSpillMask: '/game/room-lamp-spill-mask.png',
  eveningFloor: '/game/room-evening-floor.png',
  bedFront: '/game/room-bed-front.png',
  glassMask: '/game/room-glass-mask.png',
  wheelTurn: '/game/room-wheel-turn.png',
  wheelFront: '/game/room-wheel-front.png',
  bowlBody: '/game/room-bowl-body.png',
};

export type HotspotId = 'kitchen' | 'shelf' | 'calendar';
export interface Rect { x: number; y: number; w: number; h: number }

export type RoomObject = HotspotId | 'lamp' | 'wheel' | 'bowl' | PlantId;
export const HOTSPOTS: Record<RoomObject, Rect> = {
  trailingPlant: PLANTS.trailingPlant.leaves,
  uprightPlant: PLANTS.uprightPlant.leaves,
  lamp: { x: 197, y: 40, w: 21, h: 67 },
  kitchen: { x: 4, y: 40, w: 98, h: 70 },
  calendar: { x: 172, y: 36, w: 24, h: 32 },
  shelf: { x: 219, y: 28, w: 37, h: 46 },
  wheel: { x: 15, y: 100, w: 38, h: 38 },
  bowl: { x: 164, y: 96, w: 22, h: 15 },
};

/** Painted food bowl (centre of its rim). */
export const BOWL = { x: 175, y: 102 };
/** Where Daisy stands to eat, to the left of the bowl. */
export const EAT = { x: 164, y: 123 };
/** Daisy's feet when she sleeps in the basket. */
export const BED = { x: 236, y: 111 };
/** Daisy's feet when she runs in the painted wheel. */
export const WHEEL = { x: 34, y: 133 };
export const WALK = { minX: 60, maxX: 212, minY: 113, maxY: 138 };
export const SHELF_SLOTS = 10;

const CLOCK = { x: 72, y: 27 };
const CAL = { x: 174, y: 40, w: 20 };
const SHELVES = [40, 62];
const GLASS = { x: 116, y: 26, w: 52, h: 52 };

// One fleck per loose 9-pixel cell near the two light sources. No spawning, wrapping
// or random flashes when the camera pans or the light passes over the same patch again.
const MOTES = Array.from({ length: 17 * 9 }, (_, i) => ({
  x: 104 + i % 17 * 9 + hash(i, 11) * 7,
  y: 28 + Math.floor(i / 17) * 9 + hash(i, 12) * 7,
  phase: hash(i, 13) * Math.PI * 2,
  speed: 0.18 + hash(i, 14) * 0.16,
  depth: hash(i, 15),
}));
const WINDOW_LIGHT: Record<DayPart, number> = { dawn: 0.62, day: 1, dusk: 0.3, night: 0 };

export function drawRoomDust(ctx: Ctx, seconds: number, part: DayPart, beam: ReturnType<typeof lampBeam> | null) {
  const daylight = WINDOW_LIGHT[part];
  if (!beam && !daylight) return;
  ctx.save();
  for (const mote of MOTES) {
    const t = seconds * mote.speed + mote.phase;
    const x = mote.x + Math.sin(t) * (2 + mote.depth * 2);
    const y = mote.y + Math.cos(t * 0.83 + mote.phase) * 3;
    const lamp = beam?.illumination(x, y) ?? 0;
    // A shallow rake of daylight just inside the panes and across the recess.
    const height = (y - (GLASS.y + GLASS.h * 0.73)) / 26;
    const width = (x - (GLASS.x + GLASS.w * 0.55) + height * 6) / 24;
    const window = daylight * Math.max(0, Math.min(1, 1.32 * (1 - width * width - height * height)));
    const light = Math.max(lamp, window);
    if (light <= 0.015) continue;
    const px = Math.round(x), py = Math.round(y);
    if (window > lamp && mote.depth > 0.58) {
      // A fleck seen against pale glass has a small shaded side as well as a glint.
      ctx.fillStyle = '#8c7962';
      ctx.globalAlpha = light * mote.depth * 0.34;
      ctx.fillRect(px + 1, py + 1, 1, 1);
    }
    ctx.fillStyle = lamp > window ? '#fff1bd' : '#fffdf2';
    ctx.globalAlpha = light * (0.48 + mote.depth * 0.39);
    ctx.fillRect(px, py, 1, 1);
    if (mote.depth > 0.79) {
      ctx.globalAlpha *= 0.36;
      ctx.fillRect(px - 1, py, 1, 1);
    }
  }
  ctx.restore();
}

// ---------- live decor (redrawn when the minute or the logs change) ----------

export interface LiveInput {
  now: Date;
  week: readonly DayBucket[]; // oldest first, 7 days
}

export function drawLiveDecor(ctx: Ctx, { now, week }: LiveInput) {
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);
  drawClockHands(ctx, now);
  drawCalendarInk(ctx, now, week);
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

export function jarFoot(index: number) {
  return { x: 225 + index % 5 * 7, y: SHELVES[index < 5 ? 0 : 1] };
}

export function jarAt(x: number, y: number, count: number) {
  const col = Math.floor((x - 222) / 7);
  const row = SHELVES.findIndex(foot => y >= foot - 10 && y < foot + 1);
  const index = row * 5 + col;
  return row >= 0 && col >= 0 && col < 5 && index < count ? index : -1;
}

const jarArt = new Map<CoreEmotion, HTMLCanvasElement>();
function paintedJar(core: CoreEmotion) {
  const cached = jarArt.get(core);
  if (cached) return cached;
  const jar = document.createElement('canvas');
  jar.width = 6;
  jar.height = 10;
  const r = rampOf(EMOTION_META[core].color);
  // Cork, glass shoulder, translucent well, meniscus and thick coloured foot.
  sprite(jar.getContext('2d')!, [
    '..ccs.', '.cCcs.', '..gsg.', '.hwggs', 'hw..gs',
    'hwmmfs', 'hwmffs', 'hffFfs', '.gFFds', '.shgs.',
  ], {
    c: '#b17b50', C: '#deb181', s: '#87684f', g: '#b6afa0', h: '#a19a88',
    w: '#fff1d0', m: r[3], f: r[2], F: r[1], d: '#837665',
  }, 0, 0);
  jarArt.set(core, jar);
  return jar;
}

export function drawJars(ctx: Ctx, logs: readonly EmotionLog[], rocking: ReadonlyMap<string, RockingMotion>) {
  if (logs.length === 0) {
    rect(ctx, 228, 33, 14, 6, PAPER[1]);
    rect(ctx, 229, 34, 12, 4, PAPER[3]);
    hline(ctx, 230, 35, 9, PAPER[1]);
  }
  for (let i = 0; i < Math.min(logs.length, SHELF_SLOTS); i++) {
    const log = logs[i];
    const { x, y } = jarFoot(i);
    const angle = rocking.get(log.id)?.value ?? 0;
    shade(ctx, x - 2, y, 6, 1, 0.22);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(paintedJar(isCoreEmotion(log.core_emotion) ? log.core_emotion : 'Joy'), -3, -10);
    ctx.restore();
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

export function drawWheel(ctx: Ctx, turn: HTMLImageElement, frame: HTMLImageElement, angle: number) {
  ctx.save();
  ctx.translate(AXLE.x + 0.5, AXLE.y + 0.5);
  ctx.rotate(angle);
  ctx.drawImage(turn, 17, 103, 33, 33, -16.5, -16.5, 33, 33);
  ctx.restore();
  // Short seams in the rim turn under the fixed light. Keep the hoop and its wear marks.
  for (let i = 0; i < 9; i++) {
    const a = angle + i * Math.PI * 2 / 9;
    const c = Math.cos(a), s = Math.sin(a);
    const x = 34 + 15.8 * c, y = 119 + 15.7 * s;
    dot(ctx, x, y, c - s > 0.5 ? '#db8b6c' : '#994b40');
    dot(ctx, x + c, y + s, c - s > 0.5 ? '#bd7158' : '#874037');
  }
  ctx.drawImage(frame, 15, 115, 38, 26, 15, 115, 38, 26);
}

/** Food shares the dish pivot at (175, 108). The exposed part retreats into the well. */
export function foodBounds(core: CoreEmotion, bite: number, angle = 0): Rect {
  const rows = TREATS[core].rows;
  const h = Math.max(2, rows.length - bite);
  return { x: BOWL.x - 5 - (bite ? 2 : 0) - Math.round(angle * 6), y: BOWL.y + 1 - h, w: rows[0].length, h };
}

export function touchesFood(point: RoomPoint, core: CoreEmotion, bite: number, angle: number) {
  const bounds = foodBounds(core, bite, angle);
  const dx = point.x - BOWL.x, dy = point.y - (BOWL.y + 6);
  const x = Math.floor(BOWL.x + dx * Math.cos(angle) + dy * Math.sin(angle) - bounds.x);
  const y = Math.floor(BOWL.y + 6 - dx * Math.sin(angle) + dy * Math.cos(angle) - bounds.y);
  return x >= 0 && x < bounds.w && y >= 0 && y < bounds.h && TREATS[core].rows[y][x] !== '.';
}

const treatArt = new Map<CoreEmotion, HTMLCanvasElement>();
export function drawBowl(ctx: Ctx, body: HTMLImageElement, angle: number, treat: CoreEmotion | null, bite: number) {
  ellipse(ctx, 175, 108, 8, 1, 'rgba(85,45,30,.22)');
  ctx.save();
  ctx.translate(175, 108);
  ctx.rotate(angle);
  ctx.drawImage(body, 166, 98, 18, 11, -9, -10, 18, 11);
  if (treat) {
    let art = treatArt.get(treat);
    if (!art) {
      const { rows, palette } = TREATS[treat];
      art = document.createElement('canvas');
      art.width = rows[0].length;
      art.height = rows.length;
      sprite(art.getContext('2d')!, rows, palette, 0, 0);
      treatArt.set(treat, art);
    }
    const { x, y, w, h } = foodBounds(treat, bite, angle);
    ctx.drawImage(art, 0, 0, w, h, x - BOWL.x, y - (BOWL.y + 6), w, h);
    // The near lip occludes the food at the bottom of the well.
    ctx.drawImage(body, 166, 103, 18, 6, -9, -5, 18, 6);
  }
  ctx.restore();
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
