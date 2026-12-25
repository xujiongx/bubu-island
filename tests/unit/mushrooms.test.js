import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createMushrooms } from '../../src/features/trade/mushrooms.js';
import { decor } from '../../src/world/decor.js';
import { flora } from '../../src/world/flora.js';
import { createMineExterior } from '../../src/features/mining/mineArt.js';
import { floor, shore, road, region } from '../../src/world/land.js';
import { doorAt } from '../../src/features/houses/doors.js';
import { resolveSolids } from '../../src/game/collision.js';

function garden(bag = { seed: 70826, mushroomTurns: [], cooldowns: {} }, game = { scene: new Scene() }) {
  const state = { bag };
  const field = createMushrooms({ state, game });
  const mushrooms = game.scene.getObjectsByProperty('name', '可采蘑菇');
  const positions = () => mushrooms.map((m) => m.position.toArray());
  return { state, bag, mushrooms, positions, ...field };
}

test('a save seed keeps the same mushroom patches without moving them between frames', () => {
  const a = garden(),
    b = garden(),
    c = garden({ seed: 70827, mushroomTurns: [], cooldowns: {} });
  assert.equal(a.mushrooms.length, 16);
  assert.deepEqual(a.positions(), b.positions());
  assert.notDeepEqual(a.positions(), c.positions());
  const first = a.mushrooms[0];
  const mark = first.children[0],
    before = mark.position.clone();
  for (let i = 0; i < 60; i++) a.frame(1 / 60);
  assert.deepEqual(a.positions(), b.positions());
  assert.notDeepEqual(mark.position, before);
  assert.equal(first.geometry.userData.guide, undefined);
  assert.ok(first.visible && mark.visible && mark.material.isMeshBasicMaterial);
  const p = first.position;
  assert.equal(a.target(p).label, '采蘑菇');
  for (const key of ['onIsland', 'realm', 'sailing', 'room']) {
    a.state[key] = true;
    assert.equal(a.target(p), null);
    a.state[key] = false;
  }
  for (const key of ['airborne', 'swim', 'climbing']) assert.equal(a.target({ ...p, [key]: true }), null);
  assert.equal(a.target({ ...p, y: p.y + 2 }), null);
  assert.equal(a.target({ x: 0, y: floor(0, 32), z: 32 }), null);
});

test('one shared harvest rolls back on failure and rotates after a saved 90-second cooldown', () => {
  const a = garden(),
    index = 8,
    actor = a.mushrooms[index].position.clone();
  const hit = a.target(actor),
    partner = a.target(actor);
  assert.equal(hit.key, 'p:forage:mushroom:8');
  assert.ok(a.take(hit));
  assert.equal(a.take(partner), false);
  assert.equal(a.target(actor), null);
  assert.equal(a.mushrooms[index].visible, false);
  assert.equal(a.restore(partner), false);
  assert.ok(a.restore(hit));
  assert.deepEqual(a.bag.cooldowns, {});
  assert.deepEqual(a.target(actor), hit);
  const now = Date.now();
  assert.ok(a.take(hit));
  assert.ok(a.bag.cooldowns[hit.key] >= now + 90000 && a.bag.cooldowns[hit.key] <= Date.now() + 90000);
  const b = garden(JSON.parse(JSON.stringify(a.bag)));
  assert.equal(b.mushrooms[index].visible, false);
  assert.equal(b.target(actor), null);
  for (const g of [a, b]) {
    g.bag.cooldowns[hit.key] = Date.now() - 1;
    g.frame(0);
    assert.ok(g.mushrooms[index].visible);
    assert.ok(g.mushrooms[index].position.distanceTo(actor) > 2);
    assert.equal(g.target(actor), null);
    assert.equal(g.take(hit), false);
    assert.equal(g.restore(hit), false);
    assert.deepEqual(g.bag.cooldowns, {});
  }
  assert.deepEqual(a.positions(), b.positions());
});

test('all 64 sites lie on clear dry ground beside the actual island landmarks and forest colliders', () => {
  const scene = new Scene(),
    blocks = [];
  decor(scene, blocks, []);
  flora(scene, blocks, []);
  createMineExterior(scene, blocks, []);
  const g = garden(undefined, { scene, blocks }),
    sites = new Set(),
    initial = g.positions();
  const habitats = new Set();
  for (let turn = 0; turn < 4; turn++) {
    for (const m of g.mushrooms) {
      const { x, y, z } = m.position;
      assert.ok(m.visible && shore(x, z) > 2 && road(x, z) > 0.3);
      assert.equal(y, floor(x, z));
      assert.equal(doorAt(m.position), null);
      const foot = { x, y, z };
      resolveSolids(foot, blocks, 0.95);
      assert.deepEqual(foot, { x, y, z });
      habitats.add(region(x, z));
      sites.add([x, z].join(','));
      const hit = g.target(foot);
      assert.equal(hit.key, m.userData.forageKey);
      assert.equal(hit.distance, 0);
      assert.ok(g.take(hit));
      g.bag.cooldowns[hit.key] = Date.now() - 1;
      g.frame(0);
    }
  }
  assert.equal(sites.size, 64);
  assert.deepEqual(g.positions(), initial);
  for (const name of ['风铃草甸', '蘑菇森林', '麦穗风车村', '松果营地']) assert.ok(habitats.has(name));
});
