import { ease } from '../../shared/math.js';

// Both lanes use the same route. Coordinates are metres from its centre line
// and from the starting arch, independent of camera angle and frame rate.
export const length = 720;
export const edge = 7.5;
export const gates = [0, -3.8, 2.7, 4.5, -2, -4, 2, 4.4, -3.9, 1.5, 4, -3, -4.6, 2.6, 4.3, -3, 3, 0].map(
  (x, i) => ({ type: 'gate', distance: 28 + i * 39, x, radius: i < 6 ? 2.8 : 2.4, index: i }),
);
export const course = [
  ...gates,
  ...[3, 6, 11, 14, 16].map((i) => ({ type: 'log', distance: gates[i].distance + 19, x: 0, radius: 4.4 })),
  ...[
    [1, 0],
    [2, -4.4],
    [4, 1.2],
    [5, 3.4],
    [7, 2.3],
    [8, -0.4],
    [9, -4],
    [10, 0.7],
    [12, -2.7],
    [13, 1.2],
    [15, 0],
  ].map(([i, x]) => ({ type: 'rock', distance: gates[i].distance + 19, x, radius: 1.55 })),
].sort((a, b) => a.distance - b.distance);

export function createRace(paired) {
  const riders = (paired ? ['bubu', 'yier'] : ['bubu']).map((actor) => ({
    actor,
    x: 0,
    vx: 0,
    height: 0,
    vy: 0,
    distance: 0,
    speed: 0,
    tuck: 0,
    boost: 0,
    stun: 0,
    gates: 0,
    hits: 0,
    next: 0,
    finish: 0,
    cue: '',
    noted: 0,
  }));
  return { riders, time: 0, countdown: 3, done: false, remainder: 0 };
}

function flag(r, time, cue) {
  r.noted = time;
  r.cue = cue;
}

function cross(r, marker, time) {
  const inside = Math.abs(r.x - marker.x) <= marker.radius;
  if (marker.type === 'gate') {
    if (inside) {
      r.gates++;
      r.boost = 1.3;
      r.speed = Math.min(28, r.speed + 4.5);
      flag(r, time, 'gate');
    } else flag(r, time, 'miss');
  } else if (inside) {
    if (marker.type === 'log' && r.height > 0.48) flag(r, time, 'clear');
    else {
      r.hits++;
      r.speed *= 0.38;
      r.stun = 0.45;
      r.boost = 0;
      flag(r, time, 'hit');
    }
  }
}

const step = 1 / 120;
function slide(r, command, time) {
  if (r.finish) return;
  const { turn = 0, thrust = 0 } = command;
  const inAir = r.height > 0;
  r.boost = Math.max(0, r.boost - step);
  r.stun = Math.max(0, r.stun - step);
  r.tuck = ease(r.tuck, thrust, 6, step);
  // More edge pressure means a sharper carve with a small speed cost.
  const steering = turn * (r.stun ? 3 : 9.6);
  r.vx = ease(r.vx, steering, inAir ? 2.6 : 10, step);
  r.x += r.vx * step;
  if (Math.abs(r.x) > edge) {
    r.x = Math.sign(r.x) * edge;
    r.vx = 0;
  }
  const braking = r.tuck < 0;
  const cruise = 16 + r.tuck * (braking ? 8 : 5) + (r.boost ? 6 : 0);
  const drag = Math.abs(r.x) > edge - 0.45 ? 5 : 0;
  const target = r.stun ? 6 : Math.max(5, cruise - drag - 1.3 * Math.abs(turn));
  r.speed = ease(r.speed, target, inAir ? 0.3 : braking ? 2.8 : 1.5, step);
  if (command.jump && !inAir && !r.stun) {
    r.vy = 7.8;
    flag(r, time, 'jump');
  }
  if (r.vy || inAir) {
    r.vy -= 18 * step;
    r.height = Math.max(0, r.height + r.vy * step);
    if (!r.height) r.vy = 0;
  }
  const start = r.distance;
  r.distance += r.speed * step;
  while (course[r.next] && course[r.next].distance <= r.distance) {
    const marker = course[r.next++];
    if (marker.distance > start) cross(r, marker, time);
  }
  if (r.distance >= length) {
    // Interpolate the crossing inside this step so timing does not favour P1.
    r.finish = Math.round((time + (length - start) / r.speed) * 1000);
    r.distance = length;
    r.speed = r.height = r.vy = r.vx = 0;
  }
}

// Consume each jump edge once, including on displays faster than 120 Hz.
export function advanceRace(race, dt, commands) {
  if (race.done) return;
  race.remainder += dt;
  while (race.remainder >= step) {
    race.remainder -= step;
    if (race.countdown > 0) {
      race.countdown = Math.max(0, race.countdown - step);
      if (race.countdown < 1e-9) race.countdown = 0;
      continue;
    }
    for (const [i, r] of race.riders.entries()) {
      slide(r, commands[i], race.time);
      commands[i].jump = false;
    }
    race.time += step;
    if (race.riders.every((r) => r.finish)) {
      race.done = true;
      return;
    }
  }
}

export function result(race) {
  if (!race.done) return null;
  const [first, second] = race.riders;
  const best = Math.min(first.finish, second?.finish ?? Infinity);
  const tie = first.finish === second?.finish;
  return { best, winner: tie ? null : (first.finish === best ? first : second).actor };
}
