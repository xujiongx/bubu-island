import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { floor, bridges } from '../../src/world/land.js';
import { createBear } from '../../src/characters/bear.js';
import { createYier } from '../../src/characters/yier.js';
import { flora } from '../../src/world/flora.js';
import { trunkAt } from '../../src/world/trunk.js';
import { createFlashlight } from '../../src/game/flashlight.js';
import { createLookout } from '../../src/game/lookout.js';
import { createRigidBodies } from '../../src/game/rigidBodies.js';
import { createPlayerBody } from '../../src/game/playerBody.js';
import { moveWithinWorld, resolveSolids, playerRadius } from '../../src/game/collision.js';

const point = (x, z) => ({ x, y: floor(x, z), z, yaw: 0 });
function actor(s, blocks, ladder, scale) {
  const body = createPlayerBody(s, blocks, ladder, () => {}, scale);
  body.reset(0);
  function step(seconds, x = 0, z = 0, run = false) {
    for (let i = 0; i < Math.round(seconds * 120); i++) body.step(1 / 120, x, z, run);
  }
  return { body, step };
}

test('solid contacts preserve the approach side of walls and rails and let feet stand on low objects', () => {
  const p = point(0, 32);
  const box = { hx: 2.1, hz: 0.09, yaw: Math.PI / 4 };
  moveWithinWorld(p, [[0, 31, 2.2, 8, null, null, box]], 0, 29);
  assert.ok((p.x + p.z - 31) / Math.SQRT2 >= box.hz + playerRadius - 1e-6);
  const stone = [[p.x, p.z, 0.62, p.y + 0.48]];
  p.y += 0.52;
  assert.equal(resolveSolids(p, stone), stone[0][3]);
  p.y -= 0.52;
  resolveSolids(p, stone);
  assert.ok(Math.hypot(p.x - stone[0][0], p.z - stone[0][1]) > 1);
  for (const b of bridges) {
    const p = point(b.x, b.z);
    moveWithinWorld(p, [], b.x + 4, b.z);
    assert.ok(p.x < b.x + b.w - 0.5);
  }
});

test('a jump follows a ballistic arc, lands on the hillside and transitions to buoyancy in the lake', () => {
  const s = point(18, 28.8);
  const start = s.y;
  const { body, step } = actor(s, []);
  body.jump();
  step(0.39);
  assert.ok(s.airborne && s.y > start + 1.3 && Math.abs(body.verticalSpeed) < 0.15);
  body.jump();
  step(0.43);
  assert.ok(!s.airborne && s.y === start);
  step(2.4, 0, -1);
  assert.ok(s.swim && Math.abs(s.y + 0.65) < 0.02);
  step(2.8, 0, 1);
  assert.ok(!s.swim && s.y === floor(s.x, s.z));
});

test('dropping beside a low ledge clears its face in the same physics step', () => {
  const s = point(0, 32);
  const top = s.y + 0.56;
  const blocks = [[0.85, 32, 0.58, top]];
  const { step } = actor(s, blocks);
  s.airborne = true;
  s.y = top + 0.1;
  for (let i = 0; i < 60; i++) {
    step(1 / 120);
    const checked = { ...s };
    resolveSolids(checked, blocks);
    assert.equal(checked.x, s.x);
  }
  assert.ok(!s.airborne && s.x < -0.1);
  s.x = 0.85;
  s.airborne = true;
  s.y = top + 0.48;
  step(0.5);
  assert.deepEqual([s.x, s.y, s.airborne], [0.85, top, false]);
});

const forest = [];
flora(new Scene(), forest, []);

test('grab, ascend, traverse around a trunk, leap off, and release when stamina expires', () => {
  const x = 8.45,
    z = 31,
    y = floor(x, z);
  const s = point(x, z + 1.26);
  const { body, step } = actor(s, forest);
  step(0.02);
  assert.ok(s.canClimb && s.climbKind === 'tree');
  body.jump();
  step(1.5, 0, -1);
  assert.ok(s.climbing && s.y > y + 1.7 && s.energy < 1);
  step(1, 1, 0);
  assert.ok(s.x > x + 0.6 && s.grip.angle > 1.4);
  const other = point(x, z + 1.26);
  other.other = s;
  const partner = actor(other, forest);
  partner.step(0.02);
  assert.equal(other.canClimb, false);
  body.jump();
  step(0.1);
  assert.ok(!s.climbing && s.airborne && body.verticalSpeed > 0);
  assert.equal(s.grip, null);
  partner.step(0.02);
  assert.equal(other.canClimb, true);
  step(1.1);
  assert.equal(s.y, floor(s.x, s.z));
  Object.assign(s, point(x, z + 1.26));
  body.reset(0);
  body.jump();
  step(0.72, 0, -1);
  s.energy = 0.00001;
  step(0.01);
  assert.ok(s.airborne && !s.climbing);
});

// Measure the rendered mesh vertices, not the collision cylinder or bone pivots.
function barkGap(mesh, tree) {
  const points = mesh.geometry.attributes.position;
  const v = new Vector3();
  let gap = Infinity;
  for (let i = 0; i < points.count; i += 3) {
    v.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld);
    const { x, z } = trunkAt(tree, v.y, 0);
    const { radius } = trunkAt(tree, v.y, Math.atan2(v.x - x, v.z - z));
    gap = Math.min(gap, Math.hypot(v.x - x, v.z - z) - radius);
  }
  return gap;
}

test('both bears hold the curved bark with paws and toes on narrow and wide trees', () => {
  for (const bear of [createBear(), createYier()]) {
    const { root, rig } = bear;
    const animate = bear.updatePlayer ?? bear.update;
    for (const [x, z] of [
      [8.45, 31],
      [-7.92, 28.8],
      [38, -45],
    ]) {
      const s = point(x, z + 1.4);
      const { body, step } = actor(s, forest, null, rig.root.scale.x);
      body.jump();
      for (const [u, v] of [
        [0, -1],
        [0, -1],
        [0, -1],
        [1, 0],
        [1, 0],
        [0, 0],
        [-1, 1],
      ]) {
        step(0.32, u, v);
        assert.ok(s.climbing && s.grip);
        root.position.set(s.x, s.y, s.z);
        root.rotation.y = body.heading;
        animate(1, 0.032, s.speed, false, 0, false, false, true, false, s.grip);
        root.updateMatrixWorld();
        const tree = s.grip.tree;
        assert.ok(barkGap(rig.head.children[0], tree) > 0);
        for (const j of [0, 1]) {
          const { foot, thigh } = rig.legs[j];
          assert.ok(foot.position.distanceTo(thigh.position) < 0.4);
          for (const part of [rig.arms[j].paw, foot]) {
            const gap = barkGap(part.children[0], tree);
            assert.ok(gap < 0.012 && gap > -0.03, root.name + ' gap ' + gap);
          }
        }
      }
    }
  }
});

test('on a steep slope the last grip ends at the base of the visible bark', () => {
  const tree = forest.find(
    ([x, z, r, , crown, bottom, , bark]) =>
      bark &&
      crown >= 1.94 &&
      bottom - floor(x, z) >= 2.03 &&
      bark.base + bark.rows[0].y * bark.scale - floor(x, z + r + 0.65) > 0.25,
  );
  const [x, z, r, , , , , bark] = tree;
  const s = point(x, z + r + 0.65);
  const { body, step } = actor(s, [tree]);
  body.jump();
  step(0.15);
  assert.ok(s.climbing && s.y >= bark.base + bark.rows[0].y * bark.scale);
  step(0.9, 0, 1);
  assert.ok(!s.climbing && !s.airborne && s.y === floor(s.x, s.z));
});

test('camp ladder leads onto a walkable deck with a return path', () => {
  const blocks = [];
  const ladder = createLookout(new Scene(), blocks);
  const s = point(ladder.x, ladder.z + 1.8);
  const { body, step } = actor(s, blocks, ladder);
  step(1, 0, -1);
  assert.ok(s.canClimb && s.climbKind === 'ladder');
  body.jump();
  step(3.06, 0, -1);
  assert.ok(!s.climbing && !s.airborne && s.y === ladder.top);
  for (let i = 0; i < 100 && !s.canDescend; i++) step(1 / 120, 0, 1);
  assert.ok(s.canDescend);
  body.jump();
  step(2.42, 0, 1);
  assert.ok(!s.climbing && s.z > ladder.z && s.y === floor(s.x, s.z));
});

test('kinematic contact sends a ball rolling, buoyancy supports it and crates respond to pushing', () => {
  const contacts = [];
  const physics = createRigidBodies(new Scene(), [], (name, gain) => contacts.push({ name, gain }));
  const { body, mesh } = physics.items[0];
  const p = point(body.position.x, body.position.z + 1.2);
  const at = body.position.z;
  for (let i = 0; i < 80; i++) {
    if (i < 36) p.z -= 0.046;
    physics.step(1 / 120, p);
  }
  assert.ok(body.position.z < at - 2 && body.angularVelocity.length() > 0.5);
  body.position.set(18, -0.24, 12);
  body.velocity.setZero();
  for (let i = 0; i < 600; i++) physics.step(1 / 120, p);
  physics.syncMeshes();
  assert.ok(mesh.position.y > 0.13 && mesh.position.y < 0.24);
  const crate = physics.items[3].body;
  const z = crate.position.z;
  Object.assign(p, point(crate.position.x, z + 1.15));
  for (let i = 0; i < 50; i++) {
    p.z -= 0.032;
    physics.step(1 / 120, p);
  }
  assert.ok(crate.position.z < z - 0.2);
  assert.ok(contacts.some((c) => c.name === 'ball'));
  assert.ok(contacts.some((c) => c.name === 'crate'));
  assert.ok(contacts.every((c) => c.gain > 0 && c.gain <= 0.54));
});

test('flashlight follows the paw and heading, casts a shadow and leaves the hands free while climbing', () => {
  const scene = new Scene(),
    bear = createBear();
  scene.add(bear.root);
  const light = createFlashlight(scene, bear);
  const lamp = scene.getObjectByName('布布的手电筒');
  const beam = scene.getObjectByName('手电筒光源');
  bear.root.position.set(0, floor(0, 32), 32);
  for (const yaw of [0, 1.7, -2.6]) {
    bear.root.rotation.y = yaw;
    bear.update(1, 0.5, 2, false, 0, false, false, false, true);
    light(1, 1, 0.5);
    const direction = beam.target
      .getWorldPosition(new Vector3())
      .sub(beam.getWorldPosition(new Vector3()))
      .normalize();
    const wrist = bear.rig.arms[0].pivot.localToWorld(new Vector3(-0.074, -0.5, 0.023));
    assert.ok(lamp.visible && beam.castShadow && beam.decay === 2);
    assert.ok(direction.y < 0 && direction.x * Math.sin(yaw) + direction.z * Math.cos(yaw) > 0.88);
    assert.ok(lamp.position.distanceTo(wrist) < 1e-6);
  }
  bear.update(2, 0.5, 1, false, 0, false, false, true, true);
  light(1, 2, 0.5);
  assert.ok(!lamp.visible);
});
