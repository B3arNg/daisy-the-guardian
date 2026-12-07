import rigs from './plant-rigs.json';
import { PlantSway, type LeafContact, type RoomPoint } from './roomMotion';

export const PLANTS = {
  trailingPlant: { name: 'trailing', x: 7, y: 13, w: 35, h: 42, pad: 13 },
  uprightPlant: { name: 'upright', x: 102, y: 77, w: 18, h: 18, pad: 8 },
} as const;
export type PlantId = keyof typeof PLANTS;
export const PLANT_IDS = ['trailingPlant', 'uprightPlant'] as const;
export const isPlant = (id: string): id is PlantId => id === 'trailingPlant' || id === 'uprightPlant';

export function plantBounds(id: PlantId) {
  const { x, y, w, h, pad } = PLANTS[id];
  return { x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad };
}

const TILE = 32, SOCKET = 16;

function loadPaint(url: string) {
  const image = new Image();
  image.src = url;
  return image;
}

/** The Aseprite layers are in paint order. Each tile includes the complete blade
 * beneath its neighbours, with the original pigment and a socket at (16,16). */
export function createPlantRenderer(id: PlantId) {
  const plant = PLANTS[id], rig = rigs[id], box = plantBounds(id);
  const motion = new PlantSway(rig, id === 'trailingPlant');
  const rest = loadPaint(`/game/room-${plant.name}-leaves.png`);
  const atlas = loadPaint(`/game/room-${plant.name}-joints.png`);
  const stamp = document.createElement('canvas');
  stamp.width = box.w; stamp.height = box.h;
  const paint = stamp.getContext('2d')!;
  paint.imageSmoothingEnabled = false;
  const samples = new Int32Array(box.w * box.h), owners = new Int16Array(samples.length);
  const touch = new Int16Array(samples.length);
  let tiles: ReturnType<typeof readTiles> | undefined;
  let poseKey = '', clip = '', appliedPath: SVGPathElement | null = null;
  let lastTap: { joint: number; cells: number[]; seconds: number } | undefined;
  let appliedContact = '';
  let keyboardLeaf = 0;
  const blades = rig.map((node, i) => node.blade ? i : -1).filter(i => i > 0).reverse();

  function readTiles() {
    const canvas = document.createElement('canvas');
    canvas.width = atlas.naturalWidth; canvas.height = TILE;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(atlas, 0, 0);
    const rgba = ctx.getImageData(0, 0, canvas.width, TILE).data;
    return rig.map((node, i) => {
      const pixels = new Uint8Array(TILE * TILE);
      const links: { x: number; y: number; dx: number; dy: number; source: number }[] = [];
      let radius = 0;
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        if (rgba[4 * (y * canvas.width + i * TILE + x) + 3] < 128) continue;
        pixels[y * TILE + x] = 1;
        radius = Math.max(radius, Math.hypot(x - SOCKET, y - SOCKET));
      }
      // A one-pixel diagonal can fall between all destination samples when
      // rotated. Keep the connections painted into each stem and blade neck.
      for (let y = 1; y < TILE - 1; y++) for (let x = 1; x < TILE - 1; x++) {
        if (!pixels[y * TILE + x] || (node.blade && Math.hypot(x - SOCKET, y - SOCKET) > 2)) continue;
        for (const [dx, dy] of [[-1, 0], [-1, -1], [0, -1], [1, -1]]) {
          if (pixels[(y + dy) * TILE + x + dx]) {
            links.push({ x: x - SOCKET, y: y - SOCKET, dx, dy, source: y * canvas.width + i * TILE + x });
          }
        }
      }
      return { pixels, links, radius: Math.ceil(radius + 1) };
    });
  }

  // Inverse rigid rotation about each posed socket. Painting and picking use the
  // same nearest source pixel, including overlaps where the front blade wins.
  function layOutTiles() {
    samples.fill(-1); owners.fill(0);
    tiles!.forEach(({ pixels, links, radius }, i) => {
      const { x, y, cos, sin } = motion.pose[i], cx = x - box.x, cy = y - box.y;
      const left = Math.max(0, Math.floor(cx - radius)), right = Math.min(box.w - 1, Math.ceil(cx + radius));
      const top = Math.max(0, Math.floor(cy - radius)), bottom = Math.min(box.h - 1, Math.ceil(cy + radius));
      for (let row = top; row <= bottom; row++) {
        const dy = row - cy;
        for (let col = left; col <= right; col++) {
          const dx = col - cx;
          const u = Math.round(dx * cos + dy * sin) + SOCKET;
          const v = Math.round(dy * cos - dx * sin) + SOCKET;
          if (u < 0 || v < 0 || u >= TILE || v >= TILE || !pixels[v * TILE + u]) continue;
          const at = row * box.w + col;
          samples[at] = v * atlas.naturalWidth + i * TILE + u;
          owners[at] = i;
        }
      }
      if (!i || !motion.pose[i].angle && cx === Math.round(cx) && cy === Math.round(cy)) return;
      function join(col: number, row: number, source: number) {
        if (col < 0 || row < 0 || col >= box.w || row >= box.h) return;
        const at = row * box.w + col;
        if (owners[at] === i) return;
        samples[at] = source;
        owners[at] = i;
      }
      for (const link of links) {
        const px = cx + link.x * cos - link.y * sin, py = cy + link.x * sin + link.y * cos;
        const ax = Math.round(px), ay = Math.round(py);
        const bx = Math.round(px + link.dx * cos - link.dy * sin), by = Math.round(py + link.dx * sin + link.dy * cos);
        join(ax, ay, link.source);
        join(bx, by, link.source + link.dy * atlas.naturalWidth + link.dx);
        if (Math.abs(ax - bx) > 1 || Math.abs(ay - by) > 1) {
          join(Math.round((ax + bx) / 2), Math.round((ay + by) / 2), link.source);
        }
      }
    });
  }

  function traceContact() {
    touch.set(owners);
    for (let y = 1; y < box.h - 1; y++) for (let x = 1; x < box.w - 1; x++) {
      const p = y * box.w + x;
      if (samples[p] >= 0) continue;
      // One logical pixel of finger tolerance. Prefer the adjacent visible blade.
      touch[p] = owners[p - 1] || owners[p + 1] || owners[p - box.w] || owners[p + box.w]
        || owners[p - box.w - 1] || owners[p - box.w + 1] || owners[p + box.w - 1] || owners[p + box.w + 1];
    }
    const runs = [];
    for (let y = 0; y < box.h; y++) {
      for (let x = 0; x < box.w;) {
        if (!touch[y * box.w + x]) { x++; continue; }
        const start = x++;
        while (x < box.w && touch[y * box.w + x]) x++;
        runs.push(`M${start} ${y}H${x}v1H${start}Z`);
      }
    }
    clip = runs.join('');
  }

  function paintTurns() {
    paint.clearRect(0, 0, box.w, box.h);
    for (let y = 0; y < box.h; y++) {
      const row = y * box.w;
      for (let x = 0; x < box.w;) {
        const src = samples[row + x], left = x++;
        if (src < 0) continue;
        while (x < box.w && samples[row + x] === src + x - left) x++;
        paint.drawImage(atlas, src % atlas.naturalWidth, Math.floor(src / atlas.naturalWidth), x - left, 1, left, y, x - left, 1);
      }
    }
  }

  function draw(ctx: CanvasRenderingContext2D, dt: number, reduced: boolean, path: SVGPathElement | null) {
    motion.step(dt, reduced);
    if (lastTap && (lastTap.seconds -= dt) <= 0) lastTap = undefined;
    const bent = motion.pose.some(j => j.angle !== 0);
    if (atlas.complete && atlas.naturalWidth) {
      tiles ??= readTiles();
      const key = bent ? motion.pose.map(j => Math.round(j.angle * 512)).join('/') : 'rest';
      const changed = key !== poseKey;
      if (changed) {
        layOutTiles();
        if (bent || !rest.naturalWidth) paintTurns();
        traceContact();
        poseKey = key;
      }
      // Keep the last fingertip on the same leaf long enough for a double tap.
      // Only previously painted contact cells qualify. Brushes still pick the current pose.
      const contact = lastTap?.cells.filter(p => !touch[p]).map(p =>
        `M${p % box.w} ${Math.floor(p / box.w)}h1v1h-1Z`).join('') ?? '';
      if (path && (changed || path !== appliedPath || contact !== appliedContact)) {
        path.setAttribute('d', clip + contact);
        appliedPath = path;
        appliedContact = contact;
      }
    }
    if (!bent && rest.complete && rest.naturalWidth) {
      ctx.drawImage(rest, plant.x, plant.y, plant.w, plant.h, plant.x, plant.y, plant.w, plant.h);
    } else ctx.drawImage(stamp, box.x, box.y);
  }

  function pick(p: RoomPoint) {
    const x = Math.floor(p.x) - box.x, y = Math.floor(p.y) - box.y;
    return x >= 0 && y >= 0 && x < box.w && y < box.h ? touch[y * box.w + x] : 0;
  }

  function brush(from: RoomPoint, to: RoomPoint, elapsed: number, held: boolean, reduced: boolean) {
    if (Math.max(from.x, to.x) < box.x || Math.min(from.x, to.x) >= box.x + box.w
      || Math.max(from.y, to.y) < box.y || Math.min(from.y, to.y) >= box.y + box.h) {
      if (held) motion.release(reduced);
      return false;
    }
    const dx = to.x - from.x, dy = to.y - from.y, distance = Math.hypot(dx, dy);
    if (!distance) return false;
    const steps = Math.max(1, Math.ceil(distance)), stride = distance / steps;
    const hits: LeafContact[] = [];
    let previous: LeafContact | undefined;
    for (let step = 0; step <= steps; step++) {
      const x = from.x + dx * step / steps, y = from.y + dy * step / steps;
      const joint = pick({ x, y });
      if (!joint) { previous = undefined; continue; }
      const covered = (step === 0 || step === steps) ? stride / 2 : stride;
      if (previous?.joint === joint) previous.distance += covered;
      else { previous = { joint, x, y, distance: covered }; hits.push(previous); }
    }
    if (hits.length || held) motion.stroke(hits, dx, dy, elapsed, held ? pick(to) : 0, reduced);
    return hits.length > 0;
  }

  function tap(p: RoomPoint | null, reduced: boolean) {
    if (!p) { motion.tap(blades[keyboardLeaf++ % blades.length], reduced); return; }
    const x = Math.floor(p.x) - box.x, y = Math.floor(p.y) - box.y, at = y * box.w + x;
    const visible = pick(p);
    const joint = visible || (lastTap?.cells.includes(at) ? lastTap.joint : 0);
    if (!joint) return;
    const cells = lastTap?.joint === joint && lastTap.cells.includes(at) ? lastTap.cells : [];
    if (!cells.length) {
      for (let row = y - 1; row <= y + 1; row++) for (let col = x - 1; col <= x + 1; col++) {
        const pos = row * box.w + col;
        if (owners[pos] === joint || (pos === at && touch[pos] === joint)) cells.push(pos);
      }
    }
    lastTap = { joint, cells, seconds: 0.30 };
    motion.tap(joint, reduced, visible ? p : undefined);
  }
  return { draw, brush, tap, release: (reduced: boolean) => motion.release(reduced) };
}
