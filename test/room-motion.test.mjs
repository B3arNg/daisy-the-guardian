import test from 'node:test';
import assert from 'node:assert/strict';
import rigs from '../src/game/plant-rigs.json' with { type: 'json' };
import { WheelMotion, RockingMotion, FurStroke, PlantSway } from '../src/game/roomMotion.ts';

const at = a => ({ x: 33 + 16 * Math.cos(a), y: 119 + 16 * Math.sin(a) });
function flick(duration, direction) {
  const w = new WheelMotion();
  w.grab(at(3), 0);
  for (let i = 1; i <= 4; i++) w.drag(at(3 + direction * 0.8 * i / 4), duration * i / 4);
  w.release(duration, false);
  return w;
}

test('flicks cross the angle seam in both directions, carry hand speed and coast to rest', () => {
  for (const sign of [-1, 1]) {
    const slow = flick(320, sign), fast = flick(64, sign);
    assert.ok(Math.abs(fast.angle - sign * 0.8) < 0.001);
    assert.ok(sign * fast.speed > sign * slow.speed * 2);
    const initial = fast.angle;
    for (let i = 0; i < 240; i++) fast.step(1 / 60, false, null);
    assert.ok(sign * (fast.angle - initial) > 1);
    assert.equal(fast.speed, 0);
  }
});

test('holding the wheel brakes it, cancellation and reduced motion leave no release impulse', () => {
  for (const stop of ['hold', 'cancel', 'reduced']) {
    const w = new WheelMotion();
    w.grab(at(0), 0); w.drag(at(0.6), 40);
    w.release(stop === 'hold' ? 420 : 40, stop === 'cancel');
    w.step(1 / 60, stop === 'reduced', null);
    assert.equal(w.speed, 0);
    assert.ok(Math.abs(w.angle - 0.6) < 0.001);
  }
});

test('paw contacts drive the tread rightwards under a left-facing runner and carry through exit', () => {
  const w = new WheelMotion();
  for (let i = 0; i < 90; i++) w.step(1 / 60, false, Math.floor(i / 6) % 4);
  const running = w.speed;
  assert.ok(running < -2);
  w.step(1 / 60, false, null);
  assert.ok(w.speed < 0 && w.speed > running);
});

test('glass has a bounded, reversible impulse and settles at different frame rates', () => {
  const a = new RockingMotion(), b = new RockingMotion();
  a.kick(6); b.kick(6);
  for (let i = 0; i < 6; i++) a.step(1 / 60);
  b.step(0.1);
  assert.ok(a.value > 0.1 && Math.abs(a.value - b.value) < 0.00001);
  a.kick(-14);
  a.step(0.07);
  assert.ok(a.value < 0);
  for (let i = 0; i < 150; i++) a.step(1 / 60);
  assert.equal(a.value, 0);
});

test('strokes retain contact location and direction and settle independently of tapping', () => {
  const fur = new FurStroke();
  fur.stroke(0.25, 0.15, 3, -1);
  fur.step(0.04);
  assert.ok(fur.dx > 0 && fur.dy < 0);
  assert.equal(fur.u, 0.25);
  fur.stroke(0.75, 0.52, -5, 2);
  fur.step(0.06);
  assert.ok(fur.dx < 0 && fur.dy > 0);
  assert.equal(fur.v, 0.52);
  for (let i = 0; i < 120; i++) fur.step(1 / 60);
  assert.equal(fur.dx, 0);
  assert.equal(fur.dy, 0);
});

function touchBlade(plant, index, dx, dy, ms, reduced = false, held = false) {
  const { endX: x, endY: y } = plant.joints[index];
  plant.stroke([{ joint: index, x, y, distance: Math.hypot(dx, dy) }], dx, dy, ms, held ? index : 0, reduced);
}

const tips = [
  [rigs.trailingPlant, 'Lowest blade', 'Outer right blade', true],
  [rigs.uprightPlant, 'High right blade', 'Tall left blade', false],
];

test('a single tip turns a painted blade and its own shoot, preserving every socket and the opposite side', () => {
  for (const [rig, name, untouched, trailing] of tips) {
    const p = new PlantSway(rig, trailing), leaf = rig.findIndex(j => j.name === name);
    const other = rig.findIndex(j => j.name === untouched);
    touchBlade(p, leaf, 7, -3, 35, false, true);
    p.step(0.14, false);
    assert.ok(Math.abs(p.pose[leaf].angle - p.pose[rig[leaf].parent].angle) > 0.15);
    assert.ok(Math.abs(p.pose[rig[leaf].parent].angle) > 0.08);
    assert.deepEqual(p.pose[0], { x: rig[0].x, y: rig[0].y, angle: 0, cos: 1, sin: 0 });
    assert.deepEqual(p.pose[other], { x: rig[other].x, y: rig[other].y, angle: 0, cos: 1, sin: 0 });
    for (let i = 1; i < rig.length; i++) {
      const n = rig[i], parent = rig[n.parent], base = p.pose[n.parent], tip = p.pose[i];
      assert.ok(Math.abs(Math.hypot(n.x - parent.x, n.y - parent.y) - Math.hypot(tip.x - base.x, tip.y - base.y)) < 1e-8);
      const x = n.endX - n.x, y = n.endY - n.y;
      assert.ok(Math.abs(Math.hypot(x * tip.cos - y * tip.sin, x * tip.sin + y * tip.cos) - Math.hypot(x, y)) < 1e-8);
    }
  }
});

test('right and left flicks scale with speed, survive same-frame release, and settle', () => {
  for (const [rig, name, , trailing] of tips) {
    const index = rig.findIndex(j => j.name === name);
    for (const sign of [-1, 1]) {
      const peaks = [];
      for (const ms of [460, 35]) {
        const p = new PlantSway(rig, trailing);
        touchBlade(p, index, 8 * sign, 0, ms, false, true);
        p.release(false);
        let peak = 0, rebound = 0;
        const direction = trailing ? -sign : sign;
        for (let i = 0; i < 160; i++) {
          p.step(1 / 60, false);
          const angle = p.pose[index].angle * direction;
          peak = Math.max(peak, angle); rebound = Math.min(rebound, angle);
        }
        assert.ok(rebound < 0);
        assert.ok(p.pose.every(j => j.angle === 0));
        peaks.push(peak);
      }
      assert.ok(peaks[1] > peaks[0] * 1.8);
    }
  }
});

test('a tap visibly turns even a horizontal blade and stays small at the tip', () => {
  for (const [rig, name, , trailing] of tips) {
    const p = new PlantSway(rig, trailing), index = rig.findIndex(j => j.name === name), node = rig[index];
    p.tap(index, false);
    let peak = 0;
    for (let i = 0; i < 80; i++) {
      p.step(1 / 60, false);
      const tip = p.pose[index], ax = node.endX - node.x, ay = node.endY - node.y;
      const x = tip.x + ax * tip.cos - ay * tip.sin, y = tip.y + ax * tip.sin + ay * tip.cos;
      peak = Math.max(peak, Math.hypot(x - node.endX, y - node.endY));
    }
    assert.ok(peak >= 1 && peak <= 4.5, `${name} tap travelled ${peak} logical pixels`);
    assert.ok(p.pose.every(j => j.angle === 0));
  }
});

test('tips lag the contacted runner and upright shoots have a shorter return', () => {
  const settling = [];
  for (const [rig, name, , trailing] of tips) {
    const leaf = rig.findIndex(j => j.name === name), stem = rig[leaf].parent;
    const p = new PlantSway(rig, trailing);
    touchBlade(p, stem, 5, 1, 40, false, true);
    p.step(0.04, false);
    assert.ok(Math.abs(p.pose[leaf].angle) < Math.abs(p.pose[stem].angle));
    p.release(false);
    let frames = 0;
    while (p.pose.some(j => j.angle !== 0) && frames++ < 180) p.step(1 / 60, false);
    settling.push(frames);
  }
  assert.ok(settling[0] > settling[1]);
});

test('a sweep leaves earlier shoots free while the last one is held; reduced motion holds and snaps back', () => {
  const rig = rigs.uprightPlant, p = new PlantSway(rig, false);
  const a = rig.findIndex(j => j.name === 'Low left blade'), b = rig.findIndex(j => j.name === 'High right blade');
  touchBlade(p, a, 5, -1, 30, true, true);
  p.step(0.045, true);
  const first = p.pose[a].angle;
  assert.notEqual(first, 0); assert.equal(p.pose[b].angle, 0);
  touchBlade(p, b, -5, -2, 30, true, true);
  p.step(0.15, true);
  const second = p.pose[b].angle;
  assert.equal(p.pose[a].angle, first); assert.notEqual(second, 0);
  p.step(0.2, true);
  assert.equal(p.pose[a].angle, 0); assert.equal(p.pose[b].angle, second);
  p.release(true); p.step(0.18, true);
  assert.equal(p.pose[b].angle, second);
  p.step(0.08, true);
  assert.ok(p.pose.every(j => j.angle === 0));
  p.tap(b, true); p.step(0.05, true);
  assert.notEqual(p.pose[b].angle, 0); assert.equal(p.pose[a].angle, 0);
  p.step(0.3, true);
  assert.ok(p.pose.every(j => j.angle === 0));
});
