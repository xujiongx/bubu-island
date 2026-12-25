import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { createHiker, realmSolids } from '../../src/features/realms/hike.js';
import { mountainGround, townGround } from '../../src/features/realms/art/terrain.js';
import { saveState, loadState } from '../../src/game/save.js';
import { interaction, honeyTotal } from '../../src/game/progress.js';
import { friend } from '../../src/world/locations.js';

function load(data) {
  return loadState({ getItem: () => JSON.stringify(data) });
}
const island = { got: Array.from({ length: 24 }, (_, i) => i), onIsland: true };
test('the rescue action becomes a portal only after the full voyage and rescue', () => {
  const save = { ...island, realm: 'mountain', skiBest: 30518, summited: true, bells: 7 };
  const locked = load(save);
  assert.equal(interaction(locked, friend), 'rescue');
  assert.deepEqual([locked.realm, locked.summited, locked.skiBest, locked.bells], [null, false, 0, 0]);
  assert.equal(load({ ...save, got: [1], rescued: true }).realm, null);
  assert.equal(interaction(load({ ...island, rescued: true }), friend), 'gate');
  const old = load({
    ...save,
    rescued: true,
    roomEndless: { mill: 21, art: 0, books: 3.5, boutique: 8 },
    guide: ['duck', 'duck', 'not-an-entry', null],
  });
  assert.deepEqual(old.roomEndless, { mill: 21 });
  assert.equal(honeyTotal(old), 24);
  assert.ok(old.guide.has('duck') && !old.guide.has('not-an-entry'));
  let read;
  saveState(old, {
    setItem(_, value) {
      read = load(JSON.parse(value));
    },
  });
  assert.deepEqual([read.realm, read.summited, read.skiBest, read.bells], ['mountain', true, 30518, 7]);
  assert.deepEqual(read.guide, old.guide);
  const damaged = load({ ...save, rescued: true, bells: -7, realm: 'bad', skiBest: NaN });
  assert.deepEqual([damaged.realm, damaged.bells, damaged.skiBest], [null, 0, 0]);
});
function explorer(snow, x, z, items = []) {
  const ground = snow ? mountainGround : townGround;
  const a = {},
    root = new Group();
  root.position.set(x, ground(x, z), z);
  const hiker = createHiker(a, root, ground, realmSolids(items, ground), snow, () => {});
  hiker.sync();
  return {
    a,
    hiker,
    walk(dx, dz, seconds) {
      for (let n = 0; n < seconds * 120; n++) {
        hiker.walk(1 / 120, dx, dz, false);
        hiker.sync();
        assert.ok(a.y >= ground(a.x, a.z));
        if (!a.airborne) assert.equal(a.y, ground(a.x, a.z));
      }
    },
  };
}
test('three snow pitches require grips on ascent, catch on descent and do not allow a side bypass', () => {
  const { a, hiker, walk } = explorer(true, 0, 1);
  walk(0, -1, 2);
  assert.ok(a.canClimb);
  for (const [seconds, h] of [
    [6, 8],
    [6, 17],
    [2.6, 22],
  ]) {
    hiker.jump();
    assert.ok(a.climbing);
    walk(0, -1, seconds);
    assert.equal(a.y, h);
    assert.ok(!a.climbing);
  }
  walk(0, 1, 15);
  assert.equal(a.y, 0);
  assert.equal(a.climbing, false);
  const side = explorer(true, 7, -3.7);
  side.hiker.jump();
  side.walk(0, -1, 2);
  assert.equal(side.a.z, -4);
  assert.ok(!side.a.canClimb && !side.a.airborne);
});
test('a companion rejoining mid-ascent holds the rope until the next terrace', () => {
  const { a, walk } = explorer(true, 1.32, -26);
  assert.equal(a.z, -26);
  assert.equal(a.climbing, true);
  walk(0, -1, 2.3);
  assert.equal(a.y, 17);
  assert.equal(a.climbing, false);
});
test('town contacts block the fountain and walls, and cannot enter a mainland room', () => {
  const { a, walk } = explorer(false, 0, 7, [
    { x: 0, z: -2, r: 2.25, h: 2 },
    { x: 5, z: 1, w: 2, d: 8, h: 6 },
  ]);
  walk(0, -1, 3);
  assert.ok(a.z > 0.87);
  walk(1, 0, 2);
  assert.ok(a.x < 3.38);
  const town = { realm: 'town', onIsland: true, rescued: true };
  assert.equal(interaction(town, { x: 0, z: 10 }), 'gate');
  assert.equal(interaction(town, { x: -6, z: 1 }), 'market');
  assert.equal(interaction(town, friend), null);
});
