import { MathUtils, Vector3 } from 'three';
import { floor, ground } from '../world/land.js';
import { friend, boutique } from '../world/locations.js';
import { sin, cos, PI, ease, wrap, smooth } from '../shared/math.js';
import { near } from './progress.js';

const { clamp } = MathUtils;

export function createCameraController({ camera, blocks, bear }, s, quest) {
  const pre = new Vector3(),
    look = new Vector3(),
    arm = new Vector3();
  let yawGoal = 0,
    pitchGoal = 0.167,
    pitch = 0.167,
    distance = 8.42,
    zoom = 8.42,
    actual = 8.42,
    followY = 0,
    portrait = 0;
  function drag(x, y) {
    yawGoal -= x * 0.006;
    pitchGoal = clamp(pitchGoal - y * 0.0045, -0.06, 1.29);
  }
  function scale(d) {
    zoom = clamp(zoom * Math.exp(d), 3.55, 17.8);
  }
  function reset(heading) {
    yawGoal = heading - PI;
    pitchGoal = 0.167;
    zoom = 8.42;
  }
  function place(index, yaw) {
    portrait = 0;
    followY = s.y;
    s.yaw = yawGoal = yaw;
    const tower = index === 5 || index === 1;
    pitch = pitchGoal = tower ? -0.048 : index === 'mine' ? 0.12 : 0.167;
    zoom = actual = distance = tower ? 17.36 : 8.42;
  }
  function pose(toward) {
    s.yaw = yawGoal = toward - PI / 2;
    pitch = pitchGoal = 0.17;
    portrait = 1;
  }
  // Turn before moving, so the character follows the current screen direction.
  function steer(dt, turn, moving) {
    yawGoal += turn * dt * 1.91;
    s.yaw += wrap(yawGoal - s.yaw) * (1 - Math.exp(-19 * dt));
    pitch = ease(pitch, pitchGoal, 16, dt);
    distance = ease(distance, zoom, 12, dt);
    if (
      portrait === 1 &&
      (moving ||
        Math.abs(yawGoal - s.yaw) > 0.003 ||
        Math.abs(pitchGoal - pitch) > 0.003 ||
        Math.abs(zoom - distance) > 0.01)
    )
      portrait = 0.99;
  }
  function follow(dt, inAir) {
    followY = ease(followY, Math.max(-0.27, s.y), inAir ? 6 : 12, dt);
    // Orbit around an elevated target, then pull in smoothly if a wall or the canopy intervenes.
    const lift = 0.84 + distance * 0.197 * Math.pow(cos(pitch), 2);
    look.set(s.x, followY + lift, s.z);
    arm.set(sin(s.yaw) * cos(pitch), sin(pitch), cos(s.yaw) * cos(pitch));
    pre.set(s.x, followY + 0.98, s.z);
    const bx = arm.x * distance,
      bz = arm.z * distance,
      by = arm.y * distance + lift - 0.98;
    let max = distance;
    for (const [x, z, r, h, crown, bottom] of blocks) {
      const dx = x - s.x,
        dz = z - s.z;
      if (r < 0.14 || h < pre.y || Math.abs(dx) > distance + 4 || Math.abs(dz) > distance + 4) continue;
      const f = clamp((dx * bx + dz * bz) / (bx * bx + bz * bz), 0, 1);
      if (f < 0.055 || pre.y + by * f > h + 0.35) continue;
      const radius = (crown && pre.y + by * f > bottom - 0.46 ? crown : r) + 0.48,
        off = (dx - bx * f) ** 2 + (dz - bz * f) ** 2;
      if (off < radius * radius)
        max = Math.min(
          max,
          Math.max(Math.min(distance, 4.6), distance * f - Math.sqrt(radius * radius - off)),
        );
    }
    for (let i = 1; i <= 10; i++) {
      const f = i / 10;
      if (ground(s.x + bx * f, s.z + bz * f) > pre.y + by * f - 0.37) {
        max = Math.min(max, Math.max(Math.min(distance, 4.6), distance * (f - 0.15)));
        break;
      }
    }
    actual = max < actual ? Math.max(max, ease(actual, max, 37, dt)) : ease(actual, max, 6.7, dt);
    look.y = followY + 0.84 + (lift - 0.84) * Math.min(1, actual / distance) * Math.min(1, actual / 6.45);
    camera.position.copy(look).addScaledVector(arm, actual);
    camera.position.y = Math.max(
      ground(camera.position.x, camera.position.z) + 0.47,
      0.52,
      camera.position.y,
    );
    if (s.rescued && camera.aspect < 0.86 && !portrait) {
      const dx = quest.companion.x - s.x,
        dz = quest.companion.z - s.z;
      const shift = clamp((cos(s.yaw) * dx - sin(s.yaw) * dz) * 0.3, -0.45, 0.45);
      look.x += cos(s.yaw) * shift;
      look.z -= sin(s.yaw) * shift;
    }
    if (s.onIsland && !s.rescued) {
      // Let the player see past Bubu's shoulder when walking straight toward the bubble.
      const d = near(s, friend),
        facing = ((s.x - friend.x) * sin(s.yaw) + (s.z - friend.z) * cos(s.yaw)) / d;
      const offset = smooth(7, 2, d) * smooth(0.63, 0.98, facing) * Math.min(5.4, actual * 0.68);
      camera.position.x += cos(s.yaw) * offset;
      camera.position.z -= sin(s.yaw) * offset;
      look.x += cos(s.yaw) * offset * 0.06;
      look.z -= sin(s.yaw) * offset * 0.06;
    }
    if (portrait > 0) {
      const center = pre.set((friend.x + s.x) / 2, followY + 1.13, (friend.z + s.z) / 2);
      look.lerp(center, portrait);
      const spacing = near(s, friend),
        length = Math.max(5.2, (spacing + 2.5) / Math.min(1.1, camera.aspect));
      camera.position.lerp(center.addScaledVector(arm, length), portrait);
      if (portrait < 1) portrait = Math.max(0, portrait - dt * 2.9);
    }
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
    reset,
    place,
    pose,
    steer,
    follow,
    talkCamera,
    get posing() {
      return portrait === 1;
    },
  };
}
