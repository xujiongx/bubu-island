import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene, ShaderLib } from 'three';
import { houses, doorAt, localPoint } from '../../src/features/houses/doors.js';
import { createRooms } from '../../src/features/houses/rooms.js';
import { createInterior } from '../../src/features/houses/interior.js';
import { createMineExterior } from '../../src/features/mining/mineArt.js';
import { moveWithinWorld, resolveSolids } from '../../src/game/collision.js';
import { interaction } from '../../src/game/progress.js';
import { decor } from '../../src/world/decor.js';
import { flora } from '../../src/world/flora.js';
import { buildings, floor } from '../../src/world/land.js';

function world() {
  const blocks = [],
    shade = [],
    scene = new Scene();
  decor(scene, blocks, shade);
  flora(scene, blocks, shade);
  createMineExterior(scene, blocks, shade);
  return blocks;
}

test('every front door has standing room and approach clearance, including the house near the mine', () => {
  const blocks = world();
  assert.equal(new Set(houses.map((p) => p.id)).size, buildings.length + 1);
  for (const door of houses) {
    const { x, z, yaw } = door;
    const p = { x, z, y: floor(x, z) };
    resolveSolids(p, blocks);
    assert.ok(Math.hypot(p.x - x, p.z - z) < 0.001, door.name);
    assert.equal(interaction(p), 'enter');
    assert.equal(doorAt(p), door);
    assert.equal(doorAt({ ...p, onIsland: true }), null);
    for (let i = 0; i < 150; i++) {
      const q = localPoint(p.x, p.z, yaw, 0, -0.06);
      p.y = moveWithinWorld(p, blocks, q.x, q.z);
    }
    assert.equal(doorAt(p), door, door.name);
  }
  for (const [kind, x, z, yaw] of buildings) {
    if (kind !== 'house') continue;
    const p = { ...localPoint(x, z, yaw, 3.46, 3.12), y: floor(x, z) };
    for (let i = 0; i < 100; i++) {
      const q = localPoint(p.x, p.z, yaw, -0.05, -0.05);
      p.y = moveWithinWorld(p, blocks, q.x, q.z);
    }
    const pLocal = localPoint(0, 0, -yaw, p.x - x, p.z - z);
    assert.ok(Math.abs(pLocal.x) > 3.14 || Math.abs(pLocal.z) > 2.67, 'rotated corner is solid');
  }
});

function visit(rescued) {
  const scene = new Scene(),
    camera = { aspect: 1.6 };
  const state = { x: 32, z: -6, yaw: 1.28, rescued };
  const actor = () => ({ root: new Group(), update() {}, updatePlayer() {}, emote() {} });
  const bear = actor(),
    yier = actor();
  scene.add(bear.root, yier.root);
  bear.root.position.set(32, 2, -6);
  yier.root.position.set(33, 2, -5);
  const renderer = {
    render(s, c) {
      this.scene = s;
      this.camera = c;
    },
  };
  const rooms = createRooms({ bear, renderer, camera }, state, yier);
  return { scene, state, renderer, rooms, p: bear.root, q: yier.root };
}

test('a mid-jump gamepad disconnect lets the indoor companion land before following', () => {
  const { rooms, state, p, q } = visit(true);
  state.p2 = true;
  rooms.enter(houses[0]);
  const still = { x: 0, y: 0 };
  const tick = () => rooms.frame(1, 1 / 30, new Set(), still, still, still);
  const floor = q.position.y;
  rooms.jump(true);
  for (let i = 0; i < 6; i++) tick();
  assert.ok(q.position.y > floor + 0.3);
  state.p2 = false;
  rooms.setP2(false);
  for (let i = 0; i < 40; i++) tick();
  assert.equal(q.position.y, floor);
  assert.ok(q.position.distanceTo(p.position) >= 1.23);
  rooms.leave();
});

test('ten distinct rooms support walking, jumping, furniture, wall contacts and companion separation', () => {
  const { scene, state, rooms, p, q, renderer } = visit(true);
  const layouts = new Set(),
    keys = new Set();
  for (const door of houses) {
    assert.ok(rooms.enter(door));
    assert.equal(interaction(state), 'leave');
    assert.equal(rooms.enter(door), false);
    const check = createInterior(door, false);
    layouts.add(check.scene.children.map((o) => o.name).join(' '));
    for (let i = 0; i < 580; i++) {
      if (i % 71 === 0) rooms.jump();
      const a = Math.floor(i / 23) * 1.37;
      rooms.frame(i / 30, 1 / 30, keys, { x: Math.sin(a), y: Math.cos(a) });
      assert.equal(renderer.scene.name, door.name);
      assert.equal(p.parent, renderer.scene);
      assert.equal(q.parent, renderer.scene);
      assert.ok(p.position.distanceTo(q.position) >= 1.23, door.name);
      for (const [actor, r] of [
        [p, 0.63],
        [q, 0.58],
      ]) {
        const point = actor.position.clone();
        resolveSolids(point, check.blocks, r);
        assert.ok(point.distanceTo(actor.position) < 0.001, door.name + ' furniture');
        assert.ok(Math.abs(point.x) < 5 && Math.abs(point.z) < 5 && point.y >= 0, door.name);
      }
    }
    check.dispose();
    rooms.leave();
    assert.equal(state.airborne, false);
    assert.equal(p.parent, scene);
    assert.equal(q.parent, scene);
    assert.deepEqual(p.position.toArray(), [32, 2, -6]);
    assert.deepEqual(q.position.toArray(), [33, 2, -5]);
    assert.deepEqual([state.x, state.z, state.yaw], [32, -6, 1.28]);
  }
  assert.equal(layouts.size, houses.length);
});

test('before rescue only Bubu enters, idle redraw keeps the room still and leaving frees only the room meshes', () => {
  const { rooms, state, renderer, p, q, scene } = visit(false);
  const door = houses.find((h) => h.id === 'clock');
  const frame = (t, dt) => rooms.frame(t, dt, new Set(), { x: 0, y: 0 });
  rooms.enter(door);
  frame(0, 0);
  assert.equal(q.parent, scene);
  const hand = renderer.scene.getObjectByName('活动部件');
  const pane = renderer.scene.getObjectByName('window');
  const glass = pane.geometry.attributes.color.array.slice();
  state.night = true;
  frame(0, 0);
  assert.notDeepEqual(pane.geometry.attributes.color.array, glass);
  assert.equal(p.parent, renderer.scene);
  let disposed = 0;
  hand.geometry.addEventListener('dispose', () => disposed++);
  const angle = hand.rotation.z;
  rooms.jump();
  assert.equal(rooms.canPose(), false);
  assert.equal(state.airborne, true);
  frame(0.1, 0.1);
  assert.notEqual(angle, hand.rotation.z);
  const after = hand.rotation.z;
  frame(0.1, 0);
  assert.equal(hand.rotation.z, after);
  assert.equal(rooms.leave(), true);
  assert.equal(rooms.leave(), false);
  assert.equal(disposed, 1);
  assert.equal(state.airborne, false);
});

test('room lighting uses a local contact and window map, updates at dusk and releases only the local texture', () => {
  const room = createInterior(houses.find((h) => h.id === 'bakery'));
  const { scene } = room;
  const material = scene.getObjectByName('地板').material;
  const shader = { ...ShaderLib.lambert, uniforms: {} };
  material.onBeforeCompile(shader);
  const { floorIllumination, daylight, grainTile } = shader.uniforms;
  const local = floorIllumination.value;
  assert.ok(local.image.data.some((v, i) => i % 4 === 0 && v < 160));
  assert.ok(local.image.data.some((v, i) => i % 4 === 1 && v > 220));
  assert.equal(daylight.value, 1);
  const camera = { position: { x: 0, z: 8 } };
  room.frame(camera, null, 1, true);
  assert.equal(daylight.value, 0);
  room.frame(camera, null, 2, false);
  assert.equal(daylight.value, 1);
  let released = 0;
  local.addEventListener('dispose', () => released++);
  const shared = () => assert.fail('Shared grain map must outlive a visit');
  grainTile.value.addEventListener('dispose', shared);
  room.dispose();
  grainTile.value.removeEventListener('dispose', shared);
  assert.equal(released, 1);
});
