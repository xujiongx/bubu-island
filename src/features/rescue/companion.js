import { PI, cos, sin, seed, wrap } from '../../shared/math.js';
import { wetFeet } from '../../world/frontier.js';
import { isUnderground } from '../../world/vertical/profile.js';
import { floor } from '../../world/land.js';
import { near } from '../../game/progress.js';
import { moveWithinWorld, resolveSolids } from '../../game/collision.js';

// A short walk has its own destination, independent of the player's next steps.
// Keep the player's recent route only as a way around obstacles when catching up.
const chaseAt = 4.8,
  stopAt = 2.3;
export function createRoute(ground, blocks) {
  const random = seed(14227),
    path = [],
    goal = {},
    probe = {},
    previous = {};
  let wait, waypoint, walking, elapsed;
  function rest(feet) {
    goal.x = feet.x;
    goal.z = feet.z;
    goal.speed = 0;
    goal.chasing = walking = false;
    waypoint = null;
    wait = 1.55 + random() * 2.1;
  }
  function join(feet) {
    path.length = 0;
    goal.yaw = PI * (random() - 0.5);
    rest(feet);
  }
  function clear(from, to, swim = false) {
    let height = ground(from.x, from.z);
    const n = Math.ceil(near(from, to) / 0.42);
    for (let i = 1; i <= n; i++) {
      const x = from.x + ((to.x - from.x) * i) / n;
      const z = from.z + ((to.z - from.z) * i) / n;
      probe.x = x;
      probe.z = z;
      probe.y = ground(x, z);
      if (!swim && ((probe.y < -0.32 && !isUnderground(x, z)) || Math.abs(probe.y - height) > 0.42))
        return false;
      height = probe.y;
      resolveSolids(probe, blocks, 0.58);
      if (Math.hypot(probe.x - x, probe.z - z) > 0.01) return false;
    }
    return true;
  }
  function explore(leader, feet, yieldSpace) {
    const angle = Math.atan2(feet.x - leader.x, feet.z - leader.z);
    const turn = (random() < 0.5 ? -1 : 1) * (0.65 + random() * 0.94);
    const radius = 1.88 + 1.15 * random();
    // Sample once. Looking around, crossing from front to side and stopping to
    // rest should never turn into continuous steering towards Bubu.
    for (const delta of [turn, -turn, turn * 0.55, -turn * 0.55]) {
      goal.x = leader.x + sin(angle + delta) * radius;
      goal.z = leader.z + cos(angle + delta) * radius;
      if (near(goal, feet) > 3.75 || !clear(feet, goal)) continue;
      goal.yaw = Math.atan2(goal.x - feet.x, goal.z - feet.z) + (random() - 0.5) * 1.95;
      goal.speed = yieldSpace ? 2.7 : 1.12 + random() * 0.57;
      walking = true;
      elapsed = 0;
      return;
    }
    rest(feet);
    goal.yaw += (random() - 0.5) * PI;
  }
  function chase(leader, feet, gap) {
    if (!waypoint || near(feet, waypoint) < 0.34) {
      // Prefer a direct run. If a turn is hidden behind a tree, reconnect
      // to the most recent reachable point along the path instead.
      const water = wetFeet(feet.x, feet.z, feet.y) || wetFeet(leader.x, leader.z, leader.y);
      waypoint = path.at(-1);
      for (let i = path.length - 1; i >= 0; i--) {
        const point = path[i];
        if (near(feet, point) > 0.34 && clear(feet, point, water)) {
          waypoint = point;
          break;
        }
      }
    }
    const distance = near(waypoint, feet);
    const step = Math.min(1, (gap - stopAt) / Math.max(0.001, distance));
    goal.x = feet.x + (waypoint.x - feet.x) * step;
    goal.z = feet.z + (waypoint.z - feet.z) * step;
    goal.yaw = Math.atan2(waypoint.x - feet.x, waypoint.z - feet.z);
    goal.speed = Math.min(9.5, 4.6 + (gap - stopAt) * 3);
    goal.chasing = true;
  }
  function steer(leader, feet, dt, cautious = false) {
    if (goal.x === undefined) join(feet);
    if (!path.length || near(leader, path.at(-1)) > 0.24) {
      path.push({ x: leader.x, z: leader.z });
      if (path.length > 56) path.shift();
    }
    const gap = near(leader, feet);
    // Test the previous arrival before counting the next player step. Even
    // when Bubu never stops, finishing a run gives Yier a genuine break.
    const arrived = goal.chasing && Math.min(gap, near(previous, feet)) <= stopAt + 0.03;
    previous.x = leader.x;
    previous.z = leader.z;
    if (gap > chaseAt || (goal.chasing && !arrived)) {
      chase(leader, feet, gap);
    } else if (goal.chasing || cautious) {
      if (goal.speed) rest(feet);
    } else if (walking) {
      elapsed += dt;
      if (near(goal, feet) < 0.065 || elapsed > 3.6) rest(feet);
    } else if ((wait -= dt) <= 0 || gap < 1.38) {
      explore(leader, feet, gap < 1.38);
    }
    return goal;
  }
  return { steer, join };
}

export function createIslandCompanion(root, blocks) {
  const route = createRoute(floor, blocks),
    feet = {},
    p = root.position;
  function settle(s, x, z) {
    const angle = Math.atan2(x - s.x, z - s.z);
    let height;
    for (let i = 0; i < 17; i++) {
      feet.x = p.x;
      feet.y = p.y;
      feet.z = p.z;
      feet.onIsland = s.onIsland;
      feet.rescued = s.rescued;
      if (i || (Math.abs(s.y - p.y) < 1.65 && Math.hypot(x - s.x, z - s.z) < 1.23)) {
        const a = angle + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (PI / 8);
        x = s.x + sin(a) * 1.29;
        z = s.z + cos(a) * 1.29;
      }
      height = moveWithinWorld(feet, blocks, x, z, 0.58);
      if (!s.swim && s.y >= -0.25 && p.y >= -0.35 && wetFeet(feet.x, feet.z, height)) {
        if (near(p, s) >= 1.23) return p.y;
        continue;
      }
      if (Math.abs(s.y - height) > 1.65 || near(feet, s) >= 1.19) break;
    }
    p.set(feet.x, isUnderground(feet.x, feet.z) ? height : Math.max(-0.43, height), feet.z);
    return height;
  }
  function reset(s) {
    p.set(s.x, s.y, s.z);
    settle(s, s.x + 1.58 * cos(s.yaw), s.z - 1.58 * sin(s.yaw));
    root.rotation.y = s.yaw;
    route.join(p);
  }
  function move(s, dt) {
    if (near(p, s) > 10.5) reset(s);
    if (!dt) return [0, wetFeet(p.x, p.z, p.y)];
    const goal = route.steer(s, p, dt, s.climbing || s.swim || s.airborne || wetFeet(p.x, p.z, p.y));
    const x = p.x,
      z = p.z;
    const amount = Math.min(1, (goal.speed * dt) / Math.max(0.00001, near(goal, p)));
    const h = settle(s, x + (goal.x - x) * amount, z + (goal.z - z) * amount);
    const speed = Math.hypot(p.x - x, p.z - z) / dt;
    const yaw = speed > 0.18 ? Math.atan2(p.x - x, p.z - z) : goal.yaw;
    root.rotation.y += wrap(yaw - root.rotation.y) * (1 - Math.exp(-(speed > 0.18 ? 10 : 2.5) * dt));
    return [speed, wetFeet(p.x, p.z, h)];
  }
  return { reset, move, join: () => route.join(p) };
}
