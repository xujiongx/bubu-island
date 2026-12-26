import { isUnderground } from '../world/vertical/profile.js';
import { ease, wrap } from '../shared/math.js';
import { createClimbing } from './climbing.js';
import { moveWithinWorld, resolveSolids } from './collision.js';

// A kinematic character can follow the exact triangle height under its feet,
// while the rigid-body world uses its displacement to push loose objects.
export const gravity = 18.7;
export function createPlayerBody(s, blocks, ladder, onJump, rigScale) {
  const climb = createClimbing(s, blocks, ladder, rigScale);
  let vx = 0,
    vz = 0,
    vy = 0,
    jumpBuffer = 0,
    coyote = 0,
    heading = Math.PI,
    lockRun = false,
    rest = 0;
  function brake() {
    vx = vz = s.speed = 0;
    jumpBuffer = 0;
  }
  function reset(angle) {
    brake();
    climb.reset();
    heading = angle;
    vy = rest = coyote = 0;
    s.energy = 1;
    s.swim = s.airborne = lockRun = false;
  }
  function step(dt, x, z, sprint) {
    const active = Math.hypot(x, z) > 0.03;
    const run = sprint && active && !s.swim && !s.climbing && !lockRun;
    if (run || s.climbing) {
      const cost = s.climbing ? (active ? 0.082 : 0.024) : 0.114;
      s.energy = Math.max(0, s.energy - dt * cost);
      rest = 0.51;
      if (!s.energy) lockRun = true;
    } else if ((rest -= dt) <= 0) {
      s.energy = Math.min(1, s.energy + dt * 0.237);
      if (s.energy >= 0.36) lockRun = false;
    }
    if (s.climbing && (jumpBuffer > 0 || !s.energy)) {
      const leap = jumpBuffer > 0;
      heading = climb.facing + Math.PI;
      climb.reset();
      s.airborne = true;
      vy = leap ? 4.4 : 0;
      vx = Math.sin(heading) * (leap ? 4.3 : 1.6);
      vz = Math.cos(heading) * (leap ? 4.3 : 1.6);
      jumpBuffer = coyote = 0;
      if (leap) onJump();
    } else if (jumpBuffer > 0 && climb.check() && climb.grab()) {
      brake();
      vy = 0;
    }
    if (s.climbing) {
      heading = climb.step(dt, x, z);
      return;
    }
    const dx = Math.cos(s.yaw) * x + Math.sin(s.yaw) * z,
      dz = -Math.sin(s.yaw) * x + Math.cos(s.yaw) * z;
    const rate = s.swim ? 3.12 : run ? 7.6 : 4.05;
    const acc = s.airborne ? 6.2 : s.swim ? 8 : 18;
    vx = ease(vx, dx * rate, acc, dt);
    vz = ease(vz, dz * rate, acc, dt);
    if (!active && Math.hypot(vx, vz) < 0.02) vx = vz = 0;
    if (active) heading += wrap(Math.atan2(dx, dz) - heading) * (1 - Math.exp(-17 * dt));
    if (jumpBuffer > 0 && (!s.airborne || coyote > 0)) {
      vy = s.swim ? 6.65 : 7.28;
      s.airborne = true;
      s.swim = false;
      onJump();
      jumpBuffer = coyote = 0;
    }
    jumpBuffer -= dt;
    coyote -= dt;
    const x0 = s.x,
      z0 = s.z;
    const floor = moveWithinWorld(s, blocks, x0 + vx * dt, z0 + vz * dt);
    const length = Math.hypot(s.x - x0, s.z - z0);
    // Remove only the inward velocity at a wall. Tangential motion survives.
    if (dt && length < Math.hypot(vx, vz) * dt - 1e-6) {
      vx = (s.x - x0) / dt;
      vz = (s.z - z0) / dt;
    }
    s.speed = dt ? Math.min(rate, length / dt) : s.speed;
    const water = floor < -0.44 && !isUnderground(s.x, s.z);
    if (!s.airborne && !s.swim && s.y > floor + 0.16 && !water) {
      // Losing support at a ledge starts a fall. Keep a short late-jump window.
      s.airborne = true;
      coyote = 0.085;
    }
    if (s.airborne) {
      vy -= gravity * dt;
      s.y += vy * dt;
      if (s.y <= (water ? -0.45 : floor) && vy <= 0) {
        s.airborne = false;
        vy = water ? Math.max(-2, vy * 0.2) : 0;
      }
      // Clamp landing height before testing whether the body grazes a ledge.
      if (vy <= 0) {
        s.y = Math.max(s.y, floor);
        resolveSolids(s, blocks);
      }
    }
    if (!s.airborne) {
      if (water) {
        // A damped buoyancy spring absorbs the landing and settles at waterline.
        if (!s.swim) s.y = Math.max(floor, Math.min(s.y, -0.44));
        vy += ((-0.65 - s.y) * 65 - 12 * vy) * dt;
        s.y = Math.max(floor, s.y + vy * dt);
      } else {
        s.y = floor;
        vy = 0;
      }
      s.swim = water;
    }
    climb.check();
  }
  return {
    reset,
    step,
    brake,
    cancelJump() {
      jumpBuffer = 0;
    },
    jump() {
      jumpBuffer = 0.19;
    },
    get jumping() {
      return jumpBuffer > 0;
    },
    get heading() {
      return heading;
    },
    set heading(angle) {
      heading = angle;
    },
    get verticalSpeed() {
      return vy;
    },
  };
}
