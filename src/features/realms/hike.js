import { ease, wrap } from '../../shared/math.js';
import { resolveSolids } from '../../game/collision.js';
import { gravity } from '../../game/playerBody.js';
import { pitches } from './art/terrain.js';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function realmSolids(items, ground) {
  return items.map(({ x, z, r, w, d, h = 3 }) => [
    x,
    z,
    r ?? Math.hypot(w, d) / 2,
    ground(x, z) + h,
    0,
    0,
    r ? null : { hx: w / 2, hz: d / 2, yaw: 0 },
  ]);
}
export function createHiker(actor, root, ground, blocks, mountain, leap) {
  let vx = 0,
    vz = 0,
    vy = 0,
    rope = null;
  Object.assign(actor, {
    energy: 1,
    speed: 0,
    climbing: false,
    swim: false,
    airborne: false,
    canClimb: false,
    climbKind: null,
    grip: null,
  });
  const feet = root.position;
  function brake() {
    vx = vz = actor.speed = 0;
  }
  function approach() {
    if (!mountain || Math.abs(feet.x) > 3 || actor.airborne) return null;
    return pitches.find(([start]) => feet.z >= start - 0.01 && feet.z <= start + 1.15);
  }
  function grab(pitch) {
    rope = pitch;
    actor.climbing = true;
    actor.canClimb = false;
    actor.climbKind = 'snow';
    brake();
    root.rotation.y = Math.PI;
  }
  // A companion can rejoin the leader halfway up a rope after P2 leaves.
  if (mountain && Math.abs(feet.x) <= 3) {
    const current = pitches.find(([base, top]) => feet.z < base && feet.z > top);
    if (current) grab(current);
  }
  function jump() {
    if (actor.airborne || rope) return;
    const pitch = approach();
    if (pitch) return grab(pitch);
    vy = 6.3;
    actor.airborne = true;
    leap();
  }
  function walk(dt, dx, dz, sprint, following = false) {
    const x = feet.x,
      z = feet.z;
    const input = Math.hypot(dx, dz);
    const running = sprint && actor.energy > 0.06 && input > 0.05;
    if (following && !rope && approach() && dz < 0) grab(approach());
    const rate =
      (rope ? (following ? 3.6 : 2.75) : following ? 8.4 : running ? 7.35 : 4.2) / Math.max(1, input);
    vx = ease(vx, dx * rate, 17, dt);
    vz = ease(vz, dz * rate, 17, dt);
    const heading = rope ? Math.PI : Math.atan2(dx, dz);
    if (input > 0.03 || rope) root.rotation.y += wrap(heading - root.rotation.y) * (1 - Math.exp(-15 * dt));
    feet.x += vx * dt;
    feet.z += vz * dt;
    if (mountain && !rope) {
      for (const pitch of pitches) {
        const [base, top] = pitch;
        // No jumping around the foot of a wall. The descent catches automatically.
        if (z >= base && feet.z < base) {
          feet.z = base;
          vz = 0;
        }
        if (z <= top && feet.z > top) {
          if (Math.abs(feet.x) <= 3 && !actor.airborne) grab(pitch);
          else {
            feet.z = top;
            vz = 0;
          }
        }
      }
    }
    constrain();
    if (actor.airborne) {
      vy -= gravity * dt;
      feet.y += vy * dt;
    }
    actor.speed = Math.hypot(feet.x - x, feet.z - z) / dt;
    actor.energy = clamp(
      actor.energy + dt * (rope && actor.speed > 0.1 ? -0.076 : !rope && running ? -0.094 : 0.22),
      0,
      1,
    );
  }
  function constrain() {
    const width = mountain ? 18 : 22;
    feet.x = clamp(feet.x, -width, width);
    feet.z = clamp(feet.z, mountain ? -47 : -18, mountain ? 16 : 18);
    resolveSolids(feet, blocks);
    if (rope) feet.x = clamp(feet.x, -3, 3);
    // Re-project partner corrections at a terrace edge, too.
    if (mountain && !rope) {
      for (const [foot, lip] of pitches) {
        if (feet.z <= lip || feet.z >= foot) continue;
        feet.z = actor.z <= lip ? lip : foot;
      }
    }
  }
  function sync() {
    constrain();
    if (rope && ((feet.z <= rope[1] && vz <= 0) || (feet.z >= rope[0] && vz > 0))) rope = null;
    actor.climbing = !!rope;
    const y = ground(feet.x, feet.z);
    if (!actor.airborne || (feet.y <= y && vy <= 0)) {
      actor.airborne = false;
      vy = 0;
    }
    feet.y = actor.airborne ? Math.max(y, feet.y) : y;
    actor.x = feet.x;
    actor.y = feet.y;
    actor.z = feet.z;
    actor.canClimb = !rope && !!approach();
    actor.climbKind = actor.canClimb || rope ? 'snow' : null;
  }
  return {
    brake,
    walk,
    jump,
    sync,
    get vy() {
      return vy;
    },
  };
}
