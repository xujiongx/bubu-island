import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { resolveSolids } from '../../src/game/collision.js';
import { camps, outerGround } from '../../src/world/frontier.js';
import { createWaystations } from '../../src/world/waystations.js';

const weather = { wind: 0.7, breeze: 1.2, night: 0 };

test('landmarks share the camp surface and leave a four metre corridor for both bears', () => {
  const blocks = [];
  createWaystations(new Scene(), blocks);
  for (const { x, z, name } of camps) {
    const y = outerGround(x, z);
    const nearby = blocks.filter(([u, v]) => Math.hypot(x - u, z - v) < 12);
    assert.ok(nearby.length >= 2, name);
    for (const [u, v, r, top] of nearby) {
      assert.ok(r > 0 && top > y);
      assert.equal(outerGround(u, v), y);
    }
    for (const offset of [-2, 0, 2]) {
      for (let i = -11; i <= 11; i += 0.2) {
        const p = { x: x + offset, y, z: z + i };
        resolveSolids(p, blocks);
        assert.equal(p.x, x + offset, name);
        assert.equal(p.z, z + i, name);
      }
    }
  }
});

test('camp meshes build on approach, animate, hide at range and reuse their resources', () => {
  const scene = new Scene();
  const update = createWaystations(scene, []);
  update({ x: 0, z: 0 }, 0, weather, false);
  assert.equal(scene.children.length, 0);
  for (const site of camps) {
    update(site, 0.3, weather, false);
    const group = scene.getObjectByName(site.name);
    assert.equal(group.position.y, outerGround(site.x, site.z));
    assert.equal(scene.children.filter((g) => g.visible).length, 1);
    assert.ok(group.children.length <= 3);
    for (const { geometry } of group.children) {
      for (const attribute of Object.values(geometry.attributes)) {
        assert.equal(attribute.count, geometry.attributes.position.count);
        assert.ok(attribute.array.every(Number.isFinite));
      }
    }
    const light = group.children[1].material.color;
    const day = light.r;
    update(site, 2, { ...weather, night: 1 }, false);
    assert.ok(light.r > day);
    update({ x: site.x, z: site.z + 180 }, 4, weather, true);
    assert.equal(group.visible, false);
    update(site, 5, weather, true);
    assert.equal(scene.getObjectByName(site.name), group);
    assert.equal(group.visible, true);
  }
  assert.equal(scene.children.length, camps.length);
});
