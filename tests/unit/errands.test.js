import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { sitesById } from '../../src/world/frontier.js';
import { floor } from '../../src/world/land.js';
import { createDriving } from '../../src/game/driving.js';
import { loadState, saveState } from '../../src/game/save.js';
import { collect, trade } from '../../src/features/trade/ledger.js';
import {
  errands,
  npcs,
  readErrands,
  requirements,
  perform,
  status,
  trackedErrand,
} from '../../src/features/errands/data.js';
import { createResidents, makeResident } from '../../src/features/errands/models.js';

function storage() {
  let data = null;
  return {
    getItem: () => data,
    setItem: (k, value) => {
      data = value;
    },
  };
}

test('residents can greet arrivals while leaving a lane clear, and cannot interact with a moving car', () => {
  const game = { blocks: [] },
    state = loadState(storage());
  const { near } = createResidents(game, state);
  assert.equal(npcs.length, 9);
  for (const npc of npcs) {
    const { x, z } = sitesById.get(npc.site),
      y = floor(x, z);
    Object.assign(state, { x, z, y });
    assert.equal(near(), npc);
    for (const key of ['driving', 'swim', 'airborne', 'climbing', 'room', 'realm', 'sailing']) {
      state[key] = true;
      assert.equal(near(), null);
      state[key] = false;
    }
    const engine = createDriving(game.blocks);
    const yaw = sitesById.get(npc.site).angle;
    assert.ok(engine.start({ ...state, yaw }), npc.site);
    assert.deepEqual([engine.car.x, engine.car.z], [x, z]);
    engine.step(0.8, 0, 1);
    assert.ok(Math.abs(engine.car.z - z) > 4, npc.site);
    assert.ok(Math.abs(engine.car.x - x) < 1e-8);
    const resident = makeResident(npc);
    const bounds = new Box3().setFromObject(resident.root, true);
    assert.ok(
      Math.abs(bounds.min.y - y) < 0.09 && bounds.max.y - y > 1.45 && bounds.max.y - y < 1.95,
      npc.name,
    );
  }
});

test('saved quests reject unknown, duplicate and inconsistent progress without mutating island commissions', () => {
  assert.deepEqual(readErrands(), { active: [], done: [], tracked: null });
  assert.deepEqual(
    readErrands({
      active: ['moss', 'road', 'road', 12, {}],
      done: ['moss', 'moss', 'toString'],
      tracked: 'moss',
    }),
    { active: ['road'], done: ['moss'], tracked: null },
  );
  assert.deepEqual(readErrands({ done: 'moss', active: 'road', tracked: 'road' }), readErrands());
  const db = storage(),
    s = loadState(db);
  assert.equal(perform(s, 'accept', 'cones'), false);
  assert.equal(perform(s, 'accept', 'cones', 'npc:ice'), false);
  assert.ok(perform(s, 'accept', 'cones', 'npc:cedars'));
  assert.equal(trackedErrand(s).target, 'npc:ice');
  assert.ok(perform(s, 'track', 'cones'));
  assert.equal(trackedErrand(s), null);
  assert.ok(perform(s, 'track', 'cones'));
  assert.equal(perform(s, 'deliver', 'cones', 'npc:cedars'), false);
  assert.ok(saveState(s, db));
  const next = loadState(db);
  assert.deepEqual(next.errands, s.errands);
  assert.ok(perform(next, 'deliver', 'cones', 'npc:ice'));
  assert.equal(trackedErrand(next), null);
  assert.ok(saveState(next, db));
  const last = loadState(db);
  assert.equal(perform(last, 'deliver', 'cones', 'npc:ice'), false);
  assert.equal(perform(last, 'accept', 'cones', 'npc:cedars'), false);
  assert.deepEqual(last.bag.claimed, []);
  assert.equal(last.bag.tracked, 'meadow');
});

test('historical finds and current stock are checked independently, rewards and handover are atomic', () => {
  const db = storage(),
    s = loadState(db),
    npc = 'npc:cedars';
  assert.ok(perform(s, 'accept', 'moss', npc));
  assert.ok(collect(s, 'moss', 1).ok);
  assert.equal(perform(s, 'deliver', 'moss', npc), false);
  assert.ok(collect(s, 'moss', 1).ok);
  assert.ok(trade(s, 'sell', 'moss', 2).ok);
  assert.equal(perform(s, 'deliver', 'moss', npc), false);
  assert.ok(collect(s, 'moss').ok);
  s.bag.coins = Number.MAX_SAFE_INTEGER;
  assert.equal(perform(s, 'deliver', 'moss', npc), false);
  assert.equal(s.bag.items.moss, 1);
  s.bag.coins = 0;
  assert.ok(perform(s, 'deliver', 'moss', npc));
  assert.equal(s.bag.items.moss, undefined);
  assert.equal(s.bag.items.bait, 1);
  assert.equal(s.bag.found.moss, 3);
  assert.ok(saveState(s, db));
  assert.equal(loadState(db).bag.found.moss, 3);
  assert.equal(perform(s, 'deliver', 'moss', npc), false);
});

test('driving progress survives a save and requires actual camp discoveries for the longer tour', () => {
  const db = storage(),
    s = loadState(db),
    npc = 'npc:wind';
  s.odometer = 999.99;
  assert.ok(perform(s, 'accept', 'road', npc));
  assert.match(trackedErrand(s).progress, /999\/1000/);
  assert.equal(perform(s, 'deliver', 'road', npc), false);
  assert.ok(saveState(s, db));
  const next = loadState(db);
  assert.equal(next.odometer, s.odometer);
  next.odometer = 3500;
  assert.ok(perform(next, 'accept', 'loop', npc));
  assert.equal(perform(next, 'deliver', 'loop', npc), false);
  for (const site of ['wind', 'cedars', 'fen']) next.surveyed.add(site);
  assert.ok(perform(next, 'deliver', 'loop', npc));
  assert.equal(trackedErrand(next).title, '小笨汽车试车记');
  assert.ok(perform(next, 'deliver', 'road', npc));
});

test('each camp errand is individually attainable and gives its reward only once', () => {
  const s = loadState(storage());
  for (const job of errands) {
    assert.ok(perform(s, 'accept', job.id, job.issuer.id), job.title);
    for (const need of job.needs) {
      if (need.item || need.drop) assert.ok(collect(s, need.item ?? need.drop, need.count).ok);
      if (need.drive) s.odometer += need.count;
      for (const site of need.sites ?? []) {
        assert.ok(sitesById.has(site));
        s.surveyed.add(site);
      }
    }
    assert.equal(status(s, job), 'ready');
    const coins = s.bag.coins;
    assert.ok(perform(s, 'deliver', job.id, job.recipient.id));
    assert.equal(perform(s, 'deliver', job.id, job.recipient.id), false);
    assert.equal(status(s, job), 'done');
    assert.equal(s.bag.coins, coins + job.coins);
  }
  assert.equal(s.errands.done.length, errands.length);
});

test('the cross-world itinerary points to the next unvisited site after reloading', () => {
  const db = storage(),
    s = loadState(db),
    job = errands.find((j) => j.id === 'echo');
  assert.ok(perform(s, 'accept', 'echo', 'npc:skyGarden'));
  const step = (state) => requirements(state, job)[0];
  assert.equal(step(s).nextSite, 'skyCrown');
  assert.match(step(s).hint, /曜轮天台、星髓晶宫/);
  s.surveyed.add('skyCrown');
  assert.ok(saveState(s, db));
  const next = loadState(db);
  assert.equal(step(next).nextSite, 'caveHeart');
  assert.equal(step(next).complete, false);
  next.surveyed.add('caveHeart');
  assert.equal(step(next).nextSite, undefined);
  assert.equal(step(next).complete, true);
  assert.equal(status(next, job), 'ready');
  assert.equal(trackedErrand(next).target, 'npc:skyGarden');
});

test('an old island save keeps tools, claimed rewards, discoveries and tracking after handing over stock', () => {
  const db = storage(),
    found = { apple: 2, sunflower: 1 },
    claimed = ['meadow', 'orchard'];
  db.setItem('bubu-windbell-v1', JSON.stringify({ bag: { found, items: found, claimed, tracked: 'lake' } }));
  const s = loadState(db);
  assert.deepEqual(s.errands, readErrands());
  assert.ok(perform(s, 'accept', 'picnic', 'npc:prairie'));
  assert.ok(perform(s, 'deliver', 'picnic', 'npc:prairie'));
  assert.ok(saveState(s, db));
  const next = loadState(db);
  assert.deepEqual(next.bag.claimed, claimed);
  assert.deepEqual(next.bag.tools, ['net', 'wader']);
  assert.equal(next.bag.tracked, 'lake');
  assert.deepEqual(next.bag.found, found);
  assert.deepEqual(next.bag.items, { bait: 1 });
  assert.equal(next.bag.coins, 45);
  assert.equal(perform(next, 'deliver', 'picnic', 'npc:prairie'), false);
  assert.equal(trade(next, 'claim', 'orchard').ok, false);
});

test('spending a shared drop invalidates the competing delivery until stock is replenished', () => {
  const db = storage(),
    s = loadState(db),
    wings = errands.find((j) => j.id === 'wings');
  assert.ok(perform(s, 'accept', 'wings', 'npc:caveBridge'));
  assert.ok(perform(s, 'accept', 'chime', 'npc:skyGarden'));
  assert.ok(collect(s, 'crystal', 2).ok);
  assert.ok(collect(s, 'frost').ok);
  assert.ok(trade(s, 'sell', 'crystal', 1).ok);
  assert.equal(status(s, wings), 'ready');
  assert.ok(perform(s, 'deliver', 'chime', 'npc:skyGarden'));
  assert.equal(status(s, wings), 'active');
  assert.ok(saveState(s, db));
  const next = loadState(db);
  assert.equal(next.bag.found.crystal, 2);
  assert.deepEqual(
    requirements(next, wings).map((step) => step.complete),
    [true, false],
  );
  assert.equal(perform(next, 'deliver', 'wings', 'npc:caveBridge'), false);
  assert.ok(collect(next, 'crystal').ok);
  assert.ok(perform(next, 'deliver', 'wings', 'npc:caveBridge'));
  assert.deepEqual(next.errands.done, ['chime', 'wings']);
});
