import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createDriving } from '../../src/game/driving.js';
import { floor } from '../../src/world/land.js';
import { decor } from '../../src/world/decor.js';
import { flora } from '../../src/world/flora.js';
import { worldSites, wetFeet } from '../../src/world/frontier.js';
import { createVertical } from '../../src/world/vertical.js';
import { createWilderness } from '../../src/world/wilderness.js';
import { createWaystations } from '../../src/world/waystations.js';

const point = (x = 0, z = 32, yaw = 0) => ({ x, z, y: floor(x, z), yaw });
const weather = { rain: 0, breeze: 0, night: 0 };
function outside() {
  const scene = new Scene(),
    blocks = [];
  decor(scene, blocks, []);
  flora(scene, blocks, []);
  const wild = createWilderness(scene, blocks),
    vertical = createVertical(scene, blocks);
  createWaystations(scene, blocks);
  function update(p, i) {
    vertical(p, i / 4, weather, true);
    if (i % 4 === 0) wild.update(p, i / 4, weather, true);
  }
  return { blocks, update };
}

test('both drivers can follow the centre of the real bridges and stairs from spawn to the sky and cave', () => {
  const { blocks, update } = outside();
  for (const sign of [-1, 1]) {
    const a = createDriving(blocks),
      { car } = a;
    const p = point(0, 32, sign < 0 ? 0 : Math.PI);
    update(p, 0);
    assert.ok(a.start(p, sign < 0 ? 1 : 2));
    for (let i = 0; i < 181 && car.z * sign < 1456; i++) {
      update(car, i);
      a.step(0.25, 0, 1);
      assert.equal(car.blocked, null, 'stuck at z=' + car.z);
      assert.ok(car.suspension.every((h) => Math.abs(h) <= 0.14));
      assert.ok(!wetFeet(car.x, car.z, car.y));
    }
    assert.ok(car.z * sign >= 1456);
    assert.equal(car.speed, 35);
    assert.equal(a.exit(), null);
    assert.ok(car.active);
    a.step(0.8, 0, 1, true);
    assert.equal(car.speed, 0);
    const stop = a.exit();
    assert.ok(stop);
    assert.equal(stop.y, sign < 0 ? 291 : -204);
    assert.ok(!car.active);
  }
});

test('all thirteen open-world camps admit the car and provide a dry exit', () => {
  const { blocks, update } = outside();
  for (const site of worldSites) {
    const a = createDriving(blocks),
      p = point(site.x, site.z, site.angle);
    update(p, 0);
    assert.ok(a.start(p), site.id);
    assert.equal(a.car.x, p.x);
    assert.equal(a.car.z, p.z);
    const q = a.exit();
    assert.ok(q, site.id);
    assert.equal(q.y, floor(q.x, q.z));
    assert.equal(wetFeet(q.x, q.z, q.y), false);
  }
});

test('accelerating, steering, coasting, reversing and cancelling retain a shared pose', () => {
  const a = createDriving([]),
    { car } = a;
  const p = point(1690, 570, Math.PI);
  assert.ok(a.start(p, 2));
  assert.equal(car.driver, 2);
  assert.ok(!a.start(p));
  a.step(0.5, 1, 1);
  assert.ok(car.speed > 0 && car.speed < 10);
  assert.ok(car.x < p.x && car.z > p.z);
  const forward = car.speed;
  a.step(0.2);
  assert.ok(car.speed > 0 && car.speed < forward);
  a.step(1, 0, -1);
  assert.equal(car.speed, -10);
  assert.equal(car.driver, 2);
  a.cancel();
  assert.equal(car.active, false);
  assert.equal(car.speed, 0);
  assert.equal(car.steer, 0);
  const { x, z } = car;
  a.step(10, 1, 1);
  assert.equal(car.x, x);
  assert.equal(car.z, z);
  assert.ok(a.start(p));
  assert.equal(car.driver, 1);
});

test('no summoning in water, in activities, on elevated roofs or across the rescue boundary', () => {
  const a = createDriving([]);
  for (const key of ['swim', 'airborne', 'sailing', 'room', 'realm', 'climbing'])
    assert.equal(a.start({ ...point(), [key]: true }), false, key);
  assert.equal(a.start(point(19, 11.7)), false);
  assert.equal(a.start({ ...point(), y: 12 }), false);
  assert.equal(a.start(point(127, -48)), false);
  assert.equal(a.start({ ...point(), onIsland: true }), false);
  assert.ok(a.start({ ...point(127, -48), onIsland: true }));
});

test('a large frame cannot cross water, a raised wall, a tree or a rotated thin fence', () => {
  const water = createDriving([]);
  assert.ok(water.start(point(-22, 32, Math.PI)));
  water.step(8, 0, 1);
  assert.equal(water.car.blocked, 'water');
  assert.ok(!wetFeet(water.car.x, water.car.z, water.car.y));
  water.step(0.2, 0, -1);
  assert.equal(water.car.blocked, null);
  for (const block of [
    [1690, 520, 0.08, 100],
    [1690, 520, 4.1, 100, null, null, { hx: 4, hz: 0.04, yaw: 0.57 }],
  ]) {
    const a = createDriving([block]);
    assert.ok(a.start(point(1690, 570)));
    a.step(5, 0, 1);
    assert.equal(a.car.blocked, 'obstacle');
    assert.equal(a.car.speed, 0);
    assert.ok(a.car.z > 522 && a.car.z < 524);
    const stopped = a.car.z;
    a.step(0.5, 0, -1);
    assert.ok(a.car.z > stopped);
  }
});

test('exit checks both doors and the rear, and stays seated when trapped by newly loaded objects', () => {
  const blocks = [],
    a = createDriving(blocks);
  assert.ok(a.start(point()));
  blocks.push([-2.15, 32, 0.7, 8]);
  assert.ok(a.exit().x > 0);
  blocks.push([2.15, 32, 0.7, 8]);
  assert.ok(a.start(point()));
  assert.ok(a.exit().z > 34);
  assert.ok(a.start(point()));
  blocks.push([0, 32, 8, 20]);
  assert.equal(a.exit(), null);
  assert.ok(a.car.active);
  a.cancel();
  assert.equal(a.start(point()), false);
});
