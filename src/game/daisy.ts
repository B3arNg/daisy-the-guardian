// Daisy's behaviour: wander, blink, hop when petted, walk to the bowl and eat, sleep at night.
import { BED, EAT, WALK, WHEEL } from './room';

export const DAISY_W = 32;
export const DAISY_H = 43;
export const FRAME = { idle: 0, blink: 1, munch: [2, 3, 4, 5], happy: 6, run: [7, 8, 9, 10] } as const;

export type DaisyMode = 'idle' | 'walk' | 'toWheel' | 'enterWheel' | 'wheel' | 'exitWheel' | 'toBowl' | 'eat' | 'savour' | 'hop' | 'toBed' | 'sleep';

export interface DaisyEvents {
  onArriveBowl?: () => void;
  onFinishEating?: () => void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const SPEED = 22; // logical px per second

export class Daisy {
  x = 137;
  y = 129;
  facing: 1 | -1 = 1;
  mode: DaisyMode = 'idle';
  private tx = this.x;
  private ty = this.y;
  private timer = rand(1, 3);
  private blinkIn = rand(2, 4);
  private blinking = 0;
  private hopT = 0;
  private eatT = 0;
  private walkT = 0;
  private wakeMode: DaisyMode = 'idle';
  private wheelT = 0;
  private wheelDepth = 0;
  private afterWheel: 'idle' | 'hop' | 'toBowl' | 'toBed' = 'idle';
  get onWheelPath() {
    return this.mode === 'enterWheel' || this.mode === 'wheel' || this.mode === 'exitWheel';
  }
  get renderScale() {
    return this.onWheelPath ? 1 - 0.42 * this.wheelDepth : 1;
  }
  get stride() {
    return Math.floor(this.walkT * 10) % 4;
  }
  events: DaisyEvents = {};

  /** She stays under the hand, unless she's already going somewhere on purpose. */
  stroke() {
    if (this.mode === 'walk') this.mode = 'idle';
    if (this.mode === 'idle') this.timer = 1.3;
  }

  /** Starts the feeding sequence. */
  feed(reduced: boolean) {
    if (this.onWheelPath && !reduced) {
      this.leaveWheel('toBowl');
      return;
    }
    this.wheelDepth = 0;
    this.tx = EAT.x;
    this.ty = EAT.y;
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
    if (this.onWheelPath) {
      if (this.mode === 'exitWheel') return false;
      this.leaveWheel('hop');
      return true;
    }
    this.wakeMode = this.mode === 'walk' ? 'walk' : 'idle';
    this.mode = 'hop';
    this.hopT = 0;
    return true;
  }

  private leaveWheel(next: 'idle' | 'hop' | 'toBowl' | 'toBed' = 'idle') {
    this.mode = 'exitWheel';
    this.afterWheel = next;
    this.facing = 1;
  }

  private crossWheelRim(dt: number) {
    const entering = this.mode === 'enterWheel';
    this.wheelDepth = Math.min(1, Math.max(0, this.wheelDepth + (entering ? dt : -dt) / 0.65));
    const depth = this.wheelDepth;
    this.x = WHEEL.x + 22 * (1 - depth);
    this.y = WHEEL.y + 3 * (1 - depth) - 6 * Math.sin(Math.PI * depth);
    if (entering && depth === 1) {
      this.mode = 'wheel';
      this.wheelT = rand(5, 9);
    } else if (!entering && depth === 0) {
      this.mode = this.afterWheel;
      this.timer = rand(1.5, 3);
      this.hopT = 0;
      this.wakeMode = 'idle';
      if (this.mode === 'toBed' || this.mode === 'toBowl') {
        const target = this.mode === 'toBed' ? BED : EAT;
        this.tx = target.x;
        this.ty = target.y;
      }
    }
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
    if (reduced && (this.onWheelPath || this.mode === 'toWheel' || this.mode === 'walk')) {
      const headingToBowl = this.mode === 'exitWheel' && this.afterWheel === 'toBowl';
      if (this.onWheelPath) { this.x = WHEEL.x + 22; this.y = WHEEL.y + 3; }
      this.wheelDepth = 0;
      this.mode = 'idle';
      if (headingToBowl) this.feed(true);
    } else if (reduced && this.mode === 'toBowl') {
      this.feed(true);
    } else if (reduced && this.mode === 'toBed' && sleepTime) {
      this.x = BED.x;
      this.y = BED.y;
      this.mode = 'sleep';
    }

    if (this.blinking > 0) this.blinking -= dt;
    else if ((this.blinkIn -= dt) <= 0) {
      this.blinking = 0.14;
      this.blinkIn = rand(2.2, 5);
    }

    // bedtime: go to the basket unless busy eating
    if (sleepTime && !['sleep', 'toBed', 'toBowl', 'eat', 'savour'].includes(this.mode)) {
      if (this.onWheelPath && !reduced) {
        if (this.mode !== 'exitWheel' || this.afterWheel !== 'toBowl') this.leaveWheel('toBed');
        this.crossWheelRim(dt);
        return;
      }
      this.tx = BED.x;
      this.ty = BED.y;
      if (reduced) {
        this.x = this.tx;
        this.y = this.ty;
        this.mode = 'sleep';
      } else this.mode = 'toBed';
    }
    if (!sleepTime && (this.mode === 'sleep' || this.mode === 'toBed')) {
      this.x = BED.x - 36;
      this.y = 128;
      this.mode = 'idle';
      this.timer = rand(1, 2);
    }

    switch (this.mode) {
      case 'idle':
        if (!reduced && (this.timer -= dt) <= 0) {
          if (Math.random() < 0.2) {
            this.tx = WHEEL.x + 22;
            this.ty = WHEEL.y + 3;
            this.mode = 'toWheel';
          } else {
            this.tx = Math.round(rand(WALK.minX, WALK.maxX));
            this.ty = Math.round(rand(WALK.minY, WALK.maxY));
            this.mode = 'walk';
          }
        }
        break;
      case 'enterWheel':
      case 'exitWheel':
        this.crossWheelRim(dt);
        break;
      case 'wheel':
        this.wheelT -= dt;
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
            this.mode = 'enterWheel';
            this.facing = -1;
            this.wheelDepth = 0;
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
    if (this.onWheelPath) return FRAME.run[this.stride];
    if (this.mode === 'eat') return FRAME.munch[Math.floor(this.eatT / 0.17) % 4];
    if (this.mode === 'savour' || this.mode === 'hop' || this.mode === 'sleep') return FRAME.happy;
    return this.blinking > 0 ? FRAME.blink : FRAME.idle;
  }

  /** Vertical offset in pixels (hop arc, walking bob, sleep breathing). */
  get lift() {
    if (this.mode === 'hop') return Math.round(Math.sin((this.hopT / 0.5) * Math.PI) * 7);
    if (this.mode === 'wheel') return this.stride === 1 || this.stride === 3 ? 1 : 0;
    if (this.mode === 'walk' || this.mode === 'toWheel' || this.mode === 'toBowl' || this.mode === 'toBed') return Math.floor(this.walkT / 0.13) % 2;
    if (this.mode === 'sleep') return Math.floor(this.walkT / 1.4) % 2 ? 0 : -1;
    return 0;
  }

}
