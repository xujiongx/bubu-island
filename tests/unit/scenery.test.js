import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3, Matrix4 } from 'three';
import { hearths } from '../../src/world/hearths.js';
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

test('rain puts out the campfire, snow shortens it, and dry summer or autumn gusts feed the flames', () => {
  const scene = new Scene(),
    camp = new Vector3(11, 3, 8);
  const tick = hearths(scene, [], camp);
  const fire = scene.getObjectByName('营火');
  const lamp = scene.getObjectByName('营火暖光');
  const fx = scene.getObjectByName('炊烟与营火余烬').material.uniforms;
  function sample(weather, season, night = 0, player = camp) {
    tick(2, { ...createWeather(weather, season).state, night }, player);
    const matrix = new Matrix4();
    fire.getMatrixAt(0, matrix);
    return {
      height: new Vector3().setFromMatrixScale(matrix).y,
      intensity: lamp.intensity,
      distance: lamp.distance,
      color: lamp.color.getHex(),
    };
  }
  const spring = sample('sunny', 'spring');
  const summer = sample('sunny', 'summer');
  assert.ok(summer.height > spring.height && summer.intensity > spring.intensity);
  const cloudy = sample('cloudy', 'spring');
  assert.equal(fx.gust.value, 0);
  const autumn = sample('cloudy', 'autumn');
  assert.ok(autumn.height > cloudy.height && autumn.intensity > cloudy.intensity && fx.gust.value > 0);
  sample('rain', 'autumn');
  assert.ok(fx.steam.value > 0 && !fire.visible && lamp.intensity === 0);
  const snow = sample('snow', 'winter');
  assert.ok(fire.visible && snow.height < spring.height && snow.intensity < spring.intensity);
  assert.equal(fx.steam.value, 0);
  const clear = sample('sunny', 'winter', 1),
    fog = sample('mist', 'winter', 1);
  assert.ok(fog.distance > clear.distance && fog.intensity > clear.intensity && fog.color !== clear.color);
  assert.deepEqual(sample('mist', 'winter', 1), fog);
  sample('mist', 'winter', 1, { x: 80, z: 10 });
  assert.ok(!fire.visible && !lamp.intensity);
});
