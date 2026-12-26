import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene } from 'three';
import { createPlayerBody } from '../../src/game/playerBody.js';
import { moveWithinWorld } from '../../src/game/collision.js';
import { floor, ground } from '../../src/world/land.js';
import {
  createVertical,
  isUnderground,
  verticalHeight,
  verticalSites,
  verticalZone,
  cavernDepth,
} from '../../src/world/vertical.js';
import { elevation, flights, stride, width } from '../../src/world/vertical/profile.js';
import { ceiling } from '../../src/world/vertical/atmosphere.js';

const weather = { breeze: 1, night: 0 };
const close = (a, b, tolerance = 0.0005) => assert.ok(Math.abs(a - b) <= tolerance, a + ' vs ' + b);

test('vertical routes meet the outer terrain at their boundaries without changing the islands', () => {
  assert.equal(verticalSites.length, 6);
  assert.equal(new Set(verticalSites.map((site) => site.id)).size, 6);
  for (const d of [0, 112, 230, 1780, 3500]) {
    for (const sign of [-1, 1]) {
      assert.equal(verticalZone(0, d * sign), null);
      assert.equal(verticalHeight(0, d * sign, 13.56), 13.56);
    }
  }
  for (let d = 231; d < 1780; d += 13) {
    for (const z of [-d, d]) {
      const edge = width(d);
      close(verticalHeight(edge - 0.001, z, 12), 12);
      close(verticalHeight(-edge + 0.001, z, 38), 38);
      assert.equal(verticalZone(edge, z), null);
      assert.equal(verticalZone(0, z), z > 0 ? 'cavern' : 'sky');
      assert.equal(isUnderground(0, z), z > 0);
    }
    if (d > 410 && d < 1530) {
      for (let x = -width(d) * 0.59; x < width(d) * 0.59; x += 31) {
        assert.ok(ceiling(x, d) > ground(x, d) + 28);
      }
    }
  }
  assert.equal(cavernDepth(0, 260), 0);
  assert.equal(cavernDepth(0, 896), 1);
  assert.equal(cavernDepth(0, -896), 0);
});

test('the shared outdoor controller traverses both full routes in both directions, including the sea level crossing', () => {
  const scene = new Scene(),
    blocks = [],
    update = createVertical(scene, blocks);
  for (const sign of [-1, 1]) {
    const s = { x: 0, z: 260 * sign, y: floor(0, 260 * sign), yaw: 0 };
    const body = createPlayerBody(s, blocks, null, () => {});
    for (const [end, direction] of [
      [1456, sign],
      [260, -sign],
    ]) {
      body.reset(0);
      let frame = 0;
      while ((end * sign - s.z) * direction > 0 && frame < 45000) {
        if (frame % 60 === 0) update(s, frame / 120, weather, true);
        body.step(1 / 120, 0, direction, true);
        assert.ok(!s.swim && !s.airborne, 'unexpected swimming or fall at ' + s.z);
        frame++;
      }
      close(s.z, end * sign, 0.24);
      close(s.y, elevation(end, sign > 0) + 0.048);
    }
  }
  assert.equal(ground(0, -1456) - ground(0, 1456), 495);
});

test('step instances, support heights and both bridge railings agree with the live collision surface', () => {
  const scene = new Scene(),
    blocks = [],
    update = createVertical(scene, blocks);
  const matrix = new Matrix4();
  for (const sign of [-1, 1]) {
    for (const [a, b] of flights) {
      update({ x: 0, z: (sign * (a + b)) / 2 }, 0, weather, false);
      const mesh = scene.getObjectByName(sign < 0 ? 'skyStep' : 'caveStep');
      assert.ok(mesh.count >= (b - a) / stride);
      mesh.geometry.computeBoundingBox();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const [, y, z] = matrix.elements.slice(12, 15);
        close(y, floor(0, z));
        assert.ok(y >= ground(0, z));
        assert.ok(Math.abs(mesh.geometry.boundingBox.max.y) < 0.005);
      }
    }
  }
  update({ x: 0, z: 924 }, 0, weather, false);
  for (const side of [-1, 1]) {
    const p = { x: 0, z: 924, y: floor(0, 924) };
    moveWithinWorld(p, blocks, side * 6, p.z);
    assert.ok(p.x * side > 3 && p.x * side < 3.8);
  }
});

test('changing quality and revisiting both expeditions reuses models and drops only local contacts', () => {
  const scene = new Scene(),
    original = [2, 3, 1, 6],
    blocks = [original];
  const update = createVertical(scene, blocks);
  const visits = new Map();
  let count;
  for (let pass = 0; pass < 3; pass++) {
    for (const p of verticalSites) {
      update(p, pass, weather, pass === 1);
      assert.equal(verticalZone(p.x, p.z), p.biome);
      assert.ok(blocks.length > 1 && blocks.length < 110);
      if (pass === 0) visits.set(p.id, blocks.slice());
      else assert.deepEqual(blocks, visits.get(p.id));
      scene.traverseVisible((mesh) => {
        if (mesh.isInstancedMesh) assert.ok(mesh.count <= mesh.instanceMatrix.count);
      });
    }
    count ??= scene.children[0].children.length;
    assert.equal(scene.children[0].children.length, count);
    update({ x: 0, z: 32 }, pass, weather, false);
    assert.deepEqual(blocks, [original]);
    assert.equal(scene.children[0].visible, false);
  }
});

test('both wings at each middle landing allow an uninterrupted walk past the rails to the overlooks', () => {
  const scene = new Scene(),
    blocks = [],
    update = createVertical(scene, blocks);
  for (const z of [-888, 888]) {
    for (const side of [-1, 1]) {
      const s = { x: 0, z, y: floor(0, z), yaw: 0 };
      const body = createPlayerBody(s, blocks, null, () => {});
      body.reset(0);
      for (let i = 0; i < 9000 && s.x * side < 213; i++) {
        if (i % 60 === 0) update(s, i / 120, weather, false);
        body.step(1 / 120, side, 0, true);
        assert.ok(!s.swim && !s.airborne);
      }
      close(s.x, 213 * side, 0.2);
      close(s.y, z < 0 ? 166 : -104);
      const name = z < 0 ? 'blades' : 'umbrella';
      assert.ok(scene.getObjectByName(name).visible);
    }
  }
});
