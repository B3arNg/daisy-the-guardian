// The front of Daisy's house behind the sign-in form, 320x180 logical pixels. The house, garden
// and hills are the bitmap exported from art/outside.aseprite (npm run art); this module draws the
// sky behind it and the live parts in front: smoke, the lit window with Daisy, lamp light, fireflies.
// Dawn, dusk and night come from a multiply tint, with lit windows and lamps drawn after it.
import { aaEllipse, dither, dot, ellipse, hash, rect, type Ctx } from './pixel';
import type { DayPart } from './stats';

export const OUT_W = 320;
export const OUT_H = 180;
export const HOUSE_FOCUS_X = 106;
/** Extra sky rows above the scene so tall or wide screens can be covered without stretching. */
export const SKY_EXTRA = 120;
export const OUTSIDE_ART = '/game/outside.png';

const SKY: Record<DayPart, string[]> = {
  day: ['#5aa9df', '#6db8e6', '#82c4ec', '#9bd1f1', '#b6def5', '#d2ebf8'],
  dawn: ['#6e64a8', '#9a86c8', '#c98fb6', '#e59ab0', '#f6b98e', '#fbd9a8'],
  dusk: ['#3d3470', '#5d4c8e', '#8a568e', '#b05f8e', '#e9806a', '#f5b06c'],
  night: ['#0d1030', '#13173d', '#191f4a', '#1f2756', '#262f63', '#2d3870'],
};

const WINDOW = { x: 82, y: 96, r: 15 };
const LANTERN = { x: 145, y: 104 };

export function drawSkyExtension(ctx: Ctx, part: DayPart) {
  rect(ctx, 0, 0, OUT_W, SKY_EXTRA, SKY[part][0]);
  if (part === 'night') {
    for (let i = 0; i < 70; i++) {
      dot(ctx, Math.floor(hash(i, 51) * OUT_W), Math.floor(hash(i, 52) * SKY_EXTRA), hash(i, 53) > 0.8 ? '#ffffff' : '#8f9ad0');
    }
  }
}

/** Sky bands, sun or moon and stars, clouds. Drawn before the outside bitmap. */
export function drawOutsideSky(ctx: Ctx, part: DayPart) {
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
