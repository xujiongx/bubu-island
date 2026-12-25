import assert from 'node:assert/strict';
import { houses } from '../../src/features/houses/doors.js';

export async function trading(p, { position, reloadGame, connectPads, listen }) {
  const key = (k) => p.keyboard.press(k);
  const bag = () => p.evaluate(() => window.__game.state.bag);
  const tap = (s) => p.tap('#satchel ' + s);
  const action = (a) => tap('[data-action=' + a + ']');
  const mode = (id) => tap('[data-mode=' + id + ']');
  const select = (id) => tap('[data-item=' + id + ']');
  const sell = async (id) => {
    await select(id);
    await action('sell');
    await action('confirm');
  };
  // Simulate an older save just before departure, with no bag yet.
  await p.evaluate(() =>
    localStorage.setItem(
      'bubu-windbell-v1',
      JSON.stringify({ got: Array.from({ length: 24 }, (_, i) => i) }),
    ),
  );
  await reloadGame(p);
  await p.tap('#bagButton');
  await tap('[data-page=store]');
  await mode('exchange');
  await tap('[data-qty=max]');
  await action('exchange');
  await key('Escape');
  assert.equal((await bag()).coins, 0);
  await action('exchange');
  await action('confirm');
  assert.equal(await p.textContent('#bagCoins'), '192');
  assert.equal(await p.textContent('#bagHoney'), '0');
  await mode('buy');
  await select('bait');
  await action('buy');
  await action('confirm');
  await key('k');
  await select('bait');
  await action('use');
  await key('Escape');
  assert.equal(await p.textContent('#count'), '0');
  await key('j');
  assert.equal(await p.textContent('#progress'), '24 / 24');
  await p.tap('#tasksLink');
  assert.equal(await p.locator('#satchel [data-task]').count(), 14);
  await key('Escape');
  // An animal with a locked tool cannot block harvesting nearby flowers.
  await p.evaluate(listen);
  const press = await connectPads(p);
  await position(p, -3, 33.3);
  await p.waitForFunction(() => window.__game.field.harvest.target(window.__game.state)?.id === 'wildflower');
  await press(2);
  assert.equal((await bag()).items.wildflower, 1);
  assert.equal(
    await p.evaluate(() => window.played.length),
    1,
    'the first wildflower triggers a single exclamation',
  );
  // Sprint directly into the trunk in world coordinates, keeping the real physics and drop simulation.
  await position(p, -5.7, 28.8);
  await p.evaluate(() => {
    const { state: s, controls: c } = window.__game;
    c.axis.x = -Math.cos(s.yaw);
    c.axis.y = -Math.sin(s.yaw);
  });
  await p.waitForFunction(
    () => window.__game.game.scene.getObjectsByProperty('name', '落地苹果').length === 3,
  );
  await p.evaluate(() => window.__game.controls.stop());
  await p.waitForFunction(() => document.querySelector('#gather span').textContent === '捡起苹果');
  assert.equal((await bag()).items.apple, undefined);
  for (let i = 0; i < 3; i++) {
    await p.waitForFunction(() => window.__game.field.harvest.target(window.__game.state)?.drop);
    if (!i) await p.tap('#gather');
    else await key('x');
  }
  assert.equal((await bag()).fallen, 3);
  await key('u');
  await mode('sell');
  await select('apple');
  await tap('[data-qty=max]');
  await action('sell');
  await action('confirm');
  assert.equal((await bag()).items.apple, undefined);
  assert.equal((await bag()).coins, 204);
  await key('t');
  await tap('[data-task=meadow]');
  await action('claim');
  assert.deepEqual((await bag()).tools, ['net']);
  await key('Escape');
  // Approach a real flying insect at its current position, without creating synthetic inventory.
  await p.evaluate(() => {
    const { state: s, game, controls } = window.__game;
    controls.travel(0);
    let butterfly;
    game.scene.traverse((o) => {
      if (!butterfly && o.userData.species === 'butterfly') butterfly = o;
    });
    Object.assign(s, { x: butterfly.position.x, z: butterfly.position.z });
    controls.frame(0.04, 0);
  });
  await p.waitForFunction(() => window.__game.field.capture.target(window.__game.state)?.id === 'butterfly');
  await key('x');
  assert.equal((await bag()).items.butterfly, 1);
  assert.equal((await bag()).lure, 2);
  await key('u');
  await mode('sell');
  await sell('butterfly');
  await key('t');
  await tap('[data-task=wings]');
  await action('claim');
  await key('Escape');
  await press(14);
  await p.waitForSelector('#satchel[open] [data-page=bag][aria-pressed=true]');
  assert.equal(await p.locator('[data-action="equip"]').count(), 0);
  // Switch from touch to the controller while the detail pane rebuilds its buttons.
  await tap('[data-page=store]');
  await select('bait');
  for (const [button, action] of [
    [0, 'buy'],
    [0, 'cancel'],
    [1, 'buy'],
  ]) {
    await press(button);
    assert.equal(await p.getAttribute('#satchel button:focus[data-pad-focus]', 'data-action'), action);
  }
  await press(1);
  const saved = await bag();
  assert.equal(saved.items.wildflower, 1);
  assert.equal(saved.coins, 246);
  await reloadGame(p);
  const restored = await bag();
  assert.equal(restored.exchanged, 24);
  assert.equal(restored.coins, saved.coins);
  assert.deepEqual(restored.tools, ['net', 'snare']);
  assert.deepEqual(restored.items, saved.items);
  assert.deepEqual(restored.found, saved.found);
  assert.equal(await p.textContent('#objective'), '前往码头');
  const room = houses.find((h) => h.id === 'fishing');
  await position(p, room.x, room.z);
  await key('f');
  await key('g');
  await key('Space');
  assert.equal((await bag()).items.fish, undefined);
  // Set up the last pull, then send the real input and check no duplicate on the next frame or pause.
  await p.evaluate(() =>
    Object.assign(window.__game.activity.round, { stage: 'reel', line: 5, tension: 0.4 }),
  );
  await key('Space');
  await key('p');
  assert.equal((await bag()).items.fish, 1);
  await p.tap('#pastimeBack');
  await reloadGame(p);
  assert.equal((await bag()).items.fish, 1);
}

export async function foraging(p, { position, reloadGame }) {
  const key = () => p.keyboard.press('x');
  const bag = () => p.evaluate(() => window.__game.state.bag);
  const fruit = () =>
    p.evaluate(() => window.__game.game.scene.getObjectsByProperty('name', '落地苹果').length);
  const cap = () =>
    p.evaluate(() => {
      const m = window.__game.game.scene.getObjectsByProperty('name', '可采蘑菇')[9];
      return { key: m.userData.forageKey, visible: m.visible, x: m.position.x, z: m.position.z };
    });
  await position(p, -6.2, 28.8);
  await p.waitForFunction(() => document.querySelector('#gather span').textContent.includes('剩3个'));
  await p.keyboard.down('x');
  await p.keyboard.down('x');
  await p.keyboard.up('x');
  assert.equal((await bag()).items.apple, 1);
  assert.equal(await fruit(), 0);
  await reloadGame(p);
  await position(p, -6.2, 28.8);
  await p.waitForFunction(() => document.querySelector('#gather span').textContent.includes('剩2个'));
  await p.click('#gather');
  assert.equal((await bag()).items.apple, 2);
  await p.evaluate(() => {
    const { state: s, controls: c } = window.__game;
    c.axis.x = -Math.cos(s.yaw);
    c.axis.y = -Math.sin(s.yaw);
  });
  await p.waitForFunction(() => window.__game.game.scene.getObjectByName('落地苹果'));
  await p.evaluate(() => window.__game.controls.stop());
  assert.equal(await fruit(), 1);
  await p.waitForFunction(() => window.__game.field.harvest.target(window.__game.state)?.drop);
  await key();
  assert.equal((await bag()).items.apple, 3);
  assert.equal((await bag()).fallen, 1);
  const before = await cap();
  await position(p, before.x, before.z);
  await p.waitForFunction(() => document.querySelector('#gather span').textContent === '采蘑菇');
  await key();
  assert.equal((await cap()).visible, false);
  assert.equal((await bag()).items.mushroom, 1);
  await reloadGame(p);
  assert.equal((await cap()).visible, false);
  await p.evaluate((key) => {
    window.__game.state.bag.cooldowns[key] = Date.now() - 1;
  }, before.key);
  await p.waitForFunction(() => window.__game.game.scene.getObjectsByProperty('name', '可采蘑菇')[9].visible);
  const after = await cap();
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) > 2);
}
