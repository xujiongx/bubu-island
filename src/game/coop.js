import { moveWithinWorld, resolveSolids } from './collision.js';
import { createPlayerBody } from './playerBody.js';
import { wetFeet } from '../world/frontier.js';
import { near } from './progress.js';

// Both explorers share the same camera. Remove only the part of a step that
// would cross a partner or the edge of the shared play area. Never drag a
// stationary player along, and never push a climber off a fixed handhold.
export function walkPair(a, b, blocks, dt, advance, indoorMotion) {
  const ax = a.x,
    az = a.z,
    bx = b.x,
    bz = b.z;
  advance();
  const distance = near(a, b);
  const min = Math.abs(a.y - b.y) < 1.58 ? 1.24 : 0;
  const max = 10;
  if (distance >= min && distance <= max) return;
  const nx = distance ? (b.x - a.x) / distance : 1;
  const nz = distance ? (b.z - a.z) / distance : 0;
  const correction = distance - (distance < min ? min : max);
  const sign = Math.sign(correction);
  const da = a.climbing ? 0 : Math.max(0, ((ax - a.x) * nx + (az - a.z) * nz) * sign);
  const db = b.climbing ? 0 : Math.max(0, ((b.x - bx) * nx + (b.z - bz) * nz) * sign);
  const share = a.climbing ? 0 : b.climbing ? 1 : da + db > 0 ? da / (da + db) : 0.5;
  function restore(p, amount) {
    if (!amount || p.climbing) return;
    const x = p.x + nx * amount,
      z = p.z + nz * amount;
    if (indoorMotion) {
      p.x = x;
      p.z = z;
      resolveSolids(p, blocks);
    } else {
      const ground = moveWithinWorld(p, blocks, x, z);
      if (!p.airborne && !p.swim) p.y = ground;
    }
  }
  restore(a, correction * share);
  restore(b, -correction * (1 - share));
  const first = indoorMotion?.first ?? a,
    second = indoorMotion?.second ?? b;
  if (!a.climbing) first.speed = Math.min(first.speed, Math.hypot(a.x - ax, a.z - az) / dt);
  if (!b.climbing) second.speed = Math.min(second.speed, Math.hypot(b.x - bx, b.z - bz) / dt);
}

// Fit the projected separation, with room for both bears' heads and paws.
// Use the current orbit axes so running towards the camera costs less zoom
// than running sideways on a narrow screen.
export function pairDistance(camera, a, b, yaw, pitch) {
  const dx = (b.x - a.x) / 2,
    dz = (b.z - a.z) / 2,
    dy = (b.y - a.y) / 2;
  const side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  const back = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const depth = Math.abs(back * Math.cos(pitch) + dy * Math.sin(pitch));
  const rise = Math.abs(dy * Math.cos(pitch) - back * Math.sin(pitch));
  const tangent = Math.tan((camera.fov * Math.PI) / 360);
  return depth + 0.6 + Math.max((side + 1.05) / camera.aspect, rise + 1.64) / (0.81 * tangent);
}

export function createPartner(s, blocks, ladder, quest, voice) {
  const q = {};
  Object.defineProperty(s, 'other', { get: () => (s.p2 ? q : null) });
  Object.defineProperty(q, 'other', { get: () => s });
  const body = createPlayerBody(q, blocks, ladder, () => voice.jump('yier'), quest.yier.rig.root.scale.x);
  const { yier } = quest;
  function place() {
    const p = quest.companion;
    Object.assign(q, { x: p.x, y: p.y, z: p.z, yaw: s.yaw, onIsland: s.onIsland });
    body.reset(yier.root.rotation.y);
    q.swim = wetFeet(p.x, p.z, p.y);
  }
  function step(dt, pad) {
    q.yaw = s.yaw;
    q.onIsland = s.onIsland;
    q.rescued = s.rescued;
    body.step(dt, pad.x, pad.y, pad.sprint);
  }
  function render(t, dt) {
    yier.root.position.set(q.x, q.y, q.z);
    yier.root.rotation.y = body.heading;
    yier.updatePlayer(
      t,
      dt,
      q.speed,
      q.airborne,
      body.verticalSpeed,
      q.swim,
      false,
      q.climbing,
      false,
      q.grip,
    );
  }
  return { q, body, place, step, render };
}
