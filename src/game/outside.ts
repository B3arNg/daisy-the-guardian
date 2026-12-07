// The front of Daisy's house behind the sign-in form, 256x144 logical pixels. The painting is the
// bitmap exported from art/outside.aseprite (npm run art): `outside.png`, the round window's frame
// drawn in front of Daisy (`outside-window-front.png`) and the sky mask (`outside-sky-mask.png`).
// This module draws the live parts: smoke, Daisy peeking, time-of-day tint, night sky, lamp light
// and fireflies.
import { aaEllipse, dot, ellipse, hash, rect, type Ctx } from './pixel';
import type { DayPart } from './stats';

export const OUT_W = 256;
export const OUT_H = 144;
export const HOUSE_FOCUS_X = 64;
/** Extra sky rows above the scene so tall or wide screens can be covered without stretching. */
export const SKY_EXTRA = 96;
/** Colour of the top of the painted sky, used for the extra rows. */
export const SKY_TOP = '#7ec4ee';
export const OUTSIDE_ART = {
  base: '/game/outside.png',
  windowFront: '/game/outside-window-front.png',
  skyMask: '/game/outside-sky-mask.png',
};

const WINDOW = { x: 38.5, y: 93.5, r: 10 };
const LANTERN = { x: 111, y: 87 };
const CHIMNEY = { x: 44, y: 27 };

const TINT: Record<DayPart, string | null> = {
  day: null,
  dawn: '#f2dccd',
  dusk: '#e2b8a6',
  night: '#6a6ea8',
};

/** Stars and moon for the night sky; drawn on a scratch canvas and clipped to the sky mask. */
export function drawNightSky(ctx: Ctx, t: number) {
  for (let i = 0; i < 80; i++) {
    const x = Math.floor(hash(i, 11) * OUT_W);
    const y = Math.floor(hash(i, 12) * 96);
    const tw = Math.sin(t / 700 + i * 2.3) > 0.7;
    dot(ctx, x, y, tw || hash(i, 13) > 0.8 ? '#ffffff' : '#c9d0f0');
  }
  aaEllipse(ctx, 196, 22, 8, 8, '#fbf6dc', '#d8d6c4');
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  aaEllipse(ctx, 199, 20, 7, 7, '#000000');
  ctx.restore();
}

const tintedCache = new Map<string, HTMLCanvasElement>();
/** The window frame with the same multiply tint as the house, so it does not glow at night. */
function tinted(img: HTMLImageElement, tint: string) {
  const hit = tintedCache.get(tint);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = OUT_W;
  c.height = OUT_H;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = tint;
  g.fillRect(0, 0, OUT_W, OUT_H);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0);
  tintedCache.set(tint, c);
  return c;
}

/** Smoke, tint, Daisy in the window and the lit lamps. `daisy` is the sprite sheet. */
export function drawOutsideDynamic(
  ctx: Ctx, part: DayPart, t: number, daisy: HTMLImageElement | null, blink: boolean,
  windowFront: HTMLImageElement | null, nightSky: HTMLCanvasElement | null,
) {
  const night = part === 'night';
  // chimney smoke
  for (let i = 0; i < 4; i++) {
    const p = (t / 2400 + i / 4) % 1;
    const sx = CHIMNEY.x + Math.round(Math.sin(p * 6 + i) * 2 + p * 8);
    const sy = Math.round(CHIMNEY.y - 2 - p * 22);
    const r = 2 + Math.round(p * 2);
    aaEllipse(ctx, sx + 1, sy + 1, r, r, night ? 'rgba(150,150,190,0.22)' : 'rgba(190,205,225,0.65)');
    aaEllipse(ctx, sx, sy, r, r, night ? 'rgba(210,210,230,0.2)' : 'rgba(255,255,255,0.8)');
  }
  const tint = TINT[part];
  if (tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = tint;
    ctx.fillRect(0, -SKY_EXTRA, OUT_W, OUT_H + SKY_EXTRA);
    ctx.restore();
  }
  if (night && nightSky) ctx.drawImage(nightSky, 0, 0);
  // Daisy peeking from the round window, drawn after the tint so the room behind stays lit
  const lit = night || part === 'dusk';
  aaEllipse(ctx, WINDOW.x, WINDOW.y, WINDOW.r, WINDOW.r, lit ? '#ffd98a' : '#fbe7b0');
  if (daisy && daisy.complete && daisy.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(WINDOW.x, WINDOW.y, WINDOW.r, 0, Math.PI * 2);
    ctx.clip();
    const peek = Math.round(Math.sin(t / 900) * 1);
    ctx.drawImage(daisy, blink ? 32 : 0, 0, 32, 43, Math.round(WINDOW.x - 16), Math.round(WINDOW.y - 16 + peek), 32, 43);
    ctx.restore();
  }
  if (windowFront && windowFront.complete && windowFront.naturalWidth) {
    ctx.drawImage(tint ? tinted(windowFront, tint) : windowFront, 0, 0);
  }
  if (lit) {
    rect(ctx, LANTERN.x - 1, LANTERN.y - 1, 3, 4, '#ffd27a');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [cx, cy, r] of [[WINDOW.x, WINDOW.y, 24], [LANTERN.x, LANTERN.y, 18]] as const) {
      for (const [f, alpha] of [[1, 0.05], [0.7, 0.06], [0.42, 0.07]] as const) {
        ellipse(ctx, Math.round(cx), Math.round(cy), Math.round(r * f), Math.round(r * f), `rgba(255,190,110,${alpha})`);
      }
    }
    ctx.restore();
    for (let i = 0; i < 10; i++) {
      const fx = Math.round(130 + hash(i, 41) * 120 + Math.sin(t / 1300 + i) * 6);
      const fy = Math.round(104 + hash(i, 42) * 36 + Math.cos(t / 1700 + i * 2) * 5);
      const s = Math.sin(t / 400 + i * 3);
      if (s > -0.2) {
        dot(ctx, fx, fy, '#fff6a0');
        if (s > 0.7) {
          dot(ctx, fx + 1, fy, 'rgba(255,240,140,0.5)');
          dot(ctx, fx - 1, fy, 'rgba(255,240,140,0.5)');
        }
      }
    }
  }
}
