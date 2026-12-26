import test from 'node:test';
import assert from 'node:assert/strict';
import { reactionHint } from '../../src/features/combat/hud.js';

test('combat readouts preview each player’s nearest live target and weapon under the current sky', () => {
  const bubu = { x: 0, z: 1, weapon: 'sword' },
    yier = { x: 5, z: 1, weapon: 'bow' };
  const pack = [
    { hp: 0, x: 0, z: 1, freeze: 1 },
    { hp: 4, x: 1, z: 2 },
    { hp: 10, x: 5, z: 2 },
  ];
  const wet = { rain: 1 },
    summer = { current: 'sunny', season: 'summer' };
  assert.equal(reactionHint(bubu, pack, wet), '水火蒸发');
  assert.equal(reactionHint(yier, pack, wet), '遇水冻结');
  assert.equal(reactionHint(bubu, pack, summer), '干热引燃');
  assert.equal(reactionHint(yier, pack, summer), '热融');
  pack[1].freeze = 1;
  pack[2].burn = 1;
  assert.equal(reactionHint(bubu, pack, wet), '融冰迸裂');
  assert.equal(reactionHint(yier, pack, wet), '骤冷碎裂');
  pack[1].hp = 0;
  assert.equal(reactionHint(bubu, pack, wet), '水火蒸发');
  bubu.weapon = 'bow';
  assert.equal(reactionHint(bubu, pack, wet), '骤冷碎裂');
  pack[2].hp = 0;
  assert.equal(reactionHint(bubu, pack, wet), '');
});
