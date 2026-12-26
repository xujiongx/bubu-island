import test from 'node:test';
import assert from 'node:assert/strict';
import { addMarker, eraseMarker, readMarkers, markerLimit, colours } from '../../src/features/map/markers.js';
import { loadState, saveState } from '../../src/game/save.js';
import { materials } from '../../src/features/trade/goods.js';
import { collect, trade } from '../../src/features/trade/ledger.js';
import { zones } from '../../src/features/combat/zones.js';
import { icon } from '../../src/features/trade/icons.js';
function store(data) {
  let value = JSON.stringify(data);
  return {
    getItem: () => value,
    setItem: (_, next) => {
      value = next;
    },
  };
}
test('pins share the outdoor layer, isolate portal maps and reuse only a deleted number', () => {
  const state = loadState(store());
  const first = addMarker(state, { x: 25.13, z: 1000 });
  assert.equal(first.x, 25.1);
  assert.equal(first.realm, null);
  state.realm = 'mountain';
  const second = addMarker(state, { x: 2, z: -5 });
  state.target = second.id;
  eraseMarker(state, first);
  assert.equal(state.target, second.id);
  const replacement = addMarker(state, { x: 3, z: 4 });
  assert.equal(replacement.id, first.id);
  eraseMarker(state, second);
  assert.equal(state.target, null);
  for (let i = 1; i < markerLimit; i++) addMarker(state, { x: 0, z: 0 });
  assert.equal(addMarker(state, { x: 0, z: 0 }), null);
  assert.deepEqual(readMarkers(state.markers), state.markers);
});
test('invalid coordinates, duplicate ids, invalid palettes and legacy saves do not poison navigation', () => {
  const base = { x: 4, z: 20, realm: null, id: 'mark:3', color: 'invalid', name: '   ' };
  const rows = [
    null,
    {},
    base,
    base,
    { ...base, id: 'gate' },
    { ...base, id: 'mark:4', x: NaN },
    { ...base, id: 'mark:5', realm: 'room' },
    { ...base, id: 'mark:6', z: 4300 },
  ];
  assert.deepEqual(readMarkers(rows), [{ ...base, name: '标记 3', color: colours[0] }]);
  const bad = loadState(store({ miniZoom: 0, odometer: -1, weapons: [true, 'junk'], markers: 7 }));
  assert.deepEqual([bad.miniZoom, bad.odometer, bad.weapons, bad.markers], [1, 0, ['sword', 'bow'], []]);
});
test('wilderness loot has five separate icons, can be sold, and never inflates the discovery book', () => {
  const db = store();
  const s = loadState(db);
  const m = addMarker(s, { x: -2070, z: -790 });
  m.name = '林中小径';
  s.odometer = 123.5;
  s.weapons = ['bow', 'sword'];
  s.miniZoom = 3;
  assert.deepEqual(new Set(materials.map((g) => g.id)), new Set(zones.map((z) => z.id)));
  assert.equal(new Set(materials.map((g) => icon(g.id))).size, 5);
  for (const { id } of materials) {
    assert.ok(collect(s, id, 3).ok);
    assert.ok(trade(s, 'sell', id, 1).ok);
  }
  assert.ok(saveState(s, db));
  const r = loadState(db);
  for (const { id } of materials) {
    assert.equal(r.guide.has(id), false);
    assert.equal(r.bag.items[id], 2);
    assert.equal(r.bag.found[id], 3);
  }
  for (const key of ['odometer', 'miniZoom', 'markers', 'weapons']) assert.deepEqual(s[key], r[key]);
});
