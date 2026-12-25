import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseTarget } from '../../src/features/trade/field.js';

test('one action prefers fallen fruit, available catches, then plants before a locked tool hint', () => {
  const apple = { id: 'apple', drop: true },
    plant = { id: 'wildflower' },
    butterfly = { id: 'butterfly', tool: 'net', ready: true },
    locked = { id: 'rabbit', tool: 'snare', ready: false };
  assert.equal(chooseTarget(apple, butterfly), apple);
  assert.equal(chooseTarget(plant, butterfly), butterfly);
  assert.equal(chooseTarget(plant, locked), plant);
  assert.equal(chooseTarget(null, locked), locked);
  assert.equal(chooseTarget(plant, null), plant);
  assert.equal(chooseTarget(null, null), null);
});
