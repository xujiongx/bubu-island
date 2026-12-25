import assert from 'node:assert/strict';
import test from 'node:test';
import { createBear } from '../../src/characters/bear.js';
import { createYier } from '../../src/characters/yier.js';

test('voice only animates the current speaker, keeps the upper lip anchored and yields to the rescue expression', () => {
  const bear = createBear(),
    friend = createYier();
  const { mouth, smile } = bear.rig;
  for (const speech of [0.18, 0.3, 0.64]) {
    bear.speech = speech;
    bear.update(1, 0.05);
    friend.update(1, 0.05);
    assert.equal(mouth.visible, true);
    assert.equal(smile.visible, false);
    assert.ok(Math.abs(mouth.scale.y * 0.59 + mouth.position.y - 0.59) < 1e-6);
    assert.equal(friend.rig.mouth.visible, false);
  }
  bear.speech = 0;
  bear.update(2, 0.05);
  assert.equal(mouth.visible, false);
  assert.equal(smile.visible, true);
  assert.equal(mouth.position.y, 0);
  friend.speech = 0.27;
  friend.update(2, 0.05);
  assert.ok(friend.rig.mouth.visible && friend.rig.mouth.scale.y < 1);
  friend.update(2.1, 0.05, 0, false, true);
  assert.ok(friend.rig.worry.visible && !friend.rig.mouth.visible);
  assert.equal(friend.rig.mouth.scale.y, 1);
});
