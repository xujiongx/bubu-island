import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectHoney,
  honeyTotal,
  interaction,
  ready,
  rewardMining,
  rewardEndless,
  rewardRoom,
  roomIds,
  roomHoney,
} from '../../src/game/progress.js';
import { loadState, saveState } from '../../src/game/save.js';
import { harbor } from '../../src/world/locations.js';

const key = 'bubu-windbell-v1';
const jars = (n) => Array.from({ length: n }, (_, i) => i);

function storage(saved) {
  const data = new Map([[key, JSON.stringify(saved)]]);
  return {
    getItem: (name) => data.get(name) ?? null,
    setItem: (name, value) => data.set(name, value),
  };
}

test('legacy saves without mining or rescue fields retain exploration and unlock the voyage', () => {
  const state = loadState(storage({ got: jars(24), seen: [2, 4], night: true, tipsOpt: false }));
  assert.deepEqual(state.seen, new Set([0, 2, 4]));
  assert.equal(state.mineHoney, 0);
  assert.equal(state.mineBest, 0);
  assert.equal(state.night, true);
  assert.equal(state.tipsOpt, false);
  assert.equal(state.rescued, false);
  assert.equal(state.tracking, true);
  assert.equal(interaction({ ...state, ...harbor }), 'depart');
});

test('character voices default to on for old or invalid saves and remember the mute setting', () => {
  const store = storage({ got: jars(9) });
  const state = loadState(store);
  assert.equal(state.voices, true);
  assert.equal(loadState(storage({ voices: 'false' })).voices, true);
  state.voices = false;
  assert.equal(saveState(state, store), true);
  const restored = loadState(store);
  assert.equal(restored.voices, false);
  assert.equal(honeyTotal(restored), 9);
});

test('legacy mute applies to new sounds until the player chooses each channel separately', () => {
  const store = storage({ voices: false, music: 'yes', narration: 0, got: jars(8) });
  const state = loadState(store);
  assert.ok(!state.voices && !state.music && !state.effects && state.narration);
  state.music = true;
  state.narration = false;
  state.room = { id: 'temporary' };
  state.climbing = true;
  assert.ok(saveState(state, store));
  const restored = loadState(store);
  assert.ok(restored.music && !restored.voices && !restored.effects && !restored.narration);
  assert.ok(!restored.room && !restored.climbing);
  assert.equal(restored.got.size, 8);
});

test('weather choice persists without changing old saves or progress', () => {
  const store = storage({ got: jars(24), onIsland: true, rescued: true });
  const state = loadState(store);
  assert.equal(state.weather, 'auto');
  for (const weather of ['toString', '__proto__', 'snow', ['rain'], true, null])
    assert.equal(loadState(storage({ weather })).weather, 'auto');
  state.weather = 'mist';
  assert.equal(saveState(state, store), true);
  const restored = loadState(store);
  assert.equal(restored.weather, 'mist');
  assert.ok(restored.onIsland && restored.rescued && restored.got.size === 24);
});

test('invalid or duplicated save entries cannot grant honey, travel or a rescue', () => {
  const state = loadState(
    storage({
      got: [0, 0, -1, 1.5, 24, '2'],
      seen: [0, 2, 99, '4'],
      mineHoney: -1,
      mineBest: 6,
      onIsland: true,
      rescued: true,
      night: 'false',
    }),
  );
  assert.deepEqual(state.seen, new Set([0, 2]));
  assert.deepEqual(state.got, new Set([0]));
  assert.equal(honeyTotal(state), 1);
  assert.equal(state.mineBest, 0);
  assert.equal(state.onIsland, false);
  assert.equal(state.rescued, false);
  assert.equal(state.night, false);
});

test('only the first pickup crossing the threshold starts navigation to the dock', () => {
  const state = loadState(storage({ got: jars(23) }));
  state.target = 'mine';
  for (const index of [0, -1, 24, '23']) assert.equal(collectHoney(state, index), false);
  for (const floor of [0, 6, 1.5]) assert.equal(rewardMining(state, floor), false);
  assert.equal(honeyTotal(state), 23);
  assert.equal(interaction({ ...state, ...harbor }), 'locked');
  assert.equal(collectHoney(state, 23), true);
  assert.equal(state.target, null);
  assert.equal(state.tracking, true);
  state.tracking = false;
  state.target = 3;
  assert.equal(collectHoney(state, 23), false);
  assert.equal(rewardMining(state, 1), false);
  assert.equal(honeyTotal(state), 25);
  assert.equal(state.tracking, false);
  assert.equal(state.target, 3);
});

test('nine jars and five mine floors unlock the voyage without removing other jars', () => {
  const store = storage({ got: jars(9) });
  const state = loadState(store);
  for (let floor = 1; floor <= 5; floor++) assert.equal(rewardMining(state, floor), floor === 5);
  assert.equal(state.mineHoney, 15);
  assert.equal(state.tracking, true);
  assert.equal(ready(state), true);
  assert.equal(collectHoney(state, 9), false);
  assert.equal(rewardMining(state, 1), false);
  assert.equal(saveState(state, store), true);
  const restored = loadState(store);
  assert.equal(restored.mineBest, 5);
  assert.equal(restored.mineHoney, 16);
  assert.deepEqual(restored.got, new Set(jars(10)));
  assert.equal(honeyTotal(restored), 26);
});

test('reload keeps the island of departure and rescue but clears an active voyage and waypoint', () => {
  const store = storage({ got: jars(24), onIsland: true, rescued: true });
  const state = loadState(store);
  state.sailing = true;
  state.target = 'landing';
  assert.equal(interaction(state), null);
  assert.equal(saveState(state, store), true);
  const restored = loadState(store);
  assert.equal(restored.onIsland, true);
  assert.equal(restored.rescued, true);
  assert.equal(restored.sailing, false);
  assert.equal(restored.tracking, false);
  assert.equal(restored.target, null);
});

test('broken JSON or unavailable storage still allows play in memory', () => {
  const denied = () => {
    throw new Error('storage unavailable');
  };
  const blocked = { getItem: denied, setItem: denied };
  const state = loadState(blocked);
  assert.deepEqual(state, loadState(storage()));
  assert.deepEqual(loadState({ getItem: () => '{' }), state);
  collectHoney(state, 0);
  assert.equal(saveState(state, blocked), false);
  assert.equal(honeyTotal(state), 1);
});

test('room stars unlock a mixed voyage once, even across retries and reloads', () => {
  const store = storage({ got: jars(21), mineBest: 1, mineHoney: 1 });
  const state = loadState(store);
  assert.deepEqual(state.roomBest, {});
  assert.equal(state.endlessBest, 0);
  assert.equal(rewardEndless(state, 1), false);
  assert.equal(state.mineBest, 1);
  assert.equal(rewardEndless(state, '1'), false);
  assert.deepEqual(rewardRoom(state, 'books', 1), { first: true, unlocked: true });
  assert.equal(ready(state), true);
  state.tracking = false;
  assert.deepEqual(rewardRoom(state, 'books', 3), { first: false, unlocked: false });
  for (const n of [-1, 0, 1, 2, 3, 4, 1.5, '2']) assert.equal(rewardRoom(state, 'books', n), null);
  assert.equal(rewardRoom(state, 'house', 2), null);
  assert.equal(state.tracking, false);
  assert.equal(honeyTotal(state), 24);
  state.onIsland = state.rescued = true;
  assert.equal(saveState(state, store), true);
  const restored = loadState(store);
  assert.ok(restored.onIsland && restored.rescued);
  assert.deepEqual(restored.roomBest, { books: 3 });
  assert.equal(restored.got.size, 21);
  assert.equal(restored.endlessBest, 1);
  rewardEndless(restored, 13);
  rewardEndless(restored, 1);
  assert.equal(restored.endlessBest, 13);
  assert.equal(restored.mineBest, 1);
  assert.equal(honeyTotal(restored), 30);
});

test('only known rooms and valid stars are accepted from storage', () => {
  const state = loadState(
    storage({
      got: jars(21),
      endlessBest: 1.5,
      roomBest: { books: 2, clock: 0, art: 4, mill: 1.5, bakery: '3', boutique: 1, unknown: 3 },
      onIsland: true,
    }),
  );
  assert.deepEqual(state.roomBest, { books: 2, boutique: 1 });
  assert.equal(state.endlessBest, 0);
  assert.ok(!state.onIsland);
  for (const id of roomIds) rewardRoom(state, id, 3);
  assert.equal(roomHoney(state), 11);
  assert.equal(state.got.size, 21);
});
