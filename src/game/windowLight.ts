import type { Curtains } from './curtains';
import type { DayPart } from './stats';

const X = 82, Y = 27, WIDTH = 124, HEIGHT = 144 - Y;
const STRENGTH = { dawn: .62, day: 1, dusk: .29, night: 0 };
const unit = (v: number) => Math.max(0, Math.min(1, v));

function paneLight(x: number, low: number, high: number, softness: number) {
  if (high <= low) return 0;
  return unit(Math.min(x - low, high - x) / softness);
}

/** The two panes end at the wooden mullion. A slit directly behind the wood admits no sun. */
export function windowTransmission(x: number, left: number, right: number, softness: number) {
  return Math.max(paneLight(x, Math.max(119, left), Math.min(137, right), softness),
    paneLight(x, Math.max(141, left), Math.min(160, right), softness));
}

export function createWindowLight(panels: Curtains, base: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const paint = canvas.getContext('2d')!;
  const overlay = paint.createImageData(WIDTH, HEIGHT);
  const field = new Uint8Array(WIDTH * HEIGHT);
  let daylightFloor: Uint8ClampedArray | undefined;
  let previous = '';
  function draw(ctx: CanvasRenderingContext2D, part: DayPart) {
    if (!daylightFloor && base.complete && base.naturalWidth) {
      paint.drawImage(base, -X, -Y);
      daylightFloor = paint.getImageData(0, 0, WIDTH, HEIGHT).data;
    }
    if (!daylightFloor) return;
    const key = `${part}/${panels.leftCurtain.version}/${panels.rightCurtain.version}`;
    if (key !== previous) {
      previous = key;
      for (let row = 0; row < HEIGHT; row++) {
        const y = row + Y, below = Math.max(0, y - 71);
        // Where a ray crosses the glass before landing on the wall or the horizontal floor.
        const sourceY = Math.max(30, Math.min(71, y) - Math.min(14, below * .40));
        const left = panels.leftCurtain.inner(sourceY), right = panels.rightCurtain.inner(sourceY);
        const spread = 1 + Math.min(below, 33) * .013 + Math.max(0, below - 33) * .026;
        const center = 139 - below * .045;
        const soft = 1.5 + below * .036;
        const vertical = unit((y - 27) / 14);
        for (let col = 0; col < WIDTH; col++) {
          const at = row * WIDTH + col, px = 4 * at;
          const glassX = 139 + (X + col + .5 - center) / spread;
          const sun = STRENGTH[part] * windowTransmission(glassX, left, right, soft);
          field[at] = Math.round(255 * sun * vertical);
          if (y >= 103) {
            // Re-admit the original painted sun on the rug and boards over their evening colours.
            overlay.data[px] = daylightFloor[px];
            overlay.data[px + 1] = daylightFloor[px + 1];
            overlay.data[px + 2] = daylightFloor[px + 2];
            overlay.data[px + 3] = Math.round(255 * sun);
          } else {
            overlay.data[px] = 255;
            overlay.data[px + 1] = 222;
            overlay.data[px + 2] = 154;
            overlay.data[px + 3] = Math.round(50 * sun * unit((y - 76) / 5) * unit((108 - y) / 10));
          }
        }
      }
      paint.putImageData(overlay, 0, 0);
    }
    if (part !== 'night') ctx.drawImage(canvas, X, Y);
  }
  function illumination(x: number, y: number) {
    const col = Math.floor(x) - X, row = Math.floor(y) - Y;
    return col >= 0 && col < WIDTH && row >= 0 && row < HEIGHT ? field[row * WIDTH + col] / 255 : 0;
  }
  return { draw, illumination };
}
