import assert from 'node:assert/strict';
import { sets, wearSet } from '../../src/features/wardrobe/outfits.js';

export async function wardrobeSets(p, { loadIsland, reloadGame, listen, studioSamples }) {
  const option = (selector, name) => p.locator(selector).getByRole('button', { name, exact: true });
  const worn = (selector) => p.textContent(selector + ' button[aria-pressed=true]');
  await loadIsland(p, true);
  await p.click('#loot');
  await p.click('#tailorLink');
  await p.click('#interact');
  await p.click('#enterShop');
  await p.click('#moreStyles');
  await option('#styles', '星月裙').click();
  await option('#slots', '套装').click();
  for (const { name } of sets) {
    await option('#styles', name).click();
    assert.equal(await worn('#styles'), name);
  }
  await option('#actors', '一二').click();
  await option('#styles', '小侦探').click();
  await option('#slots', '配饰').click();
  assert.equal(await worn('#styles'), '相机');
  await option('#styles', '运动耳机').click();
  await p.evaluate(listen);
  const pairCue = async (cue) => {
    const sizes = await Promise.all(['bubu', 'yier'].map((who) => studioSamples(who + '-' + cue)));
    assert.deepEqual(await p.evaluate(() => window.played.slice(-2).map((v) => v.samples.length)), sizes);
    assert.ok(await p.evaluate(() => window.played.at(-1).when > window.played.at(-2).end));
  };
  await p.click('#syncMotion');
  await p.click('#moreMotions');
  await option('#motions', '鼓掌').click();
  assert.equal(await p.getAttribute('#syncMotion', 'aria-pressed'), 'false');
  await option('#motions', '击掌').click();
  await pairCue('highFive');
  assert.equal(await p.getAttribute('#syncMotion', 'aria-pressed'), 'true');
  await option('#actors', '布布').click();
  assert.equal(await worn('#motions'), '击掌');
  await option('#motions', '牵手').click();
  await pairCue('holdHands');
  await option('#actors', '一二').click();
  assert.equal(await worn('#motions'), '牵手');
  await p.click('#wearLooks');
  await reloadGame(p);
  const expected = { bubu: wearSet(sets[5]), yier: wearSet(sets[3]) };
  expected.yier[2] = wearSet(sets[2])[2];
  assert.deepEqual(await p.evaluate(() => window.__game.state.looks), expected);
  assert.equal(await p.evaluate(() => window.__game.game.bear.rig.torso.visible), false);
  for (const portrait of ['#bubuPortrait', '#yierPortrait']) {
    assert.doesNotMatch(await p.innerHTML(portrait), /undefined|NaN/);
  }
}
