import assert from 'node:assert/strict';
import test from 'node:test';
import { entries } from '../../src/features/guide/catalog.js';
import { gearFor, goods, harvestable, honeyPrice, tools } from '../../src/features/trade/goods.js';
import { mushroomSlots } from '../../src/features/trade/mushrooms.js';
import {
  activeCooldowns,
  collect,
  freshBag,
  honeyLeft,
  sellPrice,
  trade,
  writeBag,
} from '../../src/features/trade/ledger.js';
import { taskById, taskInfo, tasks, tasksFor } from '../../src/features/trade/tasks.js';
import {
  collectHoney,
  honeyTotal,
  interaction,
  ready,
  rewardMining,
  rewardRoom,
} from '../../src/game/progress.js';
import { loadState, saveState } from '../../src/game/save.js';
import { friend, harbor, honeySpots, landing } from '../../src/world/locations.js';

const nature = entries.filter((e) => e.category === 'plant' || e.category === 'animal');
const status = (s, id) => taskInfo(s, taskById(id)).status;
const jars = (n) => Array.from({ length: n }, (_, i) => i);
function storage(saved) {
  const data = new Map([['bubu-windbell-v1', JSON.stringify(saved)]]);
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
const game = (data) => loadState(storage(data));
function reload(s) {
  const store = storage();
  assert.ok(saveState(s, store));
  return loadState(store);
}
function succeed(r) {
  assert.equal(r.ok, true, r.message);
  return r;
}
function refused(s, attempt) {
  const before = structuredClone(s.bag);
  const result = attempt();
  assert.equal(result.ok, false, result.message);
  assert.ok(result.message);
  assert.deepEqual(s.bag, before);
}
function claim(s, id) {
  const { coins, tool } = taskById(id);
  const balance = s.bag.coins;
  assert.equal(status(s, id), 'ready', id);
  succeed(trade(s, 'claim', id));
  assert.equal(status(s, id), 'claimed');
  assert.equal(s.bag.coins, balance + coins);
  if (tool) assert.ok(s.bag.tools.includes(tool));
  refused(s, () => trade(s, 'claim', id));
}

test('only marked plants enter the bag and each wildlife catch requires the right tool', () => {
  const s = game();
  assert.deepEqual(
    new Set(harvestable),
    new Set(['wildflower', 'sunflower', 'cattail', 'apple', 'mushroom', 'hibiscus', 'daisy', 'rose']),
  );
  assert.equal(nature.filter((e) => e.category === 'plant').length, 15);
  assert.equal(nature.filter((e) => e.category === 'animal').length, 9);
  assert.deepEqual(
    new Set(
      Object.values(goods)
        .filter((g) => g.sell)
        .map((g) => g.id),
    ),
    new Set([...nature.map((e) => e.id), 'moss', 'sand', 'bog', 'frost', 'crystal']),
  );
  const required = {
    butterfly: 'net',
    firefly: 'net',
    rabbit: 'snare',
    'snow-rabbit': 'snare',
    duck: 'wader',
    duckling: 'wader',
    gull: 'wader',
    starfish: 'wader',
  };
  for (const { id, category } of nature) {
    const item = goods[id];
    assert.equal(item.kind, category);
    assert.ok(item.description && item.name && Number.isSafeInteger(item.sell) && item.sell > 0);
    assert.equal(sellPrice(s, id), item.sell);
    assert.equal(gearFor(id), required[id] ?? null);
    if (required[id]) refused(s, () => collect(s, id));
    if (category === 'plant' && !harvestable.includes(id)) refused(s, () => collect(s, id));
    refused(s, () => trade(s, 'buy', id));
  }
  for (const id of Object.keys(tools)) {
    assert.equal(tasks.filter((t) => t.tool === id).length, 1);
    refused(s, () => trade(s, 'buy', id));
  }
  succeed(collect(s, 'fish'));
  assert.equal(s.bag.items.fish, 1);
});

test('unlocked tools follow alternating targets automatically, including after a legacy save', () => {
  const s = game({ bag: { found: { grass: 3 }, claimed: ['meadow'], equipped: 'net' } });
  assert.deepEqual(s.bag.tools, ['net']);
  assert.equal(Object.hasOwn(s.bag, 'equipped'), false);
  refused(s, () => collect(s, 'duck'));
  refused(s, () => collect(s, 'rabbit'));
  succeed(collect(s, 'butterfly'));
  claim(s, 'wings');
  succeed(collect(s, 'rabbit'));
  succeed(collect(s, 'firefly'));
  succeed(collect(s, 'apple', 2));
  claim(s, 'orchard');
  const r = reload(s);
  const owned = [...r.bag.tools];
  assert.deepEqual(new Set(owned), new Set(Object.keys(tools)));
  refused(r, () => trade(r, 'equip', 'snare'));
  for (const id of [
    'gull',
    'rabbit',
    'butterfly',
    'duck',
    'wildflower',
    'firefly',
    'snow-rabbit',
    'starfish',
  ]) {
    const count = r.bag.items[id] ?? 0;
    succeed(collect(r, id));
    assert.equal(r.bag.items[id], count + 1);
    assert.deepEqual(r.bag.tools, owned);
    assert.equal(Object.hasOwn(r.bag, 'equipped'), false);
  }
});

test('batch purchases, sales and honey exchanges settle the confirmed quantity only', () => {
  const s = game({ got: jars(5), bag: { coins: 3 * goods.bait.price, items: { apple: 5 } } });
  succeed(trade(s, 'buy', 'bait', 3));
  assert.equal(s.bag.coins, 0);
  assert.equal(s.bag.items.bait, 3);
  refused(s, () => trade(s, 'buy', 'bait', 3));
  succeed(trade(s, 'sell', 'apple', 4));
  assert.equal(s.bag.coins, 4 * goods.apple.sell);
  assert.equal(s.bag.sold, 4);
  assert.equal(s.bag.items.apple, 1);
  refused(s, () => trade(s, 'sell', 'apple', 4));
  succeed(trade(s, 'exchange', 'honey', 3));
  assert.equal(honeyLeft(s), 2);
  assert.equal(s.bag.coins, 4 * goods.apple.sell + 3 * honeyPrice);
  refused(s, () => trade(s, 'exchange', 'honey', 3));
  assert.deepEqual(reload(s).bag, s.bag);
});

test('all 14 commissions have a playable sequence, survive selling the entire collection and pay once', () => {
  const s = game(),
    b = s.bag;
  assert.equal(tasks.length, 14);
  assert.equal(new Set(tasks.map((t) => t.id)).size, 14);
  assert.equal(b.tracked, 'meadow');
  refused(s, () => trade(s, 'claim', 'meadow'));
  refused(s, () => trade(s, 'track', 'wings'));
  succeed(trade(s, 'track', 'meadow'));
  assert.equal(reload(s).bag.tracked, null);
  succeed(trade(s, 'track', 'meadow'));
  for (const id of ['wildflower', 'mushroom', 'sunflower']) {
    succeed(collect(s, id));
    succeed(trade(s, 'sell', id));
  }
  assert.equal(status(s, 'barter'), 'ready');
  claim(s, 'meadow');
  assert.equal(b.tracked, 'wings');
  refused(s, () => collect(s, 'rabbit'));
  succeed(collect(s, 'butterfly'));
  for (let i = 0; i < 2; i++) succeed(collect(s, 'firefly'));
  claim(s, 'wings');
  for (let i = 0; i < 2; i++) succeed(collect(s, 'rabbit'));
  for (let i = 0; i < 2; i++) succeed(collect(s, 'apple'));
  assert.equal(b.fallen, 0);
  assert.equal(status(s, 'fallen'), 'locked');
  claim(s, 'orchard');
  assert.equal(status(s, 'fallen'), 'active');
  for (let i = 0; i < 3; i++) succeed(collect(s, 'apple', 1, { fallen: true }));
  for (const id of ['duck', 'duckling', 'gull', 'fish', 'fish', 'fish']) succeed(collect(s, id));
  assert.equal(status(s, 'album'), 'active');
  succeed(collect(s, 'cattail'));
  assert.equal(status(s, 'album'), 'ready');
  for (let i = 0; i < honeySpots.length; i++) collectHoney(s, i);
  s.onIsland = true;
  for (const id of ['hibiscus', 'starfish']) succeed(collect(s, id));
  assert.equal(status(s, 'coast'), 'ready');
  s.rescued = true;
  for (const id of ['rose', 'daisy']) succeed(collect(s, id));
  succeed(collect(s, 'snow-rabbit'));
  assert.equal(status(s, 'snow'), 'active');
  assert.equal(status(s, 'bells'), 'active');
  s.summited = true;
  s.bells = 7;
  assert.equal(status(s, 'keeper'), 'locked');
  refused(s, () => trade(s, 'claim', 'keeper'));
  assert.equal(Object.keys(b.found).length, 17);
  assert.equal(taskById('keeper').goal, 17);
  const before = tasksFor(s);
  for (const [id, count] of Object.entries(b.items)) {
    const coins = b.coins;
    succeed(trade(s, 'sell', id, count));
    assert.equal(b.coins, coins + count * goods[id].sell);
  }
  assert.deepEqual(b.items, {});
  assert.deepEqual(tasksFor(s), before);
  for (const { id } of tasks) if (!b.claimed.includes(id)) claim(s, id);
  assert.equal(b.claimed.length, 14);
  assert.equal(
    b.coins,
    tasks.reduce((sum, t) => sum + t.coins, 0) +
      Object.entries(b.found).reduce((sum, [id, n]) => sum + goods[id].sell * n, 0),
  );
  const restored = reload(s);
  assert.equal(restored.bag.coins, b.coins);
  assert.deepEqual(restored.bag.found, b.found);
  assert.equal(restored.bag.sold, b.sold);
  assert.equal(restored.bag.fallen, 3);
  assert.deepEqual(new Set(restored.bag.tools), new Set(Object.keys(tools)));
  assert.equal(Object.hasOwn(restored.bag, 'equipped'), false);
  for (const id of Object.keys(b.found)) assert.ok(restored.guide.has(id));
  for (const t of tasksFor(restored)) {
    assert.equal(t.status, 'claimed', t.id);
    refused(restored, () => trade(restored, 'claim', t.id));
  }
});

test('bait stacks and spends only on catches, basket skips apples and fish, badge rounds each sale up', () => {
  const s = game({ bag: { coins: 2 * goods.bait.price + goods.basket.price + goods.badge.price } });
  succeed(trade(s, 'buy', 'bait', 2));
  for (const id of ['basket', 'badge']) {
    refused(s, () => trade(s, 'buy', id, 2));
    succeed(trade(s, 'buy', id));
    refused(s, () => trade(s, 'buy', id));
  }
  assert.equal(s.bag.coins, 0);
  refused(s, () => trade(s, 'buy', 'bait'));
  for (let i = 0; i < 2; i++) succeed(trade(s, 'use', 'bait'));
  refused(s, () => trade(s, 'use', 'bait'));
  assert.equal(succeed(collect(s, 'apple')).qty, 1);
  assert.equal(succeed(collect(s, 'apple', 1, { fallen: true })).qty, 1);
  assert.equal(s.bag.items.apple, 2);
  assert.equal(s.bag.fallen, 1);
  assert.equal(succeed(collect(s, 'wildflower')).qty, 2);
  assert.equal(succeed(collect(s, 'mushroom')).qty, 2);
  assert.equal(succeed(collect(s, 'fish')).qty, 1);
  claim(s, 'meadow');
  refused(s, () => collect(s, 'duck'));
  assert.equal(s.bag.lure, 6);
  succeed(collect(s, 'butterfly'));
  const r = reload(s);
  assert.deepEqual(r.bag, s.bag);
  assert.equal(r.bag.lure, 5);
  for (let i = 0; i < 6; i++) succeed(collect(r, 'firefly'));
  assert.equal(r.bag.lure, 0);
  for (const id of ['apple', 'butterfly']) {
    const coins = r.bag.coins,
      n = r.bag.items[id],
      price = Math.ceil(goods[id].sell * 1.25);
    succeed(trade(r, 'sell', id, n));
    assert.equal(r.bag.coins, coins + n * price);
  }
});

test('invalid quantities, insufficient funds or stock and unsafe totals leave both sides unchanged', () => {
  const s = game({ got: [0], bag: { coins: 10, items: { apple: 2, bait: 1 } } });
  for (const qty of [0, -1, 1.1, '1', null, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    for (const [op, id] of [
      ['buy', 'bait'],
      ['sell', 'apple'],
      ['use', 'bait'],
      ['exchange', 'honey'],
    ])
      refused(s, () => trade(s, op, id, qty));
    refused(s, () => collect(s, 'apple', qty));
  }
  for (const id of [null, 'unknown', '__proto__', 'constructor', ['apple'], 'badge', 'net']) {
    refused(s, () => collect(s, id));
    refused(s, () => trade(s, 'sell', id));
  }
  refused(s, () => trade(s, 'buy', 'bait', 2));
  refused(s, () => trade(s, 'sell', 'apple', 3));
  refused(s, () => trade(s, 'use', 'bait', 2));
  refused(s, () => trade(s, 'exchange', 'honey', 2));
  s.bag.coins = s.bag.items.bait = s.bag.lure = Number.MAX_SAFE_INTEGER;
  refused(s, () => trade(s, 'sell', 'apple'));
  refused(s, () => trade(s, 'buy', 'bait'));
  refused(s, () => trade(s, 'use', 'bait'));
  refused(s, () => trade(s, 'exchange', 'honey'));
  succeed(collect(s, 'apple'));
  refused(s, () => trade(s, 'claim', 'meadow'));
  s.bag.items.apple = Number.MAX_SAFE_INTEGER;
  refused(s, () => collect(s, 'apple'));
});

test('legacy honey, mining and room rewards exchange once without relocking the boat, rescue or portals', () => {
  const s = game({ got: jars(8), guide: ['rabbit'], mineBest: 0, seen: [0, 1] });
  assert.deepEqual(s.bag, freshBag());
  assert.equal(honeyLeft(s), 8);
  succeed(trade(s, 'exchange', 'honey', 8));
  assert.equal(honeyTotal(s), 8);
  assert.equal(collectHoney(s, 0), false);
  assert.equal(honeyLeft(s), 0);
  for (let i = 1; i <= 5; i++) rewardMining(s, i);
  assert.equal(honeyLeft(s), 15);
  succeed(trade(s, 'exchange', 'honey', 15));
  assert.equal(interaction({ ...s, ...harbor }), 'locked');
  assert.ok(rewardRoom(s, 'mill', 1).unlocked);
  succeed(trade(s, 'exchange', 'honey'));
  assert.equal(s.bag.coins, honeySpots.length * honeyPrice);
  assert.equal(honeyLeft(s), 0);
  assert.ok(ready(s));
  assert.equal(interaction({ ...s, ...harbor }), 'depart');
  s.onIsland = true;
  assert.equal(interaction({ ...s, ...friend }), 'rescue');
  s.rescued = true;
  s.realm = 'town';
  const r = reload(s);
  assert.ok(r.rescued && r.realm === 'town' && r.guide.has('rabbit'));
  assert.equal(honeyLeft(r), 0);
  assert.equal(honeyTotal(r), honeySpots.length);
  assert.deepEqual(r.got, s.got);
  assert.equal(interaction({ ...r, ...landing, realm: null }), 'return');
  rewardRoom(r, 'mill', 3);
  refused(r, () => trade(r, 'exchange', 'honey'));
  collectHoney(r, 8);
  assert.equal(honeyLeft(r), 1);
});

test('corrupt and obsolete fields cannot mint equipment, repeat claims or revive invalid cooldowns', () => {
  for (const bag of [null, [], false, 3]) assert.deepEqual(game({ bag }).bag, freshBag());
  const now = Date.now();
  const cooldowns = {
    'a:isles:rabbit:0': now + 30000,
    'p:town:rose:1:2': now + 45000,
    'a:expired': now - 1,
    'p:far': now + 700000,
    'a:invalid': '3',
    'other:1': now + 5000,
    ['p:' + 'q'.repeat(120)]: now + 1000,
  };
  const valid = { 'a:isles:rabbit:0': now + 30000, 'p:town:rose:1:2': now + 45000 };
  assert.deepEqual(activeCooldowns(cooldowns, now), valid);
  const s = game({
    got: [0],
    bag: {
      coins: -2,
      sold: '1',
      lure: 2.5,
      exchanged: 50,
      fallen: 4,
      items: { apple: 1, basket: 5, unknown: 1, fish: 0 },
      found: { apple: -3, unknown: 2 },
      tools: ['snare', 'wader'],
      equipped: 'snare',
      claimed: ['unknown', 'meadow', 'wings', 'orchard', 'orchard', 'keeper'],
      tracked: 'keeper',
      cooldowns,
    },
  });
  assert.deepEqual(s.bag, {
    ...freshBag(),
    exchanged: 1,
    fallen: 1,
    items: { apple: 1, basket: 1 },
    found: { apple: 1 },
    cooldowns: valid,
  });
  assert.equal(ready(s), false);
  assert.equal(honeyLeft(s), 0);
  s.bag.cooldowns = cooldowns;
  assert.deepEqual(reload(s).bag.cooldowns, valid);
  assert.equal(
    saveState(s, {
      setItem() {
        throw new Error('Storage disabled');
      },
    }),
    false,
  );
  assert.equal(s.bag.items.apple, 1);
});

test('partial trees and mushroom turns persist independently of cooldowns, including on legacy saves', () => {
  const now = Date.now();
  const home = 'p:home:apple:-78:288',
    town = 'p:town:apple:117:147',
    empty = 'p:home:apple:13:-45';
  const slot = 'p:forage:mushroom:1';
  const cooldowns = { [empty]: now + 90000, [slot]: now + 90000 };
  const b = game({ bag: { cooldowns: { [empty]: cooldowns[empty] } } }).bag;
  assert.equal(b.cooldowns[empty], cooldowns[empty]);
  assert.deepEqual(b.appleStock, {});
  assert.deepEqual(
    b.mushroomTurns,
    mushroomSlots.map(() => 0),
  );
  const s = game({
    bag: {
      seed: 0,
      appleStock: {
        [home]: 1,
        [town]: 2,
        [empty]: 2,
        'p:town:apple:-9:9': '2',
        'p:home:apple:0:0': 3,
        'p:home:apple:8:-8': 0,
        'p:home:pine:5:2': 1,
        'p:mountain:apple:1:2': 1,
        constructor: 2,
      },
      cooldowns: {
        ...cooldowns,
        'p:forage:mushroom:-1': now + 5000,
        ['p:forage:mushroom:' + mushroomSlots.length]: now + 5000,
      },
      mushroomTurns: [1, 2, 3, '2', null, 1.15, 4, -3, ...Array(30).fill(999)],
    },
  });
  assert.equal(s.bag.seed, 0);
  assert.deepEqual(s.bag.appleStock, { [home]: 1, [town]: 2 });
  assert.deepEqual(s.bag.cooldowns, cooldowns);
  assert.deepEqual(
    s.bag.mushroomTurns,
    mushroomSlots.map((_, i) => (i < 3 ? i + 1 : 0)),
  );
  assert.deepEqual(reload(s).bag, s.bag);
  const snapshot = writeBag(s.bag);
  delete s.bag.appleStock[town];
  s.bag.cooldowns[town] = now + 90000;
  s.bag.mushroomTurns[1] = 3;
  assert.equal(snapshot.appleStock[town], 2);
  assert.equal(snapshot.mushroomTurns[1], 2);
  const r = reload(s);
  assert.equal(r.bag.appleStock[town], undefined);
  assert.equal(r.bag.cooldowns[town], now + 90000);
  r.bag.cooldowns[slot] = now - 1;
  const ready = reload(r);
  assert.equal(ready.bag.cooldowns[slot], undefined);
  assert.equal(ready.bag.mushroomTurns[1], 3);
  assert.equal(ready.bag.appleStock[home], 1);
  for (const seed of [-1, 2 ** 32, 1.2, '23', false]) {
    const bad = game({ bag: { seed, mushroomTurns: '123' } }).bag;
    assert.ok(Number.isInteger(bad.seed) && bad.seed >= 0 && bad.seed < 2 ** 32);
    assert.deepEqual(bad.mushroomTurns, freshBag().mushroomTurns);
  }
});

test('old scenic plant stock can be sold and keeps rewards without replacing missing species', () => {
  const found = Object.fromEntries(nature.filter((e) => e.id !== 'daisy').map((e) => [e.id, 1]));
  found.apple = 2;
  const s = game({
    bag: {
      items: { grass: 1, palm: 1, 'snow-pine': 1 },
      found,
      claimed: ['meadow', 'wings', 'orchard', 'album', 'coast', 'keeper'],
    },
  });
  assert.deepEqual(s.bag.tools, ['net', 'snare', 'wader']);
  assert.equal(status(s, 'album'), 'claimed');
  assert.equal(status(s, 'coast'), 'claimed');
  const keeper = taskInfo(s, taskById('keeper'));
  assert.equal(keeper.status, 'active');
  assert.equal(keeper.progress, keeper.goal - 1);
  assert.match(keeper.hint, /还缺雏菊/);
  for (const id of ['grass', 'palm', 'snow-pine']) {
    refused(s, () => collect(s, id));
    succeed(trade(s, 'sell', id));
  }
  assert.equal(s.bag.coins, goods.grass.sell + goods.palm.sell + goods['snow-pine'].sell);
  succeed(collect(s, 'daisy'));
  assert.doesNotMatch(taskInfo(s, taskById('keeper')).hint, /还缺/);
  claim(s, 'keeper');
  const r = reload(s);
  assert.deepEqual(r.bag.items, { daisy: 1 });
  for (const id of s.bag.claimed) {
    assert.equal(status(r, id), 'claimed');
    refused(r, () => trade(r, 'claim', id));
  }
});
