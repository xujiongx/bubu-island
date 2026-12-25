import test from 'node:test';
import assert from 'node:assert/strict';
import { houses } from '../../src/features/houses/doors.js';
import { pastimes } from '../../src/features/pastimes/catalog.js';
import { act, move, advance, createRound, litBuoy, swatches } from '../../src/features/pastimes/rules.js';
import { cell, hit, cells } from '../../src/features/pastimes/illustration.js';
import { wrap } from '../../src/shared/math.js';

function won(r, stars = 3) {
  assert.equal(r.score, r.goal);
  assert.equal(r.stars, stars);
  assert.equal(r.finished, true);
  const snapshot = JSON.stringify(r);
  act(r);
  move(r, 1, 0);
  advance(r, 50);
  assert.equal(JSON.stringify(r), snapshot);
}
function until(r, ready) {
  for (let i = 0; i < 480 && !r.finished && !ready(); i++) advance(r, 1 / 60);
  assert.ok(ready(), 'condition reached within eight seconds');
}

test('every interior has a distinct game and card centres map to the correct touch cells', () => {
  assert.deepEqual(Object.keys(pastimes).sort(), houses.map((h) => h.id).sort());
  assert.equal(new Set(Object.values(pastimes).map((p) => p.title)).size, houses.length);
  for (const { id } of houses) {
    const r = createRound(id, 42);
    assert.ok(r.goal > 0 && !r.finished);
    if (cells[id]) for (let i = 0; i < cells[id][0] * 3; i++) assert.equal(hit(id, ...cell(id, i)), i);
  }
});

test('mill basket moves between lanes, collects only wheat and runs out of time on misses', () => {
  const r = createRound('mill', 260);
  while (!r.finished) {
    advance(r, 0.04);
    const d = r.drops[0];
    if (d) act(r, d.stone ? (d.i + 1) % 5 : d.i);
  }
  won(r);
  const miss = createRound('mill', 777);
  advance(miss, 35);
  assert.ok(miss.finished && miss.score < miss.goal && !miss.stars);
});

test('bakery restocks picked loaves, scores only golden ones and burns unattended batches', () => {
  const r = createRound('bakery', 158);
  act(r, r.heat.indexOf(0.55));
  assert.equal(r.errors, 1);
  assert.equal(r.score, 0);
  while (!r.finished) {
    advance(r, 0.05);
    r.heat.forEach((v, i) => {
      if (v >= 1) act(r, i);
    });
  }
  won(r);
  const miss = createRound('bakery', 91);
  advance(miss, 37);
  assert.ok(miss.errors > 0 && miss.finished && !miss.stars);
});

test('clock accepts a narrow moving window in either direction and ends after five misses', () => {
  const r = createRound('clock', 5);
  for (let n = 0; n < 6; n++) {
    assert.equal(Math.sign(r.rate), n % 2 ? -1 : 1);
    until(r, () => Math.abs(wrap(r.angle - r.target)) < 0.03);
    act(r);
  }
  won(r);
  const miss = createRound('clock', 77);
  for (let i = 0; i < 5; i++) act(miss);
  assert.ok(miss.finished && !miss.stars);
});

test('flower pipes can always reach the exit without connecting across row boundaries', () => {
  const bits = { '-4': 1, 1: 2, 4: 4, '-1': 8 };
  for (let n = 0; n < 80; n++) {
    const r = createRound('flowers', n * 71303);
    assert.deepEqual(r.wet, []);
    r.route.forEach((i, k) => {
      const mask = bits[(r.route[k - 1] ?? -1) - i] | bits[(r.route[k + 1] ?? 12) - i];
      for (let j = 0; j < 3 && !r.finished && mask !== r.pipes[i]; j++) act(r, i);
    });
    won(r);
    assert.ok(r.wet.includes(11));
    assert.ok(r.moves <= r.par);
  }
});

test('paint mixes two distinct pigments in either order, and tapping the same pigment clears it', () => {
  const r = createRound('art', 142);
  act(r, 1);
  act(r, 1);
  assert.equal(r.mixed.length, 0);
  for (const j of r.order) {
    const [, , a, b] = swatches[j];
    act(r, b);
    act(r, a);
  }
  won(r);
});

test('signal flashes are input-locked and skipped or repeated lights remain playable', () => {
  const r = createRound('light', 42);
  advance(r, 0.4);
  assert.equal(litBuoy(r), r.pattern[0]);
  act(r, r.pattern[0]);
  assert.equal(r.heard, 0);
  until(r, () => r.playback === null);
  const first = [...r.pattern];
  act(r, (r.pattern[0] + 1) % 4);
  assert.deepEqual(r.pattern, first);
  assert.equal(r.errors, 1);
  for (let n = 2; n <= 5; n++) {
    until(r, () => r.playback === null);
    assert.equal(r.pattern.length, n);
    for (const i of r.pattern) act(r, i);
  }
  won(r, 2);
});

test('fishing requires a bite and balanced tension, both slack and rapid taps release a fish', () => {
  const r = createRound('fishing', 43);
  for (let n = 0; n < 3; n++) {
    until(r, () => r.stage === 'bite');
    act(r);
    while (r.stage === 'reel') {
      until(r, () => r.tension < 0.48);
      act(r);
    }
  }
  won(r);
  const miss = createRound('fishing', 21);
  act(miss);
  assert.equal(miss.errors, 1);
  until(miss, () => miss.stage === 'bite');
  act(miss);
  act(miss);
  act(miss);
  act(miss);
  act(miss);
  assert.equal(miss.stage, 'wait');
  until(miss, () => miss.stage === 'bite');
  act(miss);
  advance(miss, 2.8);
  assert.equal(miss.errors, 3);
});

test('the crane keeps only overlapping timber and a missed placement ends the stack', () => {
  const r = createRound('cabin', 21);
  for (let i = 0; i < 7; i++) {
    until(r, () => Math.abs(r.beam - r.stack.at(-1).x) < 5);
    act(r);
  }
  won(r);
  assert.equal(r.stack.at(-1).w, 272);
  const miss = createRound('cabin', 33);
  act(miss);
  assert.ok(miss.stack.at(-1).w < 272);
  act(miss);
  assert.ok(miss.finished && !miss.stars);
});

test('individual books cannot be paired with themselves or matched twice, wrong pairs turn back', () => {
  const r = createRound('books', 69);
  act(r, 0);
  act(r, 0);
  assert.equal(r.open.length, 1);
  act(
    r,
    r.cards.findIndex((k) => k !== r.cards[0]),
  );
  act(r, 1);
  assert.equal(r.open.length, 2);
  advance(r, 1);
  assert.deepEqual(r.open, []);
  for (const k of new Set(r.cards)) {
    act(r, r.cards.indexOf(k));
    act(r, r.cards.lastIndexOf(k));
    act(r, r.cards.indexOf(k));
    assert.equal(r.open.length, 0);
  }
  won(r);
});

test('generated firefly trails can be completed with directional input and one-step backtracking', () => {
  for (let n = 0; n < 80; n++) {
    const r = createRound('tent', n * 4231);
    assert.ok(r.route.length >= 13);
    act(r, r.route[1]);
    act(r);
    assert.equal(r.score, 0);
    for (const i of r.route.slice(1)) {
      const delta = i - r.index;
      move(r, delta % 5, Math.trunc(delta / 5));
    }
    won(r, 2);
  }
});
