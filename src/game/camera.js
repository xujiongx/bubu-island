import { MathUtils, Vector3 } from 'three';
import { floor, ground } from '../world/land.js';
import { friend, boutique } from '../world/locations.js';
import { sin, cos, PI, ease, wrap, smooth, lerp } from '../shared/math.js';
import { near } from './progress.js';

const { clamp } = MathUtils;
const defaultPitch = 0.167,
  defaultDistance = 8.42;

// Sweep the line from the bear's chest to the desired camera. Feather the
// edges of obstacles so grazing a branch doesn't cause a full zoom-in.
function clearDistance(blocks, s, y, bx, by, bz, distance) {
  const span = bx * bx + bz * bz;
  let limit = distance;
  for (const [x, z, r, h, crown, bottom] of blocks) {
    const dx = x - s.x,
      dz = z - s.z;
    if (r < 0.14 || h < y - 0.4 || Math.abs(dx) > distance + 5 || Math.abs(dz) > distance + 5) continue;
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
    limit = Math.min(limit, lerp(distance, hit, weight * smooth(0, 0.1, f)));
  }
  for (let i = 1; i <= 16; i++) {
    const f = i / 16;
    const gap = y + by * f - ground(s.x + bx * f, s.z + bz * f);
    limit = Math.min(limit, lerp(distance, distance * (f - 0.08), smooth(0.65, 0.18, gap)));
  }
  // For tighter spaces the existing sight shader fades the obstruction.
  return clamp(limit, Math.min(distance, 3.65), distance);
}

export function createCameraController({ camera, blocks, bear }, s, quest) {
  const look = new Vector3(),
    arm = new Vector3();
  let yawGoal = 0,
    pitchGoal = defaultPitch,
    pitch = defaultPitch,
    distance = defaultDistance,
    zoom = defaultDistance,
    pendingZoom = 0,
    actual = defaultDistance,
    hold = 0,
    avoiding = false,
    followY = 0,
    shift = 0,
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
    portrait = shift = approach = hold = pendingZoom = 0;
    avoiding = false;
    followY = s.y;
    s.yaw = yawGoal = yaw;
    const tower = index === 5 || index === 1;
    pitch = pitchGoal = tower ? -0.048 : index === 'mine' ? 0.12 : defaultPitch;
    zoom = actual = distance = tower ? 17.36 : defaultDistance;
  }
  // Apply yaw before movement. Walking, compass and rendering share one heading.
  function steer(dt, turn, moving) {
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
      pitch = pitchGoal = lerp(t.pitch, defaultPitch, f);
      if (posing) portrait = f;
      else distance = zoom = lerp(t.distance, defaultDistance, f);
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
    const base = Math.max(-0.27, inAir ? Math.max(floor(s.x, s.z), s.y - 1.5) : s.y);
    const airborne = Math.max(0, s.y - base) * lerp(0.72, 0.18, smooth(3.6, 7.4, actual));
    followY = ease(followY, base + airborne, 11, dt);
    const right = cos(s.yaw),
      back = sin(s.yaw);
    let shoulder = 0,
      reveal = 0;
    if (s.onIsland && !s.rescued) {
      const d = near(s, friend);
      const facing = ((s.x - friend.x) * back + (s.z - friend.z) * right) / Math.max(0.01, d);
      reveal = smooth(7, 2, d) * smooth(0.63, 0.98, facing);
      shoulder = 0.75 * reveal;
    } else if (s.rescued && camera.aspect < 0.86) {
      const side = right * (quest.companion.x - s.x) - back * (quest.companion.z - s.z);
      shoulder = clamp(side * 0.3, -0.45, 0.45);
    }
    // Translate both ends of the camera arm together. Panning only one end
    // would steer the view away from the direction used by the controls.
    shift = ease(shift, shoulder, 7, dt);
    approach = ease(approach, reveal, 7, dt);
    const tilt = pitch + 0.34 * approach * (1 - smooth(0.2, 0.9, pitch));
    const c = cos(tilt);
    arm.set(back * c, sin(tilt), right * c);
    const lift = 0.197 * c * c;
    const offset = shift * Math.min(1, actual * camera.aspect * 0.4);
    const limit = clearDistance(
      blocks,
      s,
      followY + 0.98,
      arm.x * distance + right * offset,
      (arm.y + lift) * distance - 0.14,
      arm.z * distance - back * offset,
      distance,
    );
    // Keep manual zoom separate from the collision response. Hold briefly
    // across gaps in foliage and ease out more slowly than we pull in.
    if (limit < distance) avoiding = true;
    if (!avoiding) actual = distance;
    else if (limit < actual) {
      hold = 0.13;
      actual = Math.max(actual - 17 * dt, ease(actual, limit, 19, dt));
    } else if (hold > 0) {
      hold = Math.max(0, hold - dt);
    } else if (distance - actual < 0.01 && limit === distance) {
      avoiding = false;
      actual = distance;
    } else {
      actual = Math.min(actual + 9 * dt, ease(actual, limit, 6, dt));
    }
    actual = Math.min(actual, distance);
    look.set(
      s.x + right * offset,
      followY + 0.84 + lift * actual * Math.min(1, actual / 6.45),
      s.z - back * offset,
    );
    let radius = actual;
    if (portrait > 0) {
      const length = Math.max(5.2, (near(s, friend) + 2.5) / Math.min(1.1, camera.aspect));
      look.x = lerp(look.x, (friend.x + s.x) / 2, portrait);
      look.z = lerp(look.z, (friend.z + s.z) / 2, portrait);
      look.y = lerp(look.y, followY + 1.13, portrait);
      radius = lerp(radius, length, portrait);
    }
    camera.position.copy(look).addScaledVector(arm, radius);
    camera.position.y = Math.max(ground(camera.position.x, camera.position.z) + 0.47, 0.52, camera.position.y);
    quest.sight();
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
