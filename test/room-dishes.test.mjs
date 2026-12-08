import test from 'node:test';
import assert from 'node:assert/strict';
import { DISHES, drawMeal } from '../src/game/dishes.ts';

test('every first draw is reachable and every redraw excludes exactly the previous dish', () => {
  const meals = DISHES.map((name, index) => ({ id: String(index), name }));
  for (const previous of [null, ...meals.map(meal => meal.id)]) {
    const options = meals.filter(meal => meal.id !== previous);
    const draws = options.map((_, index) => drawMeal(meals, previous, () => (index + 0.5) / options.length));
    assert.deepEqual(draws, options);
    assert.equal(new Set(draws).size, options.length);
  }
});

test('draws only from a custom menu and handles an empty or single-dish list', () => {
  const a = { id: 'a', name: 'Canh bầu' }, b = { id: 'b', name: 'Đậu sốt' };
  assert.equal(drawMeal([], null), null);
  assert.equal(drawMeal([a], a.id), a);
  assert.equal(drawMeal([a, b], a.id), b);
  assert.equal(drawMeal([a, b], b.id), a);
});
