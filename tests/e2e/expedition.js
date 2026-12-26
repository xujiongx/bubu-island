import assert from 'node:assert/strict';
import { worldSites } from '../../src/world/frontier.js';

export async function expedition(p, { reloadGame, loadIsland }) {
  const pin = (name) => p.locator('#pins .pin').filter({ hasText: name });
  await p.tap('#minimap');
  await p.tap('#worldMap');
  assert.equal(await p.textContent('#mapName'), '风铃大世界');
  assert.equal(await p.locator('#pins .pin').count(), worldSites.length + 1);
  for (const [width, height] of [
    [320, 568],
    [480, 320],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    const conflicts = await p.evaluate(() => {
      const labels = [...document.querySelectorAll('.pin b')];
      const rects = labels.map((el) => el.getBoundingClientRect());
      return labels
        .filter((_, i) => {
          const a = rects[i];
          return (
            a.left < 0 ||
            a.right > innerWidth ||
            a.top < 0 ||
            a.bottom > innerHeight ||
            rects.some(
              (b, j) =>
                i !== j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            )
          );
        })
        .map((el) => el.textContent);
    });
    assert.deepEqual(conflicts, [], width + 'px map labels ' + conflicts.join(' '));
  }
  await pin('星髓晶宫').tap();
  await p.tap('#walk');
  await p.waitForSelector('#pointer');
  assert.match(await p.textContent('#pointer'), /星髓晶宫/);
  await p.keyboard.press('m');
  assert.equal(await p.textContent('#walk'), '取消指引');
  await p.tap('#travel');
  await p.waitForFunction(() => {
    const { game, state } = window.__game;
    return (
      state.y < -200 &&
      !state.swim &&
      game.camera.position.y < -190 &&
      game.scene.getObjectByName('布布的手电筒').visible
    );
  });
  await p.evaluate(() => window.__game.controls.setP2(true));
  await p.waitForFunction(() => {
    const { state: s } = window.__game;
    return s.other && s.other.y < -200 && !s.other.swim;
  });
  await p.evaluate(() => window.__game.controls.setP2(false));
  await reloadGame(p);
  assert.ok(
    await p.evaluate(() => {
      const { state: s } = window.__game;
      return s.surveyed.has('caveHeart') && s.y < -200 && !s.swim && !s.onIsland;
    }),
  );
  await p.tap('#minimap');
  await pin('曜轮天台').tap();
  await p.tap('#travel');
  await p.waitForFunction(() => window.__game.state.y >= 291 && !window.__game.state.swim);
  const visits = await p.evaluate(
    (ids) => {
      const { controls, state, game } = window.__game;
      const terrain = game.scene.getObjectByName('远野地形');
      const original = new Set(terrain.children.map((mesh) => mesh.geometry));
      const disposed = new Set();
      for (const g of original) g.addEventListener('dispose', () => disposed.add(g));
      const rows = ids.map((id) => {
        controls.travel(id);
        controls.frame(1 / 60, 0);
        return [game.weather.biome, state.surveyed.has(id), state.swim, Number.isFinite(state.y)];
      });
      return { rows, tiles: original.size, disposed: disposed.size };
    },
    worldSites.map((p) => p.id),
  );
  assert.ok(visits.tiles > 0 && visits.tiles === visits.disposed);
  assert.deepEqual(
    visits.rows,
    worldSites.map((p) => [p.biome, true, false, true]),
  );
  await p.tap('#minimap');
  assert.equal(await p.textContent('#discovered'), '13 / 13');
  await pin('风铃岛').tap();
  await p.tap('#travel');
  await reloadGame(p);
  assert.ok(
    await p.evaluate(() => {
      const { state: s } = window.__game;
      return Math.hypot(s.x, s.z) < 80 && s.surveyed.size === 13 && !s.got.size;
    }),
  );
  await loadIsland(p, true);
  await p.tap('#minimap');
  await p.tap('#worldMap');
  await pin('雾杉古林').tap();
  await p.tap('#travel');
  await p.waitForFunction(() => {
    const s = window.__game.state;
    return s.rescued && !s.onIsland && s.surveyed.has('cedars') && s.got.size === 24;
  });
}
