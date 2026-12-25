import { MathUtils, PerspectiveCamera } from 'three';
import { ease, cos, sin, PI, TAU, wrap } from '../../shared/math.js';
import { resolveSolids } from '../../game/collision.js';
import { pairDistance, walkPair } from '../../game/coop.js';
import { mainView } from '../../render/sight.js';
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
  camera.layers.enable(mainView);
  let current, outside, wasAirborne, yaw, yawGoal, pitch, tilt, distance, zoom;
  const motion = () => ({ vx: 0, vz: 0, vy: 0, speed: 0, airborne: false });
  const first = motion(),
    second = motion();
  const indoorMotion = { first, second };
  function stop() {
    first.vx = first.vz = first.speed = second.vx = second.vz = second.speed = 0;
    yawGoal = yaw;
    tilt = pitch;
    zoom = distance;
    if (s.room) s.speed = 0;
  }
  function bringIn(actor) {
    const { root } = actor;
    outside.push({
      actor,
      parent: root.parent,
      pos: root.position.clone(),
      angle: root.rotation.y,
      visible: root.visible,
    });
    current.scene.add(root);
    root.position.set(actor === bear ? 0 : 1.39, floor, actor === bear ? 1.48 : 1.79);
    root.visible = true;
    root.rotation.y = PI;
    actor.emote(0, 0);
  }
  function restore({ actor, parent, pos, angle, visible }) {
    parent.add(actor.root);
    actor.root.position.copy(pos);
    actor.root.rotation.y = angle;
    actor.root.visible = visible;
    actor.emote(0, 0);
  }
  function setP2(enabled) {
    if (s.rescued) return;
    Object.assign(second, motion());
    if (enabled) {
      bringIn(yier);
      follow(current.blocks, player.position, pet.position, 1 / 90);
    } else restore(outside.pop());
  }
  function enter(door) {
    if (!door || current) return false;
    current = createInterior(door, s.night);
    s.room = door;
    outside = [];
    bringIn(bear);
    if (s.rescued || s.p2) bringIn(yier);
    yaw = 0;
    pitch = 0.49;
    distance = 8.25;
    wasAirborne = !!s.airborne;
    s.airborne = false;
    Object.assign(first, motion());
    Object.assign(second, motion());
    stop();
    return true;
  }
  function leave() {
    if (!current) return false;
    for (const snapshot of outside) restore(snapshot);
    current.dispose();
    current = outside = s.room = null;
    s.airborne = wasAirborne;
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
  function jump(p2 = false) {
    const body = p2 ? second : first;
    if (body.airborne) return false;
    body.vy = 5.8;
    body.airborne = true;
    if (!p2) s.airborne = true;
    return true;
  }
  function canPose() {
    return !first.airborne;
  }
  function poseP2(id) {
    if (second.airborne) return false;
    pet.rotation.y = yaw;
    yier.emote(id, 3);
    return true;
  }
  function perform(id, partnerId = id) {
    if (!canPose()) return;
    stop();
    player.rotation.y = yaw;
    bear.emote(id, 3);
    if (s.rescued && !s.p2) {
      pet.rotation.y = yaw;
      yier.emote(partnerId, 3);
    }
  }
  function walk(dt, root, body, dx, dz, sprint) {
    const rate = (sprint ? 4.75 : 3.12) / Math.max(1, Math.hypot(dx, dz));
    const u = cos(yaw) * dx + sin(yaw) * dz,
      v = -sin(yaw) * dx + cos(yaw) * dz;
    body.vx = ease(body.vx, u * rate, 19, dt);
    body.vz = ease(body.vz, v * rate, 19, dt);
    if (Math.hypot(u, v) > 0.03)
      root.rotation.y += wrap(Math.atan2(u, v) - root.rotation.y) * (1 - Math.exp(-17 * dt));
    const p = root.position,
      x = p.x,
      z = p.z;
    p.x += body.vx * dt;
    p.z += body.vz * dt;
    const support = Math.max(floor, resolveSolids(p, current.blocks));
    body.vy -= 18.7 * dt;
    p.y = Math.max(support, p.y + body.vy * dt);
    if (p.y === support) body.vy = 0;
    if (body.airborne) resolveSolids(p, current.blocks);
    body.airborne = p.y > support;
    body.speed = Math.hypot(p.x - x, p.z - z) / dt;
  }
  function move(dt, keyboard, axis, pad1, pad2) {
    const key = (k) => Number(keyboard.has(k));
    yawGoal += (key('KeyQ') - key('KeyE')) * 1.95 * dt;
    yaw = ease(yaw, yawGoal, 26, dt);
    pitch = ease(pitch, tilt, 22, dt);
    distance = ease(distance, zoom, 16, dt);
    const dx = axis.x + pad1.x + key('KeyD') + key('ArrowRight') - key('KeyA') - key('ArrowLeft');
    const dz = axis.y + pad1.y + key('KeyS') + key('ArrowDown') - key('KeyW') - key('ArrowUp');
    const sprint = pad1.sprint || key('ShiftLeft') || key('ShiftRight') || Math.hypot(axis.x, axis.y) > 0.88;
    const p = player.position,
      q = pet.position;
    if (s.p2) {
      walkPair(
        p,
        q,
        current.blocks,
        dt,
        () => {
          walk(dt, player, first, dx, dz, sprint);
          walk(dt, pet, second, pad2.x, pad2.y, pad2.sprint);
        },
        indoorMotion,
      );
    } else {
      walk(dt, player, first, dx, dz, sprint);
      if (s.rescued) {
        // A controller can disconnect during a jump or on top of a bed.
        // Keep gravity active as control passes back to the follower.
        if (q.y > floor || second.airborne) walk(dt, pet, second, 0, 0, false);
        second.speed = follow(current.blocks, p, q, dt);
        if (second.speed > 0.1 || first.speed > 0.1)
          pet.rotation.y +=
            wrap(Math.atan2(p.x - q.x, p.z - q.z) - pet.rotation.y) * (1 - Math.exp(-12 * dt));
      }
    }
    s.airborne = first.airborne;
    s.speed = first.speed;
  }
  function frame(t, dt, keyboard, axis, pad1 = { x: 0, y: 0 }, pad2) {
    if (!current) return;
    const n = Math.ceil(dt * 90);
    for (let i = 0; i < n; i++) move(dt / n, keyboard, axis, pad1, pad2);
    bear.update(t, dt, s.speed, first.airborne, first.vy);
    if (s.p2 || (s.rescued && second.airborne))
      yier.updatePlayer(t, dt, second.speed, second.airborne, second.vy);
    else if (s.rescued) yier.update(t, dt, second.speed);
    camera.aspect = game.camera.aspect;
    camera.fov = camera.aspect < 0.85 ? 58 : 46;
    camera.updateProjectionMatrix();
    const p = player.position,
      q = pet.position;
    const k = clamp(1 - (distance / 8.25) * Math.min(camera.aspect * 0.32, 0.52), 0.48, 1);
    const x = s.p2 ? (p.x + q.x) / 2 : p.x * k,
      z = s.p2 ? (p.z + q.z) / 2 : p.z * k,
      y = s.p2 ? 1.05 + (p.y + q.y) * 0.5 : 1.16 + p.y * 0.33;
    const length = s.p2 ? Math.max(distance, pairDistance(camera, p, q, yaw, pitch)) : distance;
    const r = length * cos(pitch);
    camera.position.set(x + r * sin(yaw), y + length * sin(pitch), z + r * cos(yaw));
    camera.lookAt(x, y, z);
    current.frame(camera, p, t, s.night);
    renderer.render(current.scene, camera);
  }
  return {
    enter,
    leave,
    frame,
    drag,
    jump,
    scale,
    resetCamera,
    canPose,
    perform,
    stop,
    setP2,
    poseP2,
    get partner() {
      const { x, y, z } = pet.position;
      return {
        x,
        y,
        z,
        speed: second.speed,
        airborne: second.airborne,
        energy: 1,
        swim: false,
        climbing: false,
      };
    },
  };
}
