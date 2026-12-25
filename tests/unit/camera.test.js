import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCameraController } from '../../src/game/camera.js';
import { wrap } from '../../src/shared/math.js';
import { floor, ground } from '../../src/world/land.js';

function setup(fps = 60, island = false) {
  const x = island ? 128.3 : 0,
    z = island ? -48 : 32;
  const state = { x, z, y: floor(x, z), onIsland: island };
  const camera = new PerspectiveCamera(59, 390 / 844);
  const blocks = [];
  const quest = { sight() {}, companion: new Vector3(130, 1, -48) };
  const orbit = createCameraController({ camera, blocks }, state, quest);
  orbit.place(0, island ? -Math.PI / 2 : 0);
  function frames(n, turn = 0, moving = false, air = false) {
    for (let i = 0; i < n; i++) {
      orbit.steer(1 / fps, turn, moving);
      orbit.follow(1 / fps, air);
    }
  }
  frames(fps);
  const radius = () => Math.hypot(camera.position.x - x, camera.position.z - z);
  return { state, camera, blocks, orbit, frames, radius };
}

test('large swipes retain their direction beyond 180 degrees at different frame rates', () => {
  const angles = [];
  for (const fps of [30, 60, 120]) {
    const { orbit, state, frames } = setup(fps);
    orbit.drag(950, 0);
    for (let i = 0; i < fps; i++) {
      const before = state.yaw;
      frames(1);
      assert.ok(state.yaw <= before);
    }
    angles.push(state.yaw);
    assert.ok(state.yaw < -Math.PI);
    orbit.drag(-950, 0);
    frames(fps);
    assert.ok(Math.abs(state.yaw) < 1e-5);
  }
  assert.ok(Math.max(...angles) - Math.min(...angles) < 1e-5);
});

test('recenter takes the short arc and yields immediately to manual control or pause', () => {
  const { orbit, state, frames } = setup();
  orbit.place(0, Math.PI - 0.1);
  orbit.reset(0.1);
  frames(36);
  assert.ok(Math.abs(state.yaw - Math.PI - 0.1) < 1e-6);
  orbit.reset(Math.PI);
  for (let i = 0; i < 10; i++) {
    const before = state.yaw;
    frames(1);
    assert.ok(Math.abs(state.yaw - before) < 0.16);
  }
  const interrupted = state.yaw;
  orbit.drag(50, 0);
  frames(20);
  assert.ok(state.yaw < interrupted);
  orbit.drag(-660, 0);
  frames(1);
  const reversing = state.yaw;
  orbit.drag(20, 0);
  frames(1);
  assert.ok(state.yaw < reversing);
  orbit.stop();
  const paused = state.yaw;
  frames(60);
  assert.equal(state.yaw, paused);
});

test('a passing obstruction retracts smoothly, holds across gaps and restores the chosen zoom', () => {
  const { orbit, blocks, frames, radius } = setup();
  orbit.scale(0.2);
  frames(60);
  const original = radius();
  blocks.push([0, 38, 1, 20]);
  for (let i = 0; i < 60; i++) {
    const before = radius();
    frames(1);
    assert.ok(Math.abs(radius() - before) < 0.3);
  }
  const near = radius();
  assert.ok(near < original - 2);
  blocks.pop();
  frames(5);
  assert.ok(Math.abs(radius() - near) < 0.01);
  for (let i = 0; i < 120; i++) {
    const before = radius();
    frames(1);
    assert.ok(radius() >= before && radius() - before < 0.2);
  }
  assert.ok(Math.abs(radius() - original) < 0.01);
});

test('jumping keeps the horizon steady and extreme pitch and zoom stay above ground', () => {
  const { orbit, state, camera, frames, radius } = setup();
  const y = camera.position.y;
  state.y += 1.4;
  frames(24, 0, false, true);
  assert.ok(camera.position.y > y && camera.position.y < y + 0.4);
  state.y -= 1.4;
  for (const sign of [-1, 1]) {
    orbit.drag(0, sign * 3000, true);
    orbit.scale(sign * 20);
    frames(90);
    assert.ok(radius() > 1 && radius() < 18);
    const { x, y, z } = camera.position;
    assert.ok(y > ground(x, z) + 0.46);
    const before = radius();
    orbit.scale(sign);
    orbit.scale(-sign);
    frames(30);
    assert.ok(Math.abs(radius() - before) < 0.01);
  }
});

test('near Yier the camera faces the movement direction through turns and the reunion', () => {
  const { orbit, camera, state, frames } = setup(60, true);
  const forward = new Vector3();
  for (let i = 0; i < 210; i++) {
    frames(1, -1);
    camera.getWorldDirection(forward);
    assert.ok(Math.abs(wrap(Math.atan2(-forward.x, -forward.z) - state.yaw)) < 1e-6);
  }
  const before = state.yaw;
  state.rescued = true;
  orbit.pose(Math.PI / 2);
  frames(1);
  assert.ok(orbit.posing && Math.abs(state.yaw - before) < 0.04);
  frames(40);
  assert.ok(Math.abs(wrap(state.yaw)) < 1e-6);
  frames(1, 0, true);
  assert.equal(orbit.posing, false);
});
