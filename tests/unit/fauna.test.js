import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createFauna } from '../../src/world/fauna.js';
import { camps, outerGround, sitesById } from '../../src/world/frontier.js';
import { createWaystations } from '../../src/world/waystations.js';
import { createWeather } from '../../src/world/weather.js';
import { createWilderness } from '../../src/world/wilderness.js';

function habitat() {
  const scene = new Scene(),
    blocks = [];
  createWaystations(scene, blocks);
  const { state: day } = createWeather('sunny', 'spring');
  const wilderness = createWilderness(scene, blocks),
    fauna = createFauna(scene, blocks);
  const root = scene.getObjectByName('远野动物');
  function update(p, time, sky = day, low = false) {
    wilderness.update(p, time, sky, low);
    fauna(p, time, sky, low);
    return root.visible ? root.children.filter((m) => m.visible) : [];
  }
  return { root, update, day, blocks };
}

test('only nearby surface wildlife is active, with bounded reuse and no island capture entries', () => {
  const { root, update, day } = habitat();
  assert.deepEqual(update({ x: 0, z: 0 }, 0), []);
  assert.equal(root.children.length, 0);
  for (const camp of camps) update(camp, 1);
  const models = root.children.slice();
  for (const m of models) {
    assert.ok(m.name.startsWith('远野 · '));
    assert.ok(m.userData.fauna);
    assert.equal(m.userData.species, undefined);
  }
  for (const camp of camps) {
    const animals = update(camp, 0);
    assert.ok(animals.every((m) => models.includes(m)));
    assert.ok(animals.every((m) => Math.hypot(m.position.x - camp.x, m.position.z - camp.z) < 102));
    assert.ok(update(camp, 1, day, true).length <= animals.length);
  }
  assert.ok(root.children.length <= 16);
  for (const p of [{ x: 127, z: -48 }, sitesById.get('skyCrown'), sitesById.get('caveHeart')]) {
    assert.deepEqual(update(p, 2), []);
    assert.equal(root.visible, false);
  }
});

test('a wetland brood stays in deep water for a full circuit and gulls bank above ground', () => {
  const { update } = habitat();
  const fen = sitesById.get('fen');
  const animals = update(fen, 0);
  const brood = animals.filter((m) => m.userData.fauna.startsWith('duck'));
  const birds = animals.filter((m) => m.userData.fauna === 'gull');
  assert.equal(brood.length, 3);
  assert.ok(birds.length >= 3);
  const start = brood[0].position.clone();
  for (let i = 1; i <= 300; i++) {
    update(fen, i * 0.1);
    for (const { position: p } of brood) {
      assert.ok(outerGround(p.x, p.z) < -0.4);
      assert.ok(Math.abs(p.y) < 0.05);
    }
    for (const { position: p } of birds) assert.ok(p.y > Math.max(0, outerGround(p.x, p.z)) + 8);
    if (i === 50) assert.ok(brood[0].position.distanceTo(start) > 1);
  }
  const paused = animals.map((m) => m.position.clone());
  update(fen, 30);
  assert.deepEqual(
    animals.map((m) => m.position),
    paused,
  );
});

test('forest butterflies shelter in bad weather and meadow rabbits flee clear of obstacles', () => {
  const { update, day, blocks } = habitat();
  const forest = sitesById.get('cedars');
  const insects = update(forest, 0).filter((m) => m.userData.fauna === 'butterfly');
  assert.ok(insects.some(({ position: p }) => Math.hypot(p.x - forest.x, p.z - forest.z) < 6));
  for (const field of ['rain', 'snow', 'night', 'frost']) {
    update(forest, 0.1, { ...day, [field]: 1 });
    assert.ok(insects.every((m) => !m.visible));
    update(forest, 0.2);
    assert.ok(insects.every((m) => m.visible));
  }
  const prairie = sitesById.get('prairie');
  const rabbit = update(prairie, 1).find((m) => m.userData.fauna === 'rabbit');
  const player = { x: rabbit.position.x, z: rabbit.position.z + 0.8 };
  for (let i = 1; i <= 120; i++) {
    update(player, 1 + i / 30);
    if (i === 4) assert.equal(rabbit.userData.action, 'flee');
    const { x, y, z } = rabbit.position;
    assert.ok(y >= outerGround(x, z));
    assert.ok(blocks.every(([u, v, r]) => Math.hypot(x - u, z - v) > r + 0.27));
  }
  assert.ok(Math.hypot(rabbit.position.x - player.x, rabbit.position.z - player.z) > 2.35);
});
