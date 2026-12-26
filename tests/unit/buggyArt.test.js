import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createBear } from '../../src/characters/bear.js';
import { createYier } from '../../src/characters/yier.js';
import { pose } from '../../src/characters/motion.js';
import { createBuggy } from '../../src/world/buggy.js';

const car = {
  active: true,
  x: 831,
  y: 3,
  z: -1262,
  yaw: 1.3,
  pitch: -0.15,
  roll: 0.1,
  speed: 15,
  steer: 0.6,
};

test('the driving model shares its four tyres, follows suspension and sleeps when dismounted', () => {
  const scene = new Scene();
  const { root, update, seats } = createBuggy(scene);
  assert.equal(root.visible, false);
  assert.equal(root.children.length, 0);
  update({ ...car, suspension: [0.11, -0.02, -0.06, 0.08] }, 0.1, 1);
  assert.equal(root.visible, true);
  assert.ok(root.position.equals(new Vector3(car.x, car.y, car.z)));
  assert.deepEqual(
    [root.rotation.order, root.rotation.x, root.rotation.y, root.rotation.z],
    ['YXZ', car.pitch, car.yaw, car.roll],
  );
  assert.equal(seats.length, 2);
  assert.ok(Math.abs(seats[0].distanceTo(seats[1]) - 1.36) < 1e-6);
  const [front, back] = ['前轮左', '后轮左'].map((n) => root.getObjectByName(n));
  assert.equal(front.geometry, back.geometry);
  assert.equal(front.position.y, 0.61);
  assert.equal(back.position.y, 0.44);
  // Positive steering turns toward the driver's right (local -X).
  assert.ok(front.rotation.y < back.rotation.y);
  assert.ok(root.getObjectByName('方向盘').rotation.z > 0);
  assert.equal(root.getObjectByName('小笨汽车近光灯').visible, true);
  const wake = root.getObjectByName('车轮扬尘');
  assert.equal(wake.visible, true);
  update(car, 0, 0, {}, true);
  assert.equal(wake.visible, false);
  assert.equal(root.getObjectByName('小笨汽车近光灯').visible, false);
  update({ active: false }, 0);
  assert.equal(root.visible, false);
  update(car, 0.016);
  assert.equal(front, root.getObjectByName('前轮左'));
  assert.equal(wake.visible, false);
});

test('either seated driver can hold both sides of a turning steering wheel on sloped roads', () => {
  const scene = new Scene();
  const { root, update, seats, grip } = createBuggy(scene);
  for (const actor of [createBear(), createYier()]) {
    scene.add(actor.root);
    for (const steer of [-1, 0, 1]) {
      update({ ...car, steer }, 0.066, 0);
      actor.root.position.copy(root.localToWorld(seats[0].clone()));
      actor.root.quaternion.copy(root.quaternion);
      pose(actor.rig, 8, 1, 1, 0.016, 0, false, true);
      grip(actor);
      const wheel = root.getObjectByName('方向盘');
      for (const { side, pivot } of actor.rig.arms) {
        const hand = pivot.localToWorld(new Vector3(0, -0.55, 0));
        const goal = wheel.localToWorld(new Vector3(side * 0.26, 0.024, 0));
        assert.ok(hand.distanceTo(goal) < 1e-6);
        assert.ok(pivot.scale.y > 0.55 && pivot.scale.y < 1.85);
      }
    }
  }
});
