import * as T from 'three';
import { seed, TAU, sin, cos } from '../shared/math.js';
import { camps, sample, outerGround } from './frontier.js';
import { tree, shrub } from './canopy.js';
import { plantWind } from './wind.js';
import { flower, grass, stone, cattails } from './flora.js';
import { boardwalks, cactus, hoodoo, lotus, palm, silhouette } from './wildernessArt.js';
import { timber } from './surfaces.js';
import { mainView } from '../render/sight.js';

// The same scatter is used for both drawing and collision. Cells are independent
// of eye position so a tree can't move when approached from the opposite side.
const density = {
  meadow: 0.1,
  forest: 0.93,
  hills: 0.16,
  alpine: 0.39,
  desert: 0.1,
  swamp: 0.33,
  ocean: 0.19,
};
const palette = {
  desert: 0xd48746,
  forest: 0x797553,
  hills: 0x817353,
  meadow: 0xa99669,
  swamp: 0x60694d,
  alpine: 0xacbac8,
  ocean: 0x95816b,
};
const clearPath = (x, z) => Math.abs(x) < 4.8 && Math.abs(z) < 275;
function clearing(x, z, r) {
  for (const p of camps)
    if (Math.abs(x - p.x) < r && Math.abs(z - p.z) < r && (x - p.x) ** 2 + (z - p.z) ** 2 < r * r)
      return true;
  return false;
}
function scatter(cx, cz, radius, step, salt, visit) {
  const s = {};
  for (let i = Math.floor((cx - radius) / step); i <= (cx + radius) / step; i++)
    for (let j = Math.floor((cz - radius) / step); j <= (cz + radius) / step; j++) {
      const rand = seed(Math.imul(i, 0x59fa17b1) ^ Math.imul(j, 0x7f4a7c15) ^ salt);
      const x = (i + 0.18 + 0.64 * rand()) * step,
        z = (j + 0.18 + 0.64 * rand()) * step;
      const d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d > radius * radius || x * x + z * z < 118 ** 2) continue;
      sample(x, z, s);
      if (s.zone || s.height < -1.1) continue;
      visit(x, z, d, s, rand, i, j);
    }
}

export function createWilderness(scene, blocks) {
  boardwalks(scene, blocks);
  const root = new T.Group(),
    wind = plantWind(),
    matrix = new T.Matrix4(),
    color = new T.Color(),
    scale = new T.Vector3();
  root.name = '远野植被';
  scene.add(root);
  const matte = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  // Name -> lazy geometry, maximum simultaneous instances, shader, casts shadows.
  const kinds = {
    oak: [() => tree('oak'), 640, wind.broadleaf, true],
    pine: [() => tree('pine'), 640, wind.conifer, true],
    highPine: [() => silhouette(true), 3000, wind.conifer],
    highOak: [() => silhouette(false), 3000, wind.broadleaf],
    cactus: [cactus, 360, null, true],
    palm: [palm, 280, null, true],
    hoodoo: [hoodoo, 600, null, true],
    bush: [() => shrub(false), 400, wind.broadleaf, true],
    rock: [stone, 2100, timber, true],
    grass: [() => grass(seed(348)), 5400, wind.herb],
    reed: [cattails, 370, wind.herb],
    pad: [lotus, 360],
    wild: [() => flower(0xffefc7), 370, wind.flowers],
    sun: [() => flower(0xffc219, 'sunflower'), 180, wind.flowers],
    coral: [() => flower(0xff7695, 'hibiscus'), 280, wind.flowers],
  };
  const sets = new Map(),
    owned = new Set();
  let anchors = new Map(),
    next;
  function put(name, x, y, z, size, yaw, tint = 0xffffff, sy = size) {
    let m = sets.get(name);
    if (!m) {
      const [make, count, style, shadow] = kinds[name];
      m = new T.InstancedMesh(make(), style === timber ? timber : matte, count);
      if (typeof style === 'function') style(m);
      m.name = '远野 · ' + name;
      m.count = 0;
      m.userData.wild = true;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.castShadow = !!shadow;
      m.receiveShadow = !!shadow || name === 'grass';
      if (['grass', 'wild', 'sun', 'coral', 'bush'].includes(name)) m.layers.set(mainView);
      sets.set(name, m);
      root.add(m);
    }
    if (m.count >= m.instanceMatrix.count) return;
    matrix.makeRotationY(yaw).scale(scale.set(size, sy, size)).setPosition(x, y, z);
    m.setMatrixAt(m.count, matrix);
    m.setColorAt(m.count++, color.set(tint));
    return m;
  }
  function solid(block) {
    owned.add(block);
    blocks.push(block);
  }
  function trees(x, z, d, s, rand, i, j) {
    const { biome: b, height: h } = s;
    if (h < 0.24 || clearPath(x, z) || clearing(x, z, 13)) return;
    const probability = rand(),
      yaw = rand() * TAU;
    const far = d > (economy ? 42 : 59) ** 2;
    const detail = !far && d < 43 * 43;
    if (b === 'desert' && probability < 0.038) {
      const size = 1.6 + rand() * 4.1;
      if (clearing(x, z, 15 + size)) return;
      put('hoodoo', x, outerGround(x, z), z, size, yaw, rand() > 0.5 ? 0xfbeedc : 0xffd0a6);
      if (detail) solid([x, z, size * 1.06, outerGround(x, z) + 3.58 * size]);
      return;
    }
    if (probability > density[b]) {
      if (d > 86 ** 2 || probability < 0.86 || h < 0.51) return;
      const r = 0.55 + 1.66 * rand(),
        y = outerGround(x, z);
      if (put('rock', x, y - 0.09 * r, z, r, yaw, palette[b]) && detail)
        solid([x, z, 0.91 * r, y + 0.54 * r]);
      return;
    }
    const y = outerGround(x, z);
    if (b === 'desert' || b === 'ocean') {
      const sand = b === 'desert',
        size = 0.68 + rand() * 0.68;
      if (d > (sand ? 70 : 125) ** 2) return;
      if (put(sand ? 'cactus' : 'palm', x, y, z, size, yaw) && detail)
        solid([x, z, (sand ? 0.39 : 0.29) * size, y + size * (sand ? 2.5 : 5.2)]);
      return;
    }
    const pine = b === 'alpine' || (b === 'forest' && rand() < 0.57);
    const size = (0.86 + 0.74 * rand()) * (b === 'forest' ? 1.42 : 1);
    const name = far ? (pine ? 'highPine' : 'highOak') : pine ? 'pine' : 'oak';
    const m = put(
      name,
      x,
      y - 0.07,
      z,
      size,
      yaw,
      b === 'alpine' ? 0xe0faff : rand() < 0.48 ? 0xfff0d3 : 0xdaf7ec,
    );
    if (!m || !detail) return;
    const key = i * 4096 + j;
    const trunk = { rows: m.geometry.userData.trunk, scale: size, yaw, base: y - 0.07 };
    const block = anchors.get(key) ?? [
      x,
      z,
      0.45 * size,
      y + size * (pine ? 6.8 : 6),
      size * (pine ? 1.2 : 2.32),
      y + size * (pine ? 1.2 : 2.14),
      null,
      trunk,
    ];
    next.set(key, block);
    solid(block);
  }
  function herbs(x, z, d, s, rand) {
    const b = s.biome;
    if (clearing(x, z, 8.8)) return;
    const odds = rand(),
      size = 0.64 + rand() * 0.75,
      yaw = rand() * TAU;
    if (b === 'swamp' && s.height < 0.43) {
      const y = outerGround(x, z);
      if (y < -0.18 && odds < 0.16) put('pad', x, 0.044, z, size, yaw);
      else if (y > -0.24 && odds < 0.27) put('reed', x, y, z, size, yaw);
      return;
    }
    if (s.height < 0.15) return;
    if (odds < 0.12 || (b === 'desert' && odds < 0.19)) {
      const y = outerGround(x, z);
      put('rock', x, y, z, 0.048 + 0.21 * rand(), yaw, palette[b], 0.04 + 0.13 * rand());
      return;
    }
    if (clearPath(x, z)) return;
    if (b === 'desert' || b === 'alpine' || b === 'ocean') {
      if (odds > 0.29) return;
      if (b === 'ocean' && odds < 0.175) put('coral', x, outerGround(x, z), z, size, yaw);
      else put('grass', x, outerGround(x, z), z, size, yaw, b === 'alpine' ? 0xb6c9c9 : 0xffb645);
      return;
    }
    if (odds > 0.66 + s.shade * 0.43) return;
    const y = outerGround(x, z);
    if (odds < 0.157 && d > 16) put('bush', x, y, z, size, yaw);
    else if (odds < 0.227 && d < 27 ** 2)
      put(
        b === 'meadow' && s.shade > 0.51 ? 'sun' : 'wild',
        x,
        y,
        z,
        size,
        yaw,
        rand() < 0.3 ? 0xff92ba : 0xfffcdf,
      );
    else
      for (let i = 0; i < 2; i++) {
        const u = x + 0.38 * i * sin(yaw),
          v = z + 0.38 * i * cos(yaw);
        put('grass', u, outerGround(u, v), v, size, yaw + i, rand() > 0.5 ? 0xdffa9e : 0xffddaa);
      }
  }
  let cx,
    cz,
    economy,
    revision = 0;
  function update(p, t, w, low) {
    wind.update(t, w, p);
    const x = Math.round(p.x / 12) * 12,
      z = Math.round(p.z / 12) * 12;
    if (x === cx && z === cz && low === economy) return;
    cx = x;
    cz = z;
    economy = low;
    if (owned.size)
      for (let k = blocks.length - 1; k >= 0; k--) if (owned.has(blocks[k])) blocks.splice(k, 1);
    owned.clear();
    next = new Map();
    for (const m of sets.values()) m.count = 0;
    scatter(x, z, low ? 109 : 158, 7, 4519, trees);
    scatter(x, z, low ? 22 : 32, 1.19, 1397, herbs);
    anchors = next;
    for (const m of sets.values()) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    revision++;
  }
  return {
    root,
    update,
    get revision() {
      return revision;
    },
  };
}
