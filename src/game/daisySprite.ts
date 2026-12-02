import { Daisy, DAISY_H, DAISY_W } from './daisy';
import { ellipse, type Ctx } from './pixel';
import type { FurStroke } from './roomMotion';

export function daisyBounds(d: Daisy, reduced: boolean) {
  const w = Math.round(DAISY_W * d.renderScale), h = Math.round(DAISY_H * d.renderScale);
  return { x: Math.round(d.x - w / 2), y: Math.round(d.y - h - (reduced ? 0 : d.lift)), w, h };
}

/** Pull pixels from the original animated frame. The opposite ear and grounded paws stay put. */
export function createDaisyRenderer() {
  const sheet = new Image();
  sheet.src = '/game/daisy.png';
  const stamp = document.createElement('canvas');
  stamp.width = DAISY_W;
  stamp.height = DAISY_H;
  const paint = stamp.getContext('2d')!;
  const patch = paint.createImageData(DAISY_W, DAISY_H);
  const pixels = new Uint32Array(patch.data.buffer);
  let source: Uint32Array | undefined;

  function strokedFrame(frame: number, fur: FurStroke) {
    if (!source) {
      const atlas = document.createElement('canvas');
      atlas.width = sheet.naturalWidth;
      atlas.height = DAISY_H;
      const ctx = atlas.getContext('2d')!;
      ctx.drawImage(sheet, 0, 0);
      source = new Uint32Array(ctx.getImageData(0, 0, atlas.width, atlas.height).data.buffer);
    }
    const contactX = fur.u * DAISY_W, contactY = fur.v * DAISY_H;
    const sx = frame * DAISY_W;
    for (let y = 0; y < DAISY_H; y++) {
      const posture = (1 - y / DAISY_H) ** 2;
      for (let x = 0; x < DAISY_W; x++) {
        const distance = ((x - contactX) / 13) ** 2 + ((y - contactY) / 13) ** 2;
        const weight = Math.max(0, 1 - distance) ** 2;
        const u = Math.round(x - fur.dx * (weight + 0.32 * posture));
        const v = Math.round(y - fur.dy * weight);
        pixels[y * DAISY_W + x] = u >= 0 && u < DAISY_W && v >= 0 && v < DAISY_H
          ? source[v * sheet.naturalWidth + sx + u] : 0;
      }
    }
    paint.putImageData(patch, 0, 0);
    return stamp;
  }

  return (ctx: Ctx, d: Daisy, fur: FurStroke, reduced: boolean) => {
    const { x, y, w, h } = daisyBounds(d, reduced);
    if (!d.onWheelPath && d.mode !== 'sleep') {
      ellipse(ctx, Math.round(d.x), Math.round(d.y) - 1, 10, 2, 'rgba(64,37,28,.24)');
      ellipse(ctx, Math.round(d.x), Math.round(d.y) - 1, 6, 1, 'rgba(65,38,29,.15)');
    }
    if (!sheet.complete || !sheet.naturalWidth) return;
    const bent = !reduced && Math.abs(fur.dx) + Math.abs(fur.dy) > 0.45;
    const img = bent ? strokedFrame(d.frame, fur) : sheet;
    ctx.save();
    ctx.translate(x + (d.facing > 0 ? w : 0), y);
    if (d.facing > 0) ctx.scale(-1, 1);
    ctx.drawImage(img, bent ? 0 : d.frame * DAISY_W, 0, DAISY_W, DAISY_H, 0, 0, w, h);
    ctx.restore();
  };
}
