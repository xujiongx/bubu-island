import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { houses } from '../../src/features/houses/doors.js';
import { floor } from '../../src/world/land.js';
import { boutique } from '../../src/world/locations.js';
import { adventure, drive } from './adventure.js';
import { expedition } from './expedition.js';
import { guide } from './guide.js';
import { trading, foraging } from './trade.js';
import { wardrobeSets } from './wardrobe.js';
import { realms } from './realms.js';
import { venues } from './venues.js';
import { labels } from '../../src/characters/looks.js';
import { swatches } from '../../src/features/wardrobe/outfits.js';
import { playerRadius } from '../../src/game/collision.js';

// A separate build keeps test hooks out of dist and prevents one run from overwriting another.
test('offline Vite build', async (t) => {
  const outDir = await mkdtemp(join(tmpdir(), 'bubu-island-e2e-'));
  try {
    await build({
      root: fileURLToPath(new URL('../../', import.meta.url)),
      mode: 'test',
      logLevel: 'warn',
      build: { outDir, emptyOutDir: false },
    });
    assert.deepEqual(await readdir(outDir), ['index.html']);
    const page = join(outDir, 'index.html');
    const html = await readFile(page, 'utf8');
    for (const dependency of ['three', 'cannon-es']) {
      const license = await readFile(new URL('../LICENSE', import.meta.resolve(dependency)), 'utf8');
      assert.ok(html.includes(license.trim()), 'Offline HTML includes the license of ' + dependency);
    }
    await runInChrome(t, pathToFileURL(page).href);
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});

async function runInChrome(t, url) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader'],
    headless: true,
  });
  const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const desktop = { viewport: { width: 1220, height: 760 } };
  async function scenario(name, options, play) {
    await t.test(name, async () => {
      // Chrome can deny native fullscreen in a background context. Use a
      // temporary foreground profile for this one scenario, leaving the
      // user's profile and the other scenarios' isolated storage untouched.
      const dedicated =
        play === fullscreen
          ? await chromium.launchPersistentContext('', {
              channel: 'chrome',
              headless: true,
              args: ['--enable-unsafe-swiftshader'],
              offline: true,
              viewport: null,
            })
          : null;
      const p = dedicated ? await dedicated.newPage() : await browser.newPage({ offline: true, ...options });
      const errors = [];
      try {
        p.on('pageerror', (e) => errors.push(e.message));
        p.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        p.on('request', (r) => {
          if (r.url().startsWith('http')) errors.push(r.url());
        });
        p.setDefaultTimeout(35000);
        // The host can have live controllers paired during keyboard and touch tests.
        await p.addInitScript(() => {
          Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] });
        });
        await p.goto(url);
        await p.waitForSelector('#splash', { state: 'detached' });

        await play(p);
        assert.deepEqual(errors, []);
      } finally {
        await p.close();
        await dedicated?.close();
      }
    });
  }
  try {
    await scenario('map pins, camp orders, elemental weapons, loot and spring harvest', mobile, (p) =>
      adventure(p, { reloadGame }),
    );
    await scenario('co-driving, braking, travel and saved mileage', desktop, (p) =>
      drive(p, { loadIsland, reloadGame }),
    );
    await scenario(
      'backpack, exchange, falling fruit, catching, equipment, fishing and reload',
      mobile,
      (p) => trading(p, { position, reloadGame, connectPads, listen }),
    );
    await scenario(
      'individual apples, a partial tree collision and wild mushrooms survive reload',
      desktop,
      (p) => foraging(p, { position, reloadGame }),
    );
    await scenario('discovery book, touch, gamepad, fishing and reload', mobile, (p) =>
      guide(p, { position, reloadGame, connectPads }),
    );
    await scenario('portal unlock, bells, three ascents, skiing and shared saves', desktop, (p) =>
      realms(p, { loadIsland, reloadGame, connectPads }),
    );
    await scenario(
      'fullscreen button, browser exit and F11 keep HUD and camera in sync',
      desktop,
      fullscreen,
    );
    await scenario('gamepad hotplug, local co-op, indoor controls and reconnect', desktop, controllers);
    await scenario('exploration, settings, pickups, legacy saves and rescue', desktop, explore);
    await scenario('mine dialogue, pause, retry, payouts and mixed-source voyage', desktop, mine);
    await scenario(
      'two independent mine hooks, gamepad roles, equipment, disconnect and payouts',
      desktop,
      pairedMine,
    );
    await scenario('endless moving targets, tools, retry and independent records', mobile, endless);
    await scenario('all room games, touch controls, replays and saved stars', mobile, (p) =>
      venues(p, { position, getState, reloadGame }),
    );
    await scenario('tailor commissions preserve both real outfits and award stars', mobile, tailorOrders);
    await scenario('world atlas, vertical travel, co-op, thirteen stamps and rescue saves', mobile, (p) =>
      expedition(p, { reloadGame, loadIsland }),
    );
    await scenario('touch input and responsive layouts', mobile, touchControls);
    await scenario('touch orbit, pinch, thumbstick and recenter', mobile, touchCamera);
    await scenario('island weather, pause, night and power saving across touch layouts', mobile, weather);
    await scenario('jump voice, both previews and mute across reloads', mobile, voices);
    await scenario('offline 12bb mission narration, actor-specific lips and replay', desktop, studioLines);
    await scenario('music, environmental effects, animated dialogue and replay', desktop, conversations);
    await scenario('house directions, all ten interiors, exits and travel', desktop, rooms);
    await scenario('touch climbing, night torch and a pushable ball', mobile, climbing);
    await scenario('island tailor, preview, two outfits and rescue after reloading', desktop, wardrobe);
    await scenario('12bb themed outfits and paired actions persist after visiting the mirror', desktop, (p) =>
      wardrobeSets(p, { loadIsland, reloadGame, listen, studioSamples }),
    );
    await scenario('touch fitting in portrait and landscape after rescue', mobile, touchWardrobe);
  } finally {
    await browser.close();
  }
}

const getState = (p) =>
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

async function reloadGame(p) {
  await p.reload();
  await p.waitForSelector('#splash', { state: 'detached' });
}

// Observe real, non-silent buffers and their scheduled times in Chrome.
function listen() {
  const start = AudioBufferSourceNode.prototype.start;
  window.played = [];
  window.cues = [];
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args);
    const samples = this.buffer?.getChannelData(0);
    if (!samples?.some((x) => Math.abs(x) > 0.001)) return;
    window.cues.push([this.bubuRole, this.bubuCue]);
    if (this.bubuRole !== 'voice') return;
    const when = args[0] ?? this.context.currentTime;
    const end = when + this.buffer.duration / this.playbackRate.value;
    window.played.push({ context: this.context, samples, when, end });
  };
}

async function fullscreen(p) {
  await p.bringToFront();
  const active = (full) =>
    p.waitForFunction((value) => {
      const button = document.getElementById('fullscreen');
      return (
        (document.fullscreenElement === document.documentElement) === value &&
        button.getAttribute('aria-pressed') === String(value) &&
        !button.disabled &&
        Math.abs(window.__game.game.camera.aspect - innerWidth / innerHeight) < 0.001
      );
    }, full);
  await p.click('#fullscreen');
  await active(true);
  await p.keyboard.press('Space');
  await p.waitForFunction(() => window.__game.state.airborne);
  await active(true);
  await p.click('#config');
  assert.ok(await p.isVisible('#settings'));
  await p.keyboard.press('F11');
  await active(false);
  await p.keyboard.press('F11');
  await active(true);
  await p.click('#night');
  assert.ok(await p.evaluate(() => window.__game.state.night));
  await p.click('#resume');
  await p.evaluate(() => document.exitFullscreen());
  await active(false);
}

async function connectPads(p) {
  await p.click('#world');
  await p.evaluate(() => {
    window.connectPad = () => ({
      id: 'Standard Gamepad',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    });
    window.pads = [window.connectPad()];
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads });
  });
  const press = (button, pad = 0) =>
    p.evaluate(
      async ([i, j]) => {
        const key = window.pads[j].buttons[i];
        const tick = () => new Promise(requestAnimationFrame);
        key.pressed = true;
        await tick();
        key.pressed = false;
        await tick();
      },
      [button, pad],
    );
  await p.waitForFunction(() => window.__game.state.pad1);
  return press;
}

async function controllers(p) {
  await p.evaluate(listen);
  const press = await connectPads(p);
  assert.match(await p.textContent('#tips'), /Start/);
  await p.evaluate(() => {
    window.pads[0].axes[1] = -1;
  });
  await p.waitForFunction(() => window.__game.state.z < 31.45);
  await p.evaluate(() => {
    window.pads[0].axes[1] = 0;
  });
  await press(9);
  await p.waitForSelector('#partnerProfile');
  assert.ok(await p.evaluate(() => !window.__game.state.rescued && !window.__game.state.pad1));
  await p.keyboard.down('a');
  await p.evaluate(() => {
    window.pads[0].axes[0] = 1;
  });
  await p.waitForFunction(() => window.__game.state.x < -0.4 && window.__game.controls.partner.x > 1.8);
  await p.keyboard.up('a');
  await p.evaluate(() => {
    window.pads[0].axes[0] = 0;
  });
  await press(0);
  assert.ok(await p.evaluate(() => window.__game.controls.partner.airborne && !window.__game.state.airborne));
  await press(4);
  await p.waitForSelector('#mission[open]');
  await p.waitForFunction(() => !window.__game.controls.partner.airborne);
  await press(1);
  await p.waitForSelector('#mission', { state: 'hidden' });
  await p.evaluate(() => {
    window.pads.push(window.connectPad());
  });
  await p.waitForFunction(() => window.__game.state.pad1);
  await press(0, 1);
  assert.ok((await getState(p)).airborne);
  await p.waitForFunction(() => !window.__game.state.airborne);
  const { x, z } = houses[0];
  await p.evaluate(
    ({ x, y, z }) => {
      const { controls, state } = window.__game;
      controls.travel(0);
      Object.assign(state, { x, y, z: z + 3.5 });
      Object.assign(controls.partner, { x, y, z });
    },
    { x, y: floor(x, z), z },
  );
  await p.waitForFunction(() => document.querySelector('#actionText').textContent.includes('P2'));
  await press(2);
  await p.waitForFunction(() => !!window.__game.state.room);
  await press(14);
  await p.waitForSelector('#pastime[data-phase="ready"]');
  await press(0);
  await press(9);
  await p.waitForSelector('#pastime[data-phase="paused"]');
  await press(1);
  await p.waitForSelector('#pastime', { state: 'hidden' });
  await p.evaluate(() => {
    window.pads[0].axes[1] = -1;
  });
  await p.waitForFunction(() => window.__game.controls.partner.z < 1.25);
  await p.evaluate(() => {
    window.pads[0].axes[1] = 0;
  });
  await press(0);
  assert.ok(await p.evaluate(() => window.__game.controls.partner.airborne));
  await press(2);
  await p.waitForFunction(() => !window.__game.state.room);
  await p.evaluate(() => {
    window.pads[0] = null;
  });
  await p.waitForFunction(() => !window.__game.state.p2 && window.__game.state.pad1);
  await press(1, 1);
  await p.waitForSelector('#settings[open]');
  await p.click('#coop');
  await press(1, 1);
  await p.waitForSelector('#partnerProfile');
  await p.evaluate(() => {
    window.pads = [];
  });
  await p.waitForFunction(() => !window.__game.state.p2 && !window.__game.state.pad1);
  assert.match(await p.textContent('#tips'), /Shift/);
  assert.ok(await p.evaluate(() => window.cues.some(([, cue]) => cue === 'jump')));
  await reloadGame(p);
  assert.ok(await p.evaluate(() => !window.__game.state.rescued && !window.__game.controls.partner));
}

async function weather(p) {
  const sky = () =>
    p.evaluate(() => {
      const { game } = window.__game;
      const rain = game.scene.getObjectByName('岛上雨滴');
      return {
        ...game.weather,
        drops: rain.visible ? rain.geometry.instanceCount : 0,
        flakes: game.scene.getObjectByName('飘雪').visible,
        sand: game.scene.getObjectByName('风沙').visible,
        leaves: game.scene.getObjectByName('秋叶').visible,
        beams: game.scene.getObjectByName('林间光束').visible,
      };
    });
  const choose = async (choice) => {
    const selector = '#weather button[value="' + choice + '"]';
    await p.tap(selector);
    await p.waitForSelector(selector + '[aria-pressed="true"]');
    await p.waitForFunction((key) => window.__game.game.weather.current === key, choice);
  };
  assert.ok((await sky()).beams);
  assert.ok(
    await p.evaluate(() => {
      const { scene } = window.__game.game;
      const sources = scene.getObjectByName('林间光束').geometry.getAttribute('source');
      for (let i = 0; i < sources.count; i++) if (sources.getX(i) > 110) return true;
      return false;
    }),
    'Star Shell Island palms also cast shafts of light',
  );
  await p.tap('#config');
  assert.match(await p.textContent('#forecast'), /晴天/);
  assert.match(await p.textContent('#calendar'), /春季/);
  await p.tap('#season [value=autumn]');
  await p.waitForFunction(() => window.__game.game.weather.season === 'autumn');
  assert.ok((await sky()).leaves);
  await p.tap('#season [value=winter]');
  await choose('snow');
  const winter = await sky();
  assert.ok(winter.flakes && !winter.leaves && winter.frost === 1);
  await choose('dust');
  const desert = await sky();
  assert.ok(desert.sand && !desert.flakes && !desert.beams);
  await choose('rain');
  const paused = await sky();
  assert.ok(paused.drops > 0 && !paused.beams);
  await p.waitForTimeout(200);
  assert.deepEqual(await sky(), paused);
  await p.tap('#resume');
  await p.waitForFunction(() => window.__game.game.weather.wet > 0.08);
  await reloadGame(p);
  assert.equal((await sky()).rain, 1);
  assert.equal((await sky()).season, 'winter');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.tap('#config');
  assert.equal(await p.getAttribute('#season [value=winter]', 'aria-pressed'), 'true');
  await p.tap('#season [value=auto]');
  await p.waitForFunction(() => window.__game.game.weather.season === 'spring');
  assert.equal(await p.getAttribute('#weather [value="rain"]', 'aria-pressed'), 'true');
  await p.tap('#quality');
  await p.waitForFunction(
    (count) => window.__game.game.scene.getObjectByName('岛上雨滴').geometry.instanceCount < count,
    paused.drops,
  );
  await choose('mist');
  assert.equal((await sky()).drops, 0);
  assert.equal((await sky()).fog, 1);
  await choose('cloudy');
  await choose('sunny');
  assert.equal((await sky()).beams, false);
  await p.tap('#quality');
  await p.tap('#night');
  await p.waitForFunction(() => window.__game.game.weather.night === 1);
  assert.equal((await sky()).beams, false);
  await p.tap('#weather [value="auto"]');
  await p.tap('#resume');
  assert.equal((await getState(p)).weather, 'auto');
}

async function voices(p) {
  const heard = (count) => p.waitForFunction((n) => window.played[n - 1]?.context.state === 'running', count);
  await p.evaluate(listen);
  await p.addInitScript(listen);
  await p.tap('#jump');
  await heard(1);
  await p.tap('#config');
  await p.tap('#hearBubu');
  await heard(2);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.tap('#hearYier');
  await heard(3);
  assert.equal(await p.evaluate(() => window.played.length), 3);
  assert.ok(
    await p.evaluate(() => {
      const [, bubu, yier] = window.played.map((source) => source.samples);
      return bubu.length !== yier.length || bubu.some((sample, i) => sample !== yier[i]);
    }),
  );
  await p.tap('#voices');
  assert.ok(await p.isDisabled('#hearBubu'));
  await reloadGame(p);
  const { y } = await getState(p);
  await p.keyboard.press('Space');
  await p.waitForFunction((y) => window.__game.state.y > y + 0.65, y);
  await p.tap('#config');
  assert.equal(await p.getAttribute('#voices', 'aria-pressed'), 'false');
  assert.ok(await p.isDisabled('#hearYier'));
  assert.equal(await p.evaluate(() => window.played.length), 0);
  await p.tap('#voices');
  await p.tap('#hearYier');
  await heard(1);
}

async function studioSamples(id) {
  const bytes = await readFile(new URL('../../src/audio/studio/' + id + '.wav', import.meta.url));
  return bytes.readUInt32LE(54);
}

async function studioLines(p) {
  // A fresh save is read by Yier. The full honey jar milestone switches to Bubu.
  await p.addInitScript(listen);
  await p.evaluate(listen);
  await p.keyboard.press('j');
  assert.equal(await p.evaluate(() => window.played[0]?.samples.length), await studioSamples('yier-story0'));
  assert.equal(await p.evaluate(() => window.__game.game.bear.speech), 0);
  await p.keyboard.press('Escape');
  await p.evaluate(() =>
    localStorage.setItem(
      'bubu-windbell-v1',
      JSON.stringify({ got: Array.from({ length: 24 }, (_, i) => i) }),
    ),
  );
  await reloadGame(p);
  await p.keyboard.press('j');
  await p.waitForFunction(() => {
    const { bear } = window.__game.game;
    return bear.speech > 0.06 && bear.rig.mouth.visible && bear.rig.mouth.scale.y < 1;
  });
  const count = await studioSamples('bubu-story1');
  assert.equal(await p.evaluate(() => window.played[0].samples.length), count);
  await p.click('#mission .replayLine');
  assert.equal(await p.evaluate(() => window.played[1].samples.length), count);
  await p.keyboard.press('Escape');
  await p.waitForFunction(
    () => window.__game.game.bear.speech === 0 && !window.__game.game.bear.rig.mouth.visible,
  );
}

async function conversations(p) {
  // Force the synthesized fallback, even on a host with an installed speech service.
  await p.evaluate(listen);
  await p.click('#config');
  await p.click('#narration');
  await p.click('#weather button[value=rain]');
  await p.click('#resume');
  await p.waitForFunction(
    () =>
      window.cues.some(([bus]) => bus === 'music') &&
      window.cues.some(([bus, cue]) => bus === 'effects' && cue === 'rain'),
  );
  const during = async (selector, expected) => {
    await p.waitForSelector(selector + ' .replayLine');
    await p.waitForFunction((n) => window.cues.filter(([, cue]) => cue === 'talk').length >= n, expected);
    const before = await p.evaluate(() => window.__game.game.weather.breeze);
    const original = await getState(p);
    await p.keyboard.down('w');
    await p.waitForFunction((t) => window.__game.game.weather.breeze > t + 0.11, before);
    await p.keyboard.up('w');
    const current = await getState(p);
    assert.deepEqual([current.x, current.z, current.got], [original.x, original.z, original.got]);
    await p.click(selector + ' .replayLine');
    assert.equal(
      await p.evaluate(() => window.cues.filter(([, cue]) => cue === 'talk').length),
      expected + 1,
    );
  };
  await p.keyboard.press('Space');
  await p.waitForFunction(() => window.__game.state.airborne);
  await p.keyboard.press('j');
  await during('#mission', 1);
  await p.waitForFunction(() => !window.__game.state.airborne);
  await p.click('#mineLink');
  await p.keyboard.press('f');
  await during('#mineChat', 3);
  await p.click('#askRules');
  await p.waitForFunction(() => window.__game.game.scene.getObjectByName('岩叔口型').scale.y > 1.03);
  await p.click('#enterMine');
  await p.click('#dropClaw');
  await p.waitForFunction(() => window.cues.some(([, cue]) => cue === 'hook'));
  await p.keyboard.press('Escape');
  await p.click('#leaveMine');
  await p.click('#config');
  for (const id of ['music', 'effects', 'voices']) await p.click('#' + id);
  await p.addInitScript(listen);
  await reloadGame(p);
  await p.keyboard.press('j');
  await p.waitForSelector('#mission');
  assert.ok(!(await p.isVisible('#mission .replayLine')));
  await p.keyboard.press('Escape');
  await p.keyboard.press('Space');
  await p.waitForFunction(() => window.__game.state.airborne);
  assert.deepEqual(await p.evaluate(() => window.cues), []);
}

async function position(p, x, z) {
  await p.evaluate(
    ({ x, y, z }) => {
      const { state, controls } = window.__game;
      controls.travel(0);
      Object.assign(state, { x, y, z });
      controls.frame(0.04, +state.night);
    },
    { x, y: floor(x, z), z },
  );
}

async function rooms(p) {
  await p.keyboard.press('m');
  await p.selectOption('#findHouse', 'door:books');
  assert.equal(await p.textContent('#selected'), '山顶书屋');
  assert.ok(await p.isDisabled('#travel'));
  await p.click('#walk');
  await p.waitForSelector('#pointer');
  assert.match(await p.textContent('#pointer'), /山顶书屋/);
  assert.equal(houses.length, 10);
  for (const door of houses) {
    await position(p, door.x, door.z);
    await p.waitForFunction(
      (name) => document.getElementById('actionText').textContent === '进入' + name,
      door.name,
    );
    await p.keyboard.press('f');
    await p.waitForFunction((id) => window.__game.state.room?.id === id, door.id);
    assert.equal(await p.evaluate(() => window.__game.game.bear.root.parent.name), door.name);
    if (door.id === 'mill') {
      await p.keyboard.down('w');
      await p.waitForFunction(() => window.__game.game.bear.root.position.z < 1);
      await p.keyboard.up('w');
      await p.keyboard.press('Space');
      await p.waitForFunction(() => window.__game.game.bear.root.position.y > 0.32);
      await p.waitForFunction(() => !window.__game.state.airborne);
    }
    await p.click('#interact');
    await p.waitForFunction(() => !window.__game.state.room);
    assert.ok(await p.evaluate(() => window.__game.game.bear.root.parent === window.__game.game.scene));
  }
  await p.keyboard.press('f');
  await p.waitForFunction(() => !!window.__game.state.room);
  await p.keyboard.press('Escape');
  await p.click('#home');
  const returned = await getState(p);
  assert.ok(!returned.room && returned.z === 32 && !returned.airborne);
}

async function climbing(p) {
  await p.evaluate(listen);
  await p.tap('#config');
  await p.tap('#night');
  await p.tap('#resume');
  await p.waitForFunction(() => {
    const lamp = window.__game.game.scene.getObjectByName('手电筒光源');
    return lamp.parent.visible && lamp.decay === 2 && lamp.castShadow && !!lamp.shadow.map;
  });
  await position(p, -37.35, 28.38);
  await p.waitForSelector('#climbHint');
  assert.match(await p.textContent('#climbHint'), /瞭望台/);
  const base = (await getState(p)).y;
  await p.tap('#jump');
  await p.waitForFunction(
    () => window.__game.state.climbing && !window.__game.game.scene.getObjectByName('布布的手电筒').visible,
  );
  const touch = await p.context().newCDPSession(p);
  const j = await p.locator('#joystick').boundingBox();
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: j.x + j.width / 2, y: j.y + 7 }],
  });
  await p.waitForFunction((y) => !window.__game.state.climbing && window.__game.state.y > y + 3.8, base);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await position(p, 2.05, 31.62);
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.game.scene.getObjectByName('彩条皮球').position.z < 29.85);
  await p.keyboard.up('w');
  assert.ok(await p.evaluate(() => window.cues.some(([, cue]) => cue === 'ball')));
}

async function sail(p, home) {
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

async function explore(p) {
  const initial = await getState(p);
  assert.equal(initial.z, 32);
  assert.equal(initial.got.length, 0);
  await p.keyboard.press('Space');
  await p.waitForFunction((y) => window.__game.state.y > y + 0.65, initial.y);
  await p.waitForFunction((y) => window.__game.state.y <= y + 0.02, initial.y);
  await p.mouse.move(500, 370);
  await p.mouse.down();
  await p.mouse.move(675, 393, { steps: 5 });
  await p.mouse.up();
  await p.waitForFunction(() => window.__game.state.yaw < -0.5);
  await p.mouse.wheel(0, -320);
  await p.waitForTimeout(370);
  assert.ok((await getState(p)).camera[2] < initial.camera[2] - 2);
  await p.keyboard.press('r');
  await p.waitForFunction(() => {
    const { game, state } = window.__game;
    return Math.cos(state.yaw - game.bear.root.rotation.y) < -0.999;
  });
  await p.keyboard.press('Escape');
  await p.click('#home');
  await p.keyboard.press('m');
  await p.locator('.pin').nth(1).click();
  assert.ok(await p.isDisabled('#travel'));
  await p.click('#walk');
  await p.waitForSelector('#pointer');
  assert.equal((await getState(p)).target, 1);
  await p.keyboard.down('Shift');
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.state.z < 9);
  const mid = await getState(p);
  assert.ok(mid.height > 0 && !mid.swim && mid.got.includes(0));
  await p.waitForFunction(() => window.__game.state.seen.has(1));
  await p.keyboard.up('w');
  await p.keyboard.up('Shift');
  await p.keyboard.press('m');
  const inMap = await getState(p);
  await p.waitForTimeout(220);
  assert.equal((await getState(p)).z, inMap.z);
  await p.locator('.pin').nth(0).click();
  await p.click('#travel');
  assert.equal((await getState(p)).z, 32);
  await p.click('#config');
  await p.click('#night');
  await p.click('#quality');
  await p.click('#tipsOpt');
  await p.click('#resume');
  assert.ok((await getState(p)).night);
  assert.equal(await p.isVisible('#tips'), false);
  await p.waitForTimeout(300);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#shot')]);
  assert.equal(await d.failure(), null);
  assert.ok((await stat(await d.path())).size > 40000);
  await reloadGame(p);
  const recovered = await getState(p);
  assert.ok(recovered.seen.includes(1) && recovered.got.includes(0) && recovered.night && recovered.quality);

  await p.evaluate(() => window.__game.controls.travel(7));
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.state.swim);
  await p.keyboard.up('w');
  assert.ok((await getState(p)).y < -0.4);
  await p.keyboard.down('s');
  await p.waitForFunction(() => !window.__game.state.swim && window.__game.state.y > 0.15);
  await p.keyboard.up('s');
  const gate = await p.evaluate(() => {
    const { game, state, controls } = window.__game;
    const render = game.render;
    game.render = () => {};
    controls.travel(0);
    state.x = 74.65;
    state.y = 0.64;
    state.z = -48;
    controls.frame(0.03, 0);
    const action = controls.interact();
    controls.travel('landing');
    controls.travel('boutique');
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

  // A complete save made by the earlier release has no story flags.
  await p.evaluate(() => {
    const key = 'bubu-windbell-v1';
    const { got, seen, night, quality, tipsOpt } = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ got, seen, night, quality, tipsOpt }));
  });
  await reloadGame(p);
  const full = await getState(p);
  assert.ok(full.got.length === 24 && full.tracking && !full.rescued && !full.onIsland);
  await p.keyboard.press('j');
  await p.click('#missionGo');
  await p.waitForSelector('#interact');
  await p.keyboard.press('f');
  await sail(p, false);
  await p.keyboard.press('m');
  assert.equal(await p.locator('.pin').count(), 3);
  assert.equal(await p.textContent('#selected'), '一二宝');
  assert.ok(await p.isDisabled('#travel'));
  await p.keyboard.press('Escape');
  await reloadGame(p);
  const islandSave = await getState(p);
  assert.ok(islandSave.onIsland && !islandSave.rescued && islandSave.x > 110);
  const beach = await p.evaluate(() => {
    const { game, controls } = window.__game;
    const star = game.scene.getObjectByName('海星');
    const position = star.position.clone();
    controls.frame(1, 0);
    return {
      crawling: star.position.distanceTo(position) > 0.001,
      garden: game.scene.children.some((m) => m.name === '蝴蝶' && m.visible && m.position.x > 110),
    };
  });
  assert.deepEqual(beach, { crawling: true, garden: true });
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.state.x > 126);
  await p.keyboard.up('w');
  await p.evaluate(listen);
  await p.click('#interact');
  await p.waitForFunction(() => window.__game.state.rescued);
  const exchange = await p.evaluate(() => window.played.map(({ when, end }) => ({ when, end })));
  assert.equal(exchange.length, 2);
  assert.ok(exchange[1].when > exchange[0].end, 'Yier waits for Bubu to finish calling');
  await p.click('#loot');
  assert.equal(await p.locator('#steps .done').count(), 3);
  await p.click('#missionGo');
  await p.click('#interact');
  await sail(p, true);
  await reloadGame(p);
  const completed = await getState(p);
  assert.ok(completed.rescued && !completed.onIsland && completed.got.length === 24);
  const follow = await p.evaluate(() => {
    const { game, state, controls } = window.__game,
      pet = game.scene.getObjectByName('一二宝');
    controls.travel(0);
    const initial = pet.position.clone();
    const gap = () => Math.hypot(pet.position.x - state.x, pet.position.z - state.z);
    controls.keyboard.add('KeyW');
    controls.frame(1, 0);
    const nearby = gap(),
      drift = pet.position.distanceTo(initial);
    controls.frame(0.5, 0);
    controls.stop();
    for (let i = 0; i < 14; i++) controls.frame(0.08, 0);
    return { nearby, drift, reunited: gap() };
  });
  assert.ok(follow.nearby > 3 && follow.nearby < 4.8 && follow.drift < 0.15, JSON.stringify(follow));
  assert.ok(follow.reunited > 1 && follow.reunited < 2.65, JSON.stringify(follow));
}

async function loadIsland(p, rescued) {
  await p.evaluate((rescued) => {
    const got = Array.from({ length: 24 }, (_, i) => i);
    localStorage.setItem('bubu-windbell-v1', JSON.stringify({ got, onIsland: true, rescued }));
  }, rescued);
  await reloadGame(p);
}

async function wardrobe(p) {
  await loadIsland(p, false);
  const original = (await getState(p)).looks;
  await p.keyboard.press('m');
  await p.locator('.pin').filter({ hasText: '贝壳换装屋' }).click();
  assert.equal(await p.textContent('#selected'), '贝壳换装屋');
  await p.click('#walk');
  const route = await p.evaluate(() => {
    // Walk east from the pier, then turn north toward the door. The shop wall should stop Bubu.
    const { state, controls } = window.__game;
    controls.keyboard.add('KeyW');
    controls.frame(2.42, 0);
    controls.keyboard.clear();
    controls.keyboard.add('KeyA');
    controls.frame(0.62, 0);
    const approaching = state.target;
    controls.frame(1.25, 0);
    controls.stop();
    return [approaching, state.target, state.z];
  });
  assert.deepEqual(route.slice(0, 2), ['boutique', null]);
  // Leave a head radius in front of the shop door, even with forward held against the wall.
  const clearance = route[2] - (boutique.building.z + 2.549);
  assert.ok(Math.abs(clearance - playerRadius) < 0.03, 'shop wall clearance ' + clearance);
  await p.keyboard.press('m');
  await p.locator('.pin').filter({ hasText: '贝壳换装屋' }).click();
  await p.click('#travel');
  await p.keyboard.press('f');
  await p.waitForSelector('#tailorChat');
  const greeting = await p.textContent('#tailorWords');
  await p.click('#askTailor');
  assert.notEqual(await p.textContent('#tailorWords'), greeting);
  await p.click('#enterShop');
  await p.waitForSelector('#fitting');
  const button = (group, index) => p.locator('#' + group + ' button').nth(index);
  assert.equal(await button('actors', 1).getAttribute('aria-pressed'), 'true');
  assert.equal(await button('slots', 0).getAttribute('aria-pressed'), 'true');
  assert.equal(await p.locator('#styles button').count(), 6);
  assert.equal(await p.locator('#swatches button').count(), 7);
  assert.equal(await p.locator('#motions button').count(), 9);
  await p.getByRole('button', { name: '坐好', exact: true }).click();
  const canvas = await p.locator('#previewBears').boundingBox();
  await p.mouse.click(canvas.x + canvas.width * 0.28, canvas.y + canvas.height * 0.45);
  assert.equal(await button('actors', 0).getAttribute('aria-pressed'), 'true');
  assert.equal(await button('motions', 8).getAttribute('aria-pressed'), 'true');
  await button('styles', 5).click();
  assert.equal(await button('styles', 5).getAttribute('aria-pressed'), 'true');
  assert.deepEqual((await getState(p)).looks, original);
  await p.keyboard.press('Escape');
  assert.equal(await p.isVisible('#shopRoom'), false);
  assert.deepEqual((await getState(p)).looks, original);

  await p.keyboard.press('j');
  await p.click('#tailorLink');
  await p.keyboard.press('f');
  await p.waitForSelector('#tailorChat');
  await p.keyboard.press('f');
  await p.waitForSelector('#fitting');
  assert.equal(await button('styles', original.bubu[0][0]).getAttribute('aria-pressed'), 'true');
  const expected = {
    bubu: [
      [4, 4],
      [5, 2],
      [3, 1],
    ],
    yier: [
      [3, 2],
      [4, 0],
      [1, 6],
    ],
  };
  for (const [key, actor] of [
    ['bubu', 1],
    ['yier', 0],
  ]) {
    await button('actors', actor).click();
    for (const [slot, [item, color]] of expected[key].entries()) {
      await button('slots', slot).click();
      await button('styles', item).click();
      await button('swatches', color).click();
    }
  }
  // A shared pose applies to both bears. Turning off sync lets each keep a different pose.
  await button('motions', 4).click();
  await button('actors', 1).click();
  assert.equal(await button('motions', 4).getAttribute('aria-pressed'), 'true');
  await p.click('#syncMotion');
  await button('motions', 6).click();
  await button('actors', 0).click();
  assert.equal(await button('motions', 4).getAttribute('aria-pressed'), 'true');
  await button('motions', 7).click();
  await button('actors', 1).click();
  assert.equal(await button('motions', 7).getAttribute('aria-pressed'), 'true');
  const [photo] = await Promise.all([p.waitForEvent('download'), p.click('#fitPhoto')]);
  assert.match(photo.suggestedFilename(), /一二布布合照-.*[.]png$/);
  assert.ok((await stat(await photo.path())).size > 20000);
  await p.click('#wearLooks');
  assert.equal(await p.isVisible('#shopRoom'), false);
  assert.deepEqual((await getState(p)).looks, expected);
  assert.deepEqual(await p.evaluate(() => window.__game.game.bear.rig.look), expected.bubu);
  await reloadGame(p);
  const saved = await getState(p);
  assert.ok(saved.onIsland && !saved.rescued && saved.got.length === 24);
  assert.deepEqual(saved.looks, expected);
  assert.deepEqual(await p.evaluate(() => window.__game.game.bear.rig.look), expected.bubu);
  assert.ok(
    await p.evaluate(() => {
      const yier = window.__game.game.scene.getObjectByName('一二宝');
      return yier.getObjectByName('面部配件').children.length > 0 && yier.getObjectByName('求助').visible;
    }),
  );
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.state.x > 126);
  await p.keyboard.up('w');
  await p.click('#interact');
  await p.waitForFunction(() => {
    const { game, state } = window.__game;
    const yier = game.scene.getObjectByName('一二宝');
    return state.rescued && !yier.getObjectByName('求助').visible && yier.getObjectByName('开心吐舌').visible;
  });
  assert.deepEqual((await getState(p)).looks, expected);
  await p.keyboard.press('b');
  await p.locator('#gestureList button').filter({ hasText: '比心' }).click();
  await p.waitForFunction(() => {
    const { bear, scene } = window.__game.game;
    return bear.rig.effects.visible && scene.getObjectByName('一二宝').getObjectByName('表情特效').visible;
  });
  await p.keyboard.down('s');
  await p.waitForFunction(() => !window.__game.game.bear.rig.effects.visible);
  await p.keyboard.up('s');
  await p.keyboard.press('b');
  await p.getByRole('button', { name: '坐好', exact: true }).click();
  await p.waitForFunction(() => {
    const { bear, scene } = window.__game.game;
    return (
      bear.rig.motion.seated > 0.9 && scene.getObjectByName('一二宝').getObjectByName('髋').position.z > 0.25
    );
  });
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.__game.game.bear.rig.motion.seated < 0.05);
  await p.keyboard.up('w');
}

async function touchWardrobe(p) {
  await loadIsland(p, true);
  const original = (await getState(p)).looks;
  await p.tap('#loot');
  await p.tap('#tailorLink');
  await p.tap('#interact');
  await p.tap('#enterShop');
  const seated = p.getByRole('button', { name: '坐好', exact: true });
  await seated.tap();
  assert.equal(await seated.getAttribute('aria-pressed'), 'true');
  await p.locator('#styles button').nth(3).tap();
  await p.tap('#cancelLooks');
  assert.deepEqual((await getState(p)).looks, original);
  await p.tap('#interact');
  await p.tap('#enterShop');
  await p.locator('#actors button').first().tap();
  await p.locator('#slots button').nth(1).tap();
  await p.locator('#styles button').nth(3).tap();
  await p.setViewportSize({ width: 844, height: 390 });
  await p.locator('#swatches button').nth(4).tap();
  await p.tap('#wearLooks');
  const saved = await getState(p);
  assert.ok(saved.rescued && saved.onIsland);
  assert.deepEqual(saved.looks.yier[1], [3, 4]);
  assert.deepEqual(saved.looks.bubu, original.bubu);
  await p.tap('#face');
  await p.locator('#gestureList button').first().tap();
  assert.equal(await p.isVisible('#gestures'), false);
}

async function mine(p) {
  // Start from a pre-mining save, where a full five-floor payout unlocks the voyage.
  await p.evaluate(() => {
    const got = Array.from({ length: 9 }, (_, i) => i);
    localStorage.setItem('bubu-windbell-v1', JSON.stringify({ got, seen: [0] }));
  });
  await reloadGame(p);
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
      assert.equal((await getState(p)).mineHoney, 1);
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
    const progress = await getState(p);
    assert.equal(progress.mineHoney, total);
    assert.equal(progress.mineBest, index + 1);
    assert.equal(progress.got.length, 9);
    assert.equal(progress.tracking, total === 15);
    if (index < 4) await p.click('#digNext');
  }
  await p.click('#leaveMine');
  assert.equal((await getState(p)).mineHoney, 15);
  await reloadGame(p);
  const savedMine = await getState(p);
  assert.equal(savedMine.mineHoney, 15);
  assert.equal(savedMine.mineBest, 5);
  assert.equal(savedMine.got.length, 9);
  assert.equal(await p.evaluate(() => window.__game.game.jars.filter((j) => j.m.visible).length), 15);
  await p.click('#loot');
  assert.equal(await p.textContent('#progress'), '24 / 24');
  await p.click('#missionGo');
  await p.click('#interact');
  await sail(p, false);
}

async function touchCamera(p) {
  const touch = await p.context().newCDPSession(p);
  const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  const finger = (x, id = 1) => ({ x, y: 424, id });
  await send('touchStart', finger(90));
  await send('touchMove', finger(93));
  await send('touchEnd');
  assert.equal((await getState(p)).yaw, 0);
  await send('touchStart', finger(90));
  await send('touchStart', finger(90), finger(210, 2));
  await send('touchMove', finger(60), finger(300, 2));
  await send('touchEnd');
  await p.waitForFunction(() => window.__game.game.camera.position.z < 37);
  assert.equal((await getState(p)).yaw, 0);

  const j = await p.locator('#joystick').boundingBox();
  const stick = { x: j.x + j.width / 2, y: j.y + 8, id: 1 };
  await send('touchStart', stick);
  await send('touchStart', stick, finger(150, 2));
  await send('touchMove', stick, finger(270, 2));
  await p.waitForFunction(() => {
    const { state, controls } = window.__game;
    return state.yaw < -0.6 && state.z < 31.5 && controls.axis.y < -0.5;
  });
  await send('touchEnd');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.tap('#recenter');
  await p.waitForFunction(() => {
    const { state, game } = window.__game;
    const camera = game.camera.position;
    return (
      Math.cos(state.yaw - game.bear.root.rotation.y) < -0.999 &&
      Math.hypot(camera.x - state.x, camera.z - state.z) > 8
    );
  });
}

async function touchControls(m) {
  await m.tap('#config');
  for (const [width, height] of [
    [480, 320],
    [844, 390],
    [320, 568],
    [390, 844],
  ]) {
    await m.setViewportSize({ width, height });
    const fits = await m.$eval(
      '#settings',
      (e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight,
    );
    assert.ok(fits, 'settings fit at ' + width + 'x' + height);
  }
  await m.tap('#resume');
  async function verifyLayout() {
    const overflow = await m.evaluate(() => {
      const els = [...document.querySelectorAll('.pin b')].map((e) => e.getBoundingClientRect());
      const dialog = document.getElementById('atlas').getBoundingClientRect();
      return [
        dialog.top < 0 || dialog.bottom > innerHeight || dialog.left < 0 || dialog.right > innerWidth,
        els.some((a, i) =>
          els.some(
            (b, j) => i !== j && a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top,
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
}

async function tailorOrders(p) {
  await loadIsland(p, true);
  const original = (await getState(p)).looks;
  await p.tap('#loot');
  await p.tap('#tailorLink');
  await p.tap('#interact');
  await p.tap('#takeOrders');
  await p.tap('#wearLooks');
  assert.match(await p.textContent('#orderHint'), /再看看/);
  for (let step = 0; step < 3; step++) {
    if (step === 1) await p.setViewportSize({ width: 844, height: 390 });
    if (step === 2) await p.setViewportSize({ width: 390, height: 844 });
    const chips = p.locator('#orderItems button');
    const items = await chips.allTextContents();
    assert.equal(items.length, step + 1);
    for (const [i, text] of items.entries()) {
      await chips.nth(i).tap();
      const color = swatches.findIndex((name) => text.startsWith(name));
      const item = labels[i].indexOf(text.slice(swatches[color].length));
      assert.ok(color >= 0 && item > 0);
      await p.locator('#styles button').nth(item).tap();
      await p.locator('#swatches button').nth(color).tap();
    }
    await p.tap('#wearLooks');
  }
  assert.match(await p.textContent('#orderTitle'), /★★$/);
  assert.match(await p.textContent('#orderHint'), /蜂蜜 \+1/);
  await p.tap('#wearLooks');
  assert.equal(await p.locator('#orderItems button').count(), 1);
  await p.tap('#cancelLooks');
  await reloadGame(p);
  const saved = await getState(p);
  assert.deepEqual(saved.looks, original);
  assert.deepEqual(saved.roomBest, { boutique: 2 });
  assert.ok(saved.rescued && saved.onIsland);
}

async function enterShaft(p) {
  await p.keyboard.press('j');
  await p.click('#mineLink');
  await p.waitForSelector('#interact');
  await p.keyboard.press('f');
  await p.waitForSelector('#mineChat');
}

// Speed up only the animation clock. Cast from each player's own origin and
// let ordinary hook motion, collisions and the winch determine the result.
async function clearLayer(p) {
  const outcome = await p.evaluate(() => {
    const { mineGame } = window.__game,
      d = mineGame.dig;
    let now = performance.now();
    for (let i = 0; i < 1800 && !d.result; i++) {
      const hooks = d.p2 ? [d, d.p2] : [d];
      for (const [index, h] of hooks.entries()) {
        const aligned = (o) =>
          o.type !== 'stone' && Math.abs(Math.atan2(o.x - h.origin, o.y) - h.angle) < 0.031;
        if ((h.phase === 'swing' && d.items.some(aligned)) || h.load?.type === 'stone')
          document.getElementById(index ? 'dropClaw2' : 'dropClaw').click();
      }
      now += hooks.some((h) => h.phase === 'swing') ? 1000 / 35 : 100;
      mineGame.frame(now);
    }
    return { result: d.result, score: d.score, contribution: d.contribution, layout: d.level.layout };
  });
  assert.equal(outcome.result, 'won', JSON.stringify(outcome));
  assert.equal(outcome.score, outcome.contribution[0] + outcome.contribution[1]);
  await p.waitForSelector('#mineOverlay');
}

async function pairedMine(p) {
  const press = await connectPads(p);
  await press(9);
  await enterShaft(p);
  await p.click('#enterMine');
  await p.waitForSelector('#dropClaw2');
  await press(0);
  assert.ok(
    await p.evaluate(() => {
      const d = window.__game.mineGame.dig;
      return d.phase === 'swing' && d.p2.phase !== 'swing' && d.origin < 0 && d.p2.origin > 0;
    }),
  );
  await p.keyboard.press('Space');
  await clearLayer(p);
  assert.equal((await getState(p)).mineHoney, 1);
  await p.click('#leaveMine');
  await p.evaluate(() => {
    window.pads.push(window.connectPad());
  });
  await p.waitForFunction(() => window.__game.state.pad1);
  await p.keyboard.press('f');
  await p.click('#enterEndless');
  await p.waitForSelector('#dropClaw2');
  await press(4);
  await press(3, 1);
  await press(5);
  assert.ok(
    await p.evaluate(async () => {
      const d = window.__game.mineGame.dig;
      const button = window.pads.map((p) => p.buttons[0]);
      for (const b of button) b.pressed = true;
      await new Promise(requestAnimationFrame);
      for (const b of button) b.pressed = false;
      return (
        d.phase !== 'swing' &&
        d.p2.phase !== 'swing' &&
        d.active.winch > 0 &&
        d.active.frost > 0 &&
        d.tools.magnet === 0
      );
    }),
  );
  await p.evaluate(() => {
    window.pads[0] = null;
  });
  await p.waitForSelector('#mineOverlay');
  assert.ok(!(await getState(p)).p2);
  await p.evaluate(() => {
    window.pads[0] = window.connectPad();
  });
  await p.waitForFunction(() => window.__game.state.p2 && window.__game.state.pad1);
  assert.ok(await p.isVisible('#mineOverlay'));
  await p.click('#digNext');
  await p.evaluate(() => {
    window.pads[0] = null;
  });
  await p.waitForSelector('#mineOverlay');
  assert.ok(!(await getState(p)).p2);
  await p.click('#digNext');
  await clearLayer(p);
  const saved = await getState(p);
  assert.deepEqual([saved.mineHoney, saved.mineBest, saved.endlessBest], [2, 1, 1]);
  await p.click('#leaveMine');
  await p.keyboard.press('f');
  await p.click('#enterMine');
  assert.equal(await p.isVisible('#dropClaw2'), false);
}

async function endless(p) {
  await enterShaft(p);
  await p.tap('#enterEndless');
  await p.waitForFunction(() => window.__game.mineGame.dig?.motion > 0.1);
  const getLoot = () =>
    p.evaluate(() => window.__game.mineGame.dig.items.filter((o) => o.mobile).map((o) => [o.type, o.x, o.y]));
  const mobile = await getLoot();
  assert.deepEqual(mobile.map(([type]) => type).sort(), ['cart', 'chest', 'firefly']);
  await p.tap('#tool-magnet');
  await p.tap('#tool-frost');
  assert.notDeepEqual(await getLoot(), mobile);
  const still = await getLoot();
  await p.tap('#tool-winch');
  assert.deepEqual(await getLoot(), still);
  assert.ok(await p.evaluate(() => Object.values(window.__game.mineGame.dig.tools).every((n) => n === 0)));
  await p.tap('#pauseDig');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.tap('#digNext');
  await clearLayer(p);
  await p.tap('#digNext');
  const layout = await p.evaluate(() => {
    const d = window.__game.mineGame.dig;
    return d.level.target > 500 && d.level.seconds < 35 && d.index === 1 ? d.level.layout : null;
  });
  assert.ok(layout);
  await p.tap('#dropClaw');
  await p.evaluate(() => {
    window.__game.mineGame.dig.seconds = 0.01;
  });
  await p.waitForSelector('#mineOverlay');
  assert.equal(await p.textContent('#digNext'), '重试本层');
  await p.tap('#digNext');
  assert.deepEqual(await p.evaluate(() => window.__game.mineGame.dig.level.layout), layout);
  await p.tap('#pauseDig');
  await p.tap('#leaveMine');
  await reloadGame(p);
  const saved = await getState(p);
  assert.deepEqual([saved.mineHoney, saved.mineBest, saved.endlessBest], [1, 0, 1]);
}
