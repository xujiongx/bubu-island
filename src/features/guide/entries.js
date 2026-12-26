import { Vector3 } from 'three';
import { bridges, buildings } from '../../world/land.js';
import { mine, harbor, landing, friend, boutique } from '../../world/locations.js';
import { houses, tentSite } from '../houses/doors.js';
import { townPins, mountainPins } from '../realms/routes.js';
export { entries } from './catalog.js';

// Older saves only prove the visits associated with completed activities.
export function infer(s) {
  const found = new Set(['bubu']);
  for (const { id } of houses) if (s.roomBest?.[id] || s.roomEndless?.[id]) found.add(id);
  if (found.has('fishing')) found.add('fish');
  if (s.roomBest?.boutique) found.add('boutique').add('tailor');
  if (s.mineBest || s.mineHoney || s.endlessBest) found.add('mine').add('miner');
  if (s.onIsland || s.rescued || found.has('boutique')) found.add('harbor').add('ship').add('landing');
  if (s.rescued) {
    found.add('arch').add('yier').add('portal');
    for (const pin of townPins) if (s.bells & pin.bell) found.add(pin.id);
    if (found.has('market')) found.add('town');
    if (s.summited) found.add('summit');
    if (s.skiBest) found.add('ski');
  }
  return [...found];
}

const animals = new Map([
  ['草地兔', 'rabbit'],
  ['小鸭', 'duckling'],
  ['白鸭', 'duck'],
  ['蝴蝶', 'butterfly'],
  ['海星', 'starfish'],
  ['海鸥', 'gull'],
]);
// The door list is built in lot order. Also count visitors approaching the back or sides.
const lots = [...buildings, tentSite].map(([, x, z, , radius = 2.6], i) => ({
  door: houses[i],
  x,
  z,
  radius,
}));
const sites = new WeakMap();
const point = new Vector3();
// A trip can create new foliage batches lazily in the wilderness group.
function indexScene(scene) {
  const cached = sites.get(scene);
  const count = scene.children?.length ?? 0;
  if (cached && cached.count === count) return cached;
  const index = { wildlife: [], plants: [], count };
  scene.traverse((m) => {
    const animal = animals.get(m.name);
    if (animal) index.wildlife.push([animal, m]);
    if (m.name === '萤火虫') index.fireflies = m;
    const plant = m.name === '月季花圃' ? 'rose' : m.geometry?.userData.guide;
    if (plant && m.isInstancedMesh && (!m.userData?.wild || m.parent === scene)) index.plants.push([plant, m]);
  });
  sites.set(scene, index);
  return index;
}

function nature(scene, s, found, near) {
  if (!scene) return;
  const { wildlife, plants, fireflies } = indexScene(scene);
  const snow = s.realm === 'mountain';
  const recorded = (id) => found.has(id) || s.guide?.has(id);
  for (const [type, animal] of wildlife) {
    const id = snow && type === 'rabbit' ? 'snow-rabbit' : type;
    if (!animal.visible || recorded(id)) continue;
    animal.getWorldPosition(point);
    if (near(point.x, point.z, id === 'gull' ? 12 : 6)) found.add(id);
  }
  if (s.night && fireflies?.visible && !recorded('firefly')) {
    const positions = fireflies.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++)
      if (near(positions.getX(i), positions.getZ(i), 7)) {
        found.add('firefly');
        break;
      }
  }
  // Vegetation batches use world coordinates. Ignore frustum culling and check the
  // actual instance origins so an off-camera plant beside either player counts.
  for (const [type, m] of plants) {
    const id = snow && type === 'pine' ? 'snow-pine' : type;
    if (recorded(id) && (id !== 'rose' || recorded('daisy'))) continue;
    const sphere = m.boundingSphere;
    if (sphere && !near(sphere.center.x, sphere.center.z, sphere.radius + 4)) continue;
    const matrix = m.instanceMatrix.array;
    for (let i = 0; i < m.count * 16; i += 16)
      if (near(matrix[i + 12], matrix[i + 14], 4)) {
        found.add(id);
        if (id === 'rose') found.add('daisy');
        break;
      }
  }
}

export function observe(s, game, activity) {
  const found = new Set(['bubu']);
  if (s.rescued) found.add('yier');
  if (s.sailing) return [...found.add('ship')];
  if (s.room) {
    found.add(s.room.id);
    if (s.room.id === 'fishing' && activity === 'fishing') found.add('fish');
    return [...found];
  }
  if (s.realm && !s.rescued) return [...found];
  const other = s.p2 ? s.other : null;
  const near = (x, z, r) =>
    (x - s.x) ** 2 + (z - s.z) ** 2 <= r * r || (other && (x - other.x) ** 2 + (z - other.z) ** 2 <= r * r);
  const by = (site, r) => near(site.x, site.z, r);
  nature(s.realm ? game.bear?.root.parent : game.scene, s, found, near);
  if (!s.realm) nature(game.wilderness?.root, s, found, near);
  if (s.realm === 'town') {
    for (const p of townPins) if (by(p, 4)) found.add(p.id === 'gate' ? 'portal' : p.id);
    if (found.has('market')) found.add('town');
    if (near(-7, -2.41, 4)) found.add('market');
    if (near(0, -2, 5)) found.add('fountain');
    if (near(-12.5, -4.1, 4)) found.add('fruit-stall');
    const inStreet = (a) => Math.abs(a.x) > 17 || Math.abs(a.z) > 14;
    if (inStreet(s) || (other && inStreet(other))) found.add('arcade');
  } else if (s.realm === 'mountain') {
    for (const p of mountainPins)
      if (by(p, p.id === 'summit' ? 3 : 4)) found.add(p.id === 'gate' ? 'portal' : p.id);
    if (near(-10.8, -1, 6)) found.add('lodge');
    if ([5, -20, -45].some((z) => near(15, z, 6))) found.add('lift');
  } else if (s.onIsland) {
    if (by(landing, 6)) found.add('landing').add('ship');
    if (by(friend, 5)) {
      found.add('arch').add('yier');
      if (s.rescued) found.add('portal');
    }
    if (by(boutique, 5.5) || by(boutique.building, 5.5)) found.add('boutique');
    if (by(boutique.owner, 4)) found.add('tailor');
    // Palms share merged geometry with the islet. Their collision posts are the
    // only nearby objects with a canopy radius on this island.
    if (!s.guide?.has('palm')) {
      for (const [x, z, , , canopy] of game.blocks ?? []) {
        if (canopy && near(x, z, 4)) {
          found.add('palm');
          break;
        }
      }
    }
  } else {
    for (const lot of lots) {
      if (by(lot, lot.radius + 3) || by(lot.door, 5.5)) found.add(lot.door.id);
    }
    for (const b of bridges) {
      const onBridge = (a) => Math.abs(a.x - b.x) <= b.w + 2 && Math.abs(a.z - b.z) <= b.half + 2;
      if (onBridge(s) || (other && onBridge(other))) found.add('bridge');
    }
    if (near(-37.35, 26, 6)) found.add('lookout');
    if (by(mine, 6) || by(mine.mouth, 6)) found.add('mine');
    if (by(mine.owner, 5)) found.add('miner');
    if (by(harbor, 9)) found.add('harbor');
    if (by(harbor, 5)) found.add('ship');
  }
  return [...found];
}
