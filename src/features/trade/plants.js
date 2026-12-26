import * as T from 'three';
import { goods, harvestable } from './goods.js';
import { cropArt } from './cropArt.js';
import { sparkle } from './mushrooms.js';
import { setAppleStock } from '../../world/canopy.js';
import { buildings } from '../../world/land.js';
import { mine } from '../../world/locations.js';
import { playerRadius } from '../../game/collision.js';
import { interaction } from '../../game/progress.js';

const grid = (n) => Math.floor(n / 4);
const treeCoord = (n) => Math.round(n * 10);
const cell = (u, v) => u * 4096 + v;
const lift = { wildflower: 0.55, hibiscus: 0.81, sunflower: 1.92, cattail: 1.61, rose: 0.9, daisy: 0.83 };

// Drifts can cross walls and the mine's rock apron. Check candidates once,
// before choosing the tallest stem, so a shorter one in the patch can win.
const mainland = { got: new Set() };
function clearWildflower(x, z) {
  if (Math.hypot(x - mine.mouth.x, z - mine.mouth.z) < 5.5) return false;
  for (const [, cx, cz, , radius] of buildings)
    if (Math.hypot(x - cx, z - cz) < radius + playerRadius) return false;
  return !interaction(mainland, { x, z });
}

// Pick one prominent stem of each kind per patch, even across draw batches.
// Keys and transforms are independent of the camera, draw order and LOD.
export function plot(scene, realm) {
  const cells = new Map(),
    trees = [],
    byKey = new Map(),
    resting = new Set();
  scene.traverse((m) => {
    if (!m.isInstancedMesh || (m.userData.wild && realm !== 'wild')) return;
    const bed = m.name === '月季花圃';
    const kind = m.geometry.userData.guide;
    if (!bed && (!harvestable.includes(kind) || kind === 'mushroom')) return;
    const a = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) {
      const id = bed ? (i % 2 ? 'rose' : 'daisy') : kind;
      const k = i * 16,
        x = a[k + 12],
        y = a[k + 13],
        z = a[k + 14],
        size = a[k + 5];
      const tree = id === 'apple';
      const coord = tree ? treeCoord : grid;
      const key = ['p', realm, id, coord(x), coord(z)].join(':');
      if (byKey.has(key) && byKey.get(key).size >= size) continue;
      if (id === 'wildflower' && realm === 'home' && !clearWildflower(x, z)) continue;
      const radius = tree ? (realm === 'town' ? 0.41 : 0.45) * size : 0;
      byKey.set(key, { id, key, x, y, z, radius, size, m, i });
    }
  });
  for (const plant of byKey.values()) {
    if (plant.radius) trees.push(plant);
    const n = cell(grid(plant.x), grid(plant.z));
    if (!cells.has(n)) cells.set(n, []);
    cells.get(n).push(plant);
  }
  return { cells, trees, byKey, resting };
}

export function showCrop({ id, m, i, y }, remaining) {
  if (id === 'apple') return setAppleStock(m, i, remaining);
  // Put just this stem below the terrain, outside the camera and shadow volume.
  // Keep its axes intact: the wind shader divides by their squared lengths.
  m.instanceMatrix.array[i * 16 + 13] = remaining ? y : -1000;
  m.instanceMatrix.needsUpdate = true;
}

function visit(cells, actor, radius, fn) {
  for (let a = grid(actor.x - radius); a <= grid(actor.x + radius); a++)
    for (let b = grid(actor.z - radius); b <= grid(actor.z + radius); b++) {
      const plants = cells.get(cell(a, b));
      if (plants) for (const plant of plants) fn(plant);
    }
}

export function nearby({ cells, resting }, actor, stock) {
  let best = null,
    score = Infinity;
  visit(cells, actor, 2.5, (plant) => {
    const { x, y, z, key, id, radius } = plant;
    if (resting.has(plant) || Math.abs(y - actor.y) > 1.52) return;
    const distance = Math.hypot(x - actor.x, z - actor.z);
    const gap = distance - radius;
    const rank = gap - (radius ? 1.6 : 0);
    if (gap > 1.55 || rank >= score) return;
    score = rank;
    best = { key, x, y, z, distance, id, label: '采集' + goods[id].name };
    if (radius) {
      best.remaining = stock[key] ?? 3;
      best.label = '摘苹果 · 剩' + best.remaining + '个';
    }
  });
  return best;
}

// Share a single draw call between both players. Show harvestable stems before
// the player is within reach, and remove only the glint belonging to the picked stem.
export function createMarkers() {
  const template = sparkle();
  const mesh = new T.InstancedMesh(template.geometry, template.material, 128);
  mesh.name = '可采花穗';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const detail = cropArt(mesh);
  const pose = new T.Object3D(),
    seen = new Set();
  function refresh({ cells, resting }, time, state) {
    detail.begin();
    seen.clear();
    mesh.count = 0;
    for (const actor of [state, state.other]) {
      if (!actor || state.room || state.sailing) continue;
      visit(cells, actor, 12, (plant) => {
        if (seen.has(plant)) return;
        const { x, y, z, size, id } = plant;
        const d = Math.hypot(x - actor.x, z - actor.z);
        if (d >= 12) return;
        if (actor === state && state.other && Math.hypot(x - state.other.x, z - state.other.z) < d) return;
        seen.add(plant);
        const picked = resting.has(plant);
        detail.add(plant, picked, Math.min(1, (12 - d) * 0.5), time);
        if (plant.radius || picked || d >= 8 || mesh.count >= mesh.instanceMatrix.count) return;
        const phase = time * 3 + x + z;
        pose.position.set(x, y + lift[id] * size + 0.26 + Math.sin(phase) * 0.056, z);
        pose.scale.setScalar((d < 1.55 ? 0.83 : 0.55) * Math.min(1, 8 - d) * (1 + 0.13 * Math.cos(phase)));
        pose.rotation.y = time * 1.72;
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count++, pose.matrix);
      });
    }
    detail.end();
    if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, refresh };
}
