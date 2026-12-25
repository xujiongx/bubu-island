// Run an instrumented build in a fresh offline browser context, separate from player saves.
const { chromium } = require('playwright-core');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
process.chdir(__dirname);
// Flood-fill a half-metre grid from the meadow. Include swimming and bridge railings.
async function verifyReachability() {
  const [T, land, { decor }, { flora }, { createMineExterior }] = await Promise.all([
    import('three'),
    import('./src/land.js'),
    import('./src/decor.js'),
    import('./src/flora.js'),
    import('./src/mineArt.js'),
  ]);
  const blocks = [],
    shadows = [],
    scene = new T.Scene();
  decor(scene, blocks, shadows);
  flora(scene, blocks, shadows);
  createMineExterior(scene, blocks, shadows);
  const n = 433,
    edge = 216,
    mask = new Uint8Array(n * n);
  const index = (x, z) => Math.round(x * 2) + edge + (Math.round(z * 2) + edge) * n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i - edge) / 2,
        z = (j - edge) / 2;
      if (
        Math.hypot(x, z) > 105 ||
        land.bridges.some(
          (b) => Math.abs(Math.abs(x - b.x) - (b.w - 0.14)) < 0.435 && Math.abs(z - b.z) < b.half,
        )
      )
        mask[j * n + i] = 1;
    }
  for (const [x, z, r] of blocks) {
    const margin = Math.ceil((r + 0.36) * 2);
    for (let i = -margin; i <= margin; i++)
      for (let j = -margin; j <= margin; j++) {
        const u = (Math.round(2 * x) + i) / 2,
          v = (Math.round(2 * z) + j) / 2;
        if (Math.hypot(u - x, v - z) < r + 0.36) mask[index(u, v)] = 1;
      }
  }
  const queue = [index(0, 32)];
  mask[queue[0]] = 2;
  for (let i = 0; i < queue.length; i++)
    for (let dir of [-n, n, -1, 1]) {
      const next = queue[i] + dir;
      if (mask[next] === 0) {
        mask[next] = 2;
        queue.push(next);
      }
    }
  for (let p of [...land.places, land.harbor, land.mine]) assert.equal(mask[index(p.x, p.z)], 2, p.name);
  for (let [x, z] of land.honeySpots) assert.equal(mask[index(x, z)], 2, 'Honey at ' + x + ', ' + z);
  console.log('All destinations and honey jars reachable from the meadow');
}
async function start() {
  execFileSync(process.execPath, ['mining-test.cjs'], { stdio: 'inherit' });
  await verifyReachability();
  execFileSync(process.execPath, ['build.cjs', '--test']);
  const url = pathToFileURL(__dirname + '/.test.html').href;
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader'],
    headless: true,
  });
  try {
    const errors = [];
    async function page(opts) {
      const p = await browser.newPage({ offline: true, ...opts });
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('request', (r) => {
        if (r.url().startsWith('http')) errors.push(r.url());
      });
      p.setDefaultTimeout(35000);
      await p.goto(url);
      await p.waitForSelector('#splash', { state: 'detached' });
      return p;
    }
    const p = await page({ viewport: { width: 1220, height: 760 } });
    const get = () =>
      p.evaluate(() => {
        const { state: s, game: g } = window.__game;
        return {
          ...s,
          got: [...s.got],
          seen: [...s.seen],
          camera: g.camera.position.toArray(),
          height: g.bear.root.position.y,
        };
      });
    let initial = await get();
    assert.equal(initial.z, 32);
    assert.equal(initial.got.length, 0);
    await p.keyboard.press('Space');
    await p.waitForFunction((y) => window.__game.state.y > y + 0.65, initial.y);
    await p.waitForFunction((y) => window.__game.state.y <= y + 0.02, initial.y);
    await p.mouse.move(500, 370);
    await p.mouse.down();
    await p.mouse.move(675, 393, { steps: 5 });
    await p.mouse.up();
    await p.waitForFunction(() => Math.abs(window.__game.state.yaw) > 0.5);
    await p.mouse.wheel(0, -320);
    await p.waitForTimeout(370);
    assert.ok((await get()).camera[2] < initial.camera[2] - 2);
    await p.keyboard.press('Escape');
    await p.click('#home');
    await p.keyboard.press('m');
    await p.locator('.pin').nth(1).click();
    assert.ok(await p.isDisabled('#travel'));
    await p.click('#walk');
    await p.waitForSelector('#pointer');
    assert.equal((await get()).target, 1);
    await p.keyboard.down('Shift');
    await p.keyboard.down('w');
    await p.waitForFunction(() => window.__game.state.z < 9);
    const mid = await get();
    assert.ok(mid.height > 0 && !mid.swim && mid.got.includes(0));
    await p.waitForFunction(() => window.__game.state.seen.has(1));
    await p.keyboard.up('w');
    await p.keyboard.up('Shift');
    await p.keyboard.press('m');
    const inMap = await get();
    await p.waitForTimeout(220);
    assert.equal((await get()).z, inMap.z);
    await p.locator('.pin').nth(0).click();
    await p.click('#travel');
    assert.equal((await get()).z, 32);
    await p.click('#config');
    await p.click('#night');
    await p.click('#quality');
    await p.click('#tipsOpt');
    await p.click('#resume');
    assert.ok((await get()).night);
    assert.equal(await p.isVisible('#tips'), false);
    await p.waitForTimeout(300);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#shot')]);
    assert.equal(await d.failure(), null);
    assert.ok(fs.statSync(await d.path()).size > 40000);
    await p.reload();
    await p.waitForSelector('#splash', { state: 'detached' });
    const recovered = await get();
    assert.ok(
      recovered.seen.includes(1) && recovered.got.includes(0) && recovered.night && recovered.quality,
    );
    console.log(
      'Offline movement, bridge, jump, camera, map, discovery, travel, settings, download and save passed',
    );
    await p.evaluate(() => window.__game.controls.travel(7));
    await p.keyboard.down('w');
    await p.waitForFunction(() => window.__game.state.swim);
    await p.keyboard.up('w');
    assert.ok((await get()).y < -0.4);
    await p.keyboard.down('s');
    await p.waitForFunction(() => !window.__game.state.swim && window.__game.state.y > 0.15);
    await p.keyboard.up('s');
    const gate = await p.evaluate(() => {
      const { game, state, controls } = window.__game;
      const render = game.render;
      game.render = () => {};
      controls.travel(0);
      state.x = 74.65;
      state.z = -48;
      controls.frame(0.03, 0);
      const action = controls.interact();
      controls.travel('landing');
      const locked = !state.sailing && !state.onIsland && state.x < 77;
      controls.travel(0);
      state.x = 96;
      state.z = -48;
      controls.keyboard.add('KeyD');
      for (let i = 0; i < 160; i++) controls.frame(0.1, 0);
      const confined = !state.onIsland && !state.sailing && state.x < 110;
      controls.travel(0);
      game.render = render;
      return [action, locked, confined];
    });
    assert.deepEqual(gate, ['locked', true, true]);
    const stats = await p.evaluate(() => {
      const { game, state, controls } = window.__game;
      const output = [];
      for (let i = 0; i < 8; i++) {
        controls.travel(i);
        controls.frame(0.02, 0);
        output.push([state.x, state.y, state.z, ...game.camera.position.toArray()]);
      }
      const render = game.render;
      game.render = () => {};
      for (let j of game.jars) {
        state.x = j.x;
        state.z = j.z;
        controls.frame(0.02, 1);
      }
      game.render = render;
      return {
        locations: state.seen.size,
        collected: state.got.size,
        hidden: game.jars.every((j) => !j.m.visible),
        finite: output.flat().every(Number.isFinite),
      };
    });
    assert.deepEqual(stats, { locations: 8, collected: 24, hidden: true, finite: true });
    console.log('Swimming, eight landing points and 24 individual pickup checks passed');
    // A complete save made by the earlier release has no story flags.
    await p.evaluate(() => {
      const key = 'bubu-windbell-v1';
      const { got, seen, night, quality, tipsOpt } = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ got, seen, night, quality, tipsOpt }));
    });
    async function reloadGame() {
      await p.reload();
      await p.waitForSelector('#splash', { state: 'detached' });
    }
    async function sail(home) {
      await p.waitForFunction(() => window.__game.state.sailing);
      await p.keyboard.press('m');
      assert.equal(await p.isVisible('#atlas'), false);
      await p.evaluate(() => {
        const { controls, state } = window.__game;
        controls.travel(0);
        if (!state.sailing) throw Error('Travel interrupted the voyage');
        controls.frame(5.21, +state.night);
      });
      await p.waitForFunction((home) => {
        const s = window.__game.state;
        return !s.sailing && s.onIsland !== home;
      }, home);
    }
    await reloadGame();
    const full = await get();
    assert.ok(full.got.length === 24 && full.tracking && !full.rescued && !full.onIsland);
    await p.keyboard.press('j');
    await p.click('#missionGo');
    await p.waitForSelector('#interact');
    await p.keyboard.press('f');
    await sail(false);
    await p.keyboard.press('m');
    assert.equal(await p.locator('.pin').count(), 2);
    assert.equal(await p.textContent('#selected'), '一二宝');
    assert.ok(await p.isDisabled('#travel'));
    await p.keyboard.press('Escape');
    await reloadGame();
    const islandSave = await get();
    assert.ok(islandSave.onIsland && !islandSave.rescued && islandSave.x > 110);
    await p.keyboard.down('w');
    await p.waitForFunction(() => window.__game.state.x > 126);
    await p.keyboard.up('w');
    await p.click('#interact');
    await p.waitForFunction(() => window.__game.state.rescued);
    await p.click('#loot');
    assert.equal(await p.locator('#steps .done').count(), 3);
    await p.click('#missionGo');
    await p.click('#interact');
    await sail(true);
    await reloadGame();
    const completed = await get();
    assert.ok(completed.rescued && !completed.onIsland && completed.got.length === 24);
    const follow = await p.evaluate(() => {
      const { game, state, controls } = window.__game,
        pet = game.scene.getObjectByName('一二宝');
      controls.keyboard.add('KeyW');
      controls.frame(1, 0);
      controls.stop();
      controls.frame(0.4, 0);
      return Math.hypot(pet.position.x - state.x, pet.position.z - state.z);
    });
    assert.ok(follow > 1 && follow < 2.6);
    console.log('Legacy full save, voyage, island navigation, rescue, return and companion passed');

    // Start from a pre-mining save, where a full five-floor payout unlocks the voyage.
    await p.evaluate(() => {
      const got = Array.from({ length: 9 }, (_, i) => i);
      localStorage.setItem('bubu-windbell-v1', JSON.stringify({ got, seen: [0] }));
    });
    await reloadGame();
    await p.keyboard.press('j');
    await p.click('#mineLink');
    await p.waitForSelector('#interact');
    await p.keyboard.press('f');
    await p.waitForSelector('#mineChat');
    assert.match(await p.textContent('#minerTitle'), /岩叔/);
    await p.click('#askRules');
    assert.equal(await p.locator('#mineGuide canvas').count(), 4);
    await p.click('#askPay');
    assert.equal(await p.locator('#mineGuide span').count(), 5);
    await p.click('#enterMine');
    await p.waitForFunction(() => window.__game.mineGame.dig.t > 0.1);
    assert.ok(
      await p.evaluate(() => {
        const d = window.__game.mineGame.dig;
        return !d.started && d.seconds === d.level.seconds;
      }),
    );
    for (const [index, total] of [1, 3, 6, 10, 15].entries()) {
      if (index === 1) {
        await p.keyboard.press('Space');
        await p.keyboard.press('Escape');
        await p.waitForSelector('#mineOverlay');
        assert.ok(await p.evaluate(() => window.__game.mineGame.dig.started));
        await p.keyboard.press('Escape');
        await p.waitForSelector('#mineOverlay', { state: 'hidden' });
        await p.evaluate(() => {
          window.__game.mineGame.dig.seconds = 0.01;
        });
        await p.waitForSelector('#mineOverlay');
        assert.equal(await p.textContent('#digNext'), '重试本层');
        assert.equal((await get()).mineHoney, 1);
        await p.click('#digNext');
      }
      // Advance the game clock between casts. Let normal hook catches and scoring clear each floor.
      const outcome = await p.evaluate(() => {
        const { mineGame } = window.__game,
          d = mineGame.dig;
        const drop = document.getElementById('dropClaw');
        let now = performance.now();
        for (let i = 0; i < 1600 && !d.result; i++) {
          const aligned = (o) => o.type !== 'stone' && Math.abs(Math.atan2(o.x, o.y) - d.angle) < 0.04;
          if ((d.phase === 'swing' && d.items.some(aligned)) || d.load?.type === 'stone') drop.click();
          now += d.phase === 'swing' ? 1000 / 30 : 100;
          mineGame.frame(now);
        }
        return [d.index, d.result];
      });
      assert.deepEqual(outcome, [index, 'won']);
      await p.waitForSelector('#mineOverlay');
      assert.match(await p.textContent('#digWinnings'), new RegExp('\\+' + (index + 1) + ' 罐'));
      const progress = await get();
      assert.equal(progress.mineHoney, total);
      assert.equal(progress.mineBest, index + 1);
      assert.equal(progress.got.length, 9);
      assert.equal(progress.tracking, total === 15);
      if (index < 4) await p.click('#digNext');
    }
    await p.click('#leaveMine');
    assert.equal((await get()).mineHoney, 15);
    await reloadGame();
    const savedMine = await get();
    assert.equal(savedMine.mineHoney, 15);
    assert.equal(savedMine.mineBest, 5);
    assert.equal(savedMine.got.length, 9);
    assert.equal(await p.evaluate(() => window.__game.game.jars.filter((j) => j.m.visible).length), 15);
    await p.click('#loot');
    assert.equal(await p.textContent('#progress'), '24 / 24');
    await p.click('#missionGo');
    await p.click('#interact');
    await sail(false);
    console.log('Mine dialogue, pause, retry, five payouts, old saves and mixed-source voyage passed');
    await p.close();
    const m = await page({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    async function verifyLayout() {
      const overflow = await m.evaluate(() => {
        const els = [...document.querySelectorAll('.pin b')].map((e) => e.getBoundingClientRect());
        const dialog = document.getElementById('atlas').getBoundingClientRect();
        return [
          dialog.top < 0 || dialog.bottom > innerHeight || dialog.left < 0 || dialog.right > innerWidth,
          els.some((a, i) =>
            els.some(
              (b, j) =>
                i !== j && a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top,
            ),
          ),
        ];
      });
      assert.deepEqual(overflow, [false, false]);
    }
    await m.tap('#loot');
    await m.tap('#missionGo');
    await m.waitForSelector('#pointer');
    assert.ok(await m.evaluate(() => window.__game.state.tracking));
    await m.tap('#minimap');
    await verifyLayout();
    await m.tap('#atlas .close');
    const j = await m.locator('#joystick').boundingBox();
    const touch = await m.context().newCDPSession(m);
    const drag = (type, pts) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    await drag('touchStart', [{ x: j.x + j.width / 2, y: j.y + 7 }]);
    await m.waitForFunction(() => window.__game.state.z < 30.5);
    await drag('touchEnd', []);
    await m.tap('#jump');
    await m.waitForFunction(() => window.__game.state.y > 3.9);
    await m.setViewportSize({ width: 844, height: 390 });
    await m.tap('#minimap');
    await verifyLayout();
    await m.locator('.pin').filter({ hasText: '蜜晶矿场' }).tap();
    await m.tap('#travel');
    await m.tap('#interact');
    await m.tap('#enterMine');
    await m.tap('#dropClaw');
    await m.waitForFunction(() => window.__game.mineGame.dig.started);
    await m.setViewportSize({ width: 390, height: 844 });
    await m.tap('#pauseDig');
    await m.tap('#leaveMine');
    assert.equal(await m.isVisible('#mineRoom'), false);
    console.log('Touch movement, jump, portrait and landscape layouts passed');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    fs.rmSync('.test.html', { force: true });
  }
}
start().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
