import assert from 'node:assert/strict';
import test from 'node:test';
import { GreaterDepth, PerspectiveCamera, Vector3 } from 'three';
import { createBear } from '../../src/characters/bear.js';
import { createYier } from '../../src/characters/yier.js';
import { createCameraController } from '../../src/game/camera.js';
import { mainView } from '../../src/render/sight.js';
import { floor } from '../../src/world/land.js';

function setup(x = 0, z = 32, yaw = 0) {
  const s = { x, y: floor(x, z), z },
    companion = new Vector3(x, s.y, z + 2),
    blocks = [],
    camera = new PerspectiveCamera(49, 1.6, 0.055, 450);
  const orbit = createCameraController({ camera, blocks }, s, { companion });
  orbit.place(0, yaw);
  function settle(count = 120) {
    for (let i = 0; i < count; i++) {
      orbit.steer(1 / 60, 0, false);
      orbit.follow(1 / 60, false);
    }
    camera.updateMatrixWorld();
  }
  settle();
  return { s, companion, blocks, camera, orbit, settle };
}

test('a rotated cottage stops the lens at the wall and releases it along the facade', () => {
  const yaw = 1.96;
  const { s, camera, blocks, orbit, settle } = setup(0, 32, yaw);
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw);
  blocks.push([s.x + 3.35 * dx, s.z + 3.35 * dz, 3.92, s.y + 5, null, null, { hx: 2.97, hz: 2.55, yaw }]);
  settle();
  assert.ok((camera.position.x - s.x) * dx + (camera.position.z - s.z) * dz < 0.8);
  assert.ok(camera.position.y > s.y + 3);
  assert.equal(s.yaw, yaw);
  orbit.drag(-Math.PI / 2 / 0.0046, 0, false);
  settle();
  assert.ok(Math.hypot(camera.position.x - s.x, camera.position.z - s.z) > 8);
});

test('the camera passes beside a trunk below its canopy and recentres in open space', () => {
  const { s, camera, blocks, settle } = setup();
  const home = camera.position.clone();
  blocks.push([s.x, s.z + 3.55, 0.55, s.y + 8, 2.9, s.y + 2.65]);
  settle();
  assert.ok(Math.abs(camera.position.x - s.x) > 0.7);
  assert.ok(camera.position.y < s.y + 2.65);
  blocks.length = 0;
  settle();
  assert.ok(camera.position.distanceTo(home) < 0.01);
});

test('joining during a reunion releases the pose and lifts a front-to-back pair without reversing the yaw', () => {
  const { s, companion, camera, orbit, settle } = setup();
  orbit.pose(0.8);
  settle(6);
  const yaw = s.yaw;
  s.p2 = true;
  settle();
  assert.equal(orbit.posing, false);
  assert.equal(s.yaw, yaw);
  const a = new Vector3(s.x, s.y + 1, s.z).project(camera);
  const b = companion
    .clone()
    .add(new Vector3(0, 1, 0))
    .project(camera);
  assert.ok(Math.abs(a.y - b.y) > 0.32);
  orbit.drag(0, 1800, false);
  for (let i = 0; i < 30; i++) {
    settle(1);
    const dir = camera.getWorldDirection(new Vector3());
    assert.ok(Math.abs(Math.atan2(-dir.x, -dir.z) - yaw) < 1e-6);
  }
});

test('a mill obstructing only the second player still raises the shared view', () => {
  const { s, companion, camera, blocks, settle } = setup(-4.5, -6);
  companion.set(-11, floor(-11, -6), -6);
  s.p2 = true;
  blocks.push([-11, -2, 2.98, floor(-11, -2) + 12]);
  settle();
  assert.ok(camera.position.z < -5);
  for (const player of [s, companion]) {
    const p = new Vector3(player.x, player.y + 1, player.z).project(camera);
    assert.ok(Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9);
  }
});

test('both bears show depth-tested badges only in the main view, excluding the captive', () => {
  const yier = createYier();
  for (const bear of [createBear(), yier]) {
    const badge = bear.root.getObjectByName('遮挡提示');
    assert.equal(badge.parent, bear.rig.head);
    assert.ok(badge.layers.isEnabled(mainView) && !badge.layers.isEnabled(0));
    assert.equal(badge.material.depthFunc, GreaterDepth);
    assert.equal(badge.material.depthWrite, false);
    assert.ok(badge.visible);
  }
  yier.update(0, 0, 0, false, true);
  assert.equal(yier.root.getObjectByName('遮挡提示').visible, false);
});
