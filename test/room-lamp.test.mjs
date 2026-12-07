import test from 'node:test';
import assert from 'node:assert/strict';
import { draggedLampAngle, lampBeam, returningLampAngle } from '../src/game/lamp.ts';

test('tilting the beam lights different points in room space and feathers its edge', () => {
  const straight = lampBeam(0);
  const right = lampBeam(draggedLampAngle(0, 24));
  const left = lampBeam(draggedLampAngle(0, -24));
  assert.ok(straight.illumination(208, 93) > 0.9);
  assert.ok(right.illumination(231, 93) > 0.9);
  assert.equal(left.illumination(231, 93), 0);
  assert.equal(right.illumination(188, 93), 0);
  const edge = straight.halfWidth(93);
  assert.ok(straight.illumination(208 + edge - 2, 93) > 0);
  assert.ok(straight.illumination(208 + edge - 2, 93) < 0.8);
  assert.equal(straight.illumination(208 + edge + 1, 93), 0);
  assert.equal(straight.illumination(208, 41), 0);
  assert.equal(straight.illumination(208, 110), 0);
});

test('the shade can be grabbed mid-return and dragged continuously to either stop', () => {
  const start = 0.16;
  assert.equal(draggedLampAngle(start, 0), start);
  assert.ok(draggedLampAngle(start, 3) < start);
  assert.ok(draggedLampAngle(start, 4) < draggedLampAngle(start, 3));
  assert.equal(draggedLampAngle(start, 200), draggedLampAngle(start, 2000));
  assert.equal(draggedLampAngle(start, -200), -draggedLampAngle(start, 200));
});

test('release starts at the held angle, gently crosses centre and comes to rest', () => {
  for (const from of [-0.4, 0.4]) {
    assert.equal(returningLampAngle(from, 0, false), from);
    const first = returningLampAngle(from, 0.09, false);
    assert.ok(first / from > 0 && first / from < 1);
    const overshoot = returningLampAngle(from, 0.30, false) / from;
    assert.ok(overshoot < 0 && overshoot > -0.10);
    assert.equal(returningLampAngle(from, 0.80, false), 0);
    assert.equal(returningLampAngle(from, 0, true), 0);
  }
});
