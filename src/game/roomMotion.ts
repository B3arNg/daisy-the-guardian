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

/** A damped angular impulse about a contact point. Its closed form also handles a missed frame. */
export class RockingMotion {
  value = 0;
  private velocity = 0;

  kick(impulse: number) { this.velocity = limit(this.velocity + impulse, 9); }

  step(dt: number) {
    if (!this.velocity && !this.value) return;
    const c = Math.cos(19 * dt), s = Math.sin(19 * dt), decay = Math.exp(-8 * dt);
    const x = this.value, v = this.velocity;
    this.value = decay * (x * c + (v + 8 * x) / 19 * s);
    this.velocity = decay * (v * c - (425 * x + 8 * v) / 19 * s);
    if (Math.abs(this.value) < 0.002 && Math.abs(this.velocity) < 0.035) this.reset();
  }

  reset() { this.value = this.velocity = 0; }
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
