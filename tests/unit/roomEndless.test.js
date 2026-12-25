import test from 'node:test';
import assert from 'node:assert/strict';
import { pastimes } from '../../src/features/pastimes/catalog.js';
import { act, advance, createRound, swatches } from '../../src/features/pastimes/rules.js';
import { wrap } from '../../src/shared/math.js';

// Simulate the available controls, including waiting for the cue, the
// basket's travel time and time spent reading the memory sequence.
function play(r) {
  const bits = { '-4': 1, 1: 2, 4: 4, '-1': 8 };
  if (r.id === 'flowers') {
    r.route.forEach((i, k) => {
      const mask = bits[(r.route[k - 1] ?? -1) - i] | bits[(r.route[k + 1] ?? 12) - i];
      for (let turn = 0; turn < 3 && r.pipes[i] !== mask; turn++) {
        advance(r, 0.6);
        act(r, i);
      }
    });
    return;
  }
  while (!r.finished && r.time < 90) {
    advance(r, 0.04);
    switch (r.id) {
      case 'mill': {
        const drop = r.drops[0];
        if (drop) act(r, drop.stone ? (drop.i + 1) % 5 : drop.i);
        break;
      }
      case 'bakery':
        r.heat.forEach((v, i) => {
          if (v > 1.12) act(r, i);
        });
        break;
      case 'clock':
        if (Math.abs(wrap(r.angle - r.target)) < 0.12) act(r);
        break;
      case 'art':
        for (const pigment of swatches[r.order[r.score]].slice(2)) {
          advance(r, 0.64);
          act(r, r.palette.indexOf(pigment));
        }
        break;
      case 'light':
        if (r.playback === null) {
          advance(r, 0.65);
          act(r, r.pattern[r.heard]);
        }
        break;
      case 'fishing':
        if (r.stage === 'bite' || (r.stage === 'reel' && r.tension < 0.48)) act(r);
        break;
      case 'cabin':
        if (Math.abs(r.beam - r.stack.at(-1).x) < 19) act(r);
        break;
      case 'books': {
        const i = r.cards.findIndex((k, index) => !r.found.includes(index));
        act(r, i);
        advance(r, 0.6);
        act(r, r.cards.lastIndexOf(r.cards[i]));
        break;
      }
      case 'tent':
        advance(r, 0.6);
        act(r, r.route[r.visited.length]);
        break;
    }
  }
}

test('all ten activities remain winnable from the first round through the capped difficulty and beyond', () => {
  for (const id of Object.keys(pastimes)) {
    let previous = Infinity;
    for (const n of [...Array.from({ length: 12 }, (_, i) => i + 1), 100001]) {
      const r = createRound(id, 73453 * n, n);
      assert.equal(r.round, n);
      assert.equal(r.tier, Math.min(n, 12));
      assert.ok(r.seconds <= previous && r.seconds > 0);
      previous = r.seconds;
      play(r);
      assert.ok(r.finished && r.score === r.goal && r.stars, id + ' round ' + n);
    }
  }
});

test('unattended games end and neither time nor inputs can change the result', () => {
  for (const id of Object.keys(pastimes)) {
    const r = createRound(id, 1211, 12);
    advance(r, r.seconds + 1);
    assert.ok(r.finished && !r.stars && r.reason, id);
    const snapshot = JSON.stringify(r);
    act(r);
    advance(r, 0.8);
    assert.equal(JSON.stringify(r), snapshot);
  }
});

test('move limits preserve the last legal turn, mistakes terminate runs and classic has no extra limits', () => {
  const books = createRound('books', 981, 12);
  const miss = books.cards.findIndex((k) => k !== books.cards[0]);
  while (books.moves < books.maxMoves - books.goal) {
    act(books, 0);
    act(books, miss);
    advance(books, 1);
  }
  play(books);
  assert.equal(books.moves, books.maxMoves);
  assert.ok(books.stars);
  const pipes = createRound('flowers', 45, 12);
  assert.ok(pipes.maxMoves > pipes.par);
  for (let i = 0; i < pipes.maxMoves; i++) act(pipes, 11);
  assert.ok(pipes.finished && !pipes.stars);
  for (const n of [0, 12]) {
    const r = createRound('tent', 763, n);
    for (let i = 0; i < 6; i++) {
      act(r, r.route[1]);
      act(r);
    }
    assert.equal(r.finished, !!n);
  }
});

test('a harder signal adds pulses and the palette changes only when a colour is finished', () => {
  const a = createRound('light', 321, 1),
    b = createRound('light', 321, 12);
  assert.ok(b.pattern.length > a.pattern.length && b.beat < a.beat);
  const r = createRound('art', 123, 12);
  const [first, second] = swatches[r.order[0]].slice(2);
  act(r, first);
  assert.deepEqual(r.palette, [0, 1, 2, 3]);
  act(r, second);
  assert.notEqual(r.palette[0], 0);
  assert.equal(r.score, 1);
});
