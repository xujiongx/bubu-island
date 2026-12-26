import { floor } from '../world/land.js';
import { firstBough, trunkAt } from '../world/trunk.js';
import { playerRadius, resolveSolids } from './collision.js';

export function createClimbing(s, blocks, ladder, rigScale = 0.59) {
  const chest = rigScale * 0.93,
    clearance = rigScale * 0.83;
  // Streamed trees enter and leave the collision list with the player.
  const busy = (hold) => s.other?.climbing && s.other.climbAnchor === hold;
  let angle = 0,
    anchor = null,
    top = 0,
    mantle = false;
  function reset() {
    anchor = s.climbAnchor = s.grip = null;
    s.climbing = s.canClimb = s.canDescend = false;
    s.climbKind = null;
  }
  function find() {
    if (s.airborne || s.swim || s.sailing || s.energy < 0.12) return null;
    if (ladder && !busy(ladder) && Math.abs(s.x - ladder.x) < 0.57) {
      const distance = s.z - ladder.z;
      if (s.y >= ladder.top - 0.01 ? distance > -0.74 && distance < 0.18 : distance > 0 && distance < 1.1)
        return ladder;
    }
    for (const tree of blocks) {
      if (!tree[7] || tree[4] < 1.94) continue;
      if (Math.abs(s.x - tree[0]) > 2 || Math.abs(s.z - tree[1]) > 2) continue;
      if (tree[5] - floor(tree[0], tree[1]) < 2.03) continue;
      const gap = Math.hypot(s.x - tree[0], s.z - tree[1]) - tree[2];
      if (gap < playerRadius + 0.39 && tree[5] - s.y > 1.7 && !busy(tree)) return tree;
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
    anchor = s.climbAnchor = find();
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
      const stem = trunkAt(anchor, s.y + chest, 0);
      angle = Math.atan2(s.x - stem.x, s.z - stem.z);
      const { base, scale } = anchor[7];
      // Leave the hat clear of the first woody fork even on smaller trees.
      top = Math.min(anchor[5] - 0.87, base + (firstBough - 0.14) * scale - 3.23 * rigScale);
      // On the downhill side of a steep slope, the last exposed wood can end
      // above the ground. Drop from that last hold instead of gripping air.
      const bottom = base + anchor[7].rows[0].y * scale;
      s.grip = { tree: anchor, angle, radius: stem.radius + clearance, bottom };
    }
    return true;
  }
  // Input is relative to the handholds while climbing, independent of the orbit
  // camera. The torso follows a cross section at chest height. Each paw then
  // has its own hold on the same trunk at its actual height and azimuth.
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
      const next = angle + (x * dt * 1.23) / s.grip.radius;
      const level = Math.max(y, s.grip.bottom);
      if (y <= s.grip.bottom && z > 0) done = true;
      const stem = trunkAt(anchor, level + chest, next);
      const radius = stem.radius + clearance;
      const px = stem.x + radius * Math.sin(next),
        pz = stem.z + radius * Math.cos(next);
      const test = { x: px, y: level, z: pz };
      resolveSolids(test, blocks, playerRadius, anchor);
      // Stop at an obstruction instead of projecting the bear off its hold.
      if (test.x !== px || test.z !== pz) {
        if (!s.grip.attached) reset();
        s.speed = 0;
        return angle + Math.PI;
      }
      s.x = px;
      s.z = pz;
      s.y = level;
      angle = s.grip.angle = next;
      s.grip.attached = true;
      s.grip.radius = radius;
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
