import type { PlantSway, RoomPoint } from './roomMotion';

export const PLANTS = {
  trailingPlant: {
    art: '/game/room-trailing-leaves.png', root: { x: 24.5, y: 25 },
    leaves: { x: 7, y: 13, w: 35, h: 42 }, pad: 8,
  },
  uprightPlant: {
    art: '/game/room-upright-leaves.png', root: { x: 111, y: 94 },
    leaves: { x: 102, y: 77, w: 18, h: 18 }, pad: 6,
  },
} as const;
export type PlantId = keyof typeof PLANTS;
export const PLANT_IDS = ['trailingPlant', 'uprightPlant'] as const;
export const isPlant = (id: string): id is PlantId => id === 'trailingPlant' || id === 'uprightPlant';

export function plantBounds(id: PlantId) {
  const { leaves: r, pad } = PLANTS[id];
  return { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
}

/** Pull colour from the original cel at the logical pixel grid. Keep soil and hanging cords fixed. */
export function createPlantRenderer(id: PlantId) {
  const { root, art, leaves } = PLANTS[id];
  const box = plantBounds(id);
  const { w, h } = box;
  const sheet = new Image();
  sheet.src = art;
  const stamp = document.createElement('canvas');
  stamp.width = w;
  stamp.height = h;
  const paint = stamp.getContext('2d')!;
  paint.imageSmoothingEnabled = false;
  const samples = new Int32Array(w * h);
  const stem = new Float32Array(w * h), tip = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const dy = box.y + y - root.y;
    for (let x = 0; x < w; x++) {
      const dx = box.x + x - root.x;
      const reach = id === 'trailingPlant' ? Math.hypot(dx / 17, dy / (dy > 0 ? 28 : 13))
        : Math.hypot(dx / 13, dy / 17);
      const flex = Math.max(0, Math.min(1, (reach - 0.17) / 0.83));
      tip[y * w + x] = flex ** 2;
      stem[y * w + x] = flex - flex ** 2;
    }
  }
  let source: Int32Array | undefined;
  let pose = '';
  let clip = '';
  let appliedPath: SVGPathElement | null = null;
  let hit: Uint8Array | undefined;

  // Expand the painted silhouette one logical pixel for input. Gaps between the
  // strands still pass through to the fridge, and the hit area follows displaced tips.
  function traceLeaves() {
    const runs: string[] = [];
    hit ??= new Uint8Array(w * h);
    hit.fill(0);
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        if (samples[y * w + x] < 0) { x++; continue; }
        const left = Math.max(0, x - 1);
        while (x < w && samples[y * w + x] >= 0) x++;
        const right = Math.min(w, x + 1), top = Math.max(0, y - 1), bottom = Math.min(h, y + 2);
        runs.push(`M${left} ${top}H${right}V${bottom}H${left}Z`);
        for (let row = top; row < bottom; row++) hit.fill(1, row * w + left, row * w + right);
      }
    }
    clip = runs.join('');
  }

  // Copy contiguous source runs directly from the PNG. Some browsers perturb RGB values
  // on canvas readback. Only coverage is read back; all displayed colour stays in the image.
  function paintRuns() {
    paint.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let x = 0;
      while (x < w) {
        const src = samples[row + x], left = x++;
        if (src < 0) continue;
        const u = src % w, v = Math.floor(src / w);
        while (x < w && u + x - left < w && samples[row + x] === src + x - left) x++;
        paint.drawImage(sheet, box.x + u, box.y + v, x - left, 1, left, y, x - left, 1);
      }
    }
  }

  function draw(ctx: CanvasRenderingContext2D, sway: PlantSway, path: SVGPathElement | null) {
    if (!sheet.complete || !sheet.naturalWidth) return;
    if (!source) {
      paint.drawImage(sheet, -box.x, -box.y);
      const rgba = paint.getImageData(0, 0, w, h).data;
      source = Int32Array.from({ length: w * h }, (_, i) => rgba[i * 4 + 3] >= 128 ? i : -1);
    }
    const sx = Math.round(sway.x.value * 8) / 8, sy = Math.round(sway.y.value * 8) / 8;
    const tx = Math.round(sway.tipX.value * 8) / 8, ty = Math.round(sway.tipY.value * 8) / 8;
    const next = `${sx}/${sy}/${tx}/${ty}`;
    const bent = sx !== 0 || sy !== 0 || tx !== 0 || ty !== 0;
    const changed = next !== pose;
    if (changed) {
      pose = next;
      if (bent) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const u = Math.round(x - sx * stem[i] - tx * tip[i]);
            const v = Math.round(y - sy * stem[i] - ty * tip[i]);
            samples[i] = u >= 0 && u < w && v >= 0 && v < h ? source[v * w + u] : -1;
          }
        }
        paintRuns();
      } else samples.set(source);
      traceLeaves();
    }
    if (path && (changed || path !== appliedPath)) {
      path.setAttribute('d', clip);
      appliedPath = path;
    }
    if (bent) ctx.drawImage(stamp, box.x, box.y);
    else ctx.drawImage(sheet, leaves.x, leaves.y, leaves.w, leaves.h, leaves.x, leaves.y, leaves.w, leaves.h);
  }

  function crosses(from: RoomPoint, to: RoomPoint) {
    if (!hit || Math.max(from.x, to.x) < box.x || Math.min(from.x, to.x) >= box.x + w
      || Math.max(from.y, to.y) < box.y || Math.min(from.y, to.y) >= box.y + h) return false;
    const dx = to.x - from.x, dy = to.y - from.y;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let n = 0; n <= steps; n++) {
      const x = Math.floor(from.x + dx * n / steps - box.x), y = Math.floor(from.y + dy * n / steps - box.y);
      if (x >= 0 && x < w && y >= 0 && y < h && hit[y * w + x]) return true;
    }
    return false;
  }
  return { draw, crosses };
}
