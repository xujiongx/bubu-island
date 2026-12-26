import assert from 'node:assert/strict';

export async function adventure(p, { reloadGame }) {
  const key = (k) => p.keyboard.press(k);
  await p.tap('#miniIn');
  await key('m');
  await p.tap('#worldMap');
  await p.tap('#zoomIn');
  assert.equal(await p.textContent('#zoomHome'), '2×');
  await p.tap('#addPin');
  const box = await p.locator('#mapbox').boundingBox();
  const x = box.x + box.width * 0.3,
    y = box.y + box.height * 0.7;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 36, y - 30, { steps: 3 });
  await p.mouse.up();
  assert.equal(await p.evaluate(() => window.__game.state.markers.length), 0);
  await p.touchscreen.tap(x, y);
  await p.fill('#pinName', '');
  await p.keyboard.type('mist');
  await p.tap('#pinColors button:nth-child(3)');
  await p.tap('#walk');
  await p.waitForSelector('#pointer');
  assert.match(await p.textContent('#pointer'), /mist/);
  await reloadGame(p);
  const pin = await p.evaluate(() => {
    const { markers, miniZoom } = window.__game.state;
    return [markers[0].name, markers[0].color, miniZoom];
  });
  assert.deepEqual(pin, ['mist', '#00856b', 1.5]);
  await key('m');
  await p.tap('#worldMap');
  await p.selectOption('#savedPins', 'mark:1');
  await p.tap('#erasePin');
  assert.equal(await p.evaluate(() => window.__game.state.markers.length), 0);
  await p.selectOption('#savedPins', 'npc:cedars');
  await p.tap('#travel');
  await key('f');
  await p.tap('[data-errand=accept][value=moss]');
  await p.tap('[data-errand=guide][value=moss]');
  assert.equal(await p.textContent('#zoomHome'), '32×');
  await key('Escape');
  // Stand north of the cedar trunk so the arrow has a clear line of sight.
  await p.evaluate(() => {
    const { controls, state } = window.__game;
    state.weather = 'rain';
    state.season = 'spring';
    controls.travel('resume', false, { x: -1869, z: -487, angle: 0 });
    controls.frame(0.04, 0);
  });
  await key('l');
  await key('z');
  await p.waitForFunction(() => window.__game.combat.model.monsters.some((m) => m.freeze > 0));
  await p.waitForFunction(() => !window.__game.combat.model.players[0].swapDelay);
  await key('l');
  // Bring the frozen enemy into sword range. Loot and the combo must both be readable.
  const result = await p.evaluate(() => {
    const { controls, combat, state } = window.__game;
    const frozen = combat.model.monsters.find((m) => m.freeze > 0);
    Object.assign(state, { x: frozen.x, z: frozen.z + 1, y: frozen.y });
    controls.frame(combat.model.players[0].cooldown + 0.01, 0);
    combat.attack();
    controls.frame(0.02, 0);
    return [
      document.querySelector('.battleStatus strong').textContent,
      document.querySelector('#toast').textContent,
    ];
  });
  assert.equal(result[0], '融冰迸裂 · −67');
  assert.match(result[1], /苔绒/);
  const loot = await p.evaluate(() => {
    const { controls, combat, state } = window.__game;
    for (const m of combat.model.monsters) {
      Object.assign(state, { x: m.x, z: m.z + 1, y: m.y });
      controls.frame(0.01, 0);
      for (let j = 0; j < 5 && m.hp; j++) {
        combat.attack();
        controls.frame(0.55, 0);
      }
    }
    return [state.bag.items.moss, combat.model.cleared > 0];
  });
  assert.deepEqual(loot, [3, true]);
  await p.evaluate(() => window.__game.controls.travel('cedars'));
  await key('f');
  await p.tap('[data-errand=deliver][value=moss]');
  await key('Escape');
  await p.evaluate(() => window.__game.controls.travel('resume', false, { x: -3, z: 33.3, angle: 0 }));
  await p.waitForFunction(() => window.__game.field.harvest.target(window.__game.state)?.growth?.count === 2);
  await key('x');
  await reloadGame(p);
  assert.deepEqual(
    await p.evaluate(() => {
      const { bag, errands, markers } = window.__game.state;
      return [errands.done, bag.coins, bag.items.moss, bag.items.wildflower, markers.length];
    }),
    [['moss'], 54, 2, 2, 0],
  );
}

export async function drive(p, { loadIsland, reloadGame }) {
  await loadIsland(p, true);
  await p.evaluate(() => window.__game.controls.travel('wind'));
  await p.keyboard.press('v');
  await p.keyboard.press('h');
  assert.equal(await p.evaluate(() => window.__game.controls.ride.car.driver), 2);
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.state.odometer > 1);
  await p.keyboard.up('w');
  await p.keyboard.down('Space');
  await p.waitForFunction(() => Math.abs(window.__game.controls.ride.car.speed) < 0.1);
  await p.keyboard.up('Space');
  assert.equal(
    await p.evaluate(() => {
      const { controls, state } = window.__game;
      controls.setP2(true);
      const seated = controls.partner.x === state.x && controls.partner.z === state.z;
      controls.setP2(false);
      return seated;
    }),
    true,
  );
  await p.keyboard.press('v');
  assert.equal(await p.evaluate(() => window.__game.state.driving), false);
  await p.keyboard.press('v');
  assert.equal(await p.evaluate(() => window.__game.state.driving), true);
  await p.evaluate(() => window.__game.controls.travel('cedars'));
  assert.equal(await p.evaluate(() => window.__game.state.driving), false);
  await reloadGame(p);
  assert.ok(await p.evaluate(() => window.__game.state.odometer > 1));
}
