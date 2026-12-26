import { sitesById } from '../world/frontier.js';
import { isUnderground } from '../world/vertical/profile.js';
import { MathUtils, Vector3 } from 'three';
import { floor, ground } from '../world/land.js';
import { friend, boutique } from '../world/locations.js';
import { sin, cos, PI, ease, wrap, smooth, lerp } from '../shared/math.js';
import { near } from './progress.js';
import { pairDistance } from './coop.js';

const { clamp } = MathUtils;
const defaultPitch = 0.167,
  defaultDistance = 8.42,
  closeDistance = 3.65;

// Intersect the camera arm with the actual wall planes. Using a cottage's
// circumscribed circle would retract the camera even while walking beside it.
function wallHit(x, z, bx, bz, { hx, hz, yaw }) {
  const c = cos(yaw),
    s = sin(yaw);
  const u = x * c - z * s,
    v = x * s + z * c;
  const du = bx * c - bz * s || 1e-9,
    dv = bx * s + bz * c || 1e-9;
  const a = (u - hx - 0.18) / du,
    b = (u + hx + 0.18) / du;
  const d = (v - hz - 0.18) / dv,
    e = (v + hz + 0.18) / dv;
  const enter = Math.max(0, Math.min(a, b), Math.min(d, e));
  return enter <= Math.min(1, Math.max(a, b), Math.max(d, e)) ? enter : 1;
}

// Slip the lens past nearby trunks instead of pulling it through the bark or
// lifting it into the leaves. Retain the chosen side while crossing the centre.
function treeOffset(blocks, lens, right, back, previous) {
  let offset = 0;
  for (const block of blocks) {
    if (!block[4] || lens.y > block[3]) continue;
    const dx = lens.x - block[0],
      dz = lens.z - block[1];
    if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
    const ahead = dx * back + dz * right,
      side = dx * right - dz * back;
    const gap = block[2] + 0.58 - Math.abs(side);
    if (gap <= 0) continue;
    const size = gap * smooth(-0.95, -0.18, ahead) * smooth(2.9, 1.45, ahead);
    if (size > Math.abs(offset)) offset = size * (Math.sign(side + 0.21 * previous) || 1);
  }
  return offset;
}

// Sweep the line from the bear's chest to the desired camera. Feather the
// edges of obstacles so grazing a branch doesn't cause a full zoom-in.
function clearDistance(blocks, s, y, bx, by, bz, distance, minimum, wallsOnly = false, terrain = ground) {
  const span = bx * bx + bz * bz;
  let limit = distance;
  for (const [x, z, r, h, crown, bottom, box] of blocks) {
    if (wallsOnly && (r < 1.5 || crown)) continue;
    const dx = x - s.x,
      dz = z - s.z;
    if (r < 0.14 || h < y - 0.4 || Math.abs(dx) > distance + 5 || Math.abs(dz) > distance + 5) continue;
    if (box && r > 1.5) {
      const hit = wallHit(dx, dz, bx, bz, box);
      if (y + by * hit < h + 0.25) limit = Math.min(limit, distance * hit);
      continue;
    }
    const f = clamp((dx * bx + dz * bz) / span, 0, 1);
    if (f <= 0) continue;
    const height = y + by * f;
    if (height > h + 0.4) continue;
    const radius = crown ? lerp(r, crown, smooth(bottom - 0.55, bottom + 0.2, height)) : r;
    const off = Math.hypot(dx - bx * f, dz - bz * f);
    // A distant obstacle sweeps across the arm faster during an orbit.
    const margin = 0.6 + f * distance * 0.21;
    const weight = smooth(radius + margin, radius + 0.2, off) * smooth(h + 0.4, h - 0.1, height);
    if (!weight) continue;
    const inset = Math.sqrt(Math.max(0, (radius + 0.38) ** 2 - off ** 2));
    const hit = distance * Math.max(0, f - inset / Math.sqrt(span));
    // Keep the lens under a canopy. Folding straight up here would bury the
    // camera in leaves. Towers and other large solids still need full clearance.
    const min = crown || r < 1.5 ? minimum : 0;
    limit = Math.min(limit, Math.max(min, lerp(distance, hit, weight * smooth(0, 0.1, f))));
  }
  for (let i = 1; !wallsOnly && i <= 16; i++) {
    const f = i / 16;
    const gap = y + by * f - terrain(s.x + bx * f, s.z + bz * f);
    const hit = lerp(distance, distance * (f - 0.08), smooth(0.65, 0.18, gap));
    limit = Math.min(limit, Math.max(minimum, hit));
  }
  return clamp(limit, 0.1, distance);
}

export function createCameraController(
  { camera, blocks, bear, terrain = ground, support = floor },
  s,
  quest,
) {
  const look = new Vector3(),
    arm = new Vector3();
  let orbit = 0,
    yawGoal = 0,
    pitchGoal = defaultPitch,
    pitch = defaultPitch,
    distance = defaultDistance,
    zoom = defaultDistance,
    pendingZoom = 0,
    actual = defaultDistance,
    pairZoom = 0,
    pairTilt = 0,
    hold = 0,
    avoiding = false,
    followY = 0,
    shift = 0,
    sidestep = 0,
    approach = 0,
    portrait = 0,
    posing = false,
    transition = null;

  function clearInput() {
    yawGoal = s.yaw;
    pitchGoal = pitch;
    zoom = distance;
    pendingZoom = 0;
  }
  function stop() {
    if (posing) return;
    transition = null;
    clearInput();
  }
  function takeControl() {
    posing = false;
    transition = null;
  }
  function drag(x, y, touch) {
    takeControl();
    // An intentional reversal cancels the unfinished part of a fast swipe.
    if (Math.abs(x) > 2 && x * (yawGoal - s.yaw) > 0) yawGoal = s.yaw;
    if (Math.abs(y) > 2 && y * (pitchGoal - pitch) < 0) pitchGoal = pitch;
    // Accumulate signed movement, even across a half-turn in a single frame.
    orbit = 1.25;
    yawGoal -= x * (touch ? 0.0066 : 0.0046);
    pitchGoal = clamp(pitchGoal + y * (touch ? 0.0044 : 0.0032), -0.12, 1.17);
  }
  function scale(d) {
    takeControl();
    // A pinch generates one event per finger. Sum before applying limits.
    pendingZoom += d;
  }
  // Only programmatic transitions choose the shortest arc. Player input can
  // interrupt at the current orientation without inheriting the remaining turn.
  function turnTo(yaw, reunion) {
    posing = reunion;
    const angle = wrap(yaw - s.yaw);
    transition = {
      start: s.yaw,
      angle,
      pitch,
      distance,
      time: 0,
      duration: reunion ? 0.54 : 0.24 + Math.abs(angle) * 0.095,
    };
    clearInput();
  }
  function place(index, yaw) {
    takeControl();
    portrait = shift = sidestep = approach = hold = pendingZoom = 0;
    pairZoom = pairTilt = 0;
    avoiding = false;
    followY = s.y;
    s.yaw = yawGoal = yaw;
    orbit = 0;
    if (index === 'buggy') {
      pitch = pitchGoal = 0.3;
      zoom = actual = distance = 11.7;
      return;
    }
    const tower = index === 5 || index === 1;
    const vista = sitesById.has(index);
    const monument = ['skyFoot', 'skyGarden', 'skyCrown', 'caveHeart', 'caveMouth'].includes(index);
    pitch = pitchGoal = monument
      ? -0.09
      : ['tide', 'fen'].includes(index)
      ? 0.133
      : vista
      ? 0.028
      : tower
      ? -0.048
      : index === 'mine'
      ? 0.12
      : defaultPitch;
    zoom = actual = distance = monument ? 12.6 : vista ? 10.3 : tower ? 17.36 : defaultDistance;
  }
  // Apply yaw before movement. Walking, compass and rendering share one heading.
  function steer(dt, turn, moving, car) {
    orbit = Math.max(0, orbit - dt);
    if (turn) orbit = 1.25;
    if (car && !orbit && Math.abs(car.speed) > 0.2) yawGoal += ease(0, wrap(car.yaw + PI - yawGoal), 6.5, dt);
    if (s.p2 && posing) {
      takeControl();
      clearInput();
      portrait = 0;
    }
    if (turn || (moving && posing)) takeControl();
    if (pendingZoom) {
      zoom = clamp(zoom * Math.exp(pendingZoom), 3.55, 17.8);
      pendingZoom = 0;
    }
    if (transition) {
      const t = transition;
      t.time += dt;
      const f = smooth(0, t.duration, t.time);
      s.yaw = yawGoal = t.start + t.angle * f;
      pitch = pitchGoal = lerp(t.pitch, car ? 0.3 : defaultPitch, f);
      if (posing) portrait = f;
      else distance = zoom = lerp(t.distance, car ? 11.7 : defaultDistance, f);
      if (f === 1) transition = null;
    } else {
      yawGoal += turn * dt * 1.95;
      const delta = ease(0, yawGoal - s.yaw, 32, dt);
      s.yaw += clamp(delta, -17 * dt, 17 * dt);
      pitch += clamp(ease(0, pitchGoal - pitch, 26, dt), -6 * dt, 6 * dt);
      distance += clamp(ease(0, zoom - distance, 16, dt), -36 * dt, 36 * dt);
    }
    if (!posing) portrait = Math.max(0, portrait - dt / 0.36);
  }

  function follow(dt, inAir) {
    // Follow terrain rather than every foot of a jump. At close zoom the
    // camera needs to rise more to keep the top of the character in frame.
    const underground = isUnderground(s.x, s.z);
    const base = Math.max(
      underground ? -Infinity : -0.27,
      inAir ? Math.max(support(s.x, s.z), s.y - 1.5) : s.y,
    );
    const airborne = Math.max(0, s.y - base) * lerp(0.72, 0.18, smooth(3.6, 7.4, actual));
    followY = ease(followY, base + airborne, 11, dt);
    const right = cos(s.yaw),
      back = sin(s.yaw);
    let shoulder = 0,
      reveal = 0;
    if (s.onIsland && !s.rescued && !s.p2) {
      const d = near(s, friend);
      const facing = ((s.x - friend.x) * back + (s.z - friend.z) * right) / Math.max(0.01, d);
      reveal = smooth(7, 2, d) * smooth(0.63, 0.98, facing);
      shoulder = 0.75 * reveal;
    } else if (s.rescued && !s.p2 && !s.driving && camera.aspect < 0.86) {
      const side = right * (quest.companion.x - s.x) - back * (quest.companion.z - s.z);
      shoulder = clamp(side * 0.3, -0.45, 0.45);
    }
    // Translate both ends of the camera arm together. Panning only one end
    // would steer the view away from the direction used by the controls.
    shift = ease(shift, shoulder, 7, dt);
    approach = ease(approach, reveal, 7, dt);
    const q = s.p2 && !s.driving && quest.companion;
    let liftPair = 0;
    if (q) {
      const side = Math.abs((q.x - s.x) * right - (q.z - s.z) * back);
      const depth = Math.abs((q.x - s.x) * back + (q.z - s.z) * right);
      const angle = Math.atan2(2.15, Math.max(1.1, depth - 1));
      liftPair = smooth(1.85, 0.42, side) * Math.max(0, angle - pitch);
    }
    pairTilt = ease(pairTilt, liftPair, 6, dt);
    const tilt = Math.min(1.23, pitch + pairTilt + 0.34 * approach * (1 - smooth(0.2, 0.9, pitch)));
    const c = cos(tilt);
    arm.set(back * c, sin(tilt), right * c);
    const lift = 0.197 * c * c;
    const offset = shift * Math.min(1, actual * camera.aspect * 0.4);
    if (q) {
      const fit = pairDistance(camera, s, q, s.yaw, tilt);
      pairZoom = Math.max(fit, ease(pairZoom, fit, 6, dt));
      look.set((s.x + q.x) / 2, (followY + q.y) / 2 + 1.18, (s.z + q.z) / 2);
    }
    const minimum = q ? pairZoom : Math.min(distance, s.driving ? 6.2 : closeDistance);
    const requested = Math.max(minimum, distance);
    const bx = arm.x * requested + right * offset,
      by = arm.y * requested + (q ? 0 : lift * requested - 0.14),
      bz = arm.z * requested - back * offset;
    let limit = clearDistance(
      blocks,
      q ? look : s,
      q ? look.y : followY + 0.98,
      bx,
      by,
      bz,
      requested,
      minimum,
      false,
      terrain,
    );
    if (q) {
      // The middle of a two-shot may clear a tower while either bear is hidden.
      limit = Math.min(
        limit,
        clearDistance(blocks, s, followY + 0.98, bx, by, bz, requested, minimum, true),
        clearDistance(blocks, q, q.y + 0.98, bx, by, bz, requested, minimum, true),
      );
    }
    // Keep manual zoom separate from the collision response. Hold briefly
    // across gaps in foliage and ease out more slowly than we pull in.
    if (limit < requested) avoiding = true;
    if (!avoiding) actual = requested;
    else if (limit < actual) {
      hold = 0.13;
      actual = Math.max(actual - 17 * dt, ease(actual, limit, 19, dt));
    } else if (hold > 0) {
      hold = Math.max(0, hold - dt);
    } else if (requested - actual < 0.01 && limit === requested) {
      avoiding = false;
      actual = requested;
    } else {
      actual = Math.min(actual + 9 * dt, ease(actual, limit, 6, dt));
    }
    actual = Math.min(actual, requested);
    // At arm's length, fold the boom upward to clear the wall while keeping
    // the entire bear in frame. Never change the requested heading or zoom.
    if (actual < minimum) {
      const t = 1 - actual / minimum;
      const fold = t * (1.55 - 0.55 * t) * (1 - portrait);
      const angle = lerp(tilt, 1.54, fold);
      arm.set(back * cos(angle), sin(angle), right * cos(angle));
    }
    if (!q) {
      look.set(
        s.x + right * offset,
        followY + 0.84 + lift * actual * Math.min(1, actual / 6.45),
        s.z - back * offset,
      );
    }
    let radius = Math.max(minimum, actual);
    if (q && actual < minimum) radius = Math.max(radius, pairDistance(camera, s, q, s.yaw, Math.asin(arm.y)));
    if (!q && portrait > 0) {
      const length = Math.max(5.2, (near(s, friend) + 2.5) / Math.min(1.1, camera.aspect));
      look.x = lerp(look.x, (friend.x + s.x) / 2, portrait);
      look.z = lerp(look.z, (friend.z + s.z) / 2, portrait);
      look.y = lerp(look.y, followY + 1.13, portrait);
      radius = lerp(radius, length, portrait);
    }
    camera.position.copy(look).addScaledVector(arm, radius);
    const dodge = treeOffset(blocks, camera.position, right, back, sidestep);
    sidestep = ease(sidestep, dodge, 10, dt);
    if (Math.abs(sidestep) > 0.001) {
      const pan = sidestep * clamp(camera.aspect - 0.28, 0, 1) * (q ? 0.38 : 1);
      camera.position.x += right * (q ? pan : sidestep);
      camera.position.z -= back * (q ? pan : sidestep);
      look.x += right * pan;
      look.z -= back * pan;
    }
    camera.position.y = Math.max(
      terrain(camera.position.x, camera.position.z) + 0.47,
      underground ? -Infinity : 0.52,
      camera.position.y,
    );
    camera.lookAt(look);
  }
  // Cut to a two-shot above the dialogue, without changing the player's orbit settings.
  function talkCamera(speaker) {
    const { x, z } = speaker;
    const y = floor(x, z);
    if (speaker === boutique.owner) {
      // Frame both sides of the conversation, including Yier on portrait screens.
      const dx = s.x - x,
        dz = s.z - z;
      const front = Math.abs(dx) < 1.15 && dz > 0;
      const partner = s.rescued ? clamp(quest.companion.x - s.x, -1.5, 1.5) : 0;
      const middle = x + (Math.min(0, dx, dx + partner) + Math.max(0, dx, dx + partner)) / 2;
      const length = Math.max(5.9, (Math.abs(dx) + Math.abs(partner) + 2) / (camera.aspect * 1.02));
      camera.position.set(middle + (front ? 4 : 0), y + 2.28, z + Math.max(0, dz) * 0.7 + length);
      camera.lookAt(middle, y + (innerHeight < 660 ? -0.44 : 0.02), z + dz * 0.5);
      bear.root.rotation.y = Math.atan2(-dx, -dz);
      return;
    }
    const narrow = camera.aspect < 0.85;
    const front = Math.abs(s.x - x) < 1.1 && s.z > z;
    const side = front ? 2.8 : s.x > x ? -0.17 : 1.05;
    const focus = front ? 0 : s.x > x ? 0.98 : -0.46;
    camera.position.set(x + side, y + 2.1, z + (narrow ? 7.8 : 5.6));
    camera.lookAt(x + focus, y + (innerHeight < 660 ? -0.52 : 0.06), z + 0.34);
    bear.root.rotation.y = Math.atan2(x - s.x, z - s.z);
  }
  return {
    drag,
    scale,
    stop,
    reset: (heading) => turnTo(heading - PI, false),
    place,
    pose: (toward) => turnTo(toward - PI / 2, true),
    steer,
    follow,
    talkCamera,
    get posing() {
      return posing;
    },
  };
}
