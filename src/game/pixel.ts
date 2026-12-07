// Low-level pixel drawing on a logical-resolution canvas. Every coordinate is an integer pixel.

export type Ctx = CanvasRenderingContext2D;

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function dot(ctx: Ctx, x: number, y: number, color: string) {
  rect(ctx, x, y, 1, 1, color);
}

export function hline(ctx: Ctx, x: number, y: number, w: number, color: string) {
  rect(ctx, x, y, w, 1, color);
}

export function vline(ctx: Ctx, x: number, y: number, h: number, color: string) {
  rect(ctx, x, y, 1, h, color);
}

/** Rectangle with a 1px outline. */
export function box(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, outline: string) {
  rect(ctx, x, y, w, h, outline);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
}

/** Checkerboard dither between the current pixels and `color`. */
export function dither(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, phase = 0) {
  ctx.fillStyle = color;
  for (let j = 0; j < h; j++) {
    for (let i = (j + phase) % 2; i < w; i += 2) ctx.fillRect(x + i, y + j, 1, 1);
  }
}

/** Filled ellipse by scanlines (cx, cy centre; rx, ry radii). */
export function ellipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.5))));
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
  }
}

/**
 * Draw a sprite written as rows of characters. '.' or ' ' is transparent; every other character
 * is looked up in `palette`.
 */
export function sprite(
  ctx: Ctx,
  rows: readonly string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  flip = false,
) {
  const w = rows[0]?.length ?? 0;
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + (flip ? w - 1 - i : i)), Math.round(y + j), 1, 1);
    }
  }
}

// 3x5 digits for the calendar and clock.
const DIGITS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
};

export function digits(ctx: Ctx, text: string, x: number, y: number, color: string, scale = 1) {
  let cx = x;
  ctx.fillStyle = color;
  for (const ch of text) {
    const glyph = DIGITS[ch];
    if (glyph) {
      glyph.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === '#') ctx.fillRect(cx + i * scale, y + j * scale, scale, scale);
        }
      });
    }
    cx += 4 * scale;
  }
}

export const digitsWidth = (text: string, scale = 1) => (text.length * 4 - 1) * scale;

/** Bresenham line. */
export function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = color;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Deterministic pseudo-random in [0, 1) for decorative noise (wood grain, stars). */
export function hash(x: number, y: number, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in [0, 1) for pixel (x, y). */
export const bayer = (x: number, y: number) => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/**
 * Bevelled block lit from the top-left: outline, base fill, one highlight row and column,
 * one shadow row and column. `round` trims the outline corners for a softer silhouette.
 */
export function bevel(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: readonly string[],
  base: number,
  opts: { outline?: string | false; round?: boolean; hi?: number; lo?: number } = {},
) {
  const o = opts.outline === undefined ? ramp[0] : opts.outline;
  const hi = ramp[Math.min(ramp.length - 1, base + (opts.hi ?? 1))];
  const lo = ramp[Math.max(0, base - (opts.lo ?? 1))];
  if (o) rect(ctx, x, y, w, h, o);
  const ix = o ? x + 1 : x, iy = o ? y + 1 : y, iw = o ? w - 2 : w, ih = o ? h - 2 : h;
  rect(ctx, ix, iy, iw, ih, ramp[base]);
  hline(ctx, ix, iy, iw, hi);
  vline(ctx, ix, iy, ih, hi);
  hline(ctx, ix, iy + ih - 1, iw, lo);
  vline(ctx, ix + iw - 1, iy, ih, lo);
  if (o && opts.round) {
    ctx.clearRect(x, y, 1, 1);
    ctx.clearRect(x + w - 1, y, 1, 1);
    ctx.clearRect(x, y + h - 1, 1, 1);
    ctx.clearRect(x + w - 1, y + h - 1, 1, 1);
  }
}

/**
 * Filled ellipse with a one-pixel anti-aliased rim: pixels the edge only partly covers get
 * `edge` (a tone between the fill and the background) instead of a hard stair-step.
 */
export function aaEllipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string, edge?: string) {
  const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / (rx + 0.5), dy = (y + 0.5 - cy) / (ry + 0.5);
      const d = Math.sqrt(dx * dx + dy * dy);
      const soft = 1 / Math.max(2, Math.min(rx, ry));
      if (d <= 1 - soft * 0.5) {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, 1, 1);
      } else if (edge && d <= 1 + soft * 0.4) {
        ctx.fillStyle = edge;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Circle band between radii r0 and r1, coloured by angle: lit top-left, shaded bottom-right. */
export function shadedRing(
  ctx: Ctx, cx: number, cy: number, r0: number, r1: number, light: string, mid: string, dark: string,
) {
  for (let y = -r1 - 1; y <= r1 + 1; y++) {
    for (let x = -r1 - 1; x <= r1 + 1; x++) {
      const d = Math.hypot(x + 0.5 - 0.5, y + 0.5 - 0.5);
      if (d < r0 - 0.5 || d > r1 + 0.5) continue;
      const lit = (-x - y) / (Math.SQRT2 * Math.max(1, d)); // 1 at top-left, -1 at bottom-right
      ctx.fillStyle = lit > 0.45 ? light : lit < -0.35 ? dark : mid;
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

/** Sprinkle 1-2 px specks of the given colours over a rectangle (wood grain, speckles, grass). */
export function speckle(
  ctx: Ctx, x: number, y: number, w: number, h: number, colors: readonly string[], density: number, seed = 0, len = 1,
) {
  const n = Math.round(w * h * density);
  for (let i = 0; i < n; i++) {
    const px = x + Math.floor(hash(i, seed, 101) * w);
    const py = y + Math.floor(hash(i, seed, 202) * h);
    ctx.fillStyle = colors[Math.floor(hash(i, seed, 303) * colors.length)];
    ctx.fillRect(px, py, Math.min(len, x + w - px), 1);
  }
}

/** Translucent shadow (contact shadows on floor and wall); the result stays a flat colour. */
export function shade(ctx: Ctx, x: number, y: number, w: number, h: number, alpha = 0.25, tint = '30,12,24') {
  ctx.fillStyle = `rgba(${tint},${alpha})`;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Soft oval contact shadow under an object standing on the floor. */
export function floorShadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, alpha = 0.28) {
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.25))));
    ctx.fillStyle = `rgba(30,12,24,${alpha})`;
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
    if (half > 2) {
      ctx.fillStyle = `rgba(30,12,24,${alpha * 0.5})`;
      ctx.fillRect(Math.round(cx - half - 2), Math.round(cy + dy), 2, 1);
      ctx.fillRect(Math.round(cx + half + 1), Math.round(cy + dy), 2, 1);
    }
  }
}
