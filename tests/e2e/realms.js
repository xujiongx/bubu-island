import assert from 'node:assert/strict';

export async function realms(p, { loadIsland, reloadGame, connectPads }) {
  const press = (key) => p.keyboard.press(key);
  const go = async (id) => {
    await press('f');
    await p.click('#routes [data-id=' + id + ']');
    await p.waitForFunction((id) => window.__game.state.realm === id, id);
  };
  const hike = async (seconds, side = false) =>
    p.evaluate(
      ([seconds, side]) => {
        const { controls: c, state: s } = window.__game;
        c.keyboard.add(side ? 'KeyD' : 'KeyW');
        c.frame(seconds, 0);
        c.stop();
        return [s.climbing, s.canClimb, Math.round(s.y)];
      },
      [seconds, side],
    );
  await loadIsland(p, false);
  await press('j');
  assert.equal(await p.isVisible('#portalLink'), false);
  await press('Escape');
  assert.equal(
    await p.evaluate(() => {
      const { state, controls } = window.__game;
      controls.travel('mountain');
      return state.realm;
    }),
    null,
  );
  await loadIsland(p, true);
  await press('j');
  await p.click('#portalLink');
  await go('town');
  await press('m');
  assert.equal(await p.textContent('#mapName'), '风铃镇地图');
  await p.locator('.pin').filter({ hasText: '花市' }).click();
  await p.click('#walk');
  assert.equal(await p.evaluate(() => window.__game.state.target), 'market');
  await p.evaluate(() => {
    const { game, controls } = window.__game;
    game.bear.root.position.set(-12.5, 0, -2.35);
    controls.frame(0.05, 0);
  });
  await press('f');
  await p.waitForSelector('#satchel[open] [data-page=store][aria-pressed=true]');
  assert.equal(await p.evaluate(() => window.__game.state.bells), 0);
  await press('Escape');
  for (const [x, z] of [
    [-6, 2.6],
    [0, -8],
    [12, 6],
  ]) {
    await p.evaluate(
      ([x, z]) => {
        const { game, controls } = window.__game;
        game.bear.root.position.set(x, 0, z);
        controls.frame(0.05, 0);
      },
      [x, z],
    );
    await press('f');
    if (x === -6) {
      await p.waitForSelector('#localChat .replayLine');
      await p.click('#localNext');
    }
  }
  assert.equal(await p.evaluate(() => window.__game.state.bells), 7);
  await reloadGame(p);
  assert.deepEqual(await p.evaluate(() => [window.__game.state.bells, window.__game.state.realm]), [
    7,
    'town',
  ]);
  await go('mountain');
  assert.deepEqual(await hike(3), [false, true, 0]);
  for (const [seconds, height] of [
    [6, 8],
    [6, 17],
    [2.65, 22],
  ]) {
    await press('Space');
    assert.equal(await p.evaluate(() => window.__game.state.climbing), true);
    assert.deepEqual(await hike(seconds), [false, height !== 22, height]);
  }
  await press('f');
  await p.waitForSelector('#skiRoom[data-phase=ready]');
  assert.equal(await p.getAttribute('#skiSolo', 'aria-pressed'), 'true');
  await p.click('#skiStart');
  await p.evaluate(() => {
    window.__game.ski.race.countdown = 0;
  });
  await p.waitForSelector('#skiRoom[data-phase=play]');
  await press('p');
  await p.waitForSelector('#skiRoom[data-phase=paused]');
  await press('p');
  await p.evaluate(() => {
    const r = window.__game.ski.race;
    r.time = 45;
    r.riders[0].distance = 719.9;
  });
  await p.waitForSelector('#skiRoom[data-phase=done]');
  await p.click('#skiBack');
  await reloadGame(p);
  assert.ok(
    await p.evaluate(() => {
      const { state: s } = window.__game;
      return s.skiBest >= 45000 && s.summited && s.realm === 'mountain';
    }),
  );
  const button = await connectPads(p);
  await button(9);
  await p.waitForFunction(() => window.__game.state.p2);
  await hike(0.41);
  await hike(1.92, true);
  await hike(0.6);
  await press('f');
  await p.waitForSelector('#skiRoom[data-paired=true]');
  await p.click('#skiStart');
  await p.evaluate(() => {
    window.__game.ski.race.countdown = 0;
    window.pads[0].axes[0] = 1;
  });
  await p.keyboard.down('a');
  await p.waitForFunction(() => {
    const [a, b] = window.__game.ski.race.riders;
    return a.x < -0.4 && b.x > 0.4;
  });
  await p.keyboard.up('a');
  await button(9);
  await p.waitForSelector('#skiRoom[data-phase=paused]');
  await button(1);
  await p.waitForSelector('#skiRoom', { state: 'hidden' });
  // The second player approaches from behind the guide while P1 stays at the gate.
  await p.evaluate(() => {
    window.pads[0].axes[0] = 0;
    const { controls, game } = window.__game;
    controls.travel('mountain');
    game.bear.root.parent.getObjectByName('一二宝').position.set(-3, 0, 0);
  });
  await p.waitForFunction(() => window.__game.state.other.z < 0.5);
  await button(2);
  await p.waitForSelector('#localChat[open]');
  assert.ok(await p.evaluate(() => window.__game.game.camera.position.z < 0));
  assert.ok(await p.evaluate(() => window.__game.state.guide.has('guide')));
  await button(1);
  await press('j');
  await p.click('#missionGo');
  assert.deepEqual(
    await p.evaluate(() => {
      const { state: s, game } = window.__game;
      return [s.realm, s.onIsland, game.bear.root.parent === game.scene, s.p2];
    }),
    [null, true, true, true],
  );
  await press('Escape');
  await p.click('#home');
  await reloadGame(p);
  assert.deepEqual(
    await p.evaluate(() => {
      const { state: s } = window.__game;
      return [s.realm, s.onIsland, s.rescued, s.summited, s.bells];
    }),
    [null, false, true, true, 7],
  );
}
