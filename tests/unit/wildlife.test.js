import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { wildlife } from '../../src/world/animals.js';
import { ground } from '../../src/world/land.js';

const day = { rain: 0, wind: 0.3, fog: 0, night: 0 };
const rain = { rain: 1, wind: 0.9, fog: 0.4, night: 0 };
function habitat(player, blocks, flowers) {
  const scene = new Scene();
  const update = wildlife(scene, blocks, flowers);
  let time = 0;
  update(time, player, day);
  function advance(seconds, sky = day) {
    for (let i = 0; i < Math.round(seconds * 30); i++) {
      time += 1 / 30;
      update(time, player, sky);
    }
  }
  return { scene, advance, redraw: () => update(time, player, rain) };
}

test('rabbits look up, flee around a barrier, pause mid-hop and settle in rain', () => {
  const player = { x: -2.46, z: 30 };
  const rock = [-2.46, 26.05, 0.28, 6];
  const { scene, advance, redraw } = habitat(player, [rock]);
  const m = scene.getObjectByName('草地兔');
  assert.equal(m.userData.action, 'alert');
  advance(0.5);
  player.z = 28;
  advance(0.2);
  assert.equal(m.userData.action, 'flee');
  const snapshot = m.position.clone();
  assert.ok(snapshot.y > ground(snapshot.x, snapshot.z) + 0.25);
  redraw();
  assert.deepEqual(m.position, snapshot);
  for (let i = 0; i < 30; i++) {
    advance(1 / 30);
    const { x, y, z } = m.position;
    assert.ok(Math.hypot(x - rock[0], z - rock[1]) > rock[2] + 0.27);
    assert.ok(y >= ground(x, z) && ground(x, z) > 0.42);
  }
  assert.ok(Math.hypot(m.position.x - player.x, m.position.z - player.z) > 2.35);
  player.z = 34;
  advance(8, rain);
  assert.equal(m.userData.action, 'rest');
});

test('butterflies scatter to another flower and fold their wings there in rain', () => {
  const flowers = [
    [-2.5, 29.6],
    [-4.1, 29.7],
    [-3.5, 28.7],
  ].map(([x, z]) => [x, ground(x, z) + 0.4, z]);
  const player = { x: 0, z: 32 };
  const { scene, advance } = habitat(player, [], flowers);
  const m = scene.getObjectByName('蝴蝶');
  const origin = m.position.clone();
  player.x = origin.x;
  player.z = origin.z;
  advance(0.68);
  assert.equal(m.userData.action, 'scatter');
  player.z = 35;
  advance(4, rain);
  assert.equal(m.userData.action, 'roost');
  assert.ok(m.position.distanceTo(origin) > 0.4);
  assert.ok(
    flowers.some(
      ([x, y, z]) =>
        Math.hypot(m.position.x - x, m.position.z - z) < 1e-5 && Math.abs(m.position.y - y) < 0.1,
    ),
  );
  assert.ok(Math.abs(m.children[0].children[0].rotation.z) > 1);
});

test('ducklings follow, evade the swimmer without crossing the shore, then rest at night', () => {
  const player = { x: 18, z: 28 };
  const { scene, advance } = habitat(player);
  const adult = scene.getObjectByName('白鸭');
  const chicks = scene.children.filter((m) => m.name === '小鸭');
  advance(3);
  assert.ok(chicks.some((m) => m.userData.action === 'follow'));
  player.x = adult.position.x;
  player.z = adult.position.z + 0.5;
  advance(0.25);
  assert.equal(adult.userData.action, 'flee');
  for (let i = 0; i < 80; i++) {
    player.x = adult.position.x;
    player.z = adult.position.z + 0.35;
    advance(0.2);
    for (const { position } of [adult, ...chicks]) assert.ok(ground(position.x, position.z) < -0.4);
  }
  player.z = 34;
  advance(12, { ...day, night: 1 });
  assert.equal(adult.userData.action, 'rest');
  assert.ok(chicks.every((m) => m.position.distanceTo(adult.position) < 3));
});

test('gulls settle on open water in rain and take off if approached', () => {
  const player = { x: 0, z: 32 };
  const { scene, advance } = habitat(player);
  const gull = scene.getObjectByName('海鸥');
  advance(10, rain);
  assert.equal(gull.userData.action, 'rest');
  assert.ok(gull.position.y < 0.2 && ground(gull.position.x, gull.position.z) < 0);
  player.x = gull.position.x;
  player.z = gull.position.z;
  advance(1, rain);
  assert.equal(gull.userData.action, 'climb');
  assert.ok(gull.position.y > 3);
});
