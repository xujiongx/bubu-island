import { growth } from '../../world/reactions.js';
import * as T from 'three';
import { playerRadius, resolveSolids } from '../../game/collision.js';
import { gravity } from '../../game/playerBody.js';
import { outlying } from '../../world/frontier.js';
import { floor } from '../../world/land.js';
import { looseApple } from '../../world/canopy.js';
import { doorAt } from '../houses/doors.js';
import { createMushrooms } from './mushrooms.js';
import { plot, nearby, showCrop, createMarkers } from './plants.js';

export function createHarvest({ state, game, award, notify, voice, save }) {
  const mushrooms = createMushrooms({ state, game });
  const flowers = createMarkers();
  const { appleStock, cooldowns } = state.bag;
  const plots = new WeakMap(),
    previous = new Map(),
    fallen = new Map(),
    shakes = [];
  const effects = new T.Group(),
    sparks = [];
  const apple = looseApple(),
    skin = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x3b0b01 });
  const star = new T.OctahedronGeometry(1),
    shine = new T.MeshBasicMaterial({ color: 0xffe790 });
  const marks = [new T.Mesh(star, shine), new T.Mesh(star, shine)];
  let revision,
    current,
    scene,
    dropId = 0,
    clock = 0;
  const growing = (id) =>
    growth(
      state.realm
        ? { season: game.weather?.season, biome: state.realm === 'mountain' ? 'alpine' : 'meadow' }
        : game.weather ?? {},
      id,
    );
  function sync() {
    const place = state.realm ? game.bear.root.parent : game.scene;
    const wild = game.wilderness && !state.realm && outlying(state.x, state.z);
    const version = wild ? game.wilderness.revision : null;
    if (scene === place && revision === version) return;
    revision = version;
    scene = place;
    moveBranches(1);
    effects.clear();
    fallen.clear();
    sparks.length = 0;
    previous.clear();
    scene.add(effects);
    effects.add(...marks, flowers.mesh);
    for (const m of marks) m.visible = false;
    if (!plots.has(scene)) plots.set(scene, plot(scene, state.realm || 'home'));
    current = wild ? plot(game.wilderness.root, 'wild') : plots.get(scene);
    for (const tree of current.trees) showCrop(tree, appleStock[tree.key] ?? 3);
    const now = Date.now();
    for (const [key, until] of Object.entries(cooldowns)) {
      if (until <= now) continue;
      const plant = current.byKey.get(key);
      if (plant) rest(plant);
    }
  }
  function rest(plant) {
    current.resting.add(plant);
    showCrop(plant, 0);
  }
  function awake(now) {
    for (const plant of current.resting)
      if (!(cooldowns[plant.key] > now)) {
        showCrop(plant, 3);
        current.resting.delete(plant);
        delete cooldowns[plant.key];
      }
  }
  function burst({ x, y, z }, height) {
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(star, shine);
      m.scale.setScalar(0.052);
      m.position.set(x, y + height, z);
      effects.add(m);
      sparks.push({ m, a: i * 2.4, t: 0 });
    }
  }
  const ground = (x, z) => (state.realm === 'town' ? 0 : floor(x, z));
  const sway = new T.Matrix4();
  function moveBranches(dt) {
    for (let j = shakes.length - 1; j >= 0; j--) {
      const shake = shakes[j],
        { tree, axis, matrix } = shake;
      const { m, i, x, y, z } = tree;
      const t = (shake.age += dt);
      if (t >= 0.64) {
        m.setMatrixAt(i, matrix);
        shakes.splice(j, 1);
      } else {
        const angle = 0.056 * Math.exp(-5 * t) * Math.sin(31 * t);
        sway.makeRotationAxis(axis, angle).multiply(matrix).setPosition(x, y, z);
        m.setMatrixAt(i, sway);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  }
  function shake(tree, actor) {
    const { x, y, z, m, i, radius, key } = tree;
    const matrix = new T.Matrix4();
    m.getMatrixAt(i, matrix);
    const count = appleStock[key] ?? 3;
    const anchors = m.geometry.userData.fruit
      .filter((_, j) => j % 3 < count)
      .map((point) => new T.Vector3(...point).applyMatrix4(matrix));
    const heading = Math.atan2(actor.x - x, actor.z - z);
    const axis = new T.Vector3(-Math.cos(heading), 0, Math.sin(heading));
    shakes.push({ tree, axis, matrix, age: 0 });
    for (const side of count === 3 ? [0, -1, 1] : count === 2 ? [-1, 1] : [0]) {
      const angle = heading + side * 0.51;
      const distance = radius + playerRadius + (side ? 0.62 : 0.92);
      const goal = new T.Vector3(x + distance * Math.sin(angle), y, z + distance * Math.cos(angle));
      // Keep the spread near the approach side so both players can reach it.
      if (!state.realm) {
        goal.y = ground(goal.x, goal.z);
        resolveSolids(goal, game.blocks, 0.2);
      }
      const gap = (p) => (p.x - goal.x) ** 2 + (p.z - goal.z) ** 2;
      anchors.sort((a, b) => gap(a) - gap(b));
      const start = anchors.shift(),
        mesh = new T.Mesh(apple, skin);
      mesh.name = '落地苹果';
      mesh.position.copy(start);
      mesh.castShadow = mesh.receiveShadow = true;
      const glint = new T.Mesh(star, shine);
      glint.visible = false;
      effects.add(mesh, glint);
      const time = Math.sqrt((2 * Math.max(0.4, start.y - ground(goal.x, goal.z) - 0.15)) / gravity);
      const uid = ++dropId;
      fallen.set(uid, {
        uid,
        mesh,
        glint,
        vx: (goal.x - start.x) / time,
        vz: (goal.z - start.z) / time,
        vy: 0,
        age: 0,
        bounces: 0,
      });
    }
    burst(tree, 2.6);
    delete appleStock[key];
    cooldowns[key] = Date.now() + growing('apple').ms;
    rest(tree);
    save();
    voice.sfx('wood', 0.44);
    notify('苹果掉下来啦，走近捡起吧！', 'sprig', 2100);
  }
  function remove(drop) {
    effects.remove(drop.mesh, drop.glint);
    fallen.delete(drop.uid);
  }
  function fall(drop, dt) {
    drop.age += dt;
    if (drop.age >= 45) return remove(drop);
    const p = drop.mesh.position;
    while (dt > 0 && drop.bounces < 3) {
      const h = Math.min(1 / 60, dt);
      dt -= h;
      p.x += drop.vx * h;
      p.z += drop.vz * h;
      p.y += h * (drop.vy - (h * gravity) / 2);
      drop.vy -= h * gravity;
      drop.mesh.rotation.z += h * 2.9;
      const land = ground(p.x, p.z) + 0.153;
      if (p.y <= land && drop.vy < 0) {
        // The slowing roll can still reach the foot of a rock on a slope.
        if (!state.realm) {
          p.y = land - 0.153;
          resolveSolids(p, game.blocks, 0.16);
        }
        p.y = ground(p.x, p.z) + 0.153;
        if (!drop.bounces) voice.sfx('ball', 0.18);
        drop.bounces++;
        drop.vy *= -0.3;
        drop.vx *= 0.25;
        drop.vz *= 0.25;
      }
    }
    if (drop.bounces) {
      drop.glint.visible = true;
      drop.glint.position.copy(p);
      drop.glint.position.y += 0.45 + 0.068 * Math.sin(clock * 4 + p.x);
      drop.glint.scale.set(0.056, 0.11, 0.056);
    }
  }
  function free(actor) {
    return (
      actor &&
      !state.driving &&
      !state.room &&
      !state.sailing &&
      !actor.swim &&
      !actor.airborne &&
      !actor.climbing &&
      (state.realm || state.onIsland || !doorAt(actor))
    );
  }
  function target(actor) {
    if (!free(actor)) return null;
    sync();
    const now = Date.now();
    awake(now);
    let hit = null;
    for (const drop of fallen.values()) {
      const { x, y, z } = drop.mesh.position,
        distance = Math.hypot(x - actor.x, z - actor.z);
      if (
        drop.bounces &&
        distance <= 1.63 &&
        Math.abs(y - actor.y) < 1.5 &&
        (!hit || distance < hit.distance)
      )
        hit = { label: '捡起苹果', id: 'apple', distance, drop: true, key: drop.uid, x, y, z };
    }
    if (hit) return hit;
    const plant = nearby(current, actor, appleStock);
    hit = plant?.remaining ? plant : mushrooms.target(actor) ?? plant;
    if (hit) {
      hit.growth = growing(hit.id);
      const { label, count } = hit.growth;
      if (label) hit.label += ' · ' + label + (count > 1 ? ' +1' : '');
    }
    return hit;
  }
  function act(actor, choice) {
    // Re-check distance, shared cooldowns and scene identity at the input edge.
    if (!choice) return false;
    const hit = target(actor);
    if (!hit || hit.key !== choice.key || hit.remaining !== choice.remaining) return false;
    if (hit.drop) {
      if (!award('apple', 1, { fallen: true })) return false;
      remove(fallen.get(hit.key));
    } else if (hit.mushroom) {
      if (!mushrooms.take(hit, hit.growth.ms)) return false;
      if (!award(hit.id, hit.growth.count, hit.growth)) {
        mushrooms.restore(hit);
        return false;
      }
    } else {
      const { key, id, remaining } = hit;
      const plant = current.byKey.get(key);
      // award() saves the bag. Change the stock first and roll it back if the
      // item cannot fit. A second player cannot spend the same fruit twice.
      if (remaining > 1) appleStock[key] = remaining - 1;
      else {
        delete appleStock[key];
        cooldowns[key] = Date.now() + hit.growth.ms;
      }
      if (!award(id, hit.growth.count, hit.growth)) {
        delete cooldowns[key];
        if (remaining && remaining < 3) appleStock[key] = remaining;
        else delete appleStock[key];
        return false;
      }
      if (remaining > 1) showCrop(plant, remaining - 1);
      else rest(plant);
      flowers.refresh(current, clock, state);
    }
    burst(hit, hit.drop ? 0.1 : 0.6);
    voice.sfx('grass', 0.27);
    return true;
  }
  function follow(actor, index, dt, now) {
    const mark = marks[index];
    mark.visible = false;
    const last = previous.get(index);
    if (!free(actor)) {
      previous.delete(index);
      return;
    }
    if (last && last.actor === actor && dt > 0) {
      const step = Math.hypot(actor.x - last.x, actor.z - last.z);
      // Physics may already have removed all velocity at contact. Use the
      // inward step instead, excluding teleports and glancing along bark.
      if (step > 0 && step <= dt * 9 + 0.01)
        for (const tree of current.trees) {
          if (cooldowns[tree.key] > now || Math.abs(actor.y - tree.y) > 1.3) continue;
          const r = playerRadius + tree.radius;
          const before = Math.hypot(last.x - tree.x, last.z - tree.z);
          const after = Math.hypot(actor.x - tree.x, actor.z - tree.z);
          if (before > r + 0.01 && after <= r + 0.01 && Math.max(last.speed, (before - after) / dt) > 1.7) {
            shake(tree, actor);
            break;
          }
        }
    }
    previous.set(index, { actor, x: actor.x, z: actor.z, speed: actor.speed ?? 0 });
    const hit = target(actor);
    if (!hit?.remaining) return;
    mark.visible = true;
    const { radius } = current.byKey.get(hit.key);
    mark.position.set(hit.x, hit.y + 1.48 + 0.065 * Math.sin(clock * 4), hit.z);
    if (hit.distance) {
      const offset = (radius + 0.1) / hit.distance;
      mark.position.x += (actor.x - hit.x) * offset;
      mark.position.z += (actor.z - hit.z) * offset;
    }
    mark.scale.set(0.062, 0.117, 0.062);
    mark.rotation.y = clock * 2.5;
  }
  function frame(dt) {
    sync();
    const now = Date.now();
    awake(now);
    clock += dt;
    mushrooms.frame(dt);
    moveBranches(dt);
    for (const drop of fallen.values()) fall(drop, dt);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i],
        { m, a } = spark;
      spark.t += dt;
      if (spark.t >= 0.52) {
        effects.remove(m);
        sparks.splice(i, 1);
        continue;
      }
      m.position.x += Math.cos(a) * dt;
      m.position.z += Math.sin(a) * dt;
      m.position.y += dt * (2.2 - 5 * spark.t);
      m.scale.setScalar(0.11 * (0.52 - spark.t));
    }
    follow(state, 0, dt, now);
    follow(state.other, 1, dt, now);
    flowers.refresh(current, clock, state);
  }
  return { frame, target, act };
}
