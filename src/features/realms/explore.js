import { Group } from 'three';
import { createRoute } from '../rescue/companion.js';
import { wrap } from '../../shared/math.js';
import { walkPair } from '../../game/coop.js';
import { createCameraController } from '../../game/camera.js';
import { friend } from '../../world/locations.js';
import { floor } from '../../world/land.js';
import { createTown } from './art/town.js';
import { createMountain } from './art/mountain.js';
import { mountainGround, townGround, pitches } from './art/terrain.js';
import { createGate, populate } from './landmarks.js';
import { createHiker, realmSolids } from './hike.js';
import { nearbyRealm, realmPins } from './routes.js';

export function createExploration(game, s, quest, partner, voice, flashlight, save, notify) {
  const gate = createGate(),
    bear = game.bear,
    pet = quest.yier,
    q = partner.q;
  const lamp = game.scene.getObjectByName('布布的手电筒');
  const p1 = bear.root.position,
    p2 = pet.root.position;
  const motion = { first: s, second: q };
  let area,
    ground,
    host,
    blocks,
    camera,
    first,
    second,
    group,
    route,
    paired,
    onRope,
    poseUntil = 0,
    time = 0;
  function home() {
    game.scene.add(gate.root, lamp, bear.root, pet.root);
    gate.root.position.set(friend.x, floor(friend.x, friend.z) + 0.036, friend.z);
    island(0);
  }
  function island(t) {
    gate.root.visible = s.rescued && s.onIsland;
    if (gate.root.visible) gate.frame(t);
  }
  home();
  function leave() {
    if (!area) return;
    s.realm = q.realm = null;
    home();
    area.dispose();
    group.traverse((m) => {
      m.geometry?.dispose();
      if (m.material?.isMeshBasicMaterial) m.material.dispose();
    });
    area = group = first = second = blocks = camera = host = route = null;
  }
  function enter(id) {
    const town = id === 'town';
    if (id !== s.realm || !area) {
      leave();
      s.realm = q.realm = id;
      area = town ? createTown() : createMountain();
      ground = town ? townGround : mountainGround;
      group = new Group();
      host = populate(group, town);
      area.scene.add(group, gate.root, lamp, bear.root, pet.root);
      gate.root.visible = true;
      gate.root.position.set(0, 0.036, 10);
      blocks = realmSolids([...area.blocks, ...host.blocks], ground);
    }
    s.onIsland = true;
    s.target = null;
    s.tracking = false;
    for (const actor of [bear, pet]) {
      actor.root.visible = true;
      actor.root.rotation.y = Math.PI;
      actor.root.position.set(actor === bear ? -0.86 : 0.86, 0, 7);
      actor.emote(0, 0);
    }
    first = createHiker(s, bear.root, ground, blocks, !town, () => voice.jump());
    second = createHiker(q, pet.root, ground, blocks, !town, () => voice.jump('yier'));
    first.sync();
    second.sync();
    route = createRoute(ground, blocks);
    paired = !!s.p2;
    onRope = false;
    poseUntil = 0;
    camera = createCameraController({ ...game, blocks, terrain: ground, support: ground }, s, quest);
    camera.place(id, 0);
  }
  function stop() {
    camera?.stop();
    first?.brake();
    second?.brake();
  }
  function pose(id, other = false) {
    const a = other ? q : s;
    if (a.airborne || a.climbing) return false;
    const actor = other ? pet : bear;
    actor.root.rotation.y = s.yaw;
    actor.emote(id, 3);
    if (other && !s.p2) poseUntil = time + 3;
    (other ? second : first).brake();
    return true;
  }
  function follow(dt, dialogueOpen) {
    if (s.speed > 0.08 || s.airborne || s.climbing) poseUntil = 0;
    if (dialogueOpen || time < poseUntil) {
      second.brake();
      if (q.airborne) second.walk(dt, 0, 0, false);
      return;
    }
    const x = p1.x - p2.x,
      z = p1.z - p2.z;
    const trail =
      s.realm === 'mountain' &&
      (q.climbing ||
        s.climbing ||
        (Math.abs(p1.x) < 3 && pitches.some(([base, lip]) => p1.z < base + 1.8 && p1.z > lip - 0.7)));
    if (Math.hypot(x, z) > 8.5) {
      // A long detour or a previous second player left the bear out of sight.
      p2.set(p1.x + (p1.x > 0 ? -1.58 : 1.58), p1.y, p1.z);
      second = createHiker(q, pet.root, ground, blocks, s.realm === 'mountain', () => voice.jump('yier'));
      second.sync();
      route.join(p2);
      return;
    }
    // Stay on the marked path while either friend is holding a rope. Resume
    // exploring on level ground without replaying the whole ascent.
    if (trail) {
      onRope = true;
      const dx = x + (p1.x > 1.36 ? -1.5 : 1.5);
      const dz = z + (s.climbing ? 0.27 : 0);
      const gap = Math.hypot(dx, dz);
      const speed = Math.min(1, Math.max(0, gap - 0.04)) / Math.max(0.01, gap);
      second.walk(dt, dx * speed, dz * speed, false, true);
      return;
    }
    if (onRope) route.join(p2);
    onRope = false;
    const goal = route.steer(p1, p2, dt, s.airborne || q.airborne);
    const dx = goal.x - p2.x,
      dz = goal.z - p2.z;
    const speed = goal.speed / (8.4 * Math.max(0.01, Math.hypot(dx, dz)));
    if (!goal.speed && !q.airborne) second.brake();
    second.walk(dt, dx * speed, dz * speed, false, true);
    if (!goal.speed && q.speed < 0.18)
      pet.root.rotation.y += wrap(goal.yaw - pet.root.rotation.y) * (1 - Math.exp(-2.5 * dt));
  }
  function step(dt, keyboard, axis, pad1, pad2, dialogueOpen) {
    const key = (k) => Number(keyboard.has(k));
    const x = axis.x + pad1.x + key('KeyD') + key('ArrowRight') - key('KeyA') - key('ArrowLeft');
    const z = axis.y + pad1.y + key('KeyS') + key('ArrowDown') - key('KeyW') - key('ArrowUp');
    camera.steer(dt, key('KeyQ') - key('KeyE'), !!(x || z));
    const c = Math.cos(s.yaw),
      sn = Math.sin(s.yaw);
    const sprint = pad1.sprint || key('ShiftLeft') || key('ShiftRight') || Math.hypot(axis.x, axis.y) > 0.88;
    walkPair(
      p1,
      p2,
      blocks,
      dt,
      () => {
        first.walk(dt, x * c + z * sn, z * c - x * sn, sprint);
        if (s.p2) second.walk(dt, pad2.x * c + pad2.y * sn, pad2.y * c - pad2.x * sn, pad2.sprint);
        else follow(dt, dialogueOpen);
      },
      motion,
    );
    first.sync();
    second.sync();
    for (const a of s.p2 ? [s, q] : [s]) {
      const hit = nearbyRealm(s, a);
      if (hit && hit === s.target) s.target = null;
      if (s.realm === 'mountain' && !s.summited && a.z <= -40 && !a.airborne) {
        s.summited = true;
        save();
        voice.sfx('win');
        notify('登上白松峰！走到峰顶旗帜旁开始滑雪', 'pin', 3700);
      }
    }
  }
  function frame(dt, night, keyboard, axis, pad1, pad2, speaker, dialogueOpen) {
    if (paired !== !!s.p2) {
      paired = !!s.p2;
      poseUntil = 0;
      onRope = false;
      route.join(p2);
    }
    time += dt;
    const n = Math.ceil(dt * 100);
    for (let i = 0; i < n; i++) step(dt / n, keyboard, axis, pad1, pad2, dialogueOpen);
    bear.update(time, dt, s.speed, s.airborne, first.vy, false, false, s.climbing, night);
    pet.updatePlayer(time, dt, q.speed, q.airborne, second.vy, false, false, q.climbing);
    camera.follow(dt, s.airborne);
    const talking = speaker && realmPins(s.realm).find((p) => p.id === speaker.id);
    const visitor = speaker?.second && s.p2 ? q : s;
    if (talking) {
      const { x, z } = talking;
      const angle = Math.atan2(visitor.x - x, visitor.z - z);
      game.camera.position.set(x + 4.4 * Math.sin(angle + 0.69), 1.91, z + 4.4 * Math.cos(angle + 0.69));
      game.camera.lookAt(x, 0.46, z);
    }
    flashlight(night, time, dt, ground);
    gate.frame(time);
    host.frame(time, s, visitor, talking ? voice.speaking() : 0);
    area.frame(time, night, p1, s.quality);
    game.renderer.render(area.scene, game.camera);
  }
  return {
    get scenery() {
      return area?.blocks;
    },
    enter,
    leave,
    island,
    stop,
    pose,
    frame,
    jump: (other) => (other ? second : first).jump(),
    get camera() {
      return camera;
    },
  };
}
