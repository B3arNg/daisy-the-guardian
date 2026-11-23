// The front of Daisy's house, used behind the sign-in form. 320x180 logical pixels.
import { box, dither, dot, ellipse, hash, hline, rect, vline, type Ctx } from './pixel';
import { INK } from './sprites';
import type { DayPart } from './stats';

export const OUT_W = 320;
export const OUT_H = 180;
export const HOUSE_FOCUS_X = 106;
/** Extra sky rows above the scene so tall or wide screens can be covered without stretching. */
export const SKY_EXTRA = 120;

export function drawSkyExtension(ctx: Ctx, part: DayPart) {
  const top = SKY[part][0];
  rect(ctx, 0, 0, OUT_W, SKY_EXTRA, top);
  if (part === 'night') {
    for (let i = 0; i < 70; i++) {
      dot(ctx, Math.floor(hash(i, 51) * OUT_W), Math.floor(hash(i, 52) * SKY_EXTRA), hash(i, 53) > 0.8 ? '#ffffff' : '#8f9ad0');
    }
  }
}

const SKY: Record<DayPart, string[]> = {
  day: ['#6db8e6', '#7cc4ec', '#94d0f0', '#b0dcf4', '#cde9f8', '#e2f2fa'],
  dawn: ['#6e64a8', '#9a86c8', '#c98fb6', '#e59ab0', '#f6b98e', '#fbd9a8'],
  dusk: ['#3d3470', '#5d4c8e', '#8a568e', '#b05f8e', '#e9806a', '#f5b06c'],
  night: ['#0f1230', '#151a3a', '#1a2048', '#1f2756', '#252e62', '#2c3670'],
};

const WINDOW = { x: 82, y: 94, r: 15 };
const DOOR = { x: 113, y: 100, w: 24, h: 40 };
const LANTERN = { x: 144, y: 104 };

export function drawOutsideStatic(ctx: Ctx, part: DayPart) {
  const night = part === 'night';
  // sky
  const bands = SKY[part];
  const bh = 20;
  bands.forEach((c, i) => {
    rect(ctx, 0, i * bh, OUT_W, bh, c);
    if (i > 0) dither(ctx, 0, i * bh - 1, OUT_W, 2, bands[i - 1], i);
  });
  rect(ctx, 0, bands.length * bh, OUT_W, OUT_H, bands[bands.length - 1]);
  if (night) {
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(hash(i, 11) * OUT_W);
      const y = Math.floor(hash(i, 12) * 95);
      dot(ctx, x, y, hash(i, 13) > 0.8 ? '#ffffff' : '#8f9ad0');
    }
    ellipse(ctx, 30, 22, 10, 10, '#f4f0d0');
    ellipse(ctx, 34, 20, 8, 8, bands[1]);
  } else {
    const sx = part === 'day' ? 34 : 24;
    const sy = part === 'day' ? 26 : 92;
    ellipse(ctx, sx, sy, 12, 12, part === 'day' ? '#fff3b0' : '#ffd27a');
    ellipse(ctx, sx, sy, 8, 8, part === 'day' ? '#ffe066' : '#ffb84d');
  }
  // hills
  const far = night ? '#1e2b44' : part === 'day' ? '#7fb36a' : '#7a6380';
  const near = night ? '#22384a' : part === 'day' ? '#6aa25a' : '#6b5a6e';
  for (let x = 0; x < OUT_W; x++) {
    const h1 = Math.round(28 + Math.sin(x / 31) * 8 + Math.sin(x / 13) * 3);
    vline(ctx, x, 126 - h1, h1, far);
    const h2 = Math.round(14 + Math.sin(x / 23 + 1) * 5);
    vline(ctx, x, 130 - h2, h2, near);
  }
  // tree on the right
  rect(ctx, 286, 84, 7, 50, night ? '#2b1d1a' : '#6b4026');
  ellipse(ctx, 289, 74, 26, 20, night ? '#1b3a2c' : '#3f7d45');
  ellipse(ctx, 280, 66, 14, 11, night ? '#22463a' : '#5fa35a');
  ellipse(ctx, 300, 70, 12, 10, night ? '#22463a' : '#5fa35a');
  // ground
  rect(ctx, 0, 130, OUT_W, 50, night ? '#2e4a35' : '#5f9a4f');
  for (let i = 0; i < 140; i++) {
    const x = Math.floor(hash(i, 21) * OUT_W);
    const y = 132 + Math.floor(hash(i, 22) * 46);
    dot(ctx, x, y, night ? '#3b5c42' : '#78b464');
    dot(ctx, x + 1, y - 1, night ? '#3b5c42' : '#78b464');
  }
  // path from the door
  for (let y = 141; y < OUT_H; y++) {
    const half = Math.round(10 + (y - 141) * 0.5);
    hline(ctx, DOOR.x + DOOR.w / 2 - half, y, half * 2, night ? '#6e5a48' : '#c9a06a');
  }
  for (let i = 0; i < 18; i++) {
    const y = 144 + Math.floor(hash(i, 31) * 34);
    const x = DOOR.x + DOOR.w / 2 - 8 + Math.floor(hash(i, 32) * 16);
    rect(ctx, x, y, 3, 2, night ? '#8a7560' : '#e0bd88');
  }
  drawHouse(ctx, part);
  drawFence(ctx, night);
  // mailbox
  rect(ctx, 196, 118, 2, 22, '#6b4026');
  box(ctx, 189, 110, 16, 9, '#e05a5a', INK);
  hline(ctx, 190, 111, 14, '#f08a7a');
  rect(ctx, 204, 104, 1, 7, INK);
  rect(ctx, 205, 104, 4, 3, '#f6d27a');
}

function drawHouse(ctx: Ctx, part: DayPart) {
  const night = part === 'night';
  const x0 = 52, x1 = 162, y0 = 70, y1 = 141;
  // walls
  box(ctx, x0, y0, x1 - x0, y1 - y0, '#c98f5a', INK);
  for (let y = y0 + 5; y < y1; y += 5) hline(ctx, x0 + 1, y, x1 - x0 - 2, '#ad7647');
  for (let y = y0 + 1; y < y1; y += 5) hline(ctx, x0 + 1, y, x1 - x0 - 2, '#dba26b');
  // chimney
  box(ctx, 136, 34, 12, 26, '#a0523d', INK);
  for (let y = 38; y < 58; y += 4) hline(ctx, 137, y, 10, '#7f3e2e');
  rect(ctx, 134, 32, 16, 4, '#5a3422');
  // roof
  for (let y = 30; y <= 74; y++) {
    const t = (y - 30) / 44;
    const half = Math.round(8 + t * 58);
    const cx = 107;
    hline(ctx, cx - half, y, half * 2, (y - 30) % 6 < 3 ? '#b8475a' : '#a63f52');
    dot(ctx, cx - half - 1, y, INK);
    dot(ctx, cx + half, y, INK);
    if ((y - 30) % 6 === 5) for (let x = cx - half + ((y / 6) % 2 ? 0 : 3); x < cx + half; x += 6) dot(ctx, x, y, '#7f2d3e');
  }
  hline(ctx, 99, 29, 16, INK);
  hline(ctx, 40, 75, 134, INK);
  hline(ctx, 41, 74, 132, '#e07a8a');
  // round window with warm light
  ellipse(ctx, WINDOW.x, WINDOW.y, WINDOW.r + 2, WINDOW.r + 2, INK);
  ellipse(ctx, WINDOW.x, WINDOW.y, WINDOW.r + 1, WINDOW.r + 1, '#6b4026');
  ellipse(ctx, WINDOW.x, WINDOW.y, WINDOW.r - 1, WINDOW.r - 1, night || part === 'dusk' ? '#ffd98a' : '#f6e3b8');
  // flower box
  box(ctx, 64, 112, 36, 6, '#9a6038', INK);
  for (let i = 0; i < 8; i++) {
    const fx = 67 + i * 4;
    vline(ctx, fx, 108, 4, '#3f7d45');
    dot(ctx, fx, 107, ['#e05a5a', '#f6d27a', '#f0a3b5', '#ffffff'][i % 4]);
  }
  // door with an arched top
  const { x, y, w, h } = DOOR;
  box(ctx, x - 2, y - 2, w + 4, h + 2, '#6b4026', INK);
  rect(ctx, x, y, w, h, '#7a4a2b');
  for (let i = 0; i < w; i += 6) vline(ctx, x + i, y, h, '#5e3820');
  ellipse(ctx, x + w / 2, y, w / 2 + 2, 6, INK);
  ellipse(ctx, x + w / 2, y, w / 2, 5, '#7a4a2b');
  rect(ctx, x, y, w, 1, '#7a4a2b');
  rect(ctx, x + w - 6, y + 20, 2, 2, '#f6d27a');
  // little round peephole and a paw plaque
  ellipse(ctx, x + w / 2, y + 8, 2, 2, night ? '#ffd98a' : '#d6eef7');
  box(ctx, x + 4, y - 14, 16, 8, '#e0a96d', INK);
  rect(ctx, x + 10, y - 11, 4, 3, '#6b4026');
  dot(ctx, x + 9, y - 12, '#6b4026');
  dot(ctx, x + 11, y - 13, '#6b4026');
  dot(ctx, x + 13, y - 13, '#6b4026');
  dot(ctx, x + 15, y - 12, '#6b4026');
  // doormat
  rect(ctx, x - 2, y + h, w + 4, 3, '#c8643b');
  // lantern
  vline(ctx, LANTERN.x, LANTERN.y - 8, 6, INK);
  box(ctx, LANTERN.x - 3, LANTERN.y - 2, 7, 9, night || part === 'dusk' ? '#ffd27a' : '#f2e2b0', INK);
  hline(ctx, LANTERN.x - 3, LANTERN.y - 3, 7, INK);
}

function drawFence(ctx: Ctx, night: boolean) {
  const c = night ? '#a8a08f' : '#f1e6d0';
  const s = night ? '#7d7668' : '#c9b99c';
  for (let x = 170; x < OUT_W; x += 11) {
    rect(ctx, x, 120, 5, 20, c);
    dot(ctx, x + 2, 119, c);
    vline(ctx, x + 4, 120, 20, s);
    vline(ctx, x - 1, 120, 20, INK);
  }
  rect(ctx, 168, 125, OUT_W - 168, 2, c);
  rect(ctx, 168, 133, OUT_W - 168, 2, c);
}

/** Smoke, fireflies, window glow and Daisy peeking. `daisy` is the sprite sheet (frame 0 or 1). */
export function drawOutsideDynamic(ctx: Ctx, part: DayPart, t: number, daisy: HTMLImageElement | null, blink: boolean) {
  const night = part === 'night';
  // chimney smoke
  for (let i = 0; i < 4; i++) {
    const p = ((t / 2200 + i / 4) % 1);
    const sx = 142 + Math.round(Math.sin(p * 6 + i) * 3 + p * 10);
    const sy = Math.round(30 - p * 28);
    const r = 2 + Math.round(p * 3);
    ellipse(ctx, sx, sy, r, r, night ? 'rgba(210,210,230,0.18)' : 'rgba(255,255,255,0.55)');
  }
  // tint, then lights on top
  if (part !== 'day') {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = part === 'night' ? '#6a6ea8' : part === 'dusk' ? '#e2b8a6' : '#f2dccd';
    ctx.fillRect(0, -SKY_EXTRA, OUT_W, OUT_H + SKY_EXTRA);
    ctx.restore();
  }
  // the lit window and Daisy are drawn after the tint so they stay bright
  ellipse(ctx, WINDOW.x, WINDOW.y, WINDOW.r - 1, WINDOW.r - 1, night || part === 'dusk' ? '#ffd98a' : '#f6e3b8');
  // Daisy in the round window
  if (daisy && daisy.complete && daisy.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(WINDOW.x + 0.5, WINDOW.y + 0.5, WINDOW.r - 1, 0, Math.PI * 2);
    ctx.clip();
    const peek = Math.round(Math.sin(t / 900) * 1.5);
    ctx.drawImage(daisy, blink ? 40 : 0, 0, 40, 54, WINDOW.x - 20, WINDOW.y - 13 + peek, 40, 54);
    ctx.restore();
  }
  if (night || part === 'dusk') {
    for (const [cx, cy, r] of [[WINDOW.x, WINDOW.y, 30], [LANTERN.x, LANTERN.y + 2, 22]] as const) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [f, alpha] of [[1, 0.05], [0.7, 0.06], [0.42, 0.07]] as const) {
        ellipse(ctx, cx, cy, Math.round(r * f), Math.round(r * f), `rgba(255,190,110,${alpha})`);
      }
      ctx.restore();
    }
    // fireflies
    for (let i = 0; i < 9; i++) {
      const fx = Math.round(180 + hash(i, 41) * 130 + Math.sin(t / 1300 + i) * 8);
      const fy = Math.round(110 + hash(i, 42) * 50 + Math.cos(t / 1700 + i * 2) * 6);
      if (Math.sin(t / 400 + i * 3) > -0.2) {
        dot(ctx, fx, fy, '#fff6a0');
        if (Math.sin(t / 400 + i * 3) > 0.7) {
          dot(ctx, fx + 1, fy, 'rgba(255,240,140,0.5)');
          dot(ctx, fx - 1, fy, 'rgba(255,240,140,0.5)');
        }
      }
    }
  }
}
