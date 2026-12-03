export interface RoomPoint { x: number; y: number }

export const AXLE = { x: 33, y: 119 };
export const WHEEL_HOLD_MS = 180;
const limit = (n: number, bound: number) => Math.max(-bound, Math.min(bound, n));

/** Angle follows the hand while held. On release the axle has viscous drag and dry friction. */
export class WheelMotion {
  angle = 0;
  speed = 0;
  private hand: RoomPoint | null = null;
  private sampleTime = 0;
  private lastStride: number | null = null;

  grab(point: RoomPoint, time: number) {
    this.hand = point;
    this.sampleTime = time;
    this.speed = 0;
  }

  drag(point: RoomPoint, time: number) {
    if (!this.hand) return;
    const ax = this.hand.x - AXLE.x, ay = this.hand.y - AXLE.y;
    const bx = point.x - AXLE.x, by = point.y - AXLE.y;
    if (ax === bx && ay === by) return;
    // A drag starting at the hub has no reliable polar angle. Take its horizontal travel.
    const delta = Math.min(Math.hypot(ax, ay), Math.hypot(bx, by)) < 5
      ? (bx - ax) / 15 : Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    const dt = Math.max(0.008, (time - this.sampleTime) / 1000);
    this.angle += delta;
    this.speed += (limit(delta / dt, 15) - this.speed) * (1 - Math.exp(-dt * 42));
    this.sampleTime = time;
    this.hand = point;
  }

  release(time: number, stop: boolean) {
    if (!this.hand) return;
    const held = Math.max(0, time - this.sampleTime);
    this.speed = stop || held > WHEEL_HOLD_MS ? 0 : this.speed * Math.exp(-Math.max(0, held - 28) / 65);
    this.hand = null;
  }

  nudge(direction: number, reduced: boolean) {
    if (reduced) this.angle += direction * Math.PI / 8;
    else this.speed = limit(this.speed + direction * 4.4, 12);
  }

  step(dt: number, reduced: boolean, stride: number | null) {
    const contact = stride !== this.lastStride && (stride === 0 || stride === 2);
    this.lastStride = stride;
    if (this.hand) return;
    if (reduced) { this.speed = 0; return; }
    if (contact) this.speed -= 1.45;
    if (!this.speed) return;
    // Solve dv/dt = -1.52v - sign(v)*0.34 up to the instant it reaches rest.
    const sign = Math.sign(this.speed), v = Math.abs(this.speed), bearing = 0.34 / 1.52;
    const untilRest = Math.log1p(v / bearing) / 1.52;
    const t = Math.min(dt, untilRest);
    const loss = -Math.expm1(-1.52 * t);
    this.angle += sign * ((v + bearing) * loss / 1.52 - bearing * t);
    this.speed = t >= untilRest ? 0 : sign * (v - (v + bearing) * loss);
  }
}

/** Damped displacement about a support. Its closed form also handles a missed frame. */
export class RockingMotion {
  value = 0;
  private velocity = 0;

  kick(impulse: number) { this.velocity = limit(this.velocity + impulse, 9); }

  step(dt: number, target = 0, frequency = 19, damping = 8) {
    const x = this.value - target, v = this.velocity;
    if (!v && !x) return;
    const c = Math.cos(frequency * dt), s = Math.sin(frequency * dt), decay = Math.exp(-damping * dt);
    this.value = target + decay * (x * c + (v + damping * x) / frequency * s);
    this.velocity = decay * (v * c - ((frequency ** 2 + damping ** 2) * x + damping * v) / frequency * s);
    if (Math.abs(this.value - target) < 0.002 && Math.abs(this.velocity) < 0.035) this.reset(target);
  }

  reset(value = 0) { this.value = value; this.velocity = 0; }
}

/** The stem follows contact first. Distal leaves follow more slowly, especially on the vines. */
export class PlantSway {
  readonly x = new RockingMotion();
  readonly y = new RockingMotion();
  readonly tipX = new RockingMotion();
  readonly tipY = new RockingMotion();
  private target = { x: 0, y: 0 };
  private remaining = 0;
  private attack = 0;
  private readonly trailing: boolean;

  constructor(kind: 'trailing' | 'upright') { this.trailing = kind === 'trailing'; }

  stroke(dx: number, dy: number, elapsedMs: number, held: boolean, reduced: boolean) {
    const distance = Math.hypot(dx, dy);
    if (distance < 0.05) return;
    const speed = distance / Math.max(8, elapsedMs);
    const reach = reduced ? 3 : Math.min(this.trailing ? 7 : 5, 1.7 + speed * (this.trailing ? 23 : 18));
    // Filter by distance travelled so a fine-grained pointer and a coalesced swipe agree.
    const follow = reduced ? 1 : -Math.expm1(-distance / 3);
    this.target.x += (reach * dx / distance - this.target.x) * follow;
    this.target.y += (reach * dy / distance - this.target.y) * follow;
    // A down/move/up sequence can finish between two paints. The leaves still need the impulse.
    this.attack = this.trailing ? 0.065 : 0.05;
    this.remaining = held ? Infinity : reduced ? 0.28 : 0.085;
  }

  nudge(direction: number, reduced: boolean) {
    this.target = { x: direction * (reduced ? 3 : 2.6), y: -0.5 };
    this.remaining = reduced ? 0.28 : 0.095;
  }

  release(reduced: boolean) {
    this.remaining = reduced && (this.target.x || this.target.y) ? 0.28 : Math.min(this.remaining, this.attack);
  }

  step(dt: number, reduced: boolean) {
    this.attack = Math.max(0, this.attack - dt);
    const contact = Math.min(dt, this.remaining);
    if (contact > 0) {
      this.bend(contact, reduced, true);
      this.remaining -= contact;
    }
    if (this.remaining === 0) {
      this.target.x = this.target.y = 0;
      this.bend(dt - contact, reduced, false);
    }
  }

  private bend(dt: number, reduced: boolean, contact: boolean) {
    if (reduced) {
      this.x.reset(this.target.x); this.tipX.reset(this.target.x);
      this.y.reset(this.target.y); this.tipY.reset(this.target.y);
      return;
    }
    const stemRate = this.trailing ? 16 : 22;
    const tipRate = this.trailing ? 10 : 19;
    const drag = contact ? 1.05 : 0.47;
    this.x.step(dt, this.target.x, stemRate, stemRate * drag);
    this.y.step(dt, this.target.y, stemRate, stemRate * drag);
    this.tipX.step(dt, this.target.x, tipRate, tipRate * drag);
    this.tipY.step(dt, this.target.y, tipRate, tipRate * drag);
  }
}

/** A contact on the original sprite, measured in its unmirrored coordinate system. */
export class FurStroke {
  u = 0.5;
  v = 0.3;
  dx = 0;
  dy = 0;
  private targetX = 0;
  private targetY = 0;

  stroke(u: number, v: number, dx: number, dy: number) {
    this.u = Math.max(0, Math.min(1, u));
    this.v = Math.max(0, Math.min(1, v));
    this.targetX = limit(dx * 1.8, 3.8);
    this.targetY = limit(dy * 1.8, 3.1);
  }

  step(dt: number) {
    const follow = -Math.expm1(-32 * dt);
    this.dx += (this.targetX - this.dx) * follow;
    this.dy += (this.targetY - this.dy) * follow;
    const settle = Math.exp(-7 * dt);
    this.targetX *= settle;
    this.targetY *= settle;
    if (Math.abs(this.dx) + Math.abs(this.dy) + Math.abs(this.targetX) + Math.abs(this.targetY) < 0.045) this.reset();
  }

  reset() { this.dx = this.dy = this.targetX = this.targetY = 0; }
}
