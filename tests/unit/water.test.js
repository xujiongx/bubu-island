import assert from 'node:assert/strict';
import test from 'node:test';
import { DataTexture, FogExp2, PerspectiveCamera, RedFormat, Scene } from 'three';
import { sky } from '../../src/render/sky.js';
import { water } from '../../src/world/water.js';
import { createWeather } from '../../src/world/weather.js';
import { wetFeet } from '../../src/world/frontier.js';
import { floor } from '../../src/world/land.js';

function lake() {
  const scene = new Scene(),
    camera = new PerspectiveCamera();
  scene.fog = new FogExp2(0xc5e2ed, 0.01);
  const atmosphere = sky(scene),
    { state, advance } = createWeather('snow', 'winter');
  const depths = new DataTexture(new Uint8Array(4), 2, 2, RedFormat);
  const update = water(scene, depths, atmosphere.uniforms);
  const sea = scene.children.find((node) => node.isReflector);
  const position = { x: 19, z: 11.7 };
  function step(dt, mode, season, lowPower = false) {
    advance(dt, mode, 0, season, 'meadow');
    atmosphere.update(camera, dt, state);
    update(position, lowPower);
  }
  return { scene, atmosphere, sea, step, position, update };
}

test('the same lake material receives snow, accumulated frost, warm rain and summer without rebuilding its depth tiles', () => {
  const { sea, atmosphere, scene, step } = lake();
  const material = sea.material,
    u = material.uniforms,
    count = scene.children.length;
  for (const name of ['uFrost', 'uSummer', 'uRain', 'uWet', 'uSnow']) {
    assert.equal(u[name], atmosphere.uniforms[name]);
    assert.match(material.fragmentShader, new RegExp('\\b' + name + '\\b', 'g'));
  }
  step(40, 'snow', 'winter');
  assert.equal(u.uFrost.value, 1);
  assert.equal(u.uSnow.value, 1);
  const version = u.shallows.value.version;
  step(0.5, 'rain', 'spring');
  assert.ok(u.uFrost.value > 0.5);
  assert.equal(u.uRain.value, 1);
  assert.ok(u.uWet.value > 0);
  step(35, 'rain', 'spring');
  assert.ok(u.uFrost.value < 0.01);
  assert.ok(u.uWet.value > 0.99);
  step(0, 'sunny', 'summer', true);
  assert.equal(u.uSummer.value, 1);
  assert.equal(u.uRain.value, 0);
  assert.equal(u.reflected.value, 0);
  assert.equal(u.shallows.value.version, version);
  assert.equal(scene.children.length, count);
  assert.equal(sea.material, material);
});

test('shore frost never supplies a walkable surface or enables reflections below ground', () => {
  const { sea, position, step, update } = lake();
  const { x, z } = position,
    depth = floor(x, z);
  for (const season of ['winter', 'spring', 'summer', 'autumn']) {
    step(15, season === 'winter' ? 'snow' : 'sunny', season);
    assert.equal(floor(x, z), depth);
    assert.ok(wetFeet(x, z, depth));
    assert.ok(sea.material.uniforms.reflected.value > 0);
  }
  update({ x: 0, z: 900 }, false);
  assert.equal(sea.material.uniforms.reflected.value, 0);
  assert.equal(wetFeet(0, 900, floor(0, 900)), false);
});
