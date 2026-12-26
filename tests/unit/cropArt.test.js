import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, InstancedMesh, Matrix4, BufferGeometry, Color, Vector3 } from 'three';
import { createMarkers, plot, showCrop } from '../../src/features/trade/plants.js';
import { createMushrooms } from '../../src/features/trade/mushrooms.js';
import { freshBag } from '../../src/features/trade/ledger.js';
import { tree } from '../../src/world/canopy.js';

test('ripe flowers and reeds share one detail batch per species for both players, with no glints on cut stems', () => {
  const scene = new Scene(),
    markers = createMarkers(),
    state = { x: 0, z: 0, other: { x: 1, z: 0 } };
  const species = ['wildflower', 'sunflower', 'hibiscus', 'rose', 'daisy', 'cattail'];
  for (const [i, id] of species.entries()) {
    const g = new BufferGeometry();
    g.userData.guide = id;
    const m = new InstancedMesh(g, undefined, 1);
    m.setMatrixAt(0, new Matrix4().makeTranslation(i, 0, 0));
    scene.add(m);
  }
  const bed = plot(scene, 'wild');
  const art = (id) => markers.mesh.getObjectByName('采集细节 · ' + id);
  markers.refresh(bed, 1, state);
  assert.equal(markers.mesh.count, species.length);
  for (const plant of bed.byKey.values()) {
    const mesh = art(plant.id);
    assert.equal(mesh.count, 1);
    const attrs = mesh.geometry.attributes;
    assert.equal(attrs.position.count, attrs.normal.count);
    assert.equal(attrs.position.count, attrs.color.count);
    assert.ok(attrs.position.array.every(Number.isFinite));
    assert.ok(attrs.normal.array.every(Number.isFinite));
    bed.resting.add(plant);
  }
  markers.refresh(bed, 2, state);
  assert.equal(markers.mesh.count, 0);
  assert.equal(art('stubble').count, species.length);
  assert.ok(species.every((id) => !art(id).visible));
  bed.resting.clear();
  markers.refresh(bed, 3, state);
  assert.equal(markers.mesh.count, species.length);
  assert.equal(art('stubble').visible, false);
  markers.refresh(bed, 4, { x: 23, z: 0 });
  assert.ok(!markers.mesh.children.some((m) => m.visible));
});

test('tree glints follow the three actual fruit groups through picking and regrowth', () => {
  const scene = new Scene(),
    markers = createMarkers(),
    state = { x: 0, z: 0 };
  const m = new InstancedMesh(tree('apple'), undefined, 1);
  m.setColorAt(0, new Color(0xffffff));
  m.setMatrixAt(0, new Matrix4());
  scene.add(m);
  const bed = plot(scene, 'home');
  for (const remaining of [3, 2, 1, 0, 3]) {
    showCrop(bed.trees[0], remaining);
    markers.refresh(bed, 0, state);
    assert.equal(markers.mesh.getObjectByName('采集细节 · apple').count, remaining);
  }
});

test('a mushroom stump appears at its old pocket, including on reload, and vanishes at regrowth or rollback', () => {
  const state = { bag: freshBag() },
    game = { scene: new Scene() };
  const mushrooms = createMushrooms({ state, game });
  const cap = game.scene.getObjectByName('可采蘑菇');
  const stem = game.scene.getObjectByName('采后菌柄');
  assert.equal(stem.count, 0);
  const hit = mushrooms.target(cap.position);
  assert.ok(mushrooms.take(hit));
  assert.equal(stem.count, 1);
  assert.ok(mushrooms.restore(hit));
  assert.equal(stem.count, 0);
  assert.ok(mushrooms.take(hit));
  const replay = { scene: new Scene() };
  const next = createMushrooms({ state, game: replay });
  const oldCut = replay.scene.getObjectByName('采后菌柄');
  assert.equal(oldCut.count, 1);
  const where = new Matrix4();
  oldCut.getMatrixAt(0, where);
  assert.ok(new Vector3().setFromMatrixPosition(where).distanceTo(cap.position) < 0.001);
  delete state.bag.cooldowns[hit.key];
  next.frame(0.2);
  assert.equal(oldCut.count, 0);
  assert.ok(replay.scene.getObjectByName('可采蘑菇').position.distanceTo(cap.position) > 1);
});
