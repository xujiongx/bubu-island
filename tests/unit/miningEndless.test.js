import assert from 'node:assert/strict';
import test from 'node:test';
import { createDig, field, cast, tickDig, resizeDig } from '../../src/features/mining/dig.js';
import { endlessFloor, endlessReward, useTool } from '../../src/features/mining/endless.js';

const wide = field(1280, 720, true),
  tall = field(390, 844, true);
const positions = (d) => d.items.filter((o) => o.mobile).map((o) => [o.x, o.y]);

function stepUntil(d, condition) {
  for (let i = 0; i < 240 && !condition(); i++) tickDig(d, 1 / 60);
  assert.ok(condition());
}

test('endless trips are reproducible on retry, vary by seed and stay feasible at depth', () => {
  assert.deepEqual(endlessFloor(53, 0), endlessFloor(53, 0));
  assert.notDeepEqual(endlessFloor(53, 0).layout, endlessFloor(53, 1).layout);
  assert.deepEqual([1, 3, 4, 7, 10, 13, 60].map(endlessReward), [1, 1, 2, 3, 4, 5, 5]);
  let prev;
  for (const index of [0, 1, 3, 6, 10, 50, 1000, 100000]) {
    const { level, items } = createDig(index, wide, 0);
    assert.deepEqual(
      items
        .filter((o) => o.mobile)
        .map((o) => o.type)
        .sort(),
      ['cart', 'chest', 'firefly'],
    );
    assert.equal(
      items.filter((o) => !o.mobile && o.type !== 'stone').reduce((sum, o) => sum + o.points, 0),
      2000,
    );
    assert.ok(level.target <= 1800 && level.seconds >= 19);
    if (prev) {
      assert.ok(level.target >= prev.target && level.seconds <= prev.seconds);
      assert.ok(level.swingRate > prev.swingRate && level.travelRate > prev.travelRate);
    }
    prev = level;
  }
});

test('moving loot freezes with the timer, a chest restocks every tool, and retries reset the inventory', () => {
  const d = createDig(0, wide, 3);
  const initial = positions(d);
  tickDig(d, 0.75);
  const before = positions(d);
  for (const [i, pos] of before.entries()) assert.notDeepEqual(pos, initial[i]);
  for (const id of ['frost', 'magnet', 'winch']) {
    assert.ok(useTool(d, id));
    assert.equal(useTool(d, id), false);
  }
  tickDig(d, 8);
  assert.equal(d.active.frost, 5);
  assert.deepEqual(positions(d), before);
  d.angle = 0;
  cast(d);
  stepUntil(d, () => !!d.load);
  assert.equal(d.load.type, 'chest');
  assert.equal(d.active.magnet, false);
  assert.equal(d.score, 0);
  resizeDig(d, tall);
  stepUntil(d, () => d.phase === 'swing');
  assert.deepEqual(d.tools, { frost: 1, magnet: 1, winch: 1 });
  assert.equal(d.score, 100);
  const stationary = positions(d);
  tickDig(d, 3);
  assert.deepEqual(positions(d), stationary);
  assert.equal(d.seconds, d.level.seconds);
  tickDig(d, 2);
  assert.notDeepEqual(positions(d), stationary);
  assert.ok(d.seconds < d.level.seconds && d.seconds > d.level.seconds - 1);
  assert.equal(d.active.frost, 0);
  assert.ok(d.active.winch > 0);
  tickDig(d, 3);
  assert.equal(d.active.winch, 0);
  tickDig(d, 60);
  assert.equal(d.result, 'lost');
  assert.equal(useTool(d, 'frost'), false);
  const retry = createDig(0, wide, 3);
  assert.deepEqual(positions(retry), initial);
  assert.deepEqual(retry.tools, { frost: 1, magnet: 1, winch: 1 });
});

test('a magnet bypasses a stone and reaches the next off-axis target for just one cast per player', () => {
  const d = createDig(0, wide, 69, true);
  const rock = d.items.find((o) => o.type === 'stone'),
    gem = d.items.find((o) => o.type === 'gem');
  d.items = [Object.assign(rock, { x: d.origin, y: 110 }), Object.assign(gem, { x: d.origin + 58, y: 220 })];
  assert.ok(useTool(d, 'magnet'));
  cast(d);
  stepUntil(d, () => !!d.load);
  assert.equal(d.load, gem);
  assert.equal(d.magnetic, false);
  assert.equal(d.p2.magnetic, true);
  cast(d, true);
  stepUntil(d, () => d.p2.phase === 'up');
  assert.equal(d.active.magnet, false);
  assert.equal(d.items[0], rock);
});

test('crossing hooks claim a shared mineral once, with the earlier hit winning even within one tick', () => {
  const d = createDig(0, wide, null, true);
  const gem = d.items.find((o) => o.type === 'gem');
  d.items = [Object.assign(gem, { x: 0, y: 180 })];
  for (const hook of [d, d.p2]) {
    hook.angle = Math.atan2(-hook.origin, gem.y);
    cast(d, hook === d.p2);
    hook.length = Math.hypot(hook.origin, gem.y) - gem.r - 10 * wide.scale - (hook === d ? 8 : 3);
  }
  tickDig(d, 1 / 60);
  assert.equal(d.p2.load, gem);
  assert.equal(d.load, null);
  assert.equal(d.items.length, 0);
  d.seconds = 0.005;
  tickDig(d, 0.01);
  assert.equal(d.result, null);
  tickDig(d, 2);
  assert.equal(d.score, 300);
  assert.equal(d.result, 'won');
  assert.deepEqual(d.contribution, [0, 300]);
  cast(d, true);
  tickDig(d, 30);
  assert.equal(d.score, 300);
});

test('both players can finish hauling after the bell and combine their scores across a resize', () => {
  const d = createDig(0, wide, null, true);
  const honey = d.items.find((o) => o.type === 'honey'),
    gold = d.items.find((o) => o.type === 'nugget');
  d.items = [
    Object.assign(honey, { x: d.origin, y: 150, u: -0.39, v: 150 / wide.depth }),
    Object.assign(gold, { x: d.p2.origin, y: 120, u: 0.39, v: 120 / wide.depth }),
  ];
  cast(d, true);
  assert.equal(d.phase, 'swing');
  assert.equal(d.started, true);
  cast(d);
  tickDig(d, 1 / 60);
  resizeDig(d, tall);
  stepUntil(d, () => d.load && d.p2.load);
  resizeDig(d, wide);
  d.seconds = 0.01;
  stepUntil(d, () => d.p2.phase === 'swing');
  assert.equal(d.score, 100);
  assert.equal(d.result, null);
  cast(d, true);
  assert.equal(d.p2.phase, 'swing');
  tickDig(d, 2);
  assert.equal(d.result, 'won');
  assert.deepEqual(d.contribution, [200, 100]);
});

test('deep endless floors can be cleared using normal casts on both screen orientations', () => {
  for (const screen of [wide, tall])
    for (const paired of [false, true]) {
      const d = createDig(100000, screen, 123, paired);
      const hooks = paired ? [d, d.p2] : [d];
      for (let i = 0; i < 1000 && !d.result; i++) {
        for (const hook of hooks) {
          const aimed = (o) =>
            o.type !== 'stone' && Math.abs(Math.atan2(o.x - hook.origin, o.y) - hook.angle) < 0.036;
          if (hook.phase === 'swing' && d.items.some(aimed)) {
            useTool(d, 'winch');
            useTool(d, 'frost');
            useTool(d, 'magnet');
            cast(d, hook === d.p2);
          }
          if (hook.load?.type === 'stone') cast(d, hook === d.p2);
        }
        tickDig(d, 1 / 30);
      }
      assert.equal(d.result, 'won');
      assert.ok(d.score >= d.level.target);
      assert.equal(d.score, d.contribution[0] + d.contribution[1]);
      assert.equal(d.contribution[1] > 0, paired);
    }
});
