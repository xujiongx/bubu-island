import { Group } from 'three';
import { butterfly, duck, gull, rabbit } from '../characters/wildlife.js';
import { mainView } from '../render/sight.js';
import { cos, seed, sin, smooth, TAU } from '../shared/math.js';
import { graze } from './animals.js';
import { biomeAt, camps, outerGround, outlying } from './frontier.js';
import { verticalZone } from './vertical/profile.js';

// One habitat is a single grazing rabbit, a pair of butterflies, a brood or a flight.
const habitats = {
  meadow: { radius: 26, limit: 3, make: (i) => [rabbit(i)] },
  pollen: { radius: 19, limit: 2, make: (i) => [butterfly(i), butterfly(i + 1)] },
  pond: { radius: 38, limit: 1, make: () => [duck(), duck(true), duck(true)] },
  flight: { radius: 83, limit: 2, make: () => [gull(), gull(), gull()] },
};

const emptyHabitats = () => Object.fromEntries(Object.keys(habitats).map((key) => [key, []]));

function makeGroup(type, index, root) {
  const animals = habitats[type].make(index);
  for (const animal of animals) {
    // The original islands' guide and catch cooldown keys rely on species and scene order.
    animal.name = '远野 · ' + animal.name;
    animal.userData.fauna = animal.userData.species;
    delete animal.userData.species;
    animal.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = type === 'meadow';
      if (type === 'pollen' || type === 'meadow') m.layers.set(mainView);
    });
    root.add(animal);
  }
  return { animals };
}

// Check the vertices enclosing the entire swimming path. Since the terrain is
// triangulated, no point between these submerged vertices can breach the water.
function deepWater(x, z) {
  for (let u = Math.floor((x - 3.7) / 2) * 2; u < x + 5.7; u += 2)
    for (let v = Math.floor((z - 2.4) / 2) * 2; v < z + 4.4; v += 2)
      if (outerGround(u, v) > -0.44) return false;
  return true;
}

function animate({ type, x, z, key }, animals, obstacles) {
  const random = seed(key),
    phase = random() * TAU;
  if (type === 'meadow') {
    const rabbit = animals[0];
    rabbit.position.set(x, outerGround(x, z), z);
    const update = graze(rabbit, obstacles, random);
    return (t, dt, p, weather) => update(t + phase, dt, p, weather);
  }
  if (type === 'pollen') {
    return (t, dt, p, w) => {
      const hide = w.rain > 0.32 || w.snow > 0.2 || w.frost > 0.5 || w.night > 0.48;
      for (let i = 0; i < animals.length; i++) {
        const m = animals[i];
        m.visible = !hide;
        if (hide) continue;
        const a = t * (1.18 + i * 0.23) + phase + 3 * i,
          b = 2 * a + i;
        const u = x + sin(a) + 0.24 * (w.wind ?? 0),
          v = z + 0.69 * sin(b);
        const lift = smooth(2.3, 0.6, Math.hypot(p.x - u, p.z - v));
        const height = 1.1 + 0.39 * sin(a * 1.47) + 0.11 * sin(t * 5 + i) + 0.77 * lift;
        m.position.set(u, outerGround(u, v) + height, v);
        m.rotation.y = Math.atan2(cos(a), 1.38 * cos(b));
        m.userData.update(t + phase + 0.45 * i, 1);
      }
    };
  }
  if (type === 'pond') {
    let angle = phase;
    return (t, dt, p, w) => {
      const alert = smooth(7, 3, Math.hypot(p.x - x, p.z - z));
      const rest = smooth(0.35, 0.8, w.night ?? 0) * (1 - alert);
      angle += dt * (0.29 + 0.24 * alert + 0.06 * sin(t)) * (1 - rest);
      for (let i = 0; i < animals.length; i++) {
        const m = animals[i],
          a = angle - i * 0.47;
        m.position.set(x + 3.1 * sin(a), 0.009, z + 2 * cos(a));
        m.rotation.y = Math.atan2(3.1 * cos(a), -2 * sin(a));
        const dip = Math.max(0, sin(t * 1.54 - i)) ** 8 * (1 - alert) * (1 - rest);
        m.userData.update(t + i, dip, (0.4 + 0.6 * alert) * (1 - rest), rest);
      }
    };
  }
  // Maintain altitude over the whole loop instead of following every bump in the terrain.
  let ground = 0;
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    ground = Math.max(ground, outerGround(x + 15 * sin(a), z + 9 * cos(a)));
  }
  return (t, dt, p, w) => {
    for (let i = 0; i < animals.length; i++) {
      const m = animals[i],
        a = phase + 0.32 * t + 0.07 * (w.breeze ?? 0) - i * 0.17;
      const r = i === 0 ? 0 : i === 1 ? 1.52 : -1.52;
      const u = x + (15 + r) * sin(a),
        v = z + (9 + r) * cos(a);
      const altitude = ground + 12 + 1.47 * sin(a * 2 + i * 0.48) - (w.rain ?? 0);
      m.position.set(u, Math.max(outerGround(u, v) + 10, altitude), v);
      m.rotation.set(
        -0.16 * cos(2 * a + i * 0.48),
        Math.atan2((15 + r) * cos(a), -(9 + r) * sin(a)),
        -0.13 - 0.22 * cos(a) ** 4,
        'YXZ',
      );
      m.userData.update(t + i * 0.32, smooth(-0.24, 0.68, cos(2 * a + i * 0.48)), 0);
    }
  };
}

function nearby(p, obstacles, low) {
  const found = emptyHabitats();
  function add(type, x, z, key) {
    const distance = Math.hypot(x - p.x, z - p.z);
    if (distance > habitats[type].radius * (low ? 0.78 : 1)) return;
    // Keep each entire route outside the stair and cave corridors, including their outer rims.
    const margin = type === 'flight' ? 18 : 5;
    if (Math.abs(x) < 620 + margin) {
      const edge = Math.max(0, Math.abs(x) - margin);
      if (verticalZone(edge, z + margin) || verticalZone(edge, z - margin)) return;
    }
    if (type === 'pond' && !deepWater(x, z)) return;
    if (type === 'meadow' || type === 'pollen') {
      const reach = type === 'meadow' ? 0.39 : 1.73;
      if (
        outerGround(x, z) <= 0.5 ||
        obstacles.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < (reach + r) ** 2)
      )
        return;
    }
    found[type].push({ type, x, z, key, distance });
  }
  for (const { biome, x, z } of camps) {
    if (Math.hypot(x - p.x, z - p.z) > 122) continue;
    if (['meadow', 'hills', 'alpine'].includes(biome)) add('meadow', x - 2.27, z - 3.8, x);
    if (['forest', 'meadow', 'hills'].includes(biome)) add('pollen', x + 1.31, z - 4.1, z);
    if (biome === 'swamp') add('pond', x, z - 23, z);
    if (biome === 'swamp' || biome === 'ocean') add('flight', x, z - 37, x);
  }
  // Absolute cells keep identical homes when approaching from any direction.
  for (const step of [16, 70]) {
    const reach = step === 16 ? 38 : 83;
    for (let i = Math.floor((p.x - reach) / step); i <= (p.x + reach) / step; i++) {
      for (let j = Math.floor((p.z - reach) / step); j <= (p.z + reach) / step; j++) {
        const key = Math.imul(i, 0x51ff73a3) ^ Math.imul(j, 0x9e3779b1);
        const rand = seed(key),
          x = (i + 0.21 + 0.58 * rand()) * step,
          z = (j + 0.21 + 0.58 * rand()) * step;
        if (Math.hypot(x - p.x, z - p.z) > reach || Math.hypot(x, z) < 175) continue;
        if (camps.some((c) => Math.hypot(c.x - x, c.z - z) < (step === 16 ? 13 : 57))) continue;
        const biome = biomeAt(x, z);
        if (step === 70) {
          if (biome === 'ocean' || biome === 'swamp' || biome === 'hills') add('flight', x, z, key);
        } else if (biome === 'swamp') add('pond', x, z, key);
        else if (biome === 'alpine') add('meadow', x, z, key);
        else if (['forest', 'meadow', 'hills'].includes(biome))
          add(rand() < (biome === 'forest' ? 0.74 : 0.47) ? 'pollen' : 'meadow', x, z, key);
      }
    }
  }
  return found;
}

export function createFauna(scene, blocks = []) {
  const root = new Group(),
    slots = [],
    pools = emptyHabitats();
  root.name = '远野动物';
  root.visible = false;
  scene.add(root);
  let cx,
    cz,
    economy,
    last = 0;
  return (p, t, weather, low) => {
    const dt = Math.max(0, Math.min(0.1, t - last));
    last = t;
    if (!outlying(p.x, p.z) || Math.hypot(p.x, p.z) < 150 || verticalZone(p.x, p.z)) {
      root.visible = false;
      return;
    }
    if (!root.visible || low !== economy || Math.hypot(p.x - cx, p.z - cz) > 5) {
      root.visible = true;
      cx = p.x;
      cz = p.z;
      economy = low;
      const obstacles = blocks.filter(([x, z, r]) => (x - cx) ** 2 + (z - cz) ** 2 < (34 + r) ** 2);
      const found = nearby(p, obstacles, low);
      for (const [type, pool] of Object.entries(pools)) {
        // Retain an occupied home across small course corrections near the cutoff.
        for (const site of found[type]) {
          if (pool.some((slot) => slot.tick && slot.key === site.key)) site.distance -= 3;
        }
        const choices = found[type]
          .sort((a, b) => a.distance - b.distance)
          .slice(0, low ? 1 : habitats[type].limit);
        for (const slot of pool) {
          if (choices.some((site) => site.key === slot.key)) continue;
          slot.tick = null;
          for (const m of slot.animals) m.visible = false;
        }
        for (const site of choices) {
          if (pool.some((slot) => slot.tick && slot.key === site.key)) continue;
          let slot = pool.find((s) => !s.tick);
          if (!slot) {
            slot = makeGroup(type, pool.length, root);
            pool.push(slot);
            slots.push(slot);
          }
          for (const m of slot.animals) m.visible = true;
          slot.key = site.key;
          slot.tick = animate(site, slot.animals, obstacles);
        }
      }
    }
    for (const slot of slots) slot.tick?.(t, dt, p, weather);
  };
}
