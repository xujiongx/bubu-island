import assert from 'node:assert/strict';
import { houses } from '../../src/features/houses/doors.js';
import { pastimes } from '../../src/features/pastimes/catalog.js';
import { cell, width, height } from '../../src/features/pastimes/illustration.js';

// Inspect the shuffled deck, then match every pair through the touch controls.
async function matchBooks(p) {
  const cards = await p.evaluate(() => window.__game.activity.round.cards);
  const box = await p.locator('#pastimeBoard').boundingBox();
  assert.equal(cards.length, 12);
  for (const face of new Set(cards)) {
    for (const index of [cards.indexOf(face), cards.lastIndexOf(face)]) {
      const [x, y] = cell('books', index);
      await p.touchscreen.tap(box.x + (x * box.width) / width, box.y + (y * box.height) / height);
    }
  }
  assert.equal(await p.getAttribute('#pastime', 'data-phase'), 'won');
  assert.match(await p.textContent('#pastimeTip'), /★★★/);
}

export async function venues(p, { position, getState, reloadGame }) {
  const press = (key) => p.keyboard.press(key);
  const phase = () => p.getAttribute('#pastime', 'data-phase');
  const before = Number(await p.textContent('#count'));
  for (const { id, x, z, name } of houses) {
    await position(p, x, z);
    await press('f');
    assert.equal(await p.textContent('#roomPlay span'), pastimes[id].title);
    const touch = id === 'books' || id === 'mill';
    if (touch) await p.tap('#roomPlay');
    else await press('g');
    assert.equal(await phase(), 'ready', id);
    assert.equal(await p.textContent('#pastimeHouse'), name);
    assert.equal(await p.textContent('#pastimeName'), pastimes[id].title);
    if (touch) await p.tap('#pastimeStart');
    else await press('Space');
    assert.equal(await phase(), 'play', id);
    if (touch) await p.tap('#pastimePause');
    else await press('Escape');
    assert.equal(await phase(), 'paused', id);
    if (id === 'books') {
      await p.tap('#pastimeStart');
      await matchBooks(p);
      assert.match(await p.textContent('#pastimeKeys'), /蜂蜜 \+1/);
      assert.equal(Number(await p.textContent('#count')), before + 1);
      await p.tap('#pastimeRetry');
      await matchBooks(p);
      assert.doesNotMatch(await p.textContent('#pastimeKeys'), /蜂蜜 \+1/);
      assert.equal(Number(await p.textContent('#count')), before + 1);
      assert.deepEqual((await getState(p)).roomBest, { books: 3 });
      await p.tap('#pastimeStart');
      await p.waitForFunction(() => document.querySelector('#roomPlay small').textContent === '★★★');
    } else if (touch) await p.tap('#pastimeBack');
    else await press('Escape');
    assert.equal(await p.isVisible('#pastime'), false);
    assert.equal((await getState(p)).room?.id, id);
    await press('f');
    assert.equal(await p.isVisible('#roomPlay'), false);
  }
  await reloadGame(p);
  assert.deepEqual((await getState(p)).roomBest, { books: 3 });
  assert.equal(Number(await p.textContent('#count')), before + 1);
}
