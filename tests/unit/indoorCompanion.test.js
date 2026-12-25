import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene } from 'three';
import { houses } from '../../src/features/houses/doors.js';
import { createRooms } from '../../src/features/houses/rooms.js';

const bakery = houses.find((door) => door.id === 'bakery');
function visit(door = bakery, rescued = true) {
  const world = new Scene(),
    state = { rescued };
  const actor = () => ({ root: new Group(), update() {}, updatePlayer() {}, emote() {} });
  const bear = actor(),
    pet = actor();
  world.add(bear.root, pet.root);
  pet.root.position.set(33, 2, -5);
  const rooms = createRooms({ bear, camera: { aspect: 1.68 }, renderer: { render() {} } }, state, pet);
  rooms.enter(door);
  const keys = new Set(),
    still = { x: 0, y: 0 };
  let t = 0;
  function advance(frames = 1, { talking = false, pad2, dt = 1 / 30 } = {}) {
    for (let i = 0; i < frames; i++) rooms.frame((t += dt), dt, keys, still, undefined, pad2, talking);
  }
  function join(enabled) {
    state.p2 = enabled;
    rooms.setP2(enabled);
  }
  return { rooms, p: bear.root.position, q: pet.root.position, advance, join };
}

test('Yier strolls and takes breaks even when Bubu stays at the door in each room', () => {
  for (const door of houses) {
    const { rooms, p, q, advance } = visit(door);
    const leader = p.clone(),
      start = q.clone();
    let walked = false,
      rested = false;
    for (let i = 0; i < 300; i++) {
      const previous = q.clone();
      advance();
      assert.ok(q.distanceTo(previous) < 0.1, door.name);
      assert.ok(p.distanceTo(q) >= 1.23, door.name);
      if (q.distanceTo(start) > 0.4) walked = true;
      if (walked && rooms.partner.speed === 0) rested = true;
    }
    assert.ok(walked && rested, door.name);
    assert.deepEqual(p, leader);
    rooms.leave();
  }
});

test('the indoor companion ignores short moves, runs across the open aisle past 4.8m and stops around 2.3m', () => {
  const { rooms, p, q, advance } = visit();
  const start = q.clone();
  p.z = q.z;
  p.x = q.x - 4.79;
  advance(30);
  assert.deepEqual(q, start);
  p.x -= 0.02;
  advance();
  assert.ok(rooms.partner.speed > 4);
  for (let i = 0; i < 30; i++) {
    const previous = q.clone();
    advance();
    assert.ok(q.distanceTo(previous) < 0.221);
  }
  assert.ok(Math.abs(q.distanceTo(p) - 2.3) < 0.04);
  assert.equal(rooms.partner.speed, 0);
  rooms.leave();
  assert.deepEqual(q.toArray(), [33, 2, -5]);
  rooms.enter(bakery);
  advance(30);
  assert.deepEqual(q, start);
  rooms.leave();
});

test('after a P2 disconnect Yier takes an aisle around the reading table in either direction', () => {
  const { rooms, p, q, advance, join } = visit(houses.find((door) => door.id === 'books'));
  for (const behind of [true, false]) {
    join(true);
    p.set(0, 0.045, behind ? 3.05 : -2.26);
    q.set(0, 0.045, behind ? -2.26 : 3.05);
    join(false);
    let usedAisle = false;
    for (let frame = 0; frame < 55; frame++) {
      const previous = q.clone();
      advance();
      assert.ok(q.distanceTo(previous) < 0.221);
      if (Math.abs(q.z + 0.777) < 0.74) {
        assert.ok(Math.abs(q.x) > 2.16);
        usedAisle = true;
      }
    }
    assert.ok(usedAisle);
    assert.ok(Math.abs(p.distanceTo(q) - 2.3) < 0.04);
    assert.equal(rooms.partner.speed, 0);
  }
  rooms.leave();
});

test('redraw, dialogue, paired poses and P2 suspend a walk, with gravity preserved on disconnect', () => {
  const { rooms, p, q, advance, join } = visit();
  advance(100);
  assert.ok(rooms.partner.speed > 0);
  const paused = q.clone();
  advance(60, { dt: 0 });
  advance(120, { talking: true });
  rooms.perform(1, 2);
  advance(85);
  assert.deepEqual(q, paused);
  advance(12);
  assert.ok(q.distanceTo(paused) > 0.1);
  join(true);
  const waiting = q.clone();
  advance(150);
  assert.deepEqual(q, waiting);
  advance(6, { pad2: { x: 1, y: 0 } });
  assert.ok(q.x > waiting.x + 0.15);
  rooms.jump(true);
  advance(6);
  assert.ok(q.y > p.y + 0.3);
  join(false);
  advance(30, { talking: true });
  assert.equal(q.y, p.y);
  assert.equal(rooms.partner.airborne, false);
  rooms.leave();
});

test('before rescue a late P2 join uses an unoccupied side of the door and leaves the outdoor rig intact', () => {
  const { rooms, p, q, advance, join } = visit(bakery, false);
  const outside = q.clone();
  advance(180);
  assert.deepEqual(q, outside);
  p.x = 1.4;
  p.z = 2.15;
  join(true);
  assert.ok(q.distanceTo(p) >= 1.23);
  advance(180);
  join(false);
  advance(180);
  assert.deepEqual(q, outside);
  rooms.leave();
});
