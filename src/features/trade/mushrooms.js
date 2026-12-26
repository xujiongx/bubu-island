import * as T from 'three';
import { Sculpture } from '../../render/art.js';
import { seed, TAU } from '../../shared/math.js';
import { ground } from '../../world/land.js';

// Each row is a save slot. Keep its index stable when adding new clearings.
// The four pockets in a clearing share one crop and one recovery timer.
// prettier-ignore
const clearings = [
  // Both sides of the meadow, the bridge approach and the apple grove.
  [[-8,34],[-3,29.5],[-5.3,33.8],[-6.2,31.6]],
  [[5.3,32.7],[2.2,29],[7.4,28.5],[10.6,30.2]],
  [[-2.7,16.4],[-2,22.6],[-2.1,20.2],[-4.9,22.7]],
  [[-12,38.2],[-14.4,38.4],[-16.8,39],[-13.5,34.1]],
  [[-16.5,19.3],[-21.6,18.2],[-11.2,21],[-13.6,20.9]],
  // Village lanes, outside the doors and fences.
  [[2.1,-0.4],[0.8,-2.6],[-1.2,-8],[-1,-5]],
  [[-15.1,-1.5],[-7.6,-9.6],[-8,-5.5],[-10.1,-9.2]],
  [[16.1,-11.6],[18.6,-11.6],[15.5,-9.3],[21,-10.9]],
  // Small glades between the giant decorative caps.
  [[-42.1,-30.2],[-40.7,-33.5],[-39.5,-31.3],[-35.3,-34.6]],
  [[-52.8,-40.3],[-50,-38.7],[-48,-37.4],[-50.4,-41.2]],
  [[-35.7,-45.8],[-34.3,-40.9],[-38.3,-44.2],[-44.6,-38.9]],
  [[-57.1,-41.6],[-55.8,-43.7],[-50.5,-44.9],[-54.4,-45.6]],
  // Pines around camp, cherry trees and the southern meadow.
  [[-43.7,27.2],[-38.1,34.5],[-40.1,30.6],[-35.5,35.3]],
  [[-50,33.4],[-53.9,30.1],[-47,35.2],[-55.5,32.2]],
  [[37.8,-47.8],[35.9,-39.2],[35.9,-49.7],[35.4,-47.4]],
  [[1.9,43.4],[2.1,47.9],[2.8,45.6],[10.1,50.8]],
];

export const mushroomSlots = clearings.map((sites) => sites.length);

// A tapered stem, pleated golden gills and raised cream flecks. These are
// ordinary meshes, separate from the landscape's instanced guide specimens.
function fruitBody() {
  const s = new Sculpture();
  s.part('orb', 0xeabb81, 0, 0.056, 0, 0.16, 0.16, 0.15);
  s.beam('beam', 0xffe2a7, [0, 0.05, 0], [0.033, 0.49, 0], 0.128);
  s.part('hoop', 0xffefbf, 0.014, 0.262, 0, 0.119, 0.21, 0.119, 0.07);
  const cap = 0.37;
  s.part('orb', 0xffba67, 0.033, 0.43, 0, cap, 0.08, cap);
  for (let i = 0; i < 20; i++) {
    const a = (TAU * i) / 20;
    s.part(
      'peb',
      0xffdf96,
      0.033 + 0.207 * Math.sin(a),
      0.39,
      0.207 * Math.cos(a),
      0.023,
      0.023,
      0.155,
      -0.16,
      a,
    );
  }
  // Crown profile from the curved lip to the apex. Use the same profile to
  // tilt each freckle to the surface normal instead of floating it above it.
  const tint = new T.Color(),
    offset = s.pos.length / 3,
    steps = 24;
  const tones = [0xb72b17, 0xe53b1c, 0xf44920, 0xf95825, 0xff7430, 0xff8c45, 0xff924d];
  for (let row = 0; row < tones.length; row++) {
    const b = (row * Math.PI) / 12,
      r = cap * Math.cos(b);
    for (let j = 0; j < steps; j++) {
      const a = (j * TAU) / steps,
        k = offset + row * steps + j,
        l = offset + row * steps + ((j + 1) % steps);
      s.pos.push(0.033 + r * Math.sin(a), 0.425 + 0.32 * Math.sin(b), r * Math.cos(a));
      tint.set(tones[row]).multiplyScalar(1 + 0.06 * Math.sin(a * 5 + b));
      s.col.push(tint.r, tint.g, tint.b);
      if (row) s.idx.push(k - steps, l - steps, k, k, l - steps, l);
    }
  }
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      r = cap * Math.sqrt(i / 17),
      h = Math.sqrt(1 - (r / cap) ** 2);
    const size = 0.044 + 0.013 * Math.cos(1.91 * i),
      tilt = Math.atan2(0.32 * r, cap * cap * h);
    s.part(
      'peb',
      0xfff3c8,
      0.033 + r * Math.sin(a),
      0.426 + 0.32 * h,
      r * Math.cos(a),
      size,
      0.022,
      size * 1.16,
      tilt,
      a,
    );
  }
  const geometry = s.geo().deleteAttribute('normal');
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2b1004 }));
}

export function sparkle() {
  const star = new Sculpture();
  // Four tapered rays on the equator keep a thin glint from every yaw.
  function point(x, y, z, scale) {
    const base = star.pos.length / 3;
    const vertex = (dx, dy, dz, color) => {
      star.pos.push(x + scale * dx, y + scale * dy, z + scale * dz);
      star.col.push(...color);
    };
    vertex(0, 0.19, 0, [1, 1, 0.8]);
    vertex(0, -0.19, 0, [1, 0.48, 0.035]);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        r = i % 2 ? 0.046 : 0.133;
      vertex(r * Math.cos(a), 0, r * Math.sin(a), [1, 0.89, 0.27]);
      const p = base + 2 + i,
        q = base + 2 + ((i + 1) % 8);
      star.idx.push(base, q, p, base + 1, p, q);
    }
  }
  point(0, 0, 0, 1);
  point(0.154, 0.12, 0.035, 0.36);
  return star.mesh(false, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}

function cutStems() {
  const o = new Sculpture();
  o.part('orb', 0xb8946d, 0, 0.031, 0, 0.163, 0.111, 0.157);
  o.part('beam', 0xe5c08c, 0.012, 0.086, 0, 0.118, 0.21, 0.119, 0.02);
  o.part('disc', 0xffeac3, 0.012, 0.191, 0, 0.082, 0.015, 0.082);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    o.part(
      'peb',
      i % 2 ? 0x976632 : 0x799147,
      0.165 * Math.sin(a),
      0.041,
      0.165 * Math.cos(a),
      0.054,
      0.035,
      0.11,
      -0.29,
      a,
    );
  }
  const stems = new T.InstancedMesh(
    o.geo(),
    new T.MeshLambertMaterial({ vertexColors: true }),
    clearings.length,
  );
  stems.receiveShadow = true;
  stems.name = '采后菌柄';
  return stems;
}

export function createMushrooms({ state, game }) {
  const { bag } = state;
  const turns = (bag.mushroomTurns ??= []);
  const rand = seed(bag.seed),
    body = fruitBody(),
    mark = sparkle();
  const lots = new Map();
  const stems = cutStems(),
    pose = new T.Object3D();
  game.scene.add(stems);
  // Turns already point to the next pocket while a crop rests. Recover the
  // previous location from the same permutation, including after a reload.
  function updateStems() {
    stems.count = 0;
    for (const { mesh, order, index } of lots.values()) {
      if (mesh.visible) continue;
      const prev = ((turns[index] ?? 0) + order.length - 1) % order.length;
      const [x, z] = order[prev];
      pose.position.set(x, ground(x, z), z);
      pose.scale.copy(mesh.scale);
      pose.rotation.copy(mesh.rotation);
      pose.updateMatrix();
      stems.setMatrixAt(stems.count++, pose.matrix);
    }
    stems.visible = stems.count > 0;
    if (stems.visible) {
      stems.instanceMatrix.needsUpdate = true;
      stems.computeBoundingSphere();
    }
  }
  let time = 0;
  const initial = Date.now();
  for (const [index, sites] of clearings.entries()) {
    // Shuffle only at creation. A saved turn advances through that same
    // permutation, even if the cooldown expires while the game is closed.
    const order = sites.slice();
    for (let j = order.length - 1; j > 0; j--) {
      const other = Math.floor(rand() * (j + 1));
      [order[other], order[j]] = [order[j], order[other]];
    }
    const key = 'p:forage:mushroom:' + index;
    const mesh = body.clone(),
      glint = mark.clone();
    mesh.name = '可采蘑菇';
    mesh.userData.forageKey = key;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.rotation.y = rand() * TAU;
    mesh.scale.setScalar(0.94 + 0.21 * rand());
    mesh.add(glint);
    game.scene.add(mesh);
    const lot = { mesh, glint, key, index, order };
    lots.set(key, lot);
    move(lot);
    mesh.visible = !(bag.cooldowns[key] > initial);
    if (mesh.visible) delete bag.cooldowns[key];
  }
  function move({ mesh, index, order }) {
    const [x, z] = order[turns[index] ?? 0];
    mesh.position.set(x, ground(x, z), z);
  }
  function wake(lot, now) {
    if (lot.mesh.visible || bag.cooldowns[lot.key] > now) return;
    delete bag.cooldowns[lot.key];
    lot.last = null;
    move(lot);
    lot.mesh.visible = true;
    updateStems();
  }
  function frame(dt) {
    time += dt;
    const now = Date.now();
    for (const lot of lots.values()) {
      wake(lot, now);
      if (!lot.mesh.visible) continue;
      lot.glint.position.y = 1.09 + 0.074 * Math.sin(3.2 * time + lot.index);
      lot.glint.rotation.y = time * 1.9;
      lot.glint.scale.setScalar(0.93 + 0.11 * Math.sin(4.8 * time + lot.index));
    }
  }
  function target(actor) {
    if (
      !actor ||
      state.realm ||
      state.room ||
      state.sailing ||
      state.onIsland ||
      actor.swim ||
      actor.climbing ||
      actor.airborne
    )
      return null;
    let hit = null;
    const now = Date.now();
    for (const lot of lots.values()) {
      wake(lot, now);
      const { x, y, z } = lot.mesh.position;
      if (!lot.mesh.visible || Math.abs(x - actor.x) > 1.62 || Math.abs(y - actor.y) > 1.3) continue;
      const distance = Math.hypot(x - actor.x, z - actor.z);
      if (distance <= 1.62 && (!hit || distance < hit.distance))
        hit = { id: 'mushroom', key: lot.key, x, y, z, distance, label: '采蘑菇', mushroom: true };
    }
    return hit;
  }
  function take(hit, ms = 90000) {
    const lot = lots.get(hit?.key);
    if (!lot?.mesh.visible || !lot.mesh.position.equals(hit)) return false;
    lot.mesh.visible = false;
    lot.last = hit;
    turns[lot.index] = ((turns[lot.index] ?? 0) + 1) % lot.order.length;
    bag.cooldowns[lot.key] = Date.now() + ms;
    updateStems();
    return true;
  }
  function restore(hit) {
    const lot = lots.get(hit?.key);
    if (!lot || lot.last !== hit) return false;
    turns[lot.index] = (turns[lot.index] + lot.order.length - 1) % lot.order.length;
    lot.last = null;
    lot.mesh.visible = true;
    delete bag.cooldowns[lot.key];
    updateStems();
    return true;
  }
  frame(0);
  updateStems();
  return { frame, target, take, restore };
}
