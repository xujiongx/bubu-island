import { floor } from '../world/land.js';
import { playerRadius, resolveSolids } from './collision.js';

export function createClimbing(s, blocks, ladder) {
  const trees = blocks.filter((b) => b[4] >= 1.94 && b[5] - floor(b[0], b[1]) >= 2.03);
  let angle = 0,
    anchor = null,
    top = 0,
    mantle = false;
  function reset() {
    anchor = null;
    s.climbing = s.canClimb = s.canDescend = false;
    s.climbKind = null;
  }
  function find() {
    if (s.airborne || s.swim || s.sailing || s.energy < 0.12) return null;
    if (ladder && Math.abs(s.x - ladder.x) < 0.57) {
      const distance = s.z - ladder.z;
      if (s.y >= ladder.top - 0.01 ? distance > -0.74 && distance < 0.18 : distance > 0 && distance < 1.1)
        return ladder;
    }
    for (const tree of trees) {
      if (Math.abs(s.x - tree[0]) > 2 || Math.abs(s.z - tree[1]) > 2) continue;
      const gap = Math.hypot(s.x - tree[0], s.z - tree[1]) - tree[2];
      if (gap < playerRadius + 0.39 && tree[5] - s.y > 1.7) return tree;
    }
    return null;
  }
  function check() {
    const found = anchor || find();
    s.canClimb = !anchor && Boolean(found);
    s.climbKind = found ? (found === ladder ? 'ladder' : 'tree') : null;
    s.canDescend = s.canClimb && found === ladder && s.y >= ladder.top - 0.01;
    return s.canClimb;
  }
  function grab() {
    anchor = find();
    if (!anchor) return false;
    s.canClimb = s.canDescend = false;
    s.climbing = true;
    s.speed = 0;
    mantle = false;
    if (anchor === ladder) {
      top = ladder.top;
      angle = 0;
      if (s.y >= top - 0.01) {
        // Move out over the upper rung first. A down input then lowers the bear.
        s.z = ladder.z + playerRadius;
        s.y = top - 0.16;
      }
      s.x = ladder.x;
    } else {
      angle = Math.atan2(s.x - anchor[0], s.z - anchor[1]);
      top = anchor[5] - 0.87;
    }
    return true;
  }
  // Input is relative to the handholds while climbing, independent of the orbit
  // camera. The backpack and feet move around the stem on the same radius.
  function step(dt, x, z) {
    const oldX = s.x,
      oldY = s.y,
      oldZ = s.z;
    const y = Math.min(top, s.y - z * 1.8 * dt);
    let done = false;
    if (anchor === ladder) {
      if (y >= top && z < 0) mantle = true;
      s.y = mantle ? top : y;
      s.z = mantle ? s.z - dt * 2.55 : ladder.z + playerRadius;
      if (s.z <= ladder.z - 0.47) done = true;
    } else {
      const radius = anchor[2] + playerRadius - 0.07;
      angle += (x * dt * 1.23) / radius;
      s.x = anchor[0] + radius * Math.sin(angle);
      s.z = anchor[1] + radius * Math.cos(angle);
      s.y = y;
      resolveSolids(s, blocks, playerRadius, anchor);
    }
    const ground = floor(s.x, s.z);
    if (s.y <= ground && z > 0) done = true;
    s.y = Math.max(s.y, ground);
    s.speed = dt ? Math.min(2.55, Math.hypot(s.x - oldX, s.y - oldY, s.z - oldZ) / dt) : 0;
    if (done) reset();
    return angle + Math.PI;
  }
  return {
    check,
    grab,
    reset,
    step,
    get facing() {
      return angle + Math.PI;
    },
  };
}
