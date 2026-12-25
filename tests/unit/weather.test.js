import assert from 'node:assert/strict';
import test from 'node:test';
import { createWeather } from '../../src/world/weather.js';

test('automatic skies crossfade, stay within bounds and stop on pause', () => {
  const { advance, state } = createWeather();
  const seen = new Set();
  assert.equal(state.current, 'sunny');
  for (let i = 0; i < 2000; i++) {
    const snapshot = { ...state };
    advance(0);
    assert.deepEqual(state, snapshot);
    advance(0.25);
    seen.add(state.current);
    for (const name of ['cloud', 'wind', 'rain', 'fog', 'wet']) {
      assert.ok(state[name] >= 0 && state[name] <= 1, name);
      assert.ok(Math.abs(state[name] - snapshot[name]) < 0.05, name + ' jumped');
    }
    assert.ok(state.breeze > snapshot.breeze);
  }
  assert.deepEqual(seen, new Set(['sunny', 'cloudy', 'rain', 'mist']));
  assert.equal(state.current, 'sunny');
});

test('manual skies stay fixed, wet ground dries gradually, automatic mode resumes from the selected sky', () => {
  const { advance, state } = createWeather('rain');
  assert.equal(state.wet, 1);
  advance(0, 'sunny', 1);
  assert.equal(state.rain, 0);
  assert.equal(state.night, 1);
  assert.equal(state.wet, 1);
  advance(5);
  assert.ok(state.wet > 0.5 && state.wet < 1);
  advance(160);
  assert.ok(state.wet < 0.001);
  assert.equal(state.current, 'sunny');
  advance(3, 'rain');
  assert.ok(state.wet > 0.8);
  advance(0, 'auto', 0);
  assert.equal(state.current, 'rain');
  assert.equal(state.night, 0);
  advance(60);
  assert.equal(state.current, 'mist');
});
