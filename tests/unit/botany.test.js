import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { flora } from '../../src/world/flora.js';
import { tree, shrub } from '../../src/world/canopy.js';
import { createWeather } from '../../src/world/weather.js';

function checkGeometry(g) {
  const n = g.attributes.position.count;
  for (const attr of Object.values(g.attributes)) {
    assert.equal(attr.count, n);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.ok(g.index.array.every((i) => i < n));
}

test('near and far crowns retain trunk profile, guide id, UVs and shade geometry', () => {
  for (const style of ['oak', 'apple', 'sakura', 'pine', 'shrub']) {
    const make = (detailed) => (style === 'shrub' ? shrub(detailed) : tree(style, detailed));
    const dense = make(true),
      far = make(false);
    for (const g of [dense, far]) {
      assert.equal(g.userData.guide, style);
      checkGeometry(g);
    }
    assert.deepEqual(dense.userData.trunk, far.userData.trunk);
    assert.ok(dense.index.count > far.index.count);
    assert.ok(dense.attributes.uv.array.includes(0.5));
  }
});

test('power saving preserves plant observations and positions while simplifying foliage', () => {
  const scene = new Scene();
  const { update } = flora(scene, [], [], { shrubs: [], grass: [], blooms: [[126, 1, -46, 1, 1]] });
  const camera = new Vector3(0, 4, 32),
    weather = createWeather('sunny').state;
  update(camera, 1, weather, camera, false);
  const meshes = scene.children.filter((m) => m.geometry?.userData.guide);
  const variants = new Set(meshes.map((m) => m.geometry));
  for (const g of variants) checkGeometry(g);
  const ids = [...new Set([...variants].map((g) => g.userData.guide))].sort();
  assert.deepEqual(ids, [
    'apple',
    'cattail',
    'grass',
    'hibiscus',
    'mushroom',
    'oak',
    'pine',
    'sakura',
    'shrub',
    'sunflower',
    'wildflower',
  ]);
  const samples = meshes.map((m) => [m.geometry.userData.guide, m.instanceMatrix, m.geometry.index.count]);
  update(camera, 1, weather, camera, true);
  let simpler = false;
  meshes.forEach((mesh, i) => {
    const [id, matrix, count] = samples[i];
    assert.equal(mesh.geometry.userData.guide, id);
    assert.equal(mesh.instanceMatrix, matrix);
    simpler ||= mesh.geometry.index.count < count;
  });
  assert.ok(simpler);
});
