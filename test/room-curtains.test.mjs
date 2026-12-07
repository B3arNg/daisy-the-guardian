import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCurtains } from '../src/game/curtains.ts';
import { windowTransmission } from '../src/game/windowLight.ts';

function hungPanels() {
  const panels = makeCurtains();
  const stride = 59 * 29;
  const pixels = new Uint8ClampedArray(stride * 65 * 4);
  for (let frame = 0; frame < 29; frame++) {
    const width = Math.round(6 + frame * 21 / 28);
    for (let y = 1; y < 64; y++) {
      for (let x = 0; x < width; x++) {
        pixels[4 * (y * stride + frame * 59 + 2 + x) + 3] = 255;
        pixels[4 * (y * stride + frame * 59 + 55 - x) + 3] = 255;
      }
    }
  }
  for (const p of Object.values(panels)) p.readArt(pixels, stride);
  return panels;
}

test('opposite pulls close independent panels, keep their setting, and immediately reverse from a stop', () => {
  const { leftCurtain: l, rightCurtain: r } = hungPanels();
  l.pull(100, 36, false);
  assert.equal(l.position, 28);
  assert.equal(r.position, 8);
  r.pull(-100, 66, false);
  l.step(1, false); r.step(1, false);
  assert.equal(l.inner(60), r.inner(60));
  l.pull(-3, 36, false);
  assert.ok(l.position < 28 && l.position > 15);
  l.step(1, false);
  assert.ok(l.inner(63) < r.inner(63));
  const held = l.position;
  l.step(9, false);
  assert.equal(l.position, held);
  r.pull(800, 60, false);
  assert.equal(r.position, 0);
  r.pull(-2, 60, false);
  assert.ok(r.position > 0);
});

test('a brisk pull leaves the lower edge behind, then the hem settles or snaps with reduced motion', () => {
  const { leftCurtain: p } = hungPanels();
  p.pull(15, 34, false); p.step(0, false);
  assert.ok(p.inner(29) > p.inner(76));
  p.step(1, false);
  assert.equal(p.inner(29), p.inner(76));
  p.pull(-9, 45, true); p.step(0, true);
  assert.equal(p.inner(29), p.inner(76));
});

test('tap reaches half, closed and open, and arrows follow room direction on each side', () => {
  const { rightCurtain: r } = hungPanels();
  r.tap(true); assert.equal(r.description, 'Mở 50%');
  r.tap(true); assert.equal(r.description, 'Đã khép kín');
  r.tap(true); assert.equal(r.description, 'Đã mở hết');
  r.key('ArrowLeft', true); assert.equal(r.position, 3);
  r.key('ArrowRight', true); assert.equal(r.position, 0);
  r.key('End', true); assert.equal(r.position, 28);
  r.key('Home', true); assert.equal(r.position, 0);
  assert.equal(r.key('Tab', true), false);
});

test('daylight follows exposed glass on each side including a slit at the centre bar', () => {
  assert.equal(windowTransmission(126, 115, 163, 2), 1);
  assert.equal(windowTransmission(126, 132, 157, 2), 0);
  assert.equal(windowTransmission(154, 132, 157, 2), 1);
  assert.equal(windowTransmission(139, 138, 140, 1), 0);
  assert.equal(windowTransmission(141.5, 139, 142, 2), .25);
  for (let x = 115; x <= 164; x++) assert.equal(windowTransmission(x, 139, 139, 2), 0);
});
