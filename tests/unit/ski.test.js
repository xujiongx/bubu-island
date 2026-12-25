import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceRace, createRace, course, gates, edge, length, result } from '../../src/features/ski/race.js';

function complete(race, commands, hz = 60) {
  for (let n = 0; n < 150 * hz && !race.done; n++) advanceRace(race, 1 / hz, commands);
  assert.equal(race.done, true);
  assert.ok(race.riders.every((r) => r.distance === length));
  return result(race);
}

test('Countdown holds both racers at the start. Independent turns, speed, braking and jumping stay in their own lane', () => {
  const race = createRace(true),
    [a, b] = race.riders;
  const commands = [
    { turn: -1, thrust: -1 },
    { turn: 1, thrust: 1 },
  ];
  advanceRace(race, 2.98, commands);
  assert.equal(race.time, 0);
  assert.equal(a.distance + b.distance, 0);
  advanceRace(race, 0.4, commands);
  commands[1].jump = true;
  advanceRace(race, 0.2, commands);
  assert.equal(a.height, 0);
  assert.ok(b.height > 1 && a.x < 0 && b.x > 0 && b.speed > a.speed);
  assert.equal(commands[1].jump, false);
  advanceRace(race, 1, commands);
  assert.equal(b.height, 0);
  assert.equal(a.x, -edge);
  assert.equal(b.x, edge);
});

test('Gates grant speed once, logs allow a jump, and rocks require a turn', () => {
  const race = createRace(true),
    [a, b] = race.riders;
  race.countdown = 0;
  a.distance = b.distance = gates[0].distance - 0.05;
  a.speed = b.speed = 16;
  b.x = edge;
  advanceRace(race, 0.2, [{}, {}]);
  assert.equal(a.gates, 1);
  assert.ok(a.speed > b.speed && a.boost > 0 && b.gates === 0);
  for (const type of ['rock', 'log']) {
    const marker = course.find((m) => m.type === type);
    const challenge = createRace(true);
    challenge.countdown = 0;
    for (const r of challenge.riders) {
      r.distance = marker.distance - 5;
      r.speed = 16;
      r.x = marker.x;
    }
    advanceRace(challenge, 0.45, [{ jump: true }, {}]);
    assert.equal(challenge.riders[0].hits, type === 'rock' ? 1 : 0);
    assert.equal(challenge.riders[1].hits, 1);
    assert.ok(challenge.riders[1].stun > 0);
  }
});

test('Solo and paired timing agree at different frame rates. A tie is not assigned to P1', () => {
  const solo = complete(createRace(false), [{}], 30);
  const duo = complete(createRace(true), [{}, {}], 120);
  assert.equal(solo.winner, 'bubu');
  assert.equal(duo.winner, null);
  assert.equal(solo.best, duo.best);
  assert.ok(solo.best > (length / 28) * 1000 && solo.best < 90000);
});

test('The first finisher waits for the other rider. P2 can win and the result stays frozen', () => {
  const race = createRace(true);
  const controls = [{ thrust: -1 }, { thrust: 1 }];
  for (let i = 0; i < 900 && !race.riders[1].finish; i++) advanceRace(race, 0.1, controls);
  assert.ok(race.riders[1].finish > 0);
  assert.equal(result(race), null);
  const first = race.riders[1].finish;
  assert.deepEqual(complete(race, controls), { winner: 'yier', best: first });
  const frozen = structuredClone(race);
  advanceRace(race, 5, controls);
  assert.deepEqual(race, frozen);
});
