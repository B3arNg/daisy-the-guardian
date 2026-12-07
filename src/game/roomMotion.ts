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

export interface PlantJoint extends RoomPoint {
  parent: number;
  endX: number;
  endY: number;
  blade: boolean;
}

export interface LeafContact extends RoomPoint { joint: number; distance: number }

/** Rotations travel up the touched shoot. Sibling shoots only share the fixed crown. */
export class PlantSway {
  readonly joints: readonly PlantJoint[];
  readonly pose;
  private readonly turns;
  private readonly trailing: boolean;
  private awake = false;

  constructor(joints: readonly PlantJoint[], trailing: boolean) {
    this.joints = joints;
    this.trailing = trailing;
    this.pose = joints.map(({ x, y }) => ({ x, y, angle: 0, cos: 1, sin: 0 }));
    this.turns = joints.map(() => ({
      spring: new RockingMotion(), target: 0, hold: 0, attack: 0, followed: 0,
    }));
  }

  stroke(contacts: LeafContact[], dx: number, dy: number, elapsed: number, heldJoint: number, reduced: boolean) {
    const length = Math.hypot(dx, dy);
    if (length < 0.05) return;
    this.release(reduced);
    const speed = Math.min(1, length / Math.max(8, elapsed) / 0.26);
    for (const hit of contacts) {
      const amount = reduced ? 0.68 : 0.32 + 0.68 * speed;
      const follow = reduced ? 1 : -Math.expm1(-hit.distance / 1.4);
      this.turn(hit, dx / length, dy / length, amount, follow, hit.joint === heldJoint, reduced);
    }
  }

  tap(joint: number, reduced: boolean, contact?: RoomPoint) {
    const node = this.joints[joint];
    if (!node || node.parent < 0) return;
    const pose = this.pose[joint], dx = node.endX - node.x, dy = node.endY - node.y;
    const ax = dx * pose.cos - dy * pose.sin, ay = dx * pose.sin + dy * pose.cos;
    const point = contact ?? { x: pose.x + ax, y: pose.y + ay };
    const side = node.endX < this.joints[0].x ? -1 : 1;
    // A tap turns the blade slightly across its length, even for a horizontal tip.
    const tangent = (Math.sign(-ay * side - ax * 0.4) || 1) / (Math.hypot(ax, ay) || 1);
    const amount = this.trailing ? 0.34 : 0.46;
    this.turn({ ...point, joint }, -ay * tangent, ax * tangent, amount, 1, false, reduced, 0.32);
  }

  private turn(hit: RoomPoint & { joint: number }, dx: number, dy: number,
    amount: number, follow: number, held: boolean, reduced: boolean, upstream = 1) {
    this.awake = true;
    let joint = hit.joint, depth = 0;
    while (joint > 0) {
      const node = this.joints[joint], pivot = this.pose[joint], turn = this.turns[joint];
      let ax = hit.x - pivot.x, ay = hit.y - pivot.y;
      if (Math.hypot(ax, ay) < 2) {
        ax = (node.endX - node.x) * pivot.cos - (node.endY - node.y) * pivot.sin;
        ay = (node.endX - node.x) * pivot.sin + (node.endY - node.y) * pivot.cos;
      }
      const lever = Math.hypot(ax, ay) || 1;
      let torque = (ax * dy - ay * dx) / lever;
      // A lengthwise stroke folds a flat blade slightly along its petiole.
      if (Math.abs(torque) < 0.32) {
        const side = node.endX >= this.joints[0].x ? 1 : -1;
        torque = 0.32 * (Math.sign(torque) || side * Math.sign(ax * dx + ay * dy));
      }
      const bladeArc = this.trailing ? 0.9 : 0.70;
      const stemArc = this.trailing ? 0.48 : 0.58;
      const arc = depth === 0 ? (node.blade ? bladeArc : stemArc) : stemArc * 0.48 ** (depth - 1);
      const target = torque * arc * amount * (depth ? upstream : 1);
      turn.target += (target - turn.target) * follow;
      // The shoot keeps the contact through a fast pass across its neighbour.
      turn.attack = this.trailing ? 0.085 : 0.12;
      turn.hold = held ? Infinity : reduced ? 0.24 : turn.attack;
      joint = node.parent;
      depth++;
    }
  }

  release(reduced: boolean) {
    for (const turn of this.turns) {
      if (turn.hold === Infinity) turn.hold = reduced ? 0.24 : turn.attack;
    }
  }

  step(dt: number, reduced: boolean) {
    if (!this.awake) return;
    this.awake = false;
    for (let i = 1; i < this.joints.length; i++) {
      const node = this.joints[i], turn = this.turns[i], parent = this.pose[node.parent], pose = this.pose[i];
      const contact = Math.min(turn.hold, dt);
      turn.hold -= contact;
      turn.attack = Math.max(0, turn.attack - dt);
      const rate = this.trailing ? (node.blade ? 17 : 21) : 22;
      if (reduced) {
        turn.spring.reset(turn.hold > 0 ? turn.target : 0);
        turn.followed = parent.angle;
      } else {
        if (contact > 0) turn.spring.step(contact, turn.target, rate, rate * 0.9);
        if (dt > contact) turn.spring.step(dt - contact, 0, rate, rate * (this.trailing ? 0.54 : 0.63));
        turn.followed += (parent.angle - turn.followed) * -Math.expm1(-dt * (this.trailing ? 11 : 24));
        if (Math.abs(turn.followed - parent.angle) < 0.001) turn.followed = parent.angle;
      }
      if (!turn.hold) turn.target = 0;
      // The socket stays on its parent even while the tip catches up with the turn.
      const x = node.x - this.joints[node.parent].x, y = node.y - this.joints[node.parent].y;
      pose.x = parent.x + x * parent.cos - y * parent.sin;
      pose.y = parent.y + x * parent.sin + y * parent.cos;
      pose.angle = parent.angle + turn.spring.value + (turn.followed - parent.angle) * (this.trailing ? 0.65 : 0.22);
      pose.cos = Math.cos(pose.angle);
      pose.sin = Math.sin(pose.angle);
      if (turn.hold || turn.spring.value || turn.followed) this.awake = true;
    }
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
