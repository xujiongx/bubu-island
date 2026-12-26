import assert from 'node:assert/strict';
import test from 'node:test';
import { seasonLength, yearLength } from '../../src/world/seasons.js';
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

test('the exploration calendar blends all four seasons, pauses, wraps and restores its position', () => {
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  const { state, advance } = createWeather();
  for (const [i, season] of seasons.entries()) {
    assert.equal(state.season, season);
    assert.equal(state[season], 1);
    advance(seasonLength - 15);
    assert.equal(state[season], 0.5);
    assert.equal(state[seasons[(i + 1) % 4]], 0.5);
    const snapshot = { ...state };
    advance(0);
    assert.deepEqual(state, snapshot);
    advance(15);
  }
  assert.equal(state.yearTime, 0);
  advance(yearLength + 12);
  advance(30, 'sunny', 1, 'autumn');
  assert.equal(state.season, 'autumn');
  assert.equal(state.yearTime, 12);
  advance(0, 'sunny', 1, 'auto');
  assert.equal(state.season, 'spring');
  const restored = createWeather('auto', 'auto', 'meadow', 3 * seasonLength + 47);
  assert.equal(restored.state.season, 'winter');
  assert.equal(restored.state.frost, 1);
});

test('a common rain front brings alpine snow, desert dust and swamp haze without an abrupt border', () => {
  const front = (region, season = 'summer') => {
    const { state, advance } = createWeather('auto', season, region);
    advance(145);
    return state;
  };
  assert.equal(front('swamp').rain, 1);
  assert.ok(front('swamp').fog > front('forest').fog);
  assert.equal(front('forest', 'winter').snow, 1);
  assert.equal(front('alpine').snow, 1);
  assert.equal(front('alpine').current, 'snow');
  assert.equal(front('desert', 'winter').dust, 1);
  assert.equal(front('desert').current, 'dust');
  assert.equal(front('desert').rain, 0);
  assert.ok(front('ocean').wind > front('forest').wind);
  const { advance, state } = createWeather();
  advance(145);
  for (let i = 0; i < 480; i++) {
    const last = state.rain;
    advance(1 / 60, 'auto', 0, 'spring', 'desert');
    assert.ok(last - state.rain < 0.02);
    assert.ok(state.rain + state.dust <= 1);
    const snapshot = { ...state };
    advance(0);
    assert.deepEqual(state, snapshot);
  }
  assert.ok(state.dust > 0.999);
});

test('manual snow accumulates and melts, auto recovers, underground shelters block precipitation', () => {
  const { state, advance } = createWeather('snow', 'spring');
  advance(35);
  assert.ok(state.frost > 0.93);
  advance(0, 'auto');
  assert.equal(state.snow, 1);
  advance(5);
  assert.equal(state.rain, 0.5);
  assert.equal(state.snow, 0.5);
  advance(40);
  assert.ok(state.frost < 0.05);
  for (const choice of ['snow', 'dust', 'rain']) {
    advance(0, choice, 1, 'winter', 'cavern', 0.3);
    assert.equal(state[choice], 0.7);
    advance(0);
    assert.equal(state.shelter, 0.3);
    advance(0, choice, 1, 'winter', 'cavern', 1);
    assert.equal(state.snow + state.dust + state.rain + state.wind + state.frost, 0);
    advance(0, choice, 1, 'winter', 'meadow');
    assert.equal(state[choice], 1);
  }
});
