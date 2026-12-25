import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { decor } from '../../src/world/decor.js';
import { createWeather } from '../../src/world/weather.js';

function scenery(player) {
  const scene = new Scene(),
    tick = decor(scene, [], []);
  const weather = createWeather('sunny');
  let time = 0;
  function advance(dt, mode, night = 0) {
    weather.advance(dt, mode, night);
    time += dt;
    tick(time, weather.state, player);
  }
  advance(0, 'sunny');
  return { scene, advance };
}

test('lighthouse rotates in mist, rain and darkness and stays off on clear days', () => {
  const { scene, advance } = scenery({ x: 61, z: 30 });
  const beam = scene.getObjectByName('灯塔光束');
  assert.equal(beam.visible, false);
  for (const [mode, night] of [
    ['mist', 0],
    ['rain', 0],
    ['sunny', 1],
  ]) {
    const angle = beam.rotation.y;
    advance(1, mode, night);
    assert.ok(beam.visible && beam.material.uniforms.power.value > 0);
    assert.notEqual(beam.rotation.y, angle);
  }
  advance(1, 'sunny');
  assert.equal(beam.visible, false);
});

test('rain extinguishes the fire and accelerates the windmill, paused redraws hold the sails', () => {
  const { scene, advance } = scenery({ x: -41, z: 33 });
  const fire = scene.getObjectByName('营火'),
    light = scene.getObjectByName('营火暖光');
  const rotor = scene.getObjectByName('风车叶轮');
  const start = rotor.rotation.z;
  advance(5, 'sunny');
  assert.ok(fire.visible && light.intensity > 0);
  const sunny = rotor.rotation.z;
  advance(0, 'sunny');
  assert.equal(rotor.rotation.z, sunny);
  advance(5, 'rain');
  assert.ok(sunny - rotor.rotation.z > start - sunny && start > sunny);
  assert.equal(fire.visible, false);
  assert.equal(light.intensity, 0);
  advance(60, 'sunny');
  assert.ok(fire.visible && light.intensity > 0);
});
