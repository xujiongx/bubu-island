import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { pairDistance, walkPair } from '../../src/game/coop.js';
import { createRigidBodies } from '../../src/game/rigidBodies.js';
import { floor } from '../../src/world/land.js';

const point = (x, z = 32) => ({ x, z, y: floor(x, z), speed: 0 });

test('running up against another bear stops the moving bear without dragging the other one', () => {
  const a = point(0),
    b = point(1.24);
  const before = { ...b };
  walkPair(a, b, [], 1 / 120, () => {
    a.x += 0.04;
    a.speed = 4.8;
  });
  assert.ok(Math.abs(a.x) < 1e-8 && a.speed < 1e-8);
  assert.deepEqual(b, before);
});

test('at the edge of shared camera range, the stationary player or climber stays put', () => {
  for (const climbing of [false, true]) {
    const a = { ...point(-5), climbing },
      b = point(5);
    const before = { ...a };
    walkPair(a, b, [], 1 / 120, () => {
      b.x += 0.05;
      b.speed = 6;
    });
    assert.deepEqual(a, before);
    assert.ok(Math.abs(b.x - 5) < 1e-8 && b.speed < 1e-8);
  }
});

test('either explorer fits on screen in landscape, portrait and when one climbs above the other', () => {
  const a = new Vector3(-5, 0, 0),
    b = new Vector3(5, 4, 0);
  for (const aspect of [390 / 844, 844 / 390, 16 / 9]) {
    const camera = new PerspectiveCamera(50, aspect, 0.05, 140);
    for (const yaw of [0, 0.65, Math.PI / 2, -Math.PI / 2]) {
      const pitch = 0.44;
      const d = pairDistance(camera, a, b, yaw, pitch);
      const focus = a.clone().lerp(b, 0.5);
      focus.y += 1;
      camera.position.setFromSphericalCoords(d, Math.PI / 2 - pitch, yaw).add(focus);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      for (const p of [a, b]) {
        for (const h of [0, 2.2]) {
          const ndc = p
            .clone()
            .add(new Vector3(0, h, 0))
            .project(camera);
          assert.ok(Math.abs(ndc.x) < 0.9 && Math.abs(ndc.y) < 0.9 && Math.abs(ndc.z) < 1);
        }
      }
    }
  }
});

test('P2 can wake and push a ball while P1 is away', () => {
  const physics = createRigidBodies(new Scene(), []);
  const { body } = physics.items[0];
  const { x, z } = body.position;
  const a = point(x - 7, z),
    b = point(x, z + 1.2);
  for (let i = 0; i < 80; i++) {
    if (i < 36) b.z -= 0.046;
    physics.step(1 / 120, a, b);
  }
  assert.ok(body.position.z < z - 2);
  assert.deepEqual(a, point(x - 7, z));
});
