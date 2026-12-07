import type { DayPart } from './stats';

// The hidden hinge sits on the fixed metal stem, just inside the painted shade.
const MOUNT_X = 208;
const MOUNT_Y = 46;
const BULB_OFFSET = 7;
const MAX_TILT = Math.PI / 7;

export function draggedLampAngle(initial: number, dx: number) {
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, initial - dx / 42));
}

/** Damped return from rest. Elapsed time keeps it identical at different frame rates. */
export function returningLampAngle(from: number, seconds: number, reduced: boolean) {
  if (reduced || seconds >= 0.75) return 0;
  return from * Math.exp(-9 * seconds) * (Math.cos(11 * seconds) + 9 / 11 * Math.sin(11 * seconds));
}

/** The same cross section cuts the painted surface light and illuminates airborne dust. */
export function lampBeam(angle: number) {
  const cos = Math.cos(angle);
  const slope = -Math.tan(angle);
  const axisX = (y: number) => MOUNT_X + (y - MOUNT_Y) * slope;
  const halfWidth = (y: number) => {
    const distance = (y - MOUNT_Y) / cos;
    return Math.min(2 + distance * 0.46, 4 + distance * 0.30) / cos;
  };
  const illumination = (x: number, y: number) => {
    if (y <= 56 || y >= 106) return 0;
    const edge = halfWidth(y) - Math.abs(x - axisX(y));
    return Math.max(0, Math.min(1, edge / 5, (y - 56) / 8, (106 - y) / 9));
  };
  return { axisX, halfWidth, cos, illumination };
}

function lowerLight({ axisX, halfWidth, cos }: ReturnType<typeof lampBeam>) {
  const mask = new Path2D();
  const span = (x: number, y: number, half: number) => {
    const left = Math.round(x - half);
    mask.rect(left, y, Math.round(x + half) - left + 1, 1);
  };
  // Scan-convert on the room's pixel grid. The wall and its painted stripes stay put.
  for (let y = MOUNT_Y; y < 107; y++) {
    span(axisX(y), y, halfWidth(y));
  }
  // The footprint lands on the horizontal floor, even when the source is tilted.
  const floorY = 111;
  const floorX = axisX(floorY);
  for (let dy = -10; dy <= 10; dy++) {
    span(floorX, floorY + dy, 23 / cos * Math.sqrt(1 - dy * dy / 101));
  }
  return mask;
}

const TINT: Record<DayPart, string | null> = {
  day: null, dawn: '#f5dccb', dusk: '#e9bfa6', night: '#5d6199',
};

export function createLampRenderer(ctx: CanvasRenderingContext2D, art: {
  lampLight: string; lampShade: string; lampShadeLight: string; lampSpillMask: string;
}) {
  const image = (src: string) => {
    const img = new Image();
    img.src = src;
    return img;
  };
  const surfaces = image(art.lampLight);
  const shade = image(art.lampShade);
  const litShade = image(art.lampShadeLight);
  const spill = image(art.lampSpillMask);
  const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;
  const light = document.createElement('canvas');
  light.width = ctx.canvas.width;
  light.height = ctx.canvas.height;
  const paint = light.getContext('2d')!;
  paint.imageSmoothingEnabled = false;
  let lastAngle = NaN;
  let beam = lampBeam(0);
  let hadSpill = false;
  let glow: { angle: number; part: DayPart; warm: CanvasGradient; ambient: CanvasGradient } | undefined;

  function draw(angle: number, on: boolean) {
    if (on && ready(surfaces)) {
      const hasSpill = ready(spill);
      if (angle !== lastAngle || hasSpill !== hadSpill) {
        beam = lampBeam(angle);
        paint.clearRect(0, 0, light.width, light.height);
        paint.fill(lowerLight(beam));
        if (hasSpill) {
          // The mask begins at the painted top rim and turns with the fabric.
          paint.save();
          paint.translate(MOUNT_X, MOUNT_Y);
          paint.rotate(angle);
          paint.drawImage(spill, -MOUNT_X, -MOUNT_Y);
          paint.restore();
        }
        // Apply the moving opacity to stationary material colours in room coordinates.
        paint.globalCompositeOperation = 'source-in';
        paint.drawImage(surfaces, 0, 0);
        paint.globalCompositeOperation = 'source-over';
        lastAngle = angle;
        hadSpill = hasSpill;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(light, 0, 0);
      ctx.restore();
    }
    const sprite = on && ready(litShade) ? litShade : shade;
    if (ready(sprite)) {
      ctx.save();
      ctx.translate(MOUNT_X, MOUNT_Y);
      ctx.rotate(angle);
      ctx.drawImage(sprite, 198, 41, 20, 27, 198 - MOUNT_X, 41 - MOUNT_Y, 20, 27);
      ctx.restore();
    }
    return on && ready(surfaces) ? beam : null;
  }

  function lightRoom(angle: number, on: boolean, part: DayPart) {
    const tint = TINT[part];
    if (!on && !tint) return;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    if (!on) {
      ctx.fillStyle = tint!;
    } else {
      if (glow?.angle !== angle || glow.part !== part) {
        // Place the bright centre at the bulb, with a wider spill towards the opening.
        const dx = -Math.sin(angle), dy = Math.cos(angle);
        const x = MOUNT_X + dx * BULB_OFFSET, y = MOUNT_Y + dy * BULB_OFFSET;
        const field = () => ctx.createRadialGradient(x, y, 0, x + dx * 16, y + dy * 16, 100);
        const ambient = field();
        ambient.addColorStop(0, '#fffaf0');
        ambient.addColorStop(0.22, '#fff2df');
        ambient.addColorStop(1, tint ?? '#ffffff');
        const warm = field();
        warm.addColorStop(0, 'rgba(255,210,137,0.52)');
        warm.addColorStop(0.36, 'rgba(255,205,132,0.19)');
        warm.addColorStop(1, 'rgba(255,205,132,0)');
        glow = { angle, part, warm, ambient };
      }
      if (tint) {
        ctx.fillStyle = glow.ambient;
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      }
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = glow.warm;
    }
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }

  return { draw, lightRoom };
}
