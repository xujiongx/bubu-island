import test from 'node:test';
import assert from 'node:assert/strict';
import { createWeather } from '../../src/world/weather.js';
import { growth, strikeEffect, climateHint } from '../../src/world/reactions.js';
const conditions = (weather, season, biome = 'meadow') => createWeather(weather, season, biome).state;
test('shelter, wet ground, frost and heat govern elemental attacks', () => {
  const wet = conditions('rain', 'spring'),
    hot = conditions('sunny', 'summer'),
    snow = conditions('snow', 'winter');
  const fire = (w) => strikeEffect(w, 'sword'),
    ice = (w) => strikeEffect(w, 'bow');
  assert.ok(ice(wet).freeze > ice(hot).freeze);
  assert.ok(fire(hot).burn > 0);
  assert.equal(fire(wet).burn, 0);
  assert.ok(fire(snow).damage > fire(hot).damage);
  assert.ok(ice({ ...wet, frost: 1 }).freeze > ice(wet).freeze);
  assert.ok(ice({ ...hot, wet: 0.8 }).freeze > ice(hot).freeze);
  assert.equal(ice(conditions('rain', 'summer', 'cavern')).label, '冰凝');
  assert.equal(strikeEffect(wet, 'sword', { freeze: 1 }).label, '融冰迸裂');
  assert.equal(strikeEffect(wet, 'bow', { burn: 1 }).label, '骤冷碎裂');
  assert.equal(fire(conditions('dust', 'autumn')).label, '风助火势');
  assert.equal(ice(conditions('mist', 'spring')).label, '雾凇');
});
test('seasonal harvest changes yield or regrowth without multiplying apples', () => {
  const rain = conditions('rain', 'spring'),
    dry = conditions('sunny', 'summer'),
    winter = conditions('snow', 'winter');
  assert.equal(growth(rain, 'rose').count, 2);
  assert.equal(growth(rain, 'apple').count, 1);
  assert.equal(growth(dry, 'sunflower').count, 2);
  assert.equal(growth(dry, 'rose').count, 1);
  assert.ok(growth(rain, 'wildflower').ms < growth(winter, 'wildflower').ms);
  assert.equal(growth(conditions('mist', 'autumn'), 'mushroom').count, 2);
  assert.ok(growth(conditions('cloudy', 'autumn'), 'apple').ms < 90000);
  assert.ok(growth(conditions('dust', 'spring'), 'rose').ms > 45000);
});

test('the forecast follows lingering moisture and distinguishes shelter from exposure', () => {
  const local = createWeather('rain', 'spring');
  local.advance(0.15, 'sunny', 0, 'summer');
  assert.match(climateHint(local.state), /冰冻/);
  local.advance(30);
  assert.match(climateHint(local.state), /火势/);
  assert.match(climateHint(conditions('rain', 'winter')), /湿冷/);
  assert.match(climateHint(conditions('dust', 'summer', 'cavern')), /洞顶/);
  assert.equal(growth(conditions('sunny', 'spring', 'desert'), 'sunflower').count, 1);
});
