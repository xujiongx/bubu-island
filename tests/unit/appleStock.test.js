import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, InstancedMesh } from 'three';
import { createTown } from '../../src/features/realms/art/town.js';
import { setAppleStock, tree } from '../../src/world/canopy.js';

test('both apple LODs keep four fruit anchors and matching fruit geometry per picking group', () => {
  const near = tree('apple'),
    far = tree('apple', false);
  assert.deepEqual(near.userData.fruit, far.userData.fruit);
  assert.equal(near.userData.fruit.length, 12);
  for (const g of [near, far]) {
    const { uv, position } = g.attributes;
    const anchors = g.userData.fruit;
    const counts = anchors.map(() => 0);
    for (let j = 0; j < uv.count; j++) {
      if (uv.getX(j) >= 0.02 || uv.getY(j) >= 0.04) continue;
      const index = anchors.findIndex(
        ([x, y, z], i) =>
          uv.getX(j) === Math.fround(0.01 + (i % 3) * 0.004) &&
          Math.hypot(position.getX(j) - x, position.getY(j) - y, position.getZ(j) - z) < 0.8,
      );
      assert.ok(index >= 0, 'every tagged vertex must belong to an apple in its own group');
      counts[index]++;
    }
    assert.ok(counts[0] > 0 && counts.every((n) => n === counts[0]));
  }
});

test('picking and regrowing preserves both the original tint and neighbouring trees when LOD changes', () => {
  const mesh = new InstancedMesh(tree('apple'), undefined, 2);
  mesh.setColorAt(0, new Color(0xfff7de));
  mesh.setColorAt(1, new Color(0xd8f5ed));
  const far = tree('apple', false),
    tint = mesh.instanceColor;
  const initial = tint.array.slice();
  for (const remaining of [3, 2, 1, 0, 3]) {
    const version = tint.version;
    setAppleStock(mesh, 1, remaining);
    if (remaining === 2) mesh.geometry = far;
    assert.ok(tint.version > version);
    assert.deepEqual(tint.array.map(Math.abs), initial);
    assert.deepEqual(tint.array.slice(0, 3), initial.slice(0, 3));
    const visible = mesh.geometry.userData.fruit.filter((_, i) => tint.array[3 + (i % 3)] > 0);
    assert.equal(visible.length, 4 * remaining);
  }
  assert.deepEqual(tint.array, initial);
});

test('town trees use the same fruit groups and custom shadow pass', () => {
  const town = createTown();
  try {
    const fruit = tree('apple').userData.fruit;
    let trees = 0;
    town.scene.traverse((mesh) => {
      if (mesh.geometry?.userData.guide !== 'apple') return;
      assert.ok(mesh.customDepthMaterial);
      assert.deepEqual(mesh.geometry.userData.fruit, fruit);
      setAppleStock(mesh, 0, 1);
      assert.ok(
        mesh.instanceColor.getX(0) > 0 && mesh.instanceColor.getY(0) < 0 && mesh.instanceColor.getZ(0) < 0,
      );
      trees += mesh.count;
    });
    assert.ok(trees > 0);
  } finally {
    town.dispose();
  }
});
