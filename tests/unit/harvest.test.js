import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene, Vector3 } from 'three';
import { resolveSolids } from '../../src/game/collision.js';
import { interaction } from '../../src/game/progress.js';
import { createPlayerBody } from '../../src/game/playerBody.js';
import { decor } from '../../src/world/decor.js';
import { flora } from '../../src/world/flora.js';
import { floor } from '../../src/world/land.js';
import { createWeather } from '../../src/world/weather.js';
import { harvestable } from '../../src/features/trade/goods.js';
import { nearby, plot } from '../../src/features/trade/plants.js';
import { houses } from '../../src/features/houses/doors.js';
import { createMineExterior } from '../../src/features/mining/mineArt.js';
import { createTown } from '../../src/features/realms/art/town.js';
import { createMountain } from '../../src/features/realms/art/mountain.js';
import { townGround, mountainGround } from '../../src/features/realms/art/terrain.js';
import { realmSolids } from '../../src/features/realms/hike.js';
import { createHarvest } from '../../src/features/trade/harvest.js';
import { freshBag, collect, readBag, writeBag } from '../../src/features/trade/ledger.js';

function fixture(bag = freshBag()) {
  const scene = new Scene(),
    blocks = [],
    game = { scene, blocks, bear: { root: new Group() } };
  // Supply a representative islet flower and curved palm post without its canvas terrain.
  const field = flora(scene, blocks, [], {
    shrubs: [],
    grass: [],
    blooms: [[122.7, floor(122.7, -51), -51, 1, 1]],
  });
  blocks.push([121, -53, 0.55, 7, 1.45, 4]);
  const state = { x: 0, z: 32, y: floor(0, 32), yaw: 0, bag };
  const saves = [],
    sounds = [];
  const save = () => saves.push(writeBag(bag));
  const harvest = createHarvest({
    state,
    game,
    voice: { sfx: (s) => sounds.push(s) },
    notify() {},
    save,
    award(...args) {
      if (state.full || !collect(state, ...args).ok) return false;
      save();
      return true;
    },
  });
  function move(x, z, ground = floor, solids = blocks) {
    Object.assign(state, { x, z, y: ground(x, z) });
    resolveSolids(state, solids);
    state.y = ground(state.x, state.z);
    return harvest.target(state);
  }
  return { state, game, bag, saves, sounds, move, field, ...harvest };
}

test('only marked plants, fruit and small forage mushrooms are collectible across the four maps', () => {
  const { state, game, move, act, bag } = fixture();
  const beds = plot(game.scene, 'home');
  let stems = 0;
  game.scene.traverse((m) => {
    if (m.geometry?.userData.guide === 'wildflower') stems += m.count;
  });
  const available = [...beds.byKey.values()];
  assert.ok(
    available.every((p) => ['wildflower', 'apple', 'cattail', 'sunflower', 'hibiscus'].includes(p.id)),
  );
  assert.ok(available.filter((p) => p.id === 'wildflower').length < stems / 3);
  for (const [id, x, z] of [
    ['wildflower', -2.2, 32],
    ['apple', -6.2, 28.8],
    ['cattail', 19, 27],
    ['sunflower', 19.44, 58.1],
    ['hibiscus', 122.7, -51],
  ]) {
    state.onIsland = x > 106;
    const choice = move(x, z);
    assert.equal(choice?.id, id);
    assert.ok(act(state, choice));
    assert.equal(act(state, choice), false);
  }
  assert.notEqual(move(120, -53)?.id, 'palm');
  state.onIsland = false;
  const cap = game.scene.getObjectsByProperty('name', '可采蘑菇')[8];
  const choice = move(cap.position.x, cap.position.z);
  assert.ok(choice.mushroom && act(state, choice));
  const town = createTown();
  town.scene.add(game.bear.root);
  state.realm = 'town';
  const solids = realmSolids(town.blocks, townGround);
  for (const [x, z] of [
    [8.06, 3.69],
    [8.93, 7.92],
  ])
    assert.ok(act(state, move(x, z, townGround, solids)));
  assert.ok(bag.items.daisy && bag.items.rose);
  const old = move(11.7, 14.7, townGround, solids);
  assert.equal(old.id, 'apple');
  assert.ok(act(state, old));
  assert.equal(move(11.7, 14.7, townGround, solids).remaining, 2);
  town.dispose();
  const mountain = createMountain();
  mountain.scene.add(game.bear.root);
  state.realm = 'mountain';
  const cone = move(-6.17, 6.36, mountainGround, realmSolids(mountain.blocks, mountainGround));
  assert.equal(act(state, old), false);
  assert.equal(cone, null);
  mountain.dispose();
  assert.deepEqual(new Set(Object.keys(bag.items)), new Set(harvestable));
});

test('wildflower glints stay in reach after collision and clear of gamepad interactions', () => {
  const scene = new Scene(),
    blocks = [],
    state = { got: new Set() };
  decor(scene, blocks, []);
  flora(scene, blocks, []);
  createMineExterior(scene, blocks, []);
  const beds = plot(scene, 'home');
  for (const { id, x, y, z, key } of beds.byKey.values()) {
    if (id !== 'wildflower') continue;
    const foot = { x, z, y: floor(x, z) };
    resolveSolids(foot, blocks);
    foot.y = floor(foot.x, foot.z);
    assert.ok(Math.hypot(foot.x - x, foot.z - z) <= 1.55 && Math.abs(foot.y - y) <= 1.52, key);
    assert.equal(interaction(state, foot), null, key);
  }
  // The tallest stem in this patch is inside the mine rocks. Its neighbour survives.
  assert.ok(beds.byKey.has('p:home:wildflower:-2:-6'));
  const meadow = { x: -3, z: 33.3, y: floor(-3, 33.3) };
  assert.equal(nearby(beds, meadow, {})?.id, 'wildflower');
});

test('a single marked flower and its glint vanish together, and return at full height', () => {
  const { state, game, bag, saves, move, act, target, frame } = fixture();
  const flower = move(-2.2, 32);
  frame(0);
  const marks = game.scene.getObjectByName('可采花穗');
  const count = marks.count;
  assert.ok(count > 0);
  const { m, i, y } = plot(game.scene, 'home').byKey.get(flower.key);
  const before = m.instanceMatrix.array.slice();
  assert.ok(act(state, flower));
  assert.equal(marks.count, count - 1);
  assert.notEqual(target(state)?.key, flower.key);
  const hidden = m.instanceMatrix.array;
  assert.ok(hidden[16 * i + 13] < -100);
  assert.equal(before.filter((n, j) => n !== hidden[j]).length, 1);
  assert.ok(saves[0].cooldowns[flower.key] > Date.now());
  const restored = fixture(readBag({ got: new Set() }, saves[0]));
  assert.notEqual(restored.move(-2.2, 32)?.key, flower.key);
  bag.cooldowns[flower.key] = Date.now() - 1;
  frame(0);
  assert.equal(marks.count, count);
  assert.equal(target(state).key, flower.key);
  assert.equal(hidden[16 * i + 13], y);
  assert.deepEqual(hidden, before);
});

test('a rejected mushroom pickup rolls back, a saved one reappears elsewhere', () => {
  const { game, state, move, act, saves, bag } = fixture();
  const cap = game.scene.getObjectsByProperty('name', '可采蘑菇')[9];
  const pos = cap.position.clone();
  const hit = move(pos.x, pos.z);
  assert.ok(hit.mushroom);
  state.full = true;
  assert.equal(act(state, hit), false);
  assert.ok(cap.visible);
  assert.equal(bag.mushroomTurns[9], 0);
  state.full = false;
  assert.ok(act(state, hit));
  assert.ok(!cap.visible);
  assert.equal(bag.items.mushroom, 1);
  const restored = fixture(readBag({ got: new Set() }, saves[0]));
  restored.frame(0);
  const next = restored.game.scene.getObjectsByProperty('name', '可采蘑菇')[9];
  assert.ok(!next.visible);
  restored.bag.cooldowns[hit.key] = Date.now() - 1;
  restored.frame(0);
  assert.ok(next.visible && next.position.distanceTo(pos) > 2);
  assert.equal(restored.move(next.position.x, next.position.z).key, hit.key);
});

test('hand picking respects player state, exact patch, shared cooldowns, save reload and LOD', () => {
  const { state, game, bag, saves, field, move, act, target, frame } = fixture();
  const fruit = move(-6.2, 28.8);
  assert.equal(fruit.label, '摘苹果 · 剩3个');
  bag.items.basket = 1;
  for (const key of ['airborne', 'climbing', 'sailing', 'room', 'swim']) {
    state[key] = true;
    assert.equal(target(state), null);
    assert.equal(act(state, fruit), false);
    state[key] = false;
  }
  for (const door of houses) assert.equal(target({ ...state, x: door.x, z: door.z }), null);
  move(0, 32);
  assert.equal(act(state, fruit), false);
  move(-6.2, 28.8);
  state.full = true;
  assert.equal(act(state, fruit), false);
  assert.deepEqual(bag.cooldowns, {});
  state.full = false;
  const partner = (state.other = { x: -7.92, z: 30.44, y: floor(-7.92, 30.44) });
  const same = target(partner);
  assert.equal(fruit.key, same.key);
  assert.ok(act(partner, same));
  assert.equal(act(state, fruit), false);
  assert.equal(bag.items.apple, 1);
  assert.equal(bag.fallen, 0);
  assert.equal(saves[0].appleStock[fruit.key], 2);
  assert.equal(saves[0].cooldowns[fruit.key], undefined);
  const picked = game.scene.children.find(
    (m) => m.geometry?.userData.guide === 'apple' && m.instanceColor.array.some((c) => c < 0),
  );
  const geometry = picked.geometry;
  const cam = new Vector3(-6, 6, 28);
  field.update(cam, 1, createWeather('sunny').state, cam, true);
  assert.notEqual(picked.geometry, geometry);
  assert.deepEqual(picked.geometry.userData.fruit, geometry.userData.fruit);
  const restored = fixture(readBag({ got: new Set() }, saves[0]));
  assert.equal(restored.move(-6.2, 28.8).remaining, 2);
  const second = target(state);
  state.full = true;
  assert.equal(act(state, second), false);
  assert.equal(target(state).remaining, 2);
  state.full = false;
  assert.ok(act(state, second));
  assert.equal(saves[1].appleStock[fruit.key], 1);
  assert.equal(target(partner).remaining, 1);
  assert.ok(act(partner, target(partner)));
  assert.equal(bag.items.apple, 3);
  assert.equal(saves[2].appleStock[fruit.key], undefined);
  assert.ok(saves[2].cooldowns[fruit.key] > Date.now());
  assert.notEqual(target(state)?.key, fruit.key);
  assert.notEqual(fixture(readBag({ got: new Set() }, saves[2])).move(-6.2, 28.8)?.id, 'apple');
  bag.cooldowns[fruit.key] = Date.now() - 1;
  frame(0);
  assert.ok(picked.instanceColor.array.every((c) => c >= 0));
  assert.equal(target(state).remaining, 3);
});

test('trunk impacts only release unpicked fruit, even after reloading', () => {
  for (const count of [1, 2]) {
    const a = fixture();
    const tree = a.move(-6.2, 28.8);
    for (let i = 0; i < count; i++) assert.ok(a.act(a.state, a.target(a.state)));
    const b = fixture(readBag({ got: new Set() }, a.saves.at(-1)));
    b.move(-6.62, 28.8);
    b.frame(1 / 60);
    b.move(-6.8, 28.8);
    b.frame(1 / 60);
    assert.equal(b.game.scene.getObjectsByProperty('name', '落地苹果').length, 3 - count);
    assert.equal(b.bag.appleStock[tree.key], undefined);
    assert.ok(b.bag.cooldowns[tree.key] > Date.now());
    b.frame(2);
    for (let i = 0; i < 3 - count; i++) assert.ok(b.act(b.state, b.target(b.state)));
    assert.equal(b.bag.items.apple, 3);
    assert.equal(b.bag.fallen, 3 - count);
  }
});

test('a real trunk impact frees three apples, which bounce, rest and pay only once for both players', () => {
  const { state, game, bag, move, frame, target, act, saves, sounds } = fixture();
  const tree = move(-6.2, 28.8);
  bag.items.basket = 1;
  const body = createPlayerBody(state, game.blocks, null, () => {});
  body.reset(0);
  frame(0);
  const fruit = () => game.scene.getObjectsByProperty('name', '落地苹果');
  // A teleport next to the trunk, followed by standing still, must not shake it.
  move(-6.8, 28.8);
  frame(1 / 60);
  frame(1 / 60);
  assert.equal(fruit().length, 0);
  move(-6.2, 28.8);
  frame(1 / 60);
  for (let i = 0; i < 30 && !fruit().length; i++) {
    body.step(1 / 60, -1, 0, true);
    frame(1 / 60);
  }
  assert.equal(fruit().length, 3);
  assert.ok(fruit().every((m) => m.position.y > state.y + 1));
  assert.ok(saves[0].cooldowns[tree.key] > Date.now());
  assert.equal(bag.items.apple, undefined);
  assert.notEqual(target(state)?.id, 'apple');
  assert.equal(act(state, tree), false);
  let bounced = false;
  const first = fruit()[0].position;
  for (let i = 0; i < 110; i++) {
    const y = first.y;
    frame(1 / 60);
    if (first.y > y) bounced = true;
  }
  assert.ok(bounced);
  assert.equal(sounds.filter((s) => s === 'wood').length, 1);
  assert.equal(sounds.filter((s) => s === 'ball').length, 3);
  for (const { position: p } of fruit()) assert.ok(Math.abs(p.y - floor(p.x, p.z) - 0.153) < 1e-5);
  const hit = target(state);
  assert.equal(hit.label, '捡起苹果');
  const partner = (state.other = { x: hit.x, y: floor(hit.x, hit.z), z: hit.z });
  state.full = true;
  assert.equal(act(partner, hit), false);
  assert.equal(fruit().length, 3);
  state.full = false;
  assert.ok(act(partner, hit));
  assert.equal(act(state, hit), false);
  for (let i = 0; i < 2; i++) assert.ok(act(state, target(state)));
  assert.equal(bag.items.apple, 3);
  assert.equal(bag.fallen, 3);
  assert.equal(fruit().length, 0);
  // Once ripe again a second impact is possible. Abandoned apples have a finite lifetime.
  delete bag.cooldowns[tree.key];
  move(-6.62, 28.8);
  frame(1 / 60);
  move(-6.8, 28.8);
  frame(1 / 60);
  assert.equal(fruit().length, 3);
  frame(46);
  assert.equal(fruit().length, 0);
  assert.equal(bag.fallen, 3);
});
