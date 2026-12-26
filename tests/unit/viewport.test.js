import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewport } from '../../src/features/map/viewport.js';
import { visibleTiles, worldView } from '../../src/features/map/expedition.js';

function setup() {
  const events = new Map(),
    captures = new Set(),
    points = [],
    changes = [];
  const listen = (key, fn) => events.set(key, fn);
  const box = {
    getBoundingClientRect: () => ({ left: 20, top: 10, width: 400, height: 400 }),
    addEventListener: listen,
    ownerDocument: { defaultView: { addEventListener: listen } },
    setPointerCapture: (id) => captures.add(id),
    hasPointerCapture: (id) => captures.has(id),
    releasePointerCapture: (id) => captures.delete(id),
    closest: () => null,
  };
  const view = createViewport(box, { change: () => changes.push(view.scale), point: (p) => points.push(p) });
  const dispatch = (key, id, x, y, target = box) =>
    events.get(key)({
      pointerId: id,
      clientX: x + 20,
      clientY: y + 10,
      target,
      pointerType: 'touch',
      button: 0,
      deltaY: -100,
      preventDefault() {},
    });
  view.reset(worldView, 64);
  return { view, dispatch, points, changes, captures };
}

test('map projection respects nonzero island origins and clamps zoom and pan', () => {
  const { view, changes } = setup();
  view.reset({ x: 127, z: -48, range: 24 }, 4);
  assert.deepEqual(changes, []);
  assert.deepEqual(view.unproject(0, 0), { x: 103, z: -72 });
  view.zoom(8, 0.25, 0.75);
  assert.equal(view.scale, 4);
  assert.deepEqual(view.project(115, -36), [0.25, 0.75]);
  view.center(-400, 300);
  assert.deepEqual(view.unproject(0, 1), { x: 103, z: -24 });
  assert.ok(view.project(127, -48)[0] > 1);
  view.zoom(0.01);
  assert.equal(view.scale, 1);
  assert.deepEqual(view.unproject(0.5, 0.5), { x: 127, z: -48 });
  assert.deepEqual(changes, [4, 4, 1]);
});

test('a wheel preserves its anchor, panning suppresses a tap, map switches drop pending gestures', () => {
  const { view, dispatch, points } = setup();
  const anchor = view.unproject(0.2, 0.8);
  dispatch('wheel', 1, 80, 320);
  assert.ok(view.scale > 1);
  assert.deepEqual(view.unproject(0.2, 0.8), anchor);
  dispatch('pointerdown', 2, 80, 320);
  dispatch('pointerup', 2, 80, 320);
  assert.deepEqual(points, [anchor]);
  dispatch('pointerdown', 2, 80, 320);
  dispatch('pointermove', 2, 40, 360);
  dispatch('pointerup', 2, 40, 360);
  assert.deepEqual(view.unproject(0.1, 0.9), anchor);
  dispatch('pointerdown', 2, 200, 200);
  dispatch('resize');
  dispatch('pointerup', 2, 200, 200);
  dispatch('pointerdown', 2, 200, 200);
  view.reset(worldView);
  dispatch('pointerup', 2, 200, 200);
  const captured = [];
  const pin = { closest: () => pin, setPointerCapture: (id) => captured.push(id) };
  dispatch('pointerdown', 3, 200, 200, pin);
  dispatch('pointerup', 3, 200, 200, pin);
  assert.deepEqual(captured, [3]);
  assert.equal(points.length, 1);
});

test('two fingers can zoom while translating, then resume a single drag without placing a pin', () => {
  const { view, dispatch, points } = setup();
  dispatch('pointerdown', 1, 140, 200);
  dispatch('pointerdown', 2, 260, 200);
  dispatch('pointermove', 1, 120, 170);
  dispatch('pointermove', 2, 360, 170);
  assert.equal(view.scale, 2);
  assert.deepEqual(view.unproject(0.6, 0.425), { x: 0, z: 0 });
  dispatch('pointerup', 2, 360, 170);
  dispatch('pointermove', 1, 80, 200);
  dispatch('pointerup', 1, 80, 200);
  assert.ok(Math.hypot(view.x, view.z) < 1e-8);
  assert.deepEqual(points, []);
});

test('zoomed chart tiles cover every visible corner and remain bounded for every level', () => {
  const { view } = setup();
  assert.deepEqual(visibleTiles(view), []);
  for (const scale of [2, 2.2, 3.1, 4, 8.7, 16, 32, 64]) {
    view.zoom(scale / view.scale);
    for (const x of [-4096, -2031.5, 0, 182, 4096]) {
      view.center(x, -x);
      const tiles = visibleTiles(view);
      assert.ok(tiles.length >= 4 && tiles.length <= 25);
      assert.equal(new Set(tiles.map((t) => t.id)).size, tiles.length);
      for (const u of [0, 1])
        for (const v of [0, 1]) {
          const p = view.unproject(u, v);
          assert.ok(tiles.some((t) => Math.max(Math.abs(t.x - p.x), Math.abs(t.z - p.z)) <= t.span / 2));
        }
    }
  }
});
