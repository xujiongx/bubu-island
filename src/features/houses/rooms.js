import { MathUtils, PerspectiveCamera } from 'three';
import { ease, cos, sin, PI, wrap } from '../../shared/math.js';
import { resolveSolids } from '../../game/collision.js';
import { pairDistance, walkPair } from '../../game/coop.js';
import { near } from '../../game/progress.js';
import { mainView } from '../../render/sight.js';
import { createRoute } from '../rescue/companion.js';
import { createInterior } from './interior.js';

const { clamp } = MathUtils;
const floor = 0.045,
  companionRadius = 0.58;
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// After P2 leaves, the leader's trail can start on the opposite side of a
// long table. Search the small, enclosed floor only if the direct run is blocked.
function aisle(start, leader, blocks) {
  const probe = {},
    step = 0.32;
  function clear(x, z) {
    probe.x = x;
    probe.y = start.y;
    probe.z = z;
    resolveSolids(probe, blocks, companionRadius);
    return Math.hypot(probe.x - x, probe.z - z) < 0.001;
  }
  function visible(point) {
    const n = Math.ceil(near(point, leader) / step);
    for (let k = 1; k < n; k++) {
      if (!clear(point.x + ((leader.x - point.x) * k) / n, point.z + ((leader.z - point.z) * k) / n))
        return false;
    }
    return true;
  }
  const queue = [{ x: start.x, z: start.z, i: 0, j: 0 }],
    seen = new Set([0]);
  for (const point of queue) {
    if (visible(point)) {
      const turns = [];
      for (let node = point; node.prev; node = node.prev) turns.push(node);
      return { x: leader.x, z: leader.z, turns };
    }
    for (const [di, dj] of directions) {
      const i = point.i + di,
        j = point.j + dj,
        key = i * 65 + j;
      // No room spans more than 10 m in either direction.
      if (Math.abs(i) > 32 || Math.abs(j) > 32 || seen.has(key)) continue;
      seen.add(key);
      const x = start.x + i * step,
        z = start.z + j * step;
      if (clear(x, z)) queue.push({ x, z, i, j, prev: point });
    }
  }
  return { x: leader.x, z: leader.z };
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
  let route,
    detour,
    poseLeft = 0;
  const motion = () => ({ vx: 0, vz: 0, vy: 0, speed: 0, airborne: false });
  const first = motion(),
    second = motion();
  const indoorMotion = { first, second };
  function separate(p, q) {
    // A wall can absorb part of a contact correction. Give the follower
    // space first and return the remaining displacement to the leader.
    for (let pass = 0; pass < 16; pass++) {
      const a = pass % 2 ? p : q,
        b = pass % 2 ? q : p;
      const dx = a.x - b.x,
        dz = a.z - b.z,
        d = Math.hypot(dx, dz);
      if (d >= 1.24 - 1e-6) return;
      a.x = b.x + (d ? (1.24 * dx) / d : 1.24);
      a.z = b.z + (d ? (1.24 * dz) / d : 0);
      resolveSolids(a, current.blocks, a === q ? companionRadius : undefined);
    }
  }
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
    if (actor === bear) root.position.set(0, floor, 1.48);
    // On a late P2 join the usual spot by the door might be occupied.
    else root.position.set(player.position.x > 0 ? -1.39 : 1.39, floor, 2.15);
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
    detour = null;
    poseLeft = 0;
    if (s.rescued) {
      // Changing who controls the companion must not cancel a jump.
      second.vx = second.vz = second.speed = 0;
      route.join(pet.position);
      return;
    }
    Object.assign(second, motion());
    if (enabled) bringIn(yier);
    else restore(outside.pop());
  }
  function enter(door) {
    if (!door || current) return false;
    current = createInterior(door, s.night);
    s.room = door;
    outside = [];
    bringIn(bear);
    if (s.rescued || s.p2) bringIn(yier);
    poseLeft = 0;
    // From a bed or low shelf, test a route at the current standing height.
    // Actual support and the step down are handled by the same gravity as P2.
    route = createRoute(() => pet.position.y, current.blocks);
    if (s.rescued) route.join(pet.position);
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
    detour = route = current = outside = s.room = null;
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
      poseLeft = 3;
      yier.emote(partnerId, poseLeft);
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
    advance(dt, root.position, body);
  }
  function advance(dt, p, body) {
    const x = p.x,
      z = p.z;
    p.x += body.vx * dt;
    p.z += body.vz * dt;
    const radius = body === second && !s.p2 ? companionRadius : undefined;
    const support = Math.max(floor, resolveSolids(p, current.blocks, radius));
    body.vy -= 18.7 * dt;
    p.y = Math.max(support, p.y + body.vy * dt);
    if (p.y === support) body.vy = 0;
    if (body.airborne) resolveSolids(p, current.blocks, radius);
    body.airborne = p.y > support;
    body.speed = Math.hypot(p.x - x, p.z - z) / dt;
  }
  function roam(dt) {
    const p = player.position,
      q = pet.position;
    if (first.speed > 0.08 || first.airborne) poseLeft = 0;
    second.vx = second.vz = 0;
    if (poseLeft > 0 || second.airborne) {
      advance(dt, q, second);
      return;
    }
    const goal = route.steer(p, q, dt, first.airborne);
    let target = goal;
    if (!goal.chasing) detour = null;
    else {
      if (!detour || near(p, detour) > 0.65) detour = aisle(q, p, current.blocks);
      const { turns } = detour;
      if (turns) {
        if (turns.length && near(q, turns.at(-1)) < 0.07) turns.pop();
        target = turns.at(-1) ?? p;
      }
    }
    const dx = target.x - q.x,
      dz = target.z - q.z;
    const rate = Math.min(1 / dt, Math.min(goal.speed, 6.6) / Math.max(1e-6, Math.hypot(dx, dz)));
    second.vx = dx * rate;
    second.vz = dz * rate;
    const x = q.x,
      z = q.z;
    advance(dt, q, second);
    const moving = second.speed > 0.08;
    const heading = moving ? Math.atan2(q.x - x, q.z - z) : goal.yaw;
    pet.rotation.y += wrap(heading - pet.rotation.y) * (1 - Math.exp(-(moving ? 12 : 2.5) * dt));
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
      const px = p.x,
        pz = p.z;
      walk(dt, player, first, dx, dz, sprint);
      if (s.rescued) {
        const x = q.x,
          z = q.z;
        roam(dt);
        separate(p, q);
        first.speed = Math.hypot(p.x - px, p.z - pz) / dt;
        second.speed = Math.hypot(q.x - x, q.z - z) / dt;
      }
    }
    s.airborne = first.airborne;
    s.speed = first.speed;
  }
  const still = { x: 0, y: 0 };
  function frame(t, dt, keyboard, axis, pad1 = still, pad2 = still, dialogueOpen = false) {
    if (!current) return;
    const n = Math.ceil(dt * 90);
    if (dialogueOpen) stop();
    for (let i = 0; i < n; i++) {
      const step = dt / n;
      poseLeft = Math.max(0, poseLeft - step);
      if (!dialogueOpen) move(step, keyboard, axis, pad1, pad2);
      else {
        if (first.airborne) advance(step, player.position, first);
        if (second.airborne) advance(step, pet.position, second);
        s.airborne = first.airborne;
      }
    }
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
