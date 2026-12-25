import { MathUtils, PerspectiveCamera } from 'three';
import { ease, cos, sin, PI, TAU, wrap } from '../../shared/math.js';
import { resolveSolids } from '../../game/collision.js';
import { createInterior } from './interior.js';

const { clamp } = MathUtils;
const floor = 0.045;

// Prefer the closest unobstructed place beside the player. In a narrow aisle
// search around the player before a turn could pin the companion to a wall.
function follow(blocks, p, q, dt) {
  const x = q.x,
    z = q.z,
    d = Math.hypot(x - p.x, z - p.z);
  const a = Math.atan2(x - p.x, z - p.z);
  const step = clamp(d - 1.56, Math.min(0, d - 1.27), 5.7 * dt);
  q.x -= sin(a) * step;
  q.z -= cos(a) * step;
  resolveSolids(q, blocks, 0.58);
  if (Math.hypot(q.x - p.x, q.z - p.z) < 1.24 || d > 3.1) {
    for (let i = 0; i < 32; i++) {
      const angle = a + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * TAU) / 32;
      q.x = p.x + 1.32 * sin(angle);
      q.z = p.z + 1.32 * cos(angle);
      resolveSolids(q, blocks, 0.58);
      if (Math.hypot(q.x - p.x, q.z - p.z) >= 1.25) break;
    }
  }
  return Math.min(5, Math.hypot(q.x - x, q.z - z) / dt);
}

// Keep world coordinates intact for saving, area discovery, map and travel.
// Reparent the live character rigs so outfits, expressions and gestures stay in sync.
export function createRooms(game, s, yier) {
  const { bear, renderer } = game,
    player = bear.root,
    pet = yier.root;
  const camera = new PerspectiveCamera(46, 1, 0.045, 48);
  let current,
    outside,
    vx = 0,
    vz = 0,
    vy = 0,
    jumping = false;
  let yaw,
    yawGoal,
    pitch,
    tilt,
    distance,
    zoom,
    petSpeed = 0;

  function stop() {
    vx = vz = 0;
    yawGoal = yaw;
    tilt = pitch;
    zoom = distance;
    if (s.room) s.speed = 0;
  }
  function enter(door) {
    if (!door || current) return false;
    current = createInterior(door, s.night);
    s.room = door;
    outside = (s.rescued ? [bear, yier] : [bear]).map((actor) => {
      const { root } = actor;
      const snapshot = {
        actor,
        parent: root.parent,
        pos: root.position.clone(),
        angle: root.rotation.y,
        visible: root.visible,
      };
      current.scene.add(root);
      root.position.set(actor === bear ? 0 : 1.39, floor, actor === bear ? 1.48 : 1.79);
      root.visible = true;
      root.rotation.y = PI;
      actor.emote(0, 0);
      return snapshot;
    });
    yaw = 0;
    pitch = 0.49;
    distance = 8.25;
    jumping = s.airborne = false;
    vy = petSpeed = 0;
    stop();
    return true;
  }
  function leave() {
    if (!current) return false;
    for (const { actor, parent, pos, angle, visible } of outside) {
      parent.add(actor.root);
      actor.root.position.copy(pos);
      actor.root.rotation.y = angle;
      actor.root.visible = visible;
      actor.emote(0, 0);
    }
    current.dispose();
    current = outside = s.room = null;
    s.airborne = false;
    s.speed = 0;
    return true;
  }
  function drag(x, y, touch) {
    yawGoal -= x * (touch ? 0.0066 : 0.0046);
    tilt = clamp(tilt + y * (touch ? 0.0044 : 0.0032), 0.25, 1.18);
  }
  function resetCamera() {
    yawGoal = yaw + wrap(player.rotation.y - PI - yaw);
    tilt = 0.49;
    zoom = 8.25;
  }
  function scale(d) {
    zoom = clamp(zoom * Math.exp(d), 4.2, 12.5);
  }
  function jump() {
    if (jumping) return false;
    vy = 5.8;
    jumping = s.airborne = true;
    return true;
  }
  function canPose() {
    return !jumping;
  }
  function perform(id, partnerId = id) {
    if (!canPose()) return;
    stop();
    player.rotation.y = yaw;
    bear.emote(id, 3);
    if (s.rescued) {
      pet.rotation.y = yaw;
      yier.emote(partnerId, 3);
    }
  }
  function move(dt, keyboard, axis) {
    const key = (k) => Number(keyboard.has(k));
    yawGoal += (key('KeyQ') - key('KeyE')) * 1.95 * dt;
    yaw = ease(yaw, yawGoal, 26, dt);
    pitch = ease(pitch, tilt, 22, dt);
    distance = ease(distance, zoom, 16, dt);
    const dx = axis.x + key('KeyD') + key('ArrowRight') - key('KeyA') - key('ArrowLeft');
    const dz = axis.y + key('KeyS') + key('ArrowDown') - key('KeyW') - key('ArrowUp');
    const speed = key('ShiftLeft') || key('ShiftRight') || Math.hypot(axis.x, axis.y) > 0.88 ? 4.75 : 3.12;
    const rate = speed / Math.max(1, Math.hypot(dx, dz));
    const u = cos(yaw) * dx + sin(yaw) * dz,
      v = -sin(yaw) * dx + cos(yaw) * dz;
    vx = ease(vx, u * rate, 19, dt);
    vz = ease(vz, v * rate, 19, dt);
    if (Math.hypot(u, v) > 0.03)
      player.rotation.y += wrap(Math.atan2(u, v) - player.rotation.y) * (1 - Math.exp(-17 * dt));
    const p = player.position,
      x = p.x,
      z = p.z;
    p.x += vx * dt;
    p.z += vz * dt;
    const support = Math.max(floor, resolveSolids(p, current.blocks));
    vy -= 18.7 * dt;
    // Recheck side clearance at the new height as the bear descends past a bed edge.
    p.y = Math.max(support, p.y + vy * dt);
    if (p.y === support) vy = 0;
    if (jumping) resolveSolids(p, current.blocks);
    jumping = s.airborne = p.y > support;
    s.speed = Math.hypot(p.x - x, p.z - z) / dt;
    if (s.rescued) {
      const q = pet.position;
      petSpeed = follow(current.blocks, p, q, dt);
      if (petSpeed > 0.1 || s.speed > 0.1)
        pet.rotation.y += wrap(Math.atan2(p.x - q.x, p.z - q.z) - pet.rotation.y) * (1 - Math.exp(-12 * dt));
    }
  }
  function frame(t, dt, keyboard, axis) {
    if (!current) return;
    const n = Math.ceil(dt * 90);
    for (let i = 0; i < n; i++) move(dt / n, keyboard, axis);
    bear.update(t, dt, s.speed, jumping, vy);
    if (s.rescued) yier.update(t, dt, petSpeed);
    camera.aspect = game.camera.aspect;
    camera.fov = camera.aspect < 0.85 ? 58 : 46;
    camera.updateProjectionMatrix();
    const p = player.position;
    const k = clamp(1 - (distance / 8.25) * Math.min(camera.aspect * 0.32, 0.52), 0.48, 1);
    const x = p.x * k,
      z = p.z * k,
      y = 1.16 + p.y * 0.33;
    const r = distance * cos(pitch);
    camera.position.set(x + r * sin(yaw), y + distance * sin(pitch), z + r * cos(yaw));
    camera.lookAt(x, y, z);
    current.frame(camera, p, t, s.night);
    renderer.render(current.scene, camera);
  }
  return { enter, leave, frame, drag, jump, scale, resetCamera, canPose, perform, stop };
}
