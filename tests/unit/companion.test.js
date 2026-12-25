import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, PerspectiveCamera, Scene } from 'three';
import { createIslandCompanion, createRoute } from '../../src/features/rescue/companion.js';
import { createQuest } from '../../src/features/rescue/quest.js';
import { createHiker, realmSolids } from '../../src/features/realms/hike.js';
import { townGround } from '../../src/features/realms/art/terrain.js';
import { loadState } from '../../src/game/save.js';
import { near } from '../../src/game/progress.js';
import { floor } from '../../src/world/land.js';

function walk(x, z, blocks = []) {
  const s = { x, z, y: floor(x, z), yaw: 0 };
  const pet = new Group(),
    buddy = createIslandCompanion(pet, blocks);
  buddy.reset(s);
  function step(dx = 0, dz = 0) {
    s.x += dx / 60;
    s.z += dz / 60;
    s.y = floor(s.x, s.z);
    return buddy.move(s, 1 / 60);
  }
  return { s, p: pet.position, buddy, step };
}

test('Yier keeps a personal destination while nearby, chases past 4.8m and stops around 2.3m', () => {
  const route = createRoute(townGround, []);
  const leader = { x: 2, z: 0 },
    feet = { x: 0, z: 0 };
  const plan = (dt = 0.016) => route.steer(leader, feet, dt);
  assert.equal(plan().speed, 0);
  leader.z = -1;
  assert.equal(plan().speed, 0);
  const outing = { ...plan(4) };
  assert.ok(outing.speed > 0 && !outing.chasing);
  leader.z = 1;
  assert.deepEqual(plan(), outing);
  leader.z = 0;
  leader.x = 4.8;
  assert.equal(plan().chasing, false);
  leader.x = 4.81;
  assert.equal(plan().chasing, true);
  feet.x = 1.61;
  assert.equal(plan().chasing, true);
  feet.x = 2.51;
  assert.equal(plan().chasing, false);
  leader.x = 6;
  assert.equal(plan().speed, 0);
});

test('on a stationary meadow Yier explores different sides and takes breaks without staring at Bubu', () => {
  const { s, p, step } = walk(0, 32);
  const directions = new Set();
  let still = 0,
    walking = 0;
  for (let i = 0; i < 60 * 45; i++) {
    const [speed] = step();
    if (speed) walking++;
    else still++;
    if (Math.abs(p.x - s.x) > 0.9) directions.add(p.x > s.x ? 'right' : 'left');
    if (Math.abs(p.z - s.z) > 0.9) directions.add(p.z > s.z ? 'back' : 'front');
    assert.ok(near(s, p) >= 1.18 && near(s, p) < 3.2);
  }
  assert.equal(directions.size, 4);
  assert.ok(still > 200 && walking > 200);
});

test('Yier takes separate runs to catch up without leaving the bridge or cutting through trees', () => {
  const tree = { x: 1.4, z: 26 };
  const { s, p, step } = walk(0, 32, [[tree.x, tree.z, 0.56, 9]]);
  let paused = false,
    runs = 0;
  for (let frame = 0; frame < 16 * 60; frame++) {
    const [speed, swim] = step(0, -4);
    assert.ok(near(p, s) >= 1.18 && near(p, s) < 5);
    assert.ok(near(p, tree) >= 1.139);
    if (Math.abs(p.z - 9) < 7.6) assert.ok(Math.abs(p.x) < 1.2);
    assert.equal(swim, false);
    if (frame < 120) continue;
    if (!speed) paused = true;
    if (paused && speed > 6) {
      paused = false;
      runs++;
    }
  }
  assert.ok(runs >= 5);
});

test('shoreline walks stay dry, swimming follows the leader, teleporting to Star Shell leaves no old trail', () => {
  const { s, p, step, buddy } = walk(7, 19);
  let idle = 0,
    stroll = 0;
  for (let i = 0; i < 15 * 60; i++) {
    const [speed, swim] = step();
    assert.equal(swim, false);
    assert.ok(near(s, p) < 3);
    if (speed === 0) idle++;
    else stroll++;
  }
  assert.ok(idle > 60 && stroll > 60);
  s.swim = true;
  for (let i = 0; i < 150; i++) step(3, 0);
  assert.equal(step()[1], true);
  Object.assign(s, { swim: false, onIsland: true, x: 130, z: -48, y: floor(130, -48) });
  buddy.reset(s);
  const start = p.clone();
  for (let i = 0; i < 60; i++) step();
  assert.deepEqual(p, start);
  for (let i = 0; i < 180; i++) step();
  assert.ok(near(p, start) > 0.45 && near(s, p) < 3);
});

test('dialogues, paired gestures and player two suspend autonomous movement until free play resumes', () => {
  const s = loadState({ getItem: () => null });
  Object.assign(s, { x: 0, y: floor(0, 32), z: 32, rescued: true, yaw: 0 });
  const game = {
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    blocks: [],
    bear: { root: new Group() },
    weather: { wind: 0, night: 0 },
  };
  const quest = createQuest(
    game,
    s,
    () => {},
    () => {},
    {},
  );
  quest.reset();
  const p = quest.companion;
  const initial = p.clone();
  let time = 0;
  function advance(seconds, talking = false) {
    for (let i = 0; i < seconds * 30; i++)
      quest.update((time += 1 / 30), 1 / 30, 0, () => {}, false, talking);
  }
  advance(4, true);
  assert.deepEqual(p, initial);
  quest.perform(1, time, 3);
  advance(2.9);
  assert.deepEqual(p, initial);
  s.p2 = true;
  p.set(5, floor(5, 32), 32);
  const chosen = p.clone();
  advance(4);
  assert.deepEqual(p, chosen);
  s.p2 = false;
  quest.resumeFollowing();
  advance(2);
  assert.ok(near(p, s) < 3);
});

test('the town walker navigates around a fountain and explores the plaza once Bubu stops', () => {
  const blocks = realmSolids([{ x: 0, z: 0, r: 2, h: 2 }], townGround);
  const route = createRoute(townGround, blocks);
  const leader = { x: 0, z: 4 },
    root = new Group(),
    q = {};
  root.position.set(1.7, 0, 4);
  const hiker = createHiker(q, root, townGround, blocks, false, () => {});
  hiker.sync();
  function go(x, z, seconds) {
    for (let i = 0; i < seconds * 100; i++) {
      leader.x += x * 0.01;
      leader.z += z * 0.01;
      const aim = route.steer(leader, q, 0.01);
      const k = aim.speed / (8.4 * Math.max(0.01, near(q, aim)));
      hiker.walk(0.01, (aim.x - q.x) * k, (aim.z - q.z) * k, false, true);
      hiker.sync();
      assert.ok(Math.hypot(q.x, q.z) > 2.62);
    }
  }
  go(-4, 0, 1);
  go(0, -4, 2);
  go(4, 0, 1);
  go(0, 0, 1.4);
  const stopped = root.position.clone();
  go(0, 0, 3);
  assert.ok(near(q, leader) < 3);
  assert.ok(near(q, stopped) > 0.4);
});
