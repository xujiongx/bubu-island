import * as T from 'three';
import { Sculpture, batches } from '../render/art.js';
import { mainView } from '../render/sight.js';
import { ground, road, buildings } from './land.js';
import { mine, honeySpots, places } from './locations.js';
import { petalDrift, plantWind } from './wind.js';
import { tree, shrub } from './canopy.js';
import { finish, timber } from './surfaces.js';
import { seed, sin, cos, TAU } from '../shared/math.js';

// The stem flares at the base and opens into a pleated veil. Rings share
// normals on the cap but alternate in height under its rim to form gills.
function mushroom(detailed = true) {
  const o = new Sculpture();
  const n = detailed ? 32 : 16,
    tint = new T.Color();
  const rings = [
    [-0.094, 0.282, 0xbb8653],
    [0.1, 0.27, 0xd4a36f],
    [0.39, 0.188, 0xffe5b7],
    [0.5, 0.164, 0xe0ae7b],
    [0.47, 0.25, 0xb4754d],
    [0.54, 0.234, 0xf4d6a5],
    [0.63, 0.153, 0xf1c08e],
    [0.95, 0.15, 0xaf7757],
    [0.913, 0.338, 0xf4c799],
    [0.878, 0.673, 0xffddac],
    [0.87, 0.76, 0xf7ab71],
    [0.915, 0.78, 0xca3219],
    [1.04, 0.746, 0xe4381f],
    [1.226, 0.626, 0xe44324],
    [1.4, 0.417, 0xf25032],
    [1.487, 0.205, 0xff712e],
    [1.516, 0, 0xff8846],
  ];
  for (const [i, [y, r, c]] of rings.entries())
    for (let j = 0; j < n; j++) {
      const a = (j * TAU) / n,
        k = i * n + j,
        l = i * n + ((j + 1) % n);
      const pleat = (i === 8 || i === 9 || i === 5) && j % 2;
      const radius = r * (1 + 0.019 * cos(a * 3) + 0.029 * sin(5 * a + y));
      o.pos.push(
        radius * sin(a) + 0.054 * sin(y * 2),
        y + (0.045 * sin(a * 3) + 0.021 * cos(a * 7)) * r + (pleat ? 0.038 : 0),
        radius * cos(a),
      );
      tint.set(c).multiplyScalar(pleat ? 0.56 : 1 + 0.071 * sin(a * 12));
      o.col.push(tint.r, tint.g, tint.b);
      if (i) o.idx.push(k - n, l - n, k, k, l - n, l);
    }
  // Distribute irregular cream scales on the actual cap, following its slope.
  for (let i = 0; i < 28; i++) {
    if (!detailed && i % 2) continue;
    const a = i * 2.4,
      r = 0.674 * Math.sqrt(i / 28),
      radius = 0.049 + 0.028 * cos(i * 1.78) + 0.019 * sin(i * 5);
    const j = rings.findIndex(([, v], index) => index >= 12 && v <= r);
    const [y0, r0] = rings[j - 1],
      [y1, r1] = rings[j];
    const y = y0 + ((y1 - y0) * (r - r0)) / (r1 - r0);
    const tilt = Math.atan2(y1 - y0, r0 - r1),
      dist = r * (1 + 0.019 * cos(a * 3) + 0.029 * sin(5 * a + y));
    o.part(
      'peb',
      0xffedca,
      dist * sin(a) + 0.054 * sin(y * 2),
      y + (0.045 * sin(a * 3) + 0.021 * cos(a * 7)) * r + 0.009,
      dist * cos(a),
      radius,
      0.018 + radius * 0.36,
      radius * 1.1,
      tilt,
      a,
    );
  }
  const geometry = o.geo().deleteAttribute('normal');
  geometry.computeVertexNormals();
  geometry.userData.guide = 'mushroom';
  return geometry;
}
export function flower(color, type = 'wild') {
  const sunflower = type === 'sunflower',
    island = type === 'hibiscus';
  const o = new Sculpture(),
    h = sunflower ? 1.52 : island ? 0.56 : 0.42;
  o.part('stem', 0x4d782f, 0, h * 0.49, 0, sunflower ? 0.04 : 0.014, h, sunflower ? 0.04 : 0.014);
  // A folded blade with a bright midrib, a drooping tip and a darker base.
  for (let j = 0; j < 3; j++) {
    const k = o.pos.length / 3,
      a = j * 2.4 + 0.41,
      base = h * (0.23 + j * 0.183);
    for (const [x, y, z, t] of [
      [0.233, 0.145, 0, 1.32],
      [0, 0, 0, 0.41],
      [0.155, 0.067, -0.118, 0.82],
      [0.31, 0.134, -0.081, 1.14],
      [0.467, 0.106, 0, 1.24],
      [0.31, 0.134, 0.081, 0.92],
      [0.155, 0.067, 0.118, 0.72],
    ]) {
      o.pos.push(h * (x * cos(a) + z * sin(a)), base + h * y, h * (z * cos(a) - x * sin(a)));
      o.col.push(0.114 * t, 0.283 * t, 0.032 * t);
    }
    for (let i = 0; i < 6; i++) o.idx.push(k, k + 1 + ((i + 1) % 6), k + 1 + i);
  }
  const n = sunflower ? 16 : island ? 5 : 8,
    tilt = sunflower ? 1.23 : 0.57,
    r = sunflower ? 0.27 : island ? 0.175 : 0.093,
    width = sunflower ? 0.29 : island ? 0.97 : 0.46;
  // Build each flower face-up, then lean the whole bloom toward the light.
  // Petal coordinates stay local to each flower as the wind bends the stem.
  const bloom = new Array((o.pos.length / 3) * 2).fill(0);
  // Negative x identifies leaf veins. Keep stem and flower coordinates distinct.
  for (let i = 0; i < 3; i++) {
    const leaf = bloom.length - (3 - i) * 14;
    const coords = [0.5, 0, 0, 0, 0.33, -1, 0.67, -0.686, 1, 0, 0.67, 0.686, 0.33, 1];
    for (let j = 0; j < 14; j++) bloom[leaf + j] = coords[j] - (j % 2 ? 0 : 4);
  }
  const tint = new T.Color();
  function point(x, y, z, rgb, light = 1) {
    o.pos.push(r * x, h + r * (y * cos(tilt) + z * sin(tilt)), r * (z * cos(tilt) - y * sin(tilt)));
    tint.set(rgb).multiplyScalar(light);
    o.col.push(tint.r, tint.g, tint.b);
  }
  // Six triangles form a cupped petal, with a darker fold running down its middle.
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      k = o.pos.length / 3,
      curl = 0.18 + 0.24 * sin(2.3 * i) + (island ? 0.16 : 0);
    function petal(x, rise, z, light) {
      bloom.push(x, z);
      point(z * sin(a) + width * x * cos(a), rise, z * cos(a) - width * x * sin(a), color, light);
    }
    petal(0, 0.01, 1.19, 0.91);
    petal(0, 0, 0.36, 0.46);
    petal(-1, 0.17, 1.23, 1.12);
    petal(-0.76, curl + 0.09, 1.62, 1.22);
    petal(0, curl - 0.023, 1.81 + 0.136 * cos(i * 3.4), 1.31);
    petal(0.74, curl - 0.03, 1.62, 1.18);
    petal(1, 0.12, 1.24, 1.04);
    for (let j = 0; j < 6; j++) o.idx.push(k, k + 1 + j, k + 1 + ((j + 1) % 6));
  }
  const core = o.pos.length / 3;
  bloom.push(4, 0);
  point(0, 0.32, 0, sunflower ? 0x5e2b18 : 0xffeb5d);
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      p = core + 1 + i * 2,
      q = core + 1 + ((i + 1) % n) * 2;
    bloom.push(4 + 0.66 * sin(a), 0.66 * cos(a), 4 + sin(a), cos(a));
    point(0.54 * sin(a), 0.28, 0.54 * cos(a), sunflower ? 0x9b4e1a : 0xffba26, i % 2 ? 0.76 : 1.08);
    point(0.8 * sin(a), -0.08, 0.8 * cos(a), sunflower ? 0xd07c18 : 0xe08709);
    o.idx.push(core, p, q, p, p + 1, q, q, p + 1, q + 1);
  }
  if (sunflower || island) {
    // A green receptacle connects the leaning bloom to the stem. Its pointed
    // bracts are visible when the player walks around the back of the flower.
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        k = o.pos.length / 3;
      for (const [x, y, z, c] of [
        [0, -0.344, 0.01, 0x365728],
        [-0.21, -0.07, 0.72, 0x598636],
        [0, -0.15, 1.12, 0x879e34],
        [0.21, -0.07, 0.72, 0x5f8129],
        [0, -0.29, 0.59, 0x618a35],
      ]) {
        bloom.push(0, 0);
        point(z * sin(a) + x * cos(a), y, z * cos(a) - x * sin(a), c);
      }
      for (let j = 0; j < 4; j++) o.idx.push(k + 4, k + ((j + 1) % 4), k + j);
    }
  }
  if (island) {
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4;
      const pos = (y, r) => [r * sin(a), h + y * cos(tilt), r * cos(a) - y * sin(tilt)];
      const tip = pos(0.154 + 0.032 * sin(j * 7.4), 0.042);
      o.beam('stem', 0xf78d43, pos(0.034, 0.01), tip, 0.006);
      o.part('peb', 0xffdd35, ...tip, 0.013, 0.015, 0.013);
    }
    while (bloom.length < (o.pos.length * 2) / 3) bloom.push(0, 0);
  }
  const geometry = o.geo().deleteAttribute('normal');
  geometry.setAttribute('bloom', new T.Float32BufferAttribute(bloom, 2));
  geometry.computeVertexNormals();
  geometry.userData.guide = type === 'wild' ? 'wildflower' : type;
  return geometry;
}
export function stone() {
  const o = new Sculpture();
  o.finish = finish.stone;
  o.part('leaf', 0xffffff, 0, -0.03, 0, 0.97, 0.82, 0.82);
  for (let i = 0; i < o.pos.length; i += 3) {
    const x = o.pos[i],
      y = o.pos[i + 1],
      z = o.pos[i + 2],
      facet = sin(5 * x - 3 * z) * cos(6 * y + 3 * z);
    o.pos[i] += 0.14 * y + 0.12 * facet;
    o.pos[i + 1] = Math.min(0.63, y + 0.09 * facet) - 0.12 * z;
    const light = 0.84 + 0.45 * y + facet * 0.17;
    const moss = Math.max(0, 0.45 - y) * Math.max(0, 0.5 + facet * 0.5);
    o.col[i] = light * (1 - 0.3 * moss);
    o.col[i + 1] = light * (1 + 0.08 * moss);
    o.col[i + 2] = light * (1 - 0.54 * moss);
  }
  return o.geo();
}

export function cattails() {
  const o = new Sculpture();
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4,
      x = 0.26 * sin(a),
      z = 0.26 * cos(a),
      h = 0.97 + 0.24 * cos(5 * a);
    o.part('stem', 0x929640, x, h / 2 - 0.08, z, 0.014, h + 0.16, 0.014);
    o.part('beam', 0x87552e, x, h, z, 0.034, 0.22, 0.034);
    for (const sign of [-1, 1]) {
      o.part(
        'peb',
        sign < 0 ? 0x879f45 : 0x68833c,
        x + sign * 0.16 * cos(a),
        h * 0.31,
        z - sign * 0.16 * sin(a),
        0.034,
        h * 0.54,
        0.018,
        0,
        a,
        -sign * 0.46,
      );
    }
  }
  const geo = o.geo();
  geo.userData.guide = 'cattail';
  return geo;
}

export function grass(rand) {
  const pos = [],
    indices = [],
    color = [];
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU,
      x = rand() * 0.65 - 0.325,
      z = rand() * 0.65 - 0.325,
      s = 0.012 + rand() * 0.016,
      dx = s * cos(a),
      dz = s * sin(a),
      h = 0.09 + rand() * 0.25;
    const base = pos.length / 3;
    pos.push(x + dx, -0.044, z + dz, x + dz * 4.1, h, z - dx * 4.1, x - dx, -0.044, z - dz);
    if (i % 3) indices.push(base, base + 1, base + 2);
    else {
      // Tall blades bow to one side, with a twist above the shaded root.
      const mid = h * 0.82;
      pos.push(
        x + 0.67 * dx + 1.44 * dz,
        mid,
        z + 0.67 * dz - 1.44 * dx,
        x - 0.67 * dx + 0.76 * dz,
        mid,
        z - 0.67 * dz - 0.76 * dx,
      );
      indices.push(base, base + 3, base + 2, base + 2, base + 3, base + 4, base + 4, base + 3, base + 1);
    }
    const age = 0.5 + 0.5 * sin(a + 13 * i);
    color.push(
      0.044,
      0.116,
      0.018,
      0.34 + 0.29 * age,
      0.55 + 0.21 * age,
      0.12 + 0.045 * age,
      0.104,
      0.261,
      0.035,
    );
    if (i % 3 === 0) color.push(0.142, 0.31, 0.047, 0.26, 0.431, 0.058);
  }
  const g = new T.BufferGeometry();
  g.userData.guide = 'grass';
  g.setIndex(indices);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  const n = new Float32Array(pos.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new T.BufferAttribute(n, 3));
  return g;
}
export function flora(scene, blocks, shade, garden) {
  // Original RNG state at the first planting, independent of the new canopy models.
  const rand = seed(3440391000),
    pick = (a) => a[Math.floor(a.length * rand())],
    wind = plantWind(),
    perches = [],
    cherries = [],
    deciduous = [],
    { put, finish } = batches(scene);
  const trees = {};
  for (const type of ['pine', 'apple', 'oak', 'sakura']) trees[type] = tree(type);
  const mush = mushroom(),
    bush = shrub(),
    rock = stone();
  const tent = (x, z) => Math.abs(x + 47) < 2.6 && Math.abs(z - 30) < 2.6;
  const blocked = (x, z, r) =>
    Math.hypot(x - mine.mouth.x, z - mine.mouth.z) < 6.8 + r ||
    (x > 57 && Math.abs(z + 48) < 2.1 + r) ||
    buildings.some(([, cx, cz, , cr]) => Math.hypot(x - cx, z - cz) < cr + r + 1.4) ||
    honeySpots.some(([cx, cz]) => Math.abs(x - cx) < r + 0.9 && Math.abs(z - cz) < r + 0.9) ||
    places.some((p) => Math.hypot(x - p.x, z - p.z) < r + 2);
  // Keep the north/south path between the bridges clear. Use the original
  // samples for spacing so moving these trunks doesn't reseed later plantings
  // or change the location-based keys of saved apple trees and flower beds.
  const spacing = blocks.slice();
  function plant(type, x, z, s) {
    spacing.push([x, z]);
    if (type !== 'apple' && z < 0 && Math.abs(x) < 2.35) x = x < 0 ? -2.8 : 2.8;
    const y = ground(x, z),
      pine = type === 'pine',
      yaw = rand() * TAU;
    put(trees[type], x, y - 0.05, z, s, yaw, 120, true, pick([0xffffff, 0xfff7de, 0xd8f5ed, 0xfeffdf]));
    if (!pine) deciduous.push([x, y, z, s]);
    if (type === 'sakura') cherries.push([x, y, z, s]);
    const bark = { rows: trees[type].userData.trunk, scale: s, yaw, base: y - 0.05 };
    blocks.push([
      x,
      z,
      0.45 * s,
      y + (pine ? 6.8 : 6) * s,
      pine ? 1.2 * s : 2.32 * s,
      y + (pine ? 1.2 : 2.14) * s,
      null,
      bark,
    ]);
    shade.push([x, z, (pine ? 2.6 : 3.4) * s, 0.44], [x, z, s, 0.52]);
  }
  const planted = [
    ['apple', -7.92, 28.8, 1.19],
    ['oak', 8.45, 31, 1.26],
    ['apple', -11.5, 18, 0.9],
    ['pine', -15.8, 15, 1.3],
    ['pine', -18.8, 18, 1.06],
    ['oak', -21.4, 14.5, 1.2],
    ['apple', -18.32, 0.14, 0.8],
    ['pine', -6.35, -7, 0.98],
    ['pine', 0.61, -10, 0.74],
    ['oak', 3, -3, 0.8],
    ['pine', 12, -3, 1.07],
    ['pine', 15.3, -4, 1.39],
    ['oak', 21, -3, 1],
    ['oak', 27, -0.8, 1.3],
    ['pine', 32, 4, 1.1],
    ['pine', 34, 2, 1.32],
    ['pine', -8.3, 38, 1.1],
    ['oak', 6, 43, 1],
    ['sakura', 38, -45, 1.57],
  ];
  for (const p of planted) plant(...p);
  for (let i = 0; i < 1550; i++) {
    const x = rand() * 184 - 92,
      z = rand() * 184 - 92;
    if (
      ground(x, z) < 0.87 ||
      (z > -8 && z < 42 && x > -24 && x < 33) ||
      road(x, z) < 1.53 ||
      blocked(x, z, 1.4)
    )
      continue;
    if (
      (x > 44 && x < 77 && z > 24 && z < 37) ||
      (x > 8 && x < 40 && z > 43) ||
      (x < -37 && x > -53 && z > 24 && z < 37)
    )
      continue;
    const sakura = Math.hypot(x - 39, z + 46) < 22,
      grove = Math.hypot(x + 46, z + 36) < 17;
    if (spacing.some(([cx, cz]) => Math.abs(x - cx) < 3.95 && Math.abs(z - cz) < 3.95)) continue;
    if (grove && rand() < 0.53) {
      const s = 1 + rand() * 2.8,
        y = ground(x, z);
      put(mush, x, y, z, s, rand(), 80);
      spacing.push([x, z]);
      // A tall cap clears the player. Lower caps need their full width.
      blocks.push([x, z, (s > 3 ? 0.31 : 0.75) * s, y + 1.53 * s]);
      shade.push([x, z, 1 * s, 0.5]);
    } else
      plant(
        sakura
          ? 'sakura'
          : rand() < (z < -15 || x < -32 ? 0.74 : 0.33)
            ? 'pine'
            : rand() < 0.25
              ? 'apple'
              : 'oak',
        x,
        z,
        0.65 + rand() * 1.05,
      );
  }
  function clump(x, z, s) {
    const y = ground(x, z);
    put(bush, x, y - 0.08, z, s, rand() * TAU, 69);
    shade.push([x, z, 1.75 * s, 0.49]);
    if (s > 0.88) blocks.push([x, z, s * 0.64, y + s * 0.92]);
  }
  for (const a of [
    [-5.1, 28, 0.56],
    [-5.72, 25, 0.64],
    [-6, 23.8, 0.83],
    [-3.7, 31.7, 0.63],
    [4.47, 31, 1],
    [5.46, 29, 0.87],
    [3.97, 25.7, 0.68],
    [-5, 18, 0.68],
    [-9, 15, 1.28],
    [-6.7, 15.6, 1.04],
    [3.5, 19.3, 0.58],
  ])
    clump(...a);
  const flowers = [0xfffef0, 0xffc234, 0xed796e, 0xbf9bea].map((c) => flower(c)),
    sun = flower(0xffb007, 'sunflower'),
    blades = grass(rand);
  for (let i = 0; i < 2400; i++) {
    let x = rand() * 186 - 93,
      z = rand() * 186 - 93,
      y = ground(x, z);
    if (y < -0.24 || road(x, z) < 0.36 || blocked(x, z, 0.4)) continue;
    let s = 0.36 + rand() * 0.81;
    if (z > 18 && z < 36 && x > -6 && x < 6) continue;
    if (rand() < 0.42 && y > 0.74) {
      clump(x, z, s * 0.72);
      continue;
    }
    if (rand() < 0.16 && y > 0.76) {
      put(mush, x, y, z, s * 0.43, rand() * TAU, 30);
      continue;
    }
    if (y > 0.9 && rand() < 0.65) continue;
    if ((z < 0 || z > 75) && Math.abs(x) < 2.55) {
      x += x < 0 ? -2.55 : 2.55;
      y = ground(x, z);
    }
    put(
      rock,
      x,
      y,
      z,
      s,
      rand() * TAU,
      81,
      true,
      pick([0x858b81, 0x8c9587, 0xa3a6a1, 0x9a9582]),
      s * 0.91,
      s * 0.76,
    );
    shade.push([x, z, 1.42 * s, 0.43]);
    if (s > 0.48) blocks.push([x, z, s * 0.93, y + s * 0.62]);
  }
  // Flower beds grow in drifts, with the highest concentration near the paths.
  function bed(x, z, n, r, k) {
    for (let j = 0; j < n; j++) {
      const a = rand() * TAU,
        b = Math.sqrt(rand()) * r,
        u = x + b * sin(a),
        v = z + b * cos(a),
        h = ground(u, v);
      if (h < 0.58 || road(u, v) < -0.11) continue;
      const size = 0.55 + rand() * 0.67,
        angle = rand() * TAU;
      if (
        Math.hypot(u - mine.owner.x, v - mine.owner.z) < 1 ||
        Math.hypot(u - mine.mouth.x, v - mine.mouth.z) < 3
      )
        continue;
      if (tent(u, v)) continue;
      put(flowers[k], u, h - 0.024, v, size, angle, 31, false);
      if (j < 2) perches.push([u, h - 0.024 + 0.42 * size, v]);
    }
  }
  for (let i = 0; i < 1310; i++) {
    const x = rand() * 164 - 82,
      z = rand() * 164 - 82;
    if (ground(x, z) < 0.55) continue;
    bed(x, z, 6 + Math.floor(rand() * 10), 0.55 + rand() * 1.6, pick([0, 0, 1, 2, 3]));
  }
  for (const [x, z, k] of [
    [-2.85, 29, 0],
    [2.5, 31, 0],
    [-3.02, 32, 1],
    [-3.56, 33.7, 0],
    [3.34, 32.7, 1],
    [4, 32, 2],
    [-2.78, 26, 1],
    [3.1, 27.9, 1],
    [3.5, 25, 0],
    [-4.7, 21.2, 2],
    [-3.7, 23, 0],
    [3.5, 21, 2],
    [-4.47, 29, 3],
    [-3.1, 30, 2],
    [2.64, 28, 3],
  ])
    bed(x, z, 16, 1.13, k);
  for (let i = 0; i < 520; i++) {
    const x = rand() * 24 + 10,
      z = rand() * 19 + 48,
      y = ground(x, z);
    if (y > 1 && road(x, z) > 0.4) put(sun, x, y, z, 0.7 + rand() * 0.56, rand() * 1.4 - 0.7, 54, true);
  }
  for (let i = 0; i < 118000; i++) {
    const x = rand() * 180 - 90,
      z = rand() * 180 - 90,
      y = ground(x, z);
    if (y < 0.68 || road(x, z) < -0.18 || tent(x, z)) continue;
    put(blades, x, y, z, 0.6 + rand() * 0.77, rand() * TAU, 18, false, pick([0xffeed2, 0xc7e86e, 0xfaffdc]));
  }
  for (let i = 0; i < 3300; i++) {
    const x = rand() * 120 - 60,
      z = rand() * 108 - 54,
      y = ground(x, z);
    if (y < 0.5 || road(x, z) > 0.2) continue;
    const s = 0.05 + rand() * 0.119;
    put(rock, x, y, z, s, rand() * TAU, 22, false, 0xffedbe, s * 0.32, s * 0.68);
  }
  // Irregular groups along the shallow rim of the lake, clear of the bridge.
  const reeds = cattails();
  for (let j = 0; j < 450; j++) {
    const a = rand() * TAU,
      r = 13.96 + rand() * 1.35,
      x = 19 + r * sin(a),
      z = 11.7 + (r * cos(a)) / 1.04,
      h = ground(x, z);
    if (h < -0.09 || h > 0.24 || sin(a * 13) < 0.24) continue;
    if (honeySpots.some(([u, v]) => Math.hypot(u - x, v - z) < 1.85)) continue;
    put(reeds, x, h, z, 0.64 + rand() * 0.45, rand() * TAU, 46, false);
  }
  if (garden) {
    const hibiscus = [0xff5361, 0xff7743, 0xffecbc, 0xffdf91, 0xff75ae].map((c) => flower(c, 'hibiscus'));
    for (const [x, y, z, size] of garden.shrubs) put(bush, x, y, z, size, rand() * TAU, 65, true, 0xa9ede0);
    for (const [x, y, z, size] of garden.grass) put(blades, x, y, z, size, rand() * TAU, 18, false, 0xfff2ce);
    for (const [x, y, z, size, hue] of garden.blooms) {
      put(hibiscus[hue], x, y, z, size, rand() * TAU, 33, false);
      perches.push([x, y + size * 0.56, z]);
    }
  }
  const petals = petalDrift(scene, cherries);
  const leaves = petalDrift(scene, deciduous, true);
  const distant = new Map([
      [bush, shrub(false)],
      [mush, mushroom(false)],
    ]),
    crowns = [];
  for (const [id, geo] of Object.entries(trees)) distant.set(geo, tree(id, false));
  const sunflowers = [];
  const cull = finish((m, geo) => {
    if (distant.has(geo)) crowns.push([m, geo, distant.get(geo)]);
    if (!m.castShadow && geo !== reeds) m.layers.set(mainView);
    if (geo === sun) sunflowers.push(m);
    if (geo === trees.pine) wind.conifer(m);
    else if (geo.attributes.uv) wind.broadleaf(m);
    else if (geo === rock) m.material = timber;
    else if (geo.attributes.bloom) wind.flowers(m);
    else if (geo !== mush) wind.herb(m);
  });
  function tick(camera, t, weather, player, lowPower) {
    cull(camera, lowPower);
    // Switch whole instanced stands. The far mesh retains every shoot and
    // the exact trunk profile, dropping only folds and small internal twigs.
    for (const [m, near, far] of crowns) {
      if (!m.visible) continue;
      const { center, radius } = m.boundingSphere;
      const reach = radius + 14 + (m.geometry === near ? 3 : 0);
      m.geometry = !lowPower && camera.distanceToSquared(center) < reach * reach ? near : far;
    }
    for (const patch of sunflowers) {
      const { center, radius } = patch.boundingSphere;
      patch.castShadow = !lowPower && player.distanceToSquared(center) < (radius + 12) ** 2;
    }
    wind.update(t, weather, player);
    petals(camera, t, weather, lowPower);
    leaves(camera, t, weather, lowPower);
  }
  return { update: tick, flowers: perches };
}
