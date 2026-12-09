import assert from 'node:assert/strict';
import test from 'node:test';
import { signInRequired } from '../src/lib/sign-in-required.ts';

test('the sign-in-required switch is off unless it is clearly turned on', () => {
  for (const off of [undefined, '', ' ', '0', 'false', 'no', 'off', 'maybe', 'tru']) assert.equal(signInRequired(off), false, String(off));
  for (const on of ['1', 'true', 'TRUE', ' yes ', 'On']) assert.equal(signInRequired(on), true, on);
});
