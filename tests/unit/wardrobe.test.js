import assert from 'node:assert/strict';
import test from 'node:test';
import { createBear } from '../../src/characters/bear.js';
import { colors, defaultLooks, labels, palette } from '../../src/characters/looks.js';
import { pose } from '../../src/characters/motion.js';
import { createYier } from '../../src/characters/yier.js';
import { copyLooks } from '../../src/features/wardrobe/outfits.js';
import { interaction } from '../../src/game/progress.js';
import { loadState, saveState } from '../../src/game/save.js';
import { boutique, friend, honeySpots } from '../../src/world/locations.js';

function islandSave(fields = {}) {
  const data = new Map();
  data.set(
    'bubu-windbell-v1',
    JSON.stringify({
      got: [0, 1, 3, 4, 5, 6, 7, 8, 9],
      mineHoney: 15,
      mineBest: 5,
      onIsland: true,
      rescued: true,
      ...fields,
    }),
  );
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test('copyLooks repairs an invalid slot or colour independently and never aliases saved choices', () => {
  const record = {
    bubu: [
      [5, 4],
      [labels[1].length, 2],
      [3, -1],
    ],
    yier: [
      [4, palette.length],
      ['3', 1],
      [1, 6],
    ],
  };
  const looks = copyLooks(record);
  assert.deepEqual(looks.bubu, [[5, 4], defaultLooks.bubu[1], [3, colors[2][3]]]);
  assert.deepEqual(looks.yier, [[4, colors[0][4]], defaultLooks.yier[1], [1, 6]]);
  assert.notEqual(looks.bubu[1], defaultLooks.bubu[1]);
  looks.bubu[0][0] = 2;
  assert.equal(record.bubu[0][0], 5);
  for (const bad of [null, 'invalid', { yier: [false, null, 3], bubu: {} }]) {
    assert.deepEqual(copyLooks(bad), defaultLooks);
  }
});

test('legacy island saves gain independent outfits and keep both looks and progress after reloading', () => {
  const storage = islandSave();
  const state = loadState(storage);
  assert.deepEqual(state.looks, defaultLooks);
  assert.notEqual(state.looks.yier[0], defaultLooks.yier[0]);
  state.looks.yier[0] = [3, 2];
  state.looks.bubu[1] = [4, 5];
  assert.equal(saveState(state, storage), true);
  const restored = loadState(storage);
  assert.deepEqual(restored.looks, state.looks);
  assert.notEqual(restored.looks.bubu[1], state.looks.bubu[1]);
  assert.deepEqual(restored.got, state.got);
  assert.equal(restored.mineBest, 5);
  assert.equal(restored.mineHoney, 15);
  assert.equal(restored.onIsland, true);
  assert.equal(restored.rescued, true);
});

test('damaged accessories do not discard the other outfit, rescue or honey', () => {
  const looks = {
    yier: [
      [0, 0],
      [5, 2],
      [1.5, 1],
    ],
    bubu: [
      [3, 2],
      [1, 4],
      [5, 5],
    ],
  };
  const restored = loadState(islandSave({ looks }));
  assert.deepEqual(restored.looks.bubu, looks.bubu);
  assert.deepEqual(restored.looks.yier, [[0, 0], [5, 2], defaultLooks.yier[2]]);
  assert.equal(restored.rescued, true);
  assert.equal(restored.got.size + restored.mineHoney, honeySpots.length);
});

test('the island owner can be greeted before and after the rescue only within walking reach', () => {
  const state = loadState(islandSave({ rescued: false }));
  const atOwner = { ...state, ...boutique.owner };
  assert.equal(interaction({ ...state, ...friend }), 'rescue');
  assert.equal(interaction({ ...state, ...boutique }), 'boutique');
  assert.equal(interaction({ ...atOwner, rescued: true }), 'boutique');
  assert.equal(interaction({ ...atOwner, x: atOwner.x - 3.29 }), 'boutique');
  assert.equal(interaction({ ...atOwner, x: atOwner.x - 3.31 }), null);
  for (const invalid of [{ swim: true }, { sailing: true }, { onIsland: false }]) {
    assert.equal(interaction({ ...atOwner, ...invalid }), null);
  }
});

test('outfit edits retain the rig and movement takes over from emotes without changing world transforms', () => {
  const looks = copyLooks();
  const yier = createYier(looks.yier);
  const bubu = createBear(looks.bubu);
  yier.update(1, 0.1, 0, false, true);
  assert.equal(yier.rig.worry.visible, true);
  assert.equal(yier.rig.smile.visible, false);
  assert.equal(yier.rig.mouth.visible, false);
  const dress = yier.rig.clothes.children[0];
  looks.yier[1][0] = 3;
  yier.dress(looks.yier);
  assert.equal(yier.rig.clothes.children[0], dress);
  assert.deepEqual(yier.rig.look[1], looks.yier[1]);
  assert.equal(yier.rig.worry.visible, true);
  for (const actor of [yier, bubu]) {
    actor.root.rotation.y = 0.7;
    actor.root.position.set(11, 2, 9);
    actor.emote(4);
    actor.update(2, 0.1);
    assert.equal(actor.rig.smile.visible, false);
    assert.equal(actor.rig.mouth.visible, true);
    assert.equal(actor.rig.heart.visible, true);
    assert.equal(actor.rig.effects.visible, true);
    actor.update(2.1, 0.1, 4);
    assert.equal(actor.rig.heart.visible, false);
    assert.equal(actor.rig.smile.visible, true);
    assert.equal(actor.rig.effects.visible, false);
    assert.deepEqual(actor.root.position.toArray(), [11, 2, 9]);
    assert.equal(actor.root.rotation.y, 0.7);
  }
});

test('waving, jumping and napping switch each eye to exactly one expression', () => {
  for (const { rig } of [createYier(), createBear()]) {
    function expression(id, phase, eyes) {
      pose(rig, id, phase, phase, 0, 0, false, true);
      for (const [i, eye] of rig.eyes.entries()) {
        assert.deepEqual(
          Object.keys(eye).filter((key) => eye[key].visible),
          [eyes[i]],
        );
      }
      assert.notEqual(rig.smile.visible, rig.mouth.visible);
    }
    expression(1, 0.38, rig.white ? ['closed', 'opened'] : ['opened', 'closed']);
    expression(2, 0.59, ['squeeze', 'squeeze']);
    expression(6, 0.8, ['asleep', 'asleep']);
    expression(0, 0, ['opened', 'opened']);
  }
});

test('seated outfits clear the knees, keep the head round and move the bag away from the heart', () => {
  const actor = createBear();
  const { rig } = actor;
  const outfit = copyLooks().bubu;
  outfit[2] = [3, 1];
  actor.dress(outfit);
  const bag = rig.bag;
  const restingAngle = rig.extras.rotation.y;
  actor.emote(8);
  actor.update(1, 0.6);
  assert.ok(rig.motion.seated > 0.99 && rig.body.scale.y < 1);
  assert.ok(
    rig.body.scale
      .clone()
      .multiply(rig.neck.scale)
      .toArray()
      .every((n) => Math.abs(n - 1) < 1e-6),
  );
  const leg = rig.legs[0];
  const beforeSkirt = leg.hip.position.z;
  assert.ok(leg.cuff.rotation.x < -1 && rig.arms[0].sleeve.scale.y < 1);
  outfit[0] = [1, 0];
  actor.dress(outfit);
  assert.equal(rig.bag, bag);
  assert.ok(leg.hip.position.z > beforeSkirt);
  actor.emote(4);
  actor.update(1.6, 0.6);
  assert.ok(rig.heart.visible && rig.extras.rotation.y > restingAngle);
  actor.update(2.2, 0.6, 4);
  assert.ok(rig.motion.seated < 0.001 && !rig.heart.visible);
  assert.ok(Math.abs(rig.extras.rotation.y - restingAngle) < 0.001);
  outfit[2] = [1, 6];
  actor.dress(outfit);
  assert.equal(rig.bag, null);
  assert.equal(rig.extras.rotation.y, 0);
});
