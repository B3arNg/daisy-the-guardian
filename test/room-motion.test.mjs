import test from 'node:test';
import assert from 'node:assert/strict';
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

function plantFlick(kind, dx, dy, ms) {
  const plant = new PlantSway(kind);
  plant.stroke(dx, dy, ms, true, false);
  plant.release(false); // even when the entire gesture happens between two paints
  return plant;
}

test('brisk plant strokes push farther, overshoot and settle in both axes and directions', () => {
  for (const kind of ['trailing', 'upright']) {
    for (const sign of [-1, 1]) {
      const fast = plantFlick(kind, 10 * sign, -8 * sign, 42);
      const slow = plantFlick(kind, 10 * sign, -8 * sign, 450);
      let fastPeak = 0, slowPeak = 0, rebound = 0;
      for (let i = 0; i < 150; i++) {
        fast.step(1 / 60, false); slow.step(1 / 60, false);
        fastPeak = Math.max(fastPeak, fast.tipX.value * sign);
        slowPeak = Math.max(slowPeak, slow.tipX.value * sign);
        rebound = Math.min(rebound, fast.tipX.value * sign);
        if (i === 5) assert.ok(fast.tipY.value * sign < -1);
      }
      assert.ok(fastPeak > slowPeak * 1.8 && rebound < -0.4);
      assert.deepEqual([fast.x.value, fast.y.value, fast.tipX.value, fast.tipY.value], [0, 0, 0, 0]);
    }
  }
});

test('hanging tips lag the stem and take longer to settle than upright leaves', () => {
  const vine = plantFlick('trailing', 12, 0, 45);
  const pot = plantFlick('upright', 12, 0, 45);
  for (const plant of [vine, pot]) plant.step(0.05, false);
  assert.ok(vine.tipX.value < vine.x.value * 0.6);
  assert.ok(pot.tipX.value > pot.x.value * 0.8);
  for (const plant of [vine, pot]) plant.step(0.45, false);
  assert.ok(vine.tipX.value < -0.6 && Math.abs(pot.tipX.value) < 0.1);
});

test('reduced motion holds a still tap or directed stroke, then restores the painted rest pose', () => {
  const plant = new PlantSway('upright');
  plant.nudge(1, true);
  plant.step(0.05, true);
  assert.equal(plant.tipX.value, 3);
  plant.stroke(-6, 0, 32, true, true);
  plant.step(0.5, true);
  assert.equal(plant.tipX.value, -3);
  plant.release(true);
  plant.step(0.25, true);
  assert.equal(plant.tipX.value, -3);
  plant.step(0.1, true);
  assert.equal(plant.tipX.value, 0);
  plant.step(0.2, false);
  assert.equal(plant.x.value, 0);
});
