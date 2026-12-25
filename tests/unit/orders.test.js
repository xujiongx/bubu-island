import test from 'node:test';
import assert from 'node:assert/strict';
import { commissions, mismatch, orderStars } from '../../src/features/wardrobe/orders.js';
import { labels, palette } from '../../src/characters/looks.js';

test('tailor orders use three different themes, require the requested dye and add one category each round', () => {
  for (const index of [0, 0.25, 0.49, 0.51, 0.76, 0.99]) {
    const orders = commissions(() => index);
    assert.equal(new Set(orders.map((o) => o.theme)).size, 3);
    assert.notEqual(orders[0].model, orders[1].model);
    for (const [step, order] of orders.entries()) {
      assert.equal(order.items.length, step + 1);
      const look = labels.map(() => [0, 0]);
      for (const [i, [style, color]] of order.items.entries()) {
        assert.ok(labels[i][style] && palette[color]);
        assert.equal(mismatch(order, look), i);
        look[i] = [style, (color + 1) % palette.length];
        assert.equal(mismatch(order, look), i);
        look[i] = [style, color];
      }
      assert.equal(mismatch(order, look), -1);
    }
  }
  assert.deepEqual([0, 1, 2, 7].map(orderStars), [3, 2, 1, 1]);
});
