// Each Aseprite tile holds both panels on the same fixed rod. Each can occupy its own pose.
export const CURTAIN_IDS = ['leftCurtain', 'rightCurtain'] as const;
export type CurtainId = typeof CURTAIN_IDS[number];
export const isCurtain = (id: string): id is CurtainId => id === 'leftCurtain' || id === 'rightCurtain';
const X = 110, Y = 18, W = 59, H = 65, SEAM = 139;
const GATHERED = 8, DRAWN = 28;
export const CURTAIN_BOUNDS = {
  leftCurtain: { x: X, y: Y, w: SEAM - X, h: H },
  rightCurtain: { x: SEAM, y: Y, w: X + W - SEAM, h: H },
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export class CurtainPanel {
  readonly id: CurtainId;
  readonly direction: number;
  position = GATHERED;
  private lag = 0;
  private previousPose = '';
  private spans = new Uint8Array((DRAWN + 1) * H * 2);
  readonly frames = new Uint8Array(H).fill(GATHERED);
  bounds: typeof CURTAIN_BOUNDS[CurtainId];
  clip = '';
  version = 0;

  constructor(id: CurtainId) {
    this.id = id;
    this.direction = id === 'leftCurtain' ? 1 : -1;
    this.bounds = CURTAIN_BOUNDS[id];
  }

  readArt(pixels: Uint8ClampedArray, stride: number) {
    const box = CURTAIN_BOUNDS[this.id];
    for (let frame = 0; frame <= DRAWN; frame++) {
      for (let row = 0; row < H; row++) {
        let left = box.x + box.w, right = box.x;
        for (let x = box.x; x < box.x + box.w; x++) {
          if (pixels[4 * (row * stride + frame * W + x - X) + 3]) {
            left = Math.min(left, x);
            right = x + 1;
          }
        }
        const at = (frame * H + row) * 2;
        this.spans[at] = left;
        this.spans[at + 1] = right;
      }
    }
    this.previousPose = '';
    this.step(0, false);
  }

  private edge(row: number, frame: number) {
    return this.spans[(frame * H + row) * 2 + (this.direction === 1 ? 1 : 0)];
  }

  inner(y: number) {
    const row = clamp(Math.round(y) - Y, 0, H - 1);
    return this.edge(row, this.frames[row]);
  }

  set(next: number, reduced: boolean) {
    next = clamp(next, 0, DRAWN);
    const moved = next - this.position;
    this.lag = reduced ? 0 : clamp(this.lag - moved * .86, -3.5, 3.5);
    this.position = next;
    return moved;
  }

  pull(dx: number, y: number, reduced: boolean) {
    const row = clamp(Math.round(y) - Y, 3, H - 5);
    // Calibrate displacement to the actual edge at the height of the grip. Incremental
    // deltas let the fabric reverse immediately, even after a finger passes a stop.
    const tucked = this.edge(row, 0), rest = this.edge(row, GATHERED), shut = this.edge(row, DRAWN);
    const first = Math.max(1, Math.abs(rest - tucked)), second = Math.max(1, Math.abs(shut - rest));
    const before = this.position <= GATHERED ? this.position / GATHERED * first
      : first + (this.position - GATHERED) / (DRAWN - GATHERED) * second;
    const dist = before + dx * this.direction;
    return this.set(dist <= first ? dist / first * GATHERED
      : GATHERED + (dist - first) / second * (DRAWN - GATHERED), reduced);
  }

  tap(reduced: boolean) {
    this.set(this.position < DRAWN / 2 - .5 ? DRAWN / 2 : this.position < DRAWN - .5 ? DRAWN : 0, reduced);
  }

  key(key: string, reduced: boolean) {
    if (key === 'Home') this.set(0, reduced);
    else if (key === 'End') this.set(DRAWN, reduced);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      this.set(this.position + (key === 'ArrowLeft' ? -1 : 1) * this.direction * 3, reduced);
    } else return false;
    return true;
  }

  get description() {
    const open = Math.round(100 * (1 - this.position / DRAWN));
    return open === 0 ? 'Đã khép kín' : open === 100 ? 'Đã mở hết' : `Mở ${open}%`;
  }

  step(dt: number, reduced: boolean) {
    this.lag = reduced ? 0 : this.lag * Math.exp(-dt * 12);
    if (Math.abs(this.lag) < .06) this.lag = 0;
    const pose = `${this.position.toFixed(2)}/${this.lag.toFixed(2)}`;
    if (pose === this.previousPose) return;
    const first = !this.previousPose;
    this.previousPose = pose;
    let changed = first;
    for (let row = 0; row < H; row++) {
      const depth = row / (H - 1);
      const frame = clamp(Math.round(this.position + this.lag * depth * depth), 0, DRAWN);
      if (frame !== this.frames[row]) changed = true;
      this.frames[row] = frame;
    }
    if (!changed) return;
    const box = CURTAIN_BOUNDS[this.id];
    let min = box.x + box.w, max = box.x, path = '';
    let start = 0, prevLeft = 0, prevRight = 0;
    for (let row = 0; row <= H; row++) {
      const at = row < H ? (this.frames[row] * H + row) * 2 : 0;
      const left = Math.max(box.x, this.spans[at] - 1);
      const right = Math.min(box.x + box.w, this.spans[at + 1] + 1);
      if (row === H || left !== prevLeft || right !== prevRight) {
        if (prevRight > prevLeft && row > start) {
          path += `M${prevLeft - box.x} ${start}h${prevRight - prevLeft}v${row - start}H${prevLeft - box.x}z`;
          min = Math.min(min, prevLeft);
          max = Math.max(max, prevRight);
        }
        start = row;
        prevLeft = left;
        prevRight = right;
      }
    }
    this.clip = path;
    this.bounds = max > min ? { ...box, x: min, w: max - min } : box;
    this.version++;
  }
}

export function makeCurtains() {
  return { leftCurtain: new CurtainPanel('leftCurtain'), rightCurtain: new CurtainPanel('rightCurtain') };
}
export type Curtains = ReturnType<typeof makeCurtains>;

export function loadCurtainArt(panels: Curtains, src: string) {
  const atlas = new Image();
  let ready = false;
  atlas.onload = () => {
    const sheet = document.createElement('canvas');
    sheet.width = atlas.width;
    sheet.height = atlas.height;
    const ctx = sheet.getContext('2d')!;
    ctx.drawImage(atlas, 0, 0);
    const { data } = ctx.getImageData(0, 0, sheet.width, sheet.height);
    for (const id of CURTAIN_IDS) panels[id].readArt(data, sheet.width);
    ready = true;
  };
  atlas.src = src;
  return (ctx: CanvasRenderingContext2D) => {
    if (!ready) return;
    for (const id of CURTAIN_IDS) {
      const { x, w } = CURTAIN_BOUNDS[id], frames = panels[id].frames;
      // One blit per resting panel. Only a moving hem needs different poses down its length.
      for (let top = 0, end = 1; end <= H; end++) {
        if (end !== H && frames[end] === frames[top]) continue;
        ctx.drawImage(atlas, frames[top] * W + x - X, top, w, end - top, x, Y + top, w, end - top);
        top = end;
      }
    }
  };
}
