import test from 'node:test';
import assert from 'node:assert/strict';
import { DISHES, drawDish } from '../src/game/dishes.ts';

test('every first draw is reachable and every redraw excludes exactly the previous dish', () => {
  for (const previous of [null, ...DISHES]) {
    const options = DISHES.filter(dish => dish !== previous);
    const draws = options.map((_, index) => drawDish(previous, () => (index + 0.5) / options.length));
    assert.deepEqual(draws, options);
    assert.equal(new Set(draws).size, options.length);
  }
});
