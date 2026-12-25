import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Float32BufferAttribute, Group, Points, Scene } from 'three';
import { entries, infer, observe } from '../../src/features/guide/entries.js';
import { illustration } from '../../src/features/guide/art.js';
import { houses } from '../../src/features/houses/doors.js';
import { createMountain } from '../../src/features/realms/art/mountain.js';
import { createTown } from '../../src/features/realms/art/town.js';
import { mountainPins, townPins } from '../../src/features/realms/routes.js';
import { flora } from '../../src/world/flora.js';
import { wildlife } from '../../src/world/animals.js';
import { boutique, friend, harbor, landing, mine } from '../../src/world/locations.js';

function lights(x, z) {
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([x, 1, z], 3));
  const dots = new Points(g);
  dots.name = '萤火虫';
  return dots;
}

test('every guide page has an illustration, a location and a clue', () => {
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  const empty = illustration({});
  for (const entry of entries) {
    assert.ok(entry.name && entry.hint && entry.description && entry.location, entry.id);
    assert.ok(['animal', 'plant', 'building', 'npc'].includes(entry.category));
    assert.ok(['home', 'island', 'town', 'mountain'].includes(entry.region));
    assert.notEqual(illustration(entry), empty, entry.id);
  }
});

test('the four maps, houses and fishing game account for the entire guide', () => {
  const scene = new Scene(),
    blocks = [];
  const { flowers } = flora(scene, blocks, [], { shrubs: [], grass: [], blooms: [[122, 1, -53, 1, 1]] });
  wildlife(scene, blocks, flowers);
  scene.add(lights(0, 32));
  // The islet is offset in the shared outdoor scene. Its starfish move relative to this parent.
  const islet = new Group(),
    starfish = new Group();
  islet.position.set(127, 0, -48);
  starfish.name = '海星';
  starfish.position.set(-10.75, 0, -2.73);
  islet.add(starfish);
  scene.add(islet);
  blocks.push([121, -53, 0.55, 7, 1.45, 4]);
  const guide = new Set(),
    game = { scene, blocks, bear: { root: new Group() } };
  const visit = (state, activity) => {
    for (const id of observe({ ...state, guide }, game, activity)) guide.add(id);
  };
  for (const [x, z] of [
    [0, 32],
    [-8, 29],
    [7, 31],
    [16, 18],
    [18, 7],
    [19, 27],
    [22, 56],
    [-55, -36],
    [-16, 15],
    [38, -45],
    [0, 9],
    [-37, 26],
  ])
    visit({ x, z, night: true });
  for (const room of houses) {
    visit(room);
    assert.ok(guide.has(room.id), room.name);
  }
  for (const place of [mine, harbor]) visit(place);
  const room = houses.find((h) => h.id === 'fishing');
  visit({ room });
  assert.ok(!guide.has('fish'));
  visit({ room }, 'fishing');
  for (const place of [landing, { x: 116, z: -48 }, { x: 121, z: -53 }, boutique, friend])
    visit({ ...place, onIsland: true });
  assert.ok(guide.has('yier') && !guide.has('portal'));
  visit({ ...friend, onIsland: true, rescued: true });
  assert.ok(guide.has('portal'));
  for (const [realm, create, pins, extra] of [
    [
      'town',
      createTown,
      townPins,
      [
        [0, 1],
        [18, 0],
        [-12, -3],
      ],
    ],
    [
      'mountain',
      createMountain,
      mountainPins,
      [
        [-8, 2],
        [15, 5],
      ],
    ],
  ]) {
    const area = create();
    area.scene.add(game.bear.root);
    for (const { x, z } of [...pins, ...extra.map(([x, z]) => ({ x, z }))])
      visit({ x, z, realm, rescued: true, onIsland: true });
    area.dispose();
  }
  assert.deepEqual(guide, new Set(entries.map((e) => e.id)));
});

test('a cached scene tracks moving animals, both players and active night lights', () => {
  const scene = new Scene(),
    rabbit = new Group(),
    dots = lights(9, 32);
  rabbit.name = '草地兔';
  rabbit.position.set(9, 0, 32);
  scene.add(rabbit, dots);
  const state = { x: 0, z: 32, other: { x: 9, z: 32 } };
  const scan = () => observe(state, { scene });
  assert.deepEqual(scan(), ['bubu']);
  state.p2 = true;
  assert.deepEqual(scan(), ['bubu', 'rabbit']);
  rabbit.position.x = 24;
  state.night = true;
  assert.deepEqual(scan(), ['bubu', 'firefly']);
  dots.visible = false;
  assert.deepEqual(scan(), ['bubu']);
  rabbit.position.x = 0;
  assert.ok(scan().includes('rabbit'));
  state.room = houses[0];
  assert.deepEqual(scan(), ['bubu', state.room.id]);
  state.room = null;
  state.sailing = true;
  assert.deepEqual(scan(), ['bubu', 'ship']);
});

test('legacy saves restore proven progress without assuming unseen local wildlife or locked realms', () => {
  const progress = {
    roomBest: { tent: 1 },
    roomEndless: { fishing: 3 },
    mineBest: 1,
    bells: 5,
    summited: true,
    skiBest: 34000,
  };
  const home = ['bubu', 'tent', 'fishing', 'fish', 'mine', 'miner'];
  assert.deepEqual(new Set(infer(progress)), new Set(home));
  const island = { ...progress, roomBest: { ...progress.roomBest, boutique: 2 }, rescued: true };
  assert.deepEqual(
    new Set(infer(island)),
    new Set([
      ...home,
      'harbor',
      'ship',
      'landing',
      'boutique',
      'tailor',
      'arch',
      'yier',
      'portal',
      'market',
      'town',
      'garden',
      'summit',
      'ski',
    ]),
  );
});
