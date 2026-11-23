// Daisy's behaviour: wander, blink, hop when petted, walk to the bowl and eat, sleep at night.
import { BED, BOWL, WALK, WHEEL } from './room';

export const DAISY_W = 40;
export const DAISY_H = 54;
export const FRAME = { idle: 0, blink: 1, munch: [2, 3, 4, 5], happy: 6 } as const;

export type DaisyMode = 'idle' | 'walk' | 'toWheel' | 'wheel' | 'toBowl' | 'eat' | 'savour' | 'hop' | 'toBed' | 'sleep';

export interface DaisyEvents {
  onArriveBowl?: () => void;
  onFinishEating?: () => void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const SPEED = 28; // logical px per second

export class Daisy {
  x = 150;
  y = 166;
  facing: 1 | -1 = 1;
  mode: DaisyMode = 'idle';
  private tx = 150;
  private ty = 166;
  private timer = rand(1, 3);
  private blinkIn = rand(2, 4);
  private blinking = 0;
  private hopT = 0;
  private eatT = 0;
  private walkT = 0;
  private wakeMode: DaisyMode = 'idle';
  private wheelT = 0;
  /** Wheel rotation in radians. */
  wheelAngle = 0;
  events: DaisyEvents = {};

  /** Starts the feeding sequence. */
  feed(reduced: boolean) {
    if (this.mode === 'wheel') this.leaveWheel();
    this.tx = BOWL.x;
    this.ty = BOWL.y - 4;
    if (reduced || this.mode === 'sleep') {
      this.x = this.tx;
      this.y = this.ty;
      this.arriveBowl();
    } else {
      this.mode = 'toBowl';
    }
  }

  pet() {
    if (this.mode === 'sleep' || this.mode === 'eat' || this.mode === 'toBowl') return false;
    if (this.mode === 'wheel') this.leaveWheel();
    this.wakeMode = this.mode === 'walk' ? 'walk' : 'idle';
    this.mode = 'hop';
    this.hopT = 0;
    return true;
  }

  private leaveWheel() {
    this.x = WHEEL.x + WHEEL.r + 8;
    this.y = Math.max(WALK.minY, Math.min(WALK.maxY, WHEEL.y + WHEEL.r + 2));
    this.mode = 'idle';
    this.timer = rand(1.5, 3);
  }

  get inWheel() {
    return this.mode === 'wheel';
  }

  private arriveBowl() {
    this.mode = 'eat';
    this.eatT = 0;
    this.facing = 1;
    this.events.onArriveBowl?.();
  }

  update(dt: number, opts: { reduced: boolean; sleepTime: boolean }) {
    const { reduced, sleepTime } = opts;
    this.walkT += dt;

    if (this.blinking > 0) this.blinking -= dt;
    else if ((this.blinkIn -= dt) <= 0) {
      this.blinking = 0.14;
      this.blinkIn = rand(2.2, 5);
    }

    // bedtime: go to the basket unless busy eating
    if (sleepTime && !['sleep', 'toBed', 'toBowl', 'eat', 'savour'].includes(this.mode)) {
      if (this.mode === 'wheel') this.leaveWheel();
      this.tx = BED.x;
      this.ty = BED.y + 3;
      if (reduced) {
        this.x = this.tx;
        this.y = this.ty;
        this.mode = 'sleep';
      } else this.mode = 'toBed';
    }
    if (!sleepTime && (this.mode === 'sleep' || this.mode === 'toBed')) {
      this.x = BED.x - 44;
      this.y = 168;
      this.mode = 'idle';
      this.timer = rand(1, 2);
    }

    switch (this.mode) {
      case 'idle':
        if (!reduced && (this.timer -= dt) <= 0) {
          if (Math.random() < 0.2) {
            this.tx = WHEEL.x;
            this.ty = WHEEL.y + WHEEL.r - 2;
            this.mode = 'toWheel';
          } else {
            this.tx = Math.round(rand(WALK.minX, WALK.maxX));
            this.ty = Math.round(rand(WALK.minY, WALK.maxY));
            this.mode = 'walk';
          }
        }
        break;
      case 'wheel':
        this.wheelT -= dt;
        this.wheelAngle += dt * 7;
        if (this.wheelT <= 0) this.leaveWheel();
        break;
      case 'walk':
      case 'toWheel':
      case 'toBowl':
      case 'toBed': {
        const dx = this.tx - this.x;
        const dy = this.ty - this.y;
        const dist = Math.hypot(dx, dy);
        const step = SPEED * dt;
        if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1;
        if (dist <= step) {
          this.x = this.tx;
          this.y = this.ty;
          if (this.mode === 'toBowl') this.arriveBowl();
          else if (this.mode === 'toBed') this.mode = 'sleep';
          else if (this.mode === 'toWheel') {
            this.mode = 'wheel';
            this.wheelT = rand(5, 9);
          }
          else {
            this.mode = 'idle';
            this.timer = rand(1.5, 4.5);
          }
        } else {
          this.x += (dx / dist) * step;
          this.y += (dy / dist) * step;
        }
        break;
      }
      case 'eat':
        this.eatT += dt;
        if (this.eatT > 3.2) {
          this.mode = 'savour';
          this.eatT = 0;
          this.events.onFinishEating?.();
        }
        break;
      case 'savour':
        this.eatT += dt;
        if (this.eatT > 1.2) {
          this.mode = 'idle';
          this.timer = rand(1, 3);
        }
        break;
      case 'hop':
        this.hopT += dt;
        if (this.hopT > 0.5) {
          this.mode = this.wakeMode;
          if (this.mode === 'idle') this.timer = rand(1, 3);
        }
        break;
      case 'sleep':
        break;
    }
  }

  /** Seconds into the current eating phase (used to shrink the treat). */
  get eatProgress() {
    return this.mode === 'eat' ? this.eatT / 3.2 : 0;
  }

  get frame() {
    if (this.mode === 'eat') return FRAME.munch[Math.floor(this.eatT / 0.17) % 4];
    if (this.mode === 'savour' || this.mode === 'hop' || this.mode === 'sleep') return FRAME.happy;
    return this.blinking > 0 ? FRAME.blink : FRAME.idle;
  }

  /** Vertical offset in pixels (hop arc, walking bob, sleep breathing). */
  get lift() {
    if (this.mode === 'hop') return Math.round(Math.sin((this.hopT / 0.5) * Math.PI) * 9);
    if (this.mode === 'wheel') return Math.floor(this.walkT / 0.07) % 2;
    if (this.mode === 'walk' || this.mode === 'toWheel' || this.mode === 'toBowl' || this.mode === 'toBed') return Math.floor(this.walkT / 0.13) % 2;
    if (this.mode === 'sleep') return Math.floor(this.walkT / 1.4) % 2 ? 0 : -1;
    return 0;
  }

  hit(lx: number, ly: number) {
    return lx >= this.x - 16 && lx <= this.x + 16 && ly >= this.y - 50 && ly <= this.y;
  }
}
