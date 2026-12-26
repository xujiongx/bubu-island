import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createBear } from '../../src/characters/bear.js';
import { createYier } from '../../src/characters/yier.js';
import { createCombatArt } from '../../src/features/combat/art.js';
import { zones } from '../../src/features/combat/zones.js';

function encounter() {
  const scene = new Scene();
  const art = createCombatArt(scene);
  const state = { zone: zones[0], players: [], monsters: [], drops: [], projectiles: [] };
  const actors = [];
  const tick = (t = 0, low = false) => art.update(state, actors, 0.016, t, low);
  const find = (name) => scene.getObjectByName(name);
  return { scene, actors, state, tick, find };
}

function enemy(id) {
  return { id, x: 1, y: 2, z: 3, yaw: 0.85, phase: 'idle', speed: 0, time: 0, hit: 0, freeze: 0, burn: 0 };
}

test('each habitat renders a distinct resident and material drop, with no stale meshes across zones', () => {
  const { scene, state, tick, find } = encounter();
  const drops = new Set(),
    models = new Set();
  assert.equal(find('战斗').children.length, 0);
  for (const zone of zones) {
    state.zone = zone;
    state.monsters = [enemy(zone.id)];
    state.drops = [{ id: zone.id, x: -6, y: 3, z: 0.126 }];
    tick();
    const resident = find(zone.id),
      drop = find('drop-' + zone.id);
    assert.deepEqual(
      find('战斗').children.filter((m) => m.visible),
      [resident, drop],
    );
    assert.ok(resident.position.equals(new Vector3(1, 2, 3)));
    assert.ok(drop.position.y > 3.35 && drop.position.y < 3.6);
    assert.equal(drop.position.x, -6);
    drops.add(drop.geometry);
    models.add(resident.children[0].geometry);
    scene.updateMatrixWorld();
    scene.traverseVisible((m) => {
      if (!m.isMesh) return;
      m.geometry.computeBoundingSphere();
      const radius = m.geometry.boundingSphere.radius;
      assert.ok(radius > 0 && radius < 2.1);
      assert.ok(m.matrixWorld.elements.every(Number.isFinite));
    });
  }
  assert.equal(drops.size, zones.length);
  assert.equal(models.size, zones.length);
  state.zone = null;
  tick();
  assert.equal(find('战斗').visible, false);
});

test('a pack shares geometry but has independent gait, hit, ice, fire and defeat poses', () => {
  const { state, tick, find } = encounter();
  const a = enemy('crystal'),
    b = enemy('crystal');
  state.monsters = [a, b];
  a.freeze = 1;
  b.burn = 1;
  tick();
  const [first, second] = find('战斗')
    .children.filter((m) => m.name === 'crystal')
    .map((m) => m.children[0]);
  assert.equal(first.geometry, second.geometry);
  assert.notEqual(first.material, second.material);
  const iceWing = first.children[0].rotation.z,
    wing = second.children[0].rotation.z;
  tick(0.1);
  assert.equal(first.children[0].rotation.z, iceWing);
  assert.notEqual(second.children[0].rotation.z, wing);
  assert.equal(find('冰封').visible, true);
  assert.equal(find('燃烧').visible, true);
  a.freeze = 0;
  a.hit = 0.28;
  b.phase = 'dead';
  b.time = 0.13;
  tick(0.3, true);
  assert.equal(first.material.emissiveIntensity, 1);
  assert.ok(second.scale.y < 0.4);
  assert.equal(find('冰封').visible, false);
  assert.equal(find('燃烧').visible, false);
  assert.equal(first.children[0].castShadow, false);
  state.monsters = [];
  tick(0.4);
  assert.ok(find('战斗').children.every((m) => !m.visible));
  state.monsters = [a];
  a.hit = 0;
  tick(0.6);
  assert.equal(find('crystal').children[0], first);
  assert.equal(first.material.emissiveIntensity, 0);
});

test('either bear can wield each weapon at the paw while the other weapon and arrows are recycled', () => {
  const { scene, actors, state, tick, find } = encounter();
  actors.push(createBear(), createYier());
  for (const [i, actor] of actors.entries()) {
    scene.add(actor.root);
    actor.root.position.set(28 * i + 12, 8, -1321);
    actor.root.rotation.y = -1.26;
    state.players.push({
      ...actor.root.position,
      yaw: actor.root.rotation.y,
      hp: 3,
      weapon: i ? 'bow' : 'sword',
      swing: 0.19,
    });
  }
  state.projectiles.push({ x: 2, y: 8, z: 14, yaw: 0.496 });
  for (let turn = 0; turn < 2; turn++) {
    tick(0.173 + turn);
    for (const [i, p] of state.players.entries()) {
      const bow = p.weapon === 'bow';
      const grip = find(bow ? '冰霜弓' : '火焰剑');
      const contact = actors[i].rig.arms[bow ? 1 : 0].pivot.localToWorld(new Vector3(0, -0.522, 0));
      assert.ok(grip.visible && grip.position.distanceTo(contact) < 1e-7);
      p.weapon = bow ? 'sword' : 'bow';
    }
  }
  assert.ok(find('冰箭').position.equals(new Vector3(2, 8, 14)));
  assert.equal(find('冰箭').rotation.y, 0.496);
  state.projectiles.pop();
  state.players[0].hp = 0;
  actors.pop();
  tick(0.54);
  assert.ok(find('战斗').children.every((m) => !m.visible));
});
