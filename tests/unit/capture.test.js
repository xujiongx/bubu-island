import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, Points, Scene } from 'three';
import { butterfly, rabbit } from '../../src/characters/wildlife.js';
import { createMountain } from '../../src/features/realms/art/mountain.js';
import { createTown } from '../../src/features/realms/art/town.js';
import { createCapture } from '../../src/features/trade/capture.js';
import { wildlife } from '../../src/world/animals.js';
import { ground } from '../../src/world/land.js';

function fixture(tools = ['net', 'snare', 'wader']) {
  const scene = new Scene();
  const game = { scene, bear: { root: new Group() } };
  scene.add(game.bear.root);
  const bag = { tools, cooldowns: {}, lure: 0 };
  const state = { x: 0, y: 0, z: 0, bag };
  const awards = [],
    notices = [],
    sounds = [];
  const capture = createCapture({
    state,
    game,
    notify: (text) => notices.push(text),
    award(id) {
      if (state.full) return false;
      awards.push({ id, snapshot: { ...bag.cooldowns } });
      return true;
    },
    voice: { sfx: (name) => sounds.push(name) },
  });
  const pick = () => capture.target(state);
  const act = () => capture.act(state, pick());
  return {
    scene,
    game,
    bag,
    state,
    awards,
    notices,
    sounds,
    capture,
    frame: capture.frame,
    target: capture.target,
    pick,
    act,
  };
}

test('capturing requires a visible wild animal, the owned tool and a valid position at the time of the cast', () => {
  const { scene, bag, state, pick, act, notices, awards, capture } = fixture(['net']);
  const bunny = rabbit(0),
    insect = butterfly(0),
    decoration = new Group();
  decoration.name = '蝴蝶';
  insect.position.x = 2.6;
  bunny.position.x = 1;
  scene.add(decoration, bunny, insect);
  assert.equal(pick().id, 'butterfly');
  const selected = pick();
  insect.userData.action = 'scatter';
  assert.equal(capture.act(state, selected), false);
  assert.equal(pick().id, 'rabbit');
  assert.equal(pick().ready, false);
  assert.equal(act(), false);
  assert.match(notices.pop(), /委托.*柔绳套/);
  bag.tools.push('snare');
  insect.visible = false;
  for (const key of ['sailing', 'airborne', 'climbing', 'room', 'swim']) {
    state[key] = true;
    assert.equal(pick(), null);
    state[key] = false;
  }
  bunny.visible = false;
  assert.equal(pick(), null);
  bunny.visible = true;
  bunny.position.x = 5;
  assert.equal(pick(), null);
  bag.lure = 1;
  assert.equal(pick().distance, 5);
  state.full = true;
  assert.equal(act(), false);
  assert.deepEqual(bag.cooldowns, {});
  assert.ok(bunny.visible);
  assert.equal(awards.length, 0);
  state.full = false;
  assert.ok(act());
  assert.equal(awards[0].id, 'rabbit');
  assert.ok(awards[0].snapshot['a:isles:rabbit:0'] > Date.now());
});

test('the closest unlocked target automatically selects the right tool and animation', () => {
  const { scene, bag, pick, act, frame, awards } = fixture(['net']);
  const insect = butterfly(0),
    bunny = rabbit(0),
    star = new Mesh();
  star.name = '海星';
  insect.position.x = 2.4;
  bunny.position.x = 1.2;
  star.position.x = 0.6;
  scene.add(insect, bunny, star);
  assert.equal(pick().id, 'butterfly');
  bag.tools.push('snare');
  assert.equal(pick().id, 'rabbit');
  bag.tools.push('wader');
  for (const [id, tool, name] of [
    ['starfish', 'wader', '水岸网'],
    ['rabbit', 'snare', '柔绳套'],
    ['butterfly', 'net', '捕虫网'],
  ]) {
    assert.equal(pick().id, id);
    assert.equal(pick().tool, tool);
    assert.equal(pick().ready, true);
    assert.ok(act());
    assert.ok(scene.getObjectByName(name));
    assert.equal(awards.at(-1).id, id);
    frame(1);
  }
  assert.equal(pick(), null);
});

const weather = { rain: 0, fog: 0, night: 0, wind: 0.1 };

test('two players can net distinct birds but never duplicate one, and the flock ignores captured leaders', () => {
  const { scene, state, pick, target, frame, act, awards, sounds, capture } = fixture(['wader']);
  const tick = wildlife(scene),
    adult = scene.getObjectByName('白鸭');
  Object.assign(state, {
    x: 16,
    y: -0.65,
    z: 19,
    swim: true,
    p2: true,
    other: { x: 16, y: -0.65, z: 19, swim: true },
  });
  tick(0, state, weather);
  const second = target(state.other);
  assert.equal(second.id, 'duck');
  assert.ok(act());
  assert.equal(capture.act(state.other, second), false);
  assert.equal(pick(), null);
  assert.ok(capture.act(state.other, target(state.other)));
  frame(0.29);
  assert.equal(scene.children.filter((m) => m.name === '水岸网').length, 2);
  assert.deepEqual(
    awards.map((a) => a.id),
    ['duck', 'duckling'],
  );
  assert.deepEqual(sounds, ['splash', 'splash']);
  state.z = 29;
  tick(0.1, state, weather);
  const chicks = scene.children.filter((m) => m.name === '小鸭');
  assert.ok(!adult.visible && !chicks[0].visible);
  assert.notEqual(chicks[1].userData.action, 'follow');
  assert.equal(chicks[2].userData.action, 'follow');
  frame(0.5);
  assert.equal(scene.getObjectByName('水岸网'), undefined);
});

test('real meadow insects and startled rabbits remain in reach, high-flying gulls must first land', () => {
  const { scene, state, pick, act, frame, awards } = fixture();
  const flowers = [
    [-2.5, ground(-2.5, 29.6) + 0.4, 29.6],
    [-3.5, ground(-3.5, 28.7) + 0.4, 28.7],
  ];
  const tick = wildlife(scene, [], flowers);
  Object.assign(state, { x: -2.5, y: ground(-2.5, 29.6), z: 29.6 });
  tick(0, state, weather);
  assert.ok(act());
  frame(1);
  state.z = 27.1;
  tick(0.1, state, weather);
  assert.equal(scene.getObjectByName('草地兔').userData.action, 'flee');
  assert.ok(act());
  frame(1);
  const gull = scene.getObjectByName('海鸥');
  Object.assign(state, { x: gull.position.x, y: -0.65, z: gull.position.z, swim: true });
  assert.notEqual(pick()?.id, 'gull');
  for (let i = 2; i < 140; i++) tick(i / 10, { x: 0, z: 31 }, { ...weather, rain: 1 });
  Object.assign(state, { x: gull.position.x, z: gull.position.z });
  assert.ok(act());
  assert.deepEqual(
    awards.map((a) => a.id),
    ['butterfly', 'rabbit', 'gull'],
  );
});

test('night points keep their animation IDs and each regrows independently of the islet starfish', (t) => {
  const { state, bag, awards, scene, pick, act, frame } = fixture();
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const points = new Float32BufferAttribute([1, 1, 0, 2, 1, 0, 4, 1, 0], 3);
  const dots = new Points(new BufferGeometry().setAttribute('position', points));
  dots.name = '萤火虫';
  const island = new Group(),
    star = new Mesh();
  island.position.set(127, 0, -48);
  star.position.set(-10.75, 0, -2.73);
  star.name = '海星';
  island.add(star);
  scene.add(dots, island);
  assert.equal(pick(), null);
  state.night = true;
  dots.visible = false;
  assert.equal(pick(), null);
  dots.visible = true;
  assert.ok(act());
  assert.deepEqual(Array.from(dots.geometry.index.array.slice(0, 2)), [1, 2]);
  assert.equal(dots.geometry.drawRange.count, 2);
  frame(1);
  now += 5000;
  assert.ok(act());
  assert.equal(dots.geometry.drawRange.count, 1);
  now += 20000;
  frame(1);
  assert.equal(dots.geometry.drawRange.count, 2);
  assert.deepEqual(Array.from(dots.geometry.index.array.slice(0, 2)), [0, 2]);
  Object.assign(state, { onIsland: true, x: 116, z: -51 });
  assert.ok(act());
  assert.equal(star.visible, false);
  assert.deepEqual(
    awards.map((a) => a.id),
    ['firefly', 'firefly', 'starfish'],
  );
  now += 60000;
  frame(1);
  assert.equal(star.visible, true);
  assert.deepEqual(bag.cooldowns, {});
});

test('town butterflies and the mountain rabbit respect realm changes and saved cooldowns', (t) => {
  const { state, game, awards, pick, act, frame } = fixture();
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const town = createTown();
  state.realm = 'town';
  town.scene.add(game.bear.root);
  const insect = town.scene.getObjectByName('蝴蝶');
  town.frame(0, false, state, false);
  state.x = insect.position.x;
  state.z = insect.position.z;
  assert.ok(act());
  town.frame(0.2, false, state, false);
  assert.equal(insect.visible, false);
  town.dispose();
  state.realm = 'mountain';
  state.x = -8.62;
  state.z = 4;
  for (let visit = 0; visit < 2; visit++) {
    const mountain = createMountain();
    mountain.scene.add(game.bear.root);
    frame(0.1);
    if (!visit) {
      assert.equal(pick().id, 'snow-rabbit');
      assert.ok(act());
    } else {
      assert.equal(pick(), null);
      assert.equal(mountain.scene.getObjectByName('草地兔').visible, false);
      now += 90000;
      frame(0.1);
      assert.equal(pick().id, 'snow-rabbit');
    }
    mountain.dispose();
  }
  assert.deepEqual(
    awards.map((a) => a.id),
    ['butterfly', 'snow-rabbit'],
  );
});
