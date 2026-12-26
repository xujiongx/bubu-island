import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createCombat, zones } from '../../src/features/combat/combat.js';
import { createEncounter, distance } from '../../src/features/combat/encounter.js';
import { goods } from '../../src/features/trade/goods.js';
import { floor } from '../../src/world/land.js';
import { sitesById, wetFeet } from '../../src/world/frontier.js';
import { createWilderness } from '../../src/world/wilderness.js';
import { createVertical } from '../../src/world/vertical.js';

function point(zone, dx = 0, dz = 0) {
  const x = zone.x + dx,
    z = zone.z + dz;
  return { x, z, y: floor(x, z), yaw: 0 };
}
function adventure({ zone = zones[0], coop = false, weather = {}, full = false } = {}) {
  const game = { scene: new Scene(), blocks: [], weather };
  const state = { ...point(zone), weapons: ['sword', 'bow'] },
    q = coop ? point(zone, 0, 1) : null;
  const log = { loot: [], respawns: [], sounds: [], messages: [], saves: 0, full };
  const combat = createCombat({
    game,
    state,
    partner: () => q,
    save: () => log.saves++,
    voice: { sfx: (id) => log.sounds.push(id) },
    notify: (msg) => log.messages.push(msg),
    award: (id, n) => {
      if (log.full) return false;
      log.loot.push([id, n]);
      return true;
    },
    respawn: (id) => {
      log.respawns.push(id);
      Object.assign(state, point(sitesById.get(id)));
    },
  });
  combat.frame(1 / 60);
  return { game, combat, state, q, log, model: combat.model };
}

test('all five habitats spawn three distinct enemies on dry, walkable ground outside camp', () => {
  assert.equal(zones.length, 5);
  const scene = new Scene(),
    blocks = [],
    wild = createWilderness(scene, blocks),
    vertical = createVertical(scene, blocks);
  const sky = { breeze: 0, night: 0 };
  for (const zone of zones) {
    assert.equal(goods[zone.id].kind, 'material');
    assert.ok(distance(zone, sitesById.get(zone.home)) > 35);
    wild.update(point(zone), 0, sky, true);
    vertical(point(zone), 0, sky, true);
    const first = createEncounter(zone, blocks).monsters;
    assert.deepEqual(first, createEncounter(zone, blocks).monsters);
    for (let i = 0; i < 8; i++) {
      const pack = createEncounter(zone, blocks, i);
      assert.equal(pack.monsters.length, 3, zone.id);
      if (i)
        assert.notDeepEqual(
          first.map((m) => m.home),
          pack.monsters.map((m) => m.home),
        );
      for (const m of pack.monsters) {
        assert.equal(m.id, zone.id);
        assert.equal(m.y, floor(m.x, m.z));
        assert.ok(!wetFeet(m.x, m.z, m.y));
        assert.ok(distance(m, zone) < zone.radius);
        assert.ok(!pack.monsters.some((other) => other !== m && distance(other, m) < 3));
      }
    }
  }
});

test('two players aim independently and swapping weapons cannot bypass recovery', () => {
  const { combat, state, model, log } = adventure({ coop: true, weather: { rain: 0.85 } });
  const m = model.monsters[0];
  Object.assign(m, point(state, 1.6, 0));
  assert.ok(combat.active);
  assert.equal(model.players.length, 2);
  assert.ok(combat.attack(true));
  assert.equal(model.projectiles.length, 1);
  assert.equal(m.hp, m.maxHp);
  combat.frame(0.09);
  assert.ok(m.hp < m.maxHp);
  assert.ok(m.freeze > 1);
  assert.equal(model.projectiles.length, 0);
  const frozen = { x: m.x, z: m.z };
  combat.frame(0.2);
  assert.equal(distance(m, frozen), 0);
  assert.ok(combat.attack());
  assert.equal(m.freeze, 0);
  assert.equal(m.phase, 'dead');
  assert.ok(log.sounds.includes('arrow') && log.sounds.includes('freeze') && log.sounds.includes('slash'));
  assert.ok(log.messages.some((msg) => msg.includes('融冰')));
  assert.ok(combat.switchWeapon(true));
  assert.equal(combat.switchWeapon(true), false);
  assert.equal(combat.attack(true), false);
  assert.equal(log.saves, 1);
  assert.deepEqual(state.weapons, ['sword', 'sword']);
  assert.equal(combat.attack(), false);
  combat.frame(0.55);
  assert.ok(combat.attack(true));
  assert.ok(combat.attack());
  assert.deepEqual(log.loot, [['moss', 1]]);
});

test('burn deals damage over time until rain puts it out, and immobilised players cannot attack', () => {
  const { game, state, model, combat } = adventure();
  const m = model.monsters[0];
  Object.assign(m, point(state, 1.8));
  for (const flag of ['airborne', 'climbing', 'swim']) {
    state[flag] = true;
    assert.ok(!combat.attack());
    state[flag] = false;
  }
  assert.ok(combat.attack());
  const hp = m.hp;
  assert.ok(m.burn > 0);
  combat.frame(0.25);
  assert.ok(m.hp < hp);
  const burned = m.hp;
  game.weather.rain = 0.8;
  combat.frame(0.1);
  assert.equal(m.burn, 0);
  assert.equal(m.hp, burned);
});

test('the charge locks its bearing, can be dodged, and hits during its short lunge', () => {
  const { combat, state, model } = adventure();
  const [m] = model.monsters;
  model.monsters.length = 1;
  Object.assign(m, point(state, 2));
  combat.frame(0.04);
  assert.equal(m.phase, 'windup');
  const direction = m.yaw;
  Object.assign(state, point(zones[0], 0, 4));
  combat.frame(0.6);
  assert.equal(m.yaw, direction);
  combat.frame(0.45);
  assert.equal(model.players[0].hp, 100);
  assert.equal(m.phase, 'recover');
  Object.assign(state, point(m, 2));
  combat.frame(2.3);
  assert.ok(model.players[0].hp < 100);
  Object.assign(state, point(zones[0], 42));
  combat.frame(16);
  assert.equal(model.players[0].hp, 100);
});

test('vehicle, sailing, rooms and special areas suspend fighting without deleting a pack', () => {
  const { combat, state, model, log } = adventure();
  const pack = model.monsters;
  const original = pack.map((m) => [m.x, m.z, m.hp]);
  for (const flag of ['driving', 'sailing', 'room', 'realm']) {
    state[flag] = true;
    combat.frame(2);
    assert.equal(combat.active, false);
    assert.equal(model.zone, null);
    assert.ok(!combat.attack());
    assert.ok(!combat.switchWeapon());
    assert.equal(model.players[0].hp, 100);
    state[flag] = false;
    combat.frame(0);
    assert.equal(model.monsters, pack);
    assert.deepEqual(
      pack.map((m) => [m.x, m.z, m.hp]),
      original,
    );
  }
  assert.equal(log.loot.length, 0);
});

test('one drop per kill survives a full inventory, pause and re-entry until the next round', () => {
  const { combat, state, model, log } = adventure({ full: true });
  const first = model.monsters.map((m) => m.home);
  for (const [i, m] of model.monsters.entries()) Object.assign(m, point(state, 2.4, 0.05 * i), { hp: 1 });
  assert.ok(combat.attack());
  combat.frame(0.05);
  assert.equal(model.drops.length, 3);
  assert.equal(log.loot.length, 0);
  assert.equal(model.cleared, 90);
  combat.frame(0);
  assert.equal(model.cleared, 90);
  combat.reset();
  combat.frame(0);
  assert.equal(model.cleared, 90);
  log.full = false;
  combat.frame(2.2);
  assert.equal(model.drops.length, 0);
  assert.deepEqual(log.loot, [
    ['moss', 1],
    ['moss', 1],
    ['moss', 1],
  ]);
  Object.assign(state, point(zones[0], 40));
  combat.frame(80);
  assert.ok(!combat.active);
  Object.assign(state, point(zones[0]));
  combat.frame(0);
  assert.ok(model.cleared > 0);
  assert.ok(model.monsters.every((m) => !m.hp));
  combat.frame(8);
  assert.equal(model.cleared, 0);
  assert.notDeepEqual(
    first,
    model.monsters.map((m) => m.home),
  );
  assert.ok(model.monsters.every((m) => m.hp === m.maxHp));
  assert.equal(log.loot.length, 3);
});

test('a defeated player returns to the correct camp once and regains full health', () => {
  for (const zone of zones) {
    const { combat, state, model, log } = adventure({ zone });
    model.players[0].hp = 1;
    combat.frame(8);
    combat.frame(1);
    assert.deepEqual(log.respawns, [zone.home]);
    assert.equal(distance(state, sitesById.get(zone.home)), 0);
    assert.equal(combat.active, false);
    assert.equal(model.players[0].hp, 100);
    assert.equal(model.projectiles.length, 0);
  }
});

test('a solid trunk stops the arrow, while a low obstacle permits the shot and the thaw', () => {
  const { game, model, combat, state } = adventure({ weather: { rain: 1 } });
  model.monsters.length = 1;
  const m = model.monsters[0];
  Object.assign(m, point(state, 4), { phase: 'recover', time: 3 });
  const block = [state.x + 2, state.z, 0.45, state.y + 2];
  game.blocks.push(block);
  combat.switchWeapon();
  combat.attack();
  combat.frame(0.9);
  assert.equal(m.hp, m.maxHp);
  assert.equal(model.projectiles.length, 0);
  block[3] = state.y + 0.1;
  combat.attack();
  combat.frame(0.25);
  assert.ok(m.freeze > 1.4);
  game.weather = { current: 'sunny', season: 'summer' };
  combat.frame(0.6);
  assert.equal(m.freeze, 0);
});

test('a melting combo survives a second normal hit, automatic pickup and clearing the pack', () => {
  const { combat, state, model, log } = adventure();
  model.monsters.length = 2;
  Object.assign(model.monsters[0], point(state, 1.5), { hp: 30, freeze: 1 });
  Object.assign(model.monsters[1], point(state, 1.5, 1.3), { hp: 30 });
  assert.ok(combat.attack());
  assert.deepEqual(model.combo, { message: '融冰迸裂 · −67', remaining: 1.2 });
  combat.frame(0.1);
  assert.equal(model.cleared, 90);
  assert.equal(model.drops.length, 0);
  assert.deepEqual(log.loot, [
    ['moss', 1],
    ['moss', 1],
  ]);
  assert.ok(!log.messages.some((message) => message.includes('靠近拾取材料')));
  const remaining = model.combo.remaining;
  assert.ok(remaining > 1 && remaining < 1.2);
  combat.frame(0);
  assert.deepEqual(model.combo, { message: '融冰迸裂 · −67', remaining });
  combat.frame(1.15);
  assert.ok(!model.combo);
});

test('wet fire gives steam and a rapid switch to ice shatters the target, including on a fatal hit', () => {
  const { game, model, combat, state, log } = adventure({ weather: { rain: 1 } });
  model.monsters.length = 1;
  const m = model.monsters[0];
  Object.assign(m, point(state, 2), { hp: 100 });
  combat.attack();
  combat.frame(0.1);
  assert.equal(m.burst.shards, false);
  assert.ok(!model.combo);
  const fx = game.scene.getObjectByName('水汽与碎冰');
  assert.equal(fx.count, 16);
  combat.frame(0.55);
  assert.equal(fx.visible, false);
  game.weather = { current: 'sunny', season: 'summer' };
  combat.attack();
  combat.frame(0.51);
  combat.switchWeapon();
  combat.attack();
  combat.frame(0.16);
  assert.equal(m.burst.shards, true);
  assert.equal(m.hp, 0);
  assert.equal(fx.visible, true);
  assert.equal(model.combo.message, '骤冷碎裂 · −45');
  assert.deepEqual(log.loot, [['moss', 1]]);
  combat.frame(0.65);
  assert.equal(fx.visible, false);
  assert.ok(model.combo.remaining > 0);
  Object.assign(state, point(zones[0], 40));
  combat.frame(0.01);
  assert.ok(!model.combo);
});
