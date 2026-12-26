import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Raycaster, Mesh, Vector3 } from 'three';
import { moveWithinWorld } from '../../src/game/collision.js';
import { checkpoint, loadState, saveState } from '../../src/game/save.js';
import { floor } from '../../src/world/land.js';
import { worldLimit, biomeAt, sample, outerGround, worldSites, wetFeet } from '../../src/world/frontier.js';
import { span, tileGeometry } from '../../src/world/tiles.js';
import { createWilderness } from '../../src/world/wilderness.js';
import { createWeather } from '../../src/world/weather.js';
import { plot } from '../../src/features/trade/plants.js';
import { boardwalks } from '../../src/world/wildernessArt.js';

function border(geo, x) {
  const { position, normal, color } = geo.attributes;
  const rows = [];
  for (let i = 0; i < position.count; i++) {
    if (position.getX(i) !== x) continue;
    rows.push([
      position.getZ(i),
      position.getY(i),
      normal.getX(i),
      normal.getY(i),
      normal.getZ(i),
      color.getX(i),
      color.getY(i),
      color.getZ(i),
    ]);
  }
  return rows.sort((a, b) => a[0] - b[0]);
}

test('neighbouring coarse and fine tiles share every seam vertex, colour and normal', () => {
  for (const [x, z] of [
    [-29, -8],
    [30, -13],
    [-24, -38],
    [0, 21],
  ]) {
    const a = tileGeometry(x, z, true),
      b = tileGeometry(x + 1, z, false);
    const edge = (x + 1) * span;
    const seam = border(a, edge);
    assert.equal(seam.length, span / 2 + 1);
    assert.deepEqual(seam, border(b, edge));
    assert.ok(b.index.count < a.index.count / 2);
    a.dispose();
    b.dispose();
  }
});

test('collision interpolates both sides of the same triangle diagonals as the visible landscape', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const [a, b] of [
    [-28, -8],
    [31, -13],
    [-24, 35],
    [0, 22],
  ]) {
    const mesh = new Mesh(tileGeometry(a, b, true));
    for (let i = 0; i < 60; i++) {
      const x = a * span + i + 0.26,
        z = b * span + ((i * 7) % 62) + 0.51;
      ray.ray.origin.set(x, 400, z);
      const [hit] = ray.intersectObject(mesh);
      assert.ok(hit && Math.abs(hit.point.y - outerGround(x, z)) < 1e-5);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test('two timber bridges cross the sea and meet both valley entrances without swimming or a step too high', () => {
  const blocks = [];
  boardwalks(new Scene(), blocks);
  for (const sign of [-1, 1]) {
    const actor = { x: 0, y: floor(0, 78 * sign), z: 78 * sign };
    for (let i = 78 * 20 + 1; i <= 260 * 20; i++) {
      const y = moveWithinWorld(actor, blocks, 0, (sign * i) / 20);
      assert.ok(y > 0 && Math.abs(y - actor.y) < 0.16);
      actor.y = y;
    }
    assert.equal(actor.z, 260 * sign);
    assert.ok(wetFeet(7, sign * 112, floor(7, sign * 112)));
  }
});

test('the outer shelf stays submerged under the legacy islands and all 13 landmarks are dry', () => {
  for (let x = -106; x <= 106; x += 4)
    for (let z = -106; z <= 106; z += 4) assert.ok(sample(x, z).height < -1);
  for (let x = 107; x <= 147; x += 2)
    for (let z = -68; z <= -28; z += 2) assert.ok(sample(x, z).height < -0.35);
  assert.equal(new Set(worldSites.map((p) => p.id)).size, 13);
  assert.equal(new Set(worldSites.map((p) => p.biome)).size, 9);
  for (const { x, z, biome } of worldSites) {
    assert.equal(biomeAt(x, z), biome);
    assert.equal(wetFeet(x, z, floor(x, z)), false);
  }
  assert.ok(wetFeet(2250, 2032, floor(2250, 2032)));
  assert.ok(wetFeet(-1560, 2221, floor(-1560, 2221)));
});

test('only the story islet is gated until rescue and both world edges are enforced', () => {
  const s = { x: 127, z: -73, y: 0 };
  moveWithinWorld(s, [], 127, -65);
  assert.ok(Math.abs(s.z + 72) < 1e-6);
  s.rescued = true;
  moveWithinWorld(s, [], 127, -65);
  assert.ok(Math.abs(s.z + 65) < 1e-6);
  Object.assign(s, { x: -4095, z: 4095 });
  moveWithinWorld(s, [], -4098, 4099);
  assert.ok(Math.abs(s.x + worldLimit) < 1e-6);
  assert.ok(Math.abs(s.z - worldLimit) < 1e-6);
});

test('expedition checkpoints resume by coordinate, filter bad stamps and respect newer saves', () => {
  let data = JSON.stringify({ got: [3, 21], seen: [5] });
  const db = {
    getItem: () => data,
    setItem: (_, v) => {
      data = v;
    },
  };
  const s = loadState(db);
  assert.equal(s.expedition, null);
  Object.assign(s, {
    x: 0,
    z: 1456,
    y: 999,
    yaw: 1.2,
    yearTime: 455,
    season: 'winter',
    surveyed: new Set(['caveHeart', 'unknown']),
  });
  s.bag.cooldowns['p:wild:wildflower:412:144'] = Date.now() + 120000;
  assert.ok(checkpoint(s, db));
  const resumed = loadState(db);
  assert.deepEqual(resumed.expedition, { x: 0, z: 1456, yaw: 1.2 });
  assert.deepEqual([...resumed.got], [3, 21]);
  assert.deepEqual([...resumed.surveyed], ['caveHeart']);
  assert.equal(resumed.yearTime, 455);
  assert.equal(resumed.season, 'winter');
  assert.deepEqual(resumed.bag.cooldowns, s.bag.cooldowns);
  data = JSON.stringify({ got: [1], expedition: { x: 4097, z: 1456 }, season: 'toString', yearTime: -3 });
  assert.equal(checkpoint(s, db), false);
  const newer = loadState(db);
  assert.deepEqual([...newer.got], [1]);
  assert.equal(newer.expedition, null);
  assert.equal(newer.season, 'auto');
  assert.equal(newer.yearTime, 0);
  Object.assign(newer, { x: 127, z: -48 });
  assert.ok(saveState(newer, db));
  assert.equal(loadState(db).expedition, null);
});

test('returning to a camp restores the same harvest cells and trees without duplicating colliders', () => {
  const blocks = [],
    scene = new Scene(),
    wild = createWilderness(scene, blocks),
    weather = createWeather().state;
  const staticCount = blocks.length;
  const [forest, , , , , , field] = worldSites;
  wild.update(forest, 0, weather, false);
  const initial = blocks.slice(staticCount).map((row) => row.slice(0, 4));
  assert.ok(blocks.some((b) => b[7]?.rows?.length));
  const count = wild.revision;
  wild.update(forest, 0.1, weather, false);
  assert.equal(wild.revision, count);
  function pick(t) {
    wild.update(field, t, weather, false);
    return Array.from(plot(wild.root, 'wild').byKey.keys()).sort();
  }
  const keys = pick(1);
  assert.ok(keys.some((k) => k.startsWith('p:wild:sunflower:')));
  for (const p of worldSites) wild.update(p, 2, weather, true);
  assert.deepEqual(pick(3), keys);
  wild.update(forest, 4, weather, false);
  assert.deepEqual(
    blocks.slice(staticCount).map((row) => row.slice(0, 4)),
    initial,
  );
  wild.update({ x: 0, z: 0 }, 5, weather, false);
  assert.equal(blocks.length, staticCount);
});
