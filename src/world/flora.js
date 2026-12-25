import * as T from 'three';
import { Sculpture, batches } from '../render/art.js';
import { ground, road, buildings } from './land.js';
import { mine, honeySpots, places } from './locations.js';
import { seed, sin, cos, TAU } from '../shared/math.js';

const rand = seed(201097),
  pick = (a) => a[Math.floor(a.length * rand())];
function tree(style) {
  const obj = new Sculpture(),
    bark = 0x87522f;
  obj.part('beam', bark, 0, 1.42, 0, 0.38, 3.58, 0.36, 0, 0, 0.05);
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    obj.beam('beam', bark, [0, 0.68, 0], [0.67 * sin(a), -0.07, 0.67 * cos(a)], 0.17);
  }
  if (style === 'pine') {
    for (let i = 0; i < 4; i++) {
      const r = 1.85 - 0.29 * i;
      obj.part(
        'cap',
        [0x23755c, 0x30855d, 0x409a61, 0x56ab5c][i],
        0,
        2.48 + 1.14 * i,
        0,
        r,
        2.95,
        r,
        0,
        i * 2,
      );
    }
  } else {
    const pink = style === 'sakura',
      fruit = style === 'apple';
    const colors = pink
      ? [0xdf7299, 0xffabc3, 0xffcede, 0xfa86a8]
      : fruit
        ? [0x42882e, 0x64aa2e, 0x97c931, 0x7ab730]
        : [0x2d8a42, 0x68b934, 0xa6d442, 0x55a535];
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5,
        v = sin(a),
        w = cos(a),
        y = 2.93 + rand() * 0.62;
      obj.beam('beam', bark, [0, 1.18 + rand() * 0.58, 0], [v * 1.45, y, w * 1.45], 0.18);
      obj.part('leaf', colors[i % 2 ? 0 : 3], v * 1.07, y, w * 1.07, 1.41, 1.23, 1.43, 0, a);
      obj.part('leaf', colors[i % 2 ? 1 : 3], v * 1.4, y + 0.52, w * 1.4, 1.27, 1.15, 1.26, 0, a);
      obj.part('ball', colors[1], v * 2.1, y + 0.26, w * 2.1, 0.77, 0.72, 0.76, 0, a + 0.5);
      if (fruit)
        for (let j = 0; j < 3; j++) {
          const b = a + rand() * 0.85 - 0.42,
            x = sin(b) * 2.47,
            z = cos(b) * 2.47,
            fy = y - 0.6 + rand() * 0.62;
          obj.part('orb', 0xf44621, x, fy, z, 0.177, 0.18, 0.177);
          obj.part('ball', 0x519421, x + 0.065, fy + 0.18, z, 0.12, 0.05, 0.069, 0, 0, 0.5);
        }
    }
    obj.part('leaf', colors[1], -0.15, 4.3, 0, 1.95, 1.67, 1.96);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 + 0.55;
      obj.part(
        'leaf',
        colors[i % 2 ? 1 : 2],
        sin(a) * 1.05,
        4.7 + rand() * 0.23,
        cos(a) * 1.05,
        1.25,
        1.1,
        1.37,
        0,
        a,
      );
    }
    obj.part('leaf', colors[2], -0.18, 5.35, 0.03, 1.28, 1.02, 1.2);
  }
  return obj.geo();
}
function mushroom() {
  const o = new Sculpture();
  o.part('beam', 0xffe8bc, 0, 0.44, 0, 0.26, 1, 0.26);
  o.part('orb', 0xffd9ae, 0, 0.85, 0, 0.72, 0.19, 0.72);
  o.part('orb', 0xeb3826, 0, 1.03, 0, 0.77, 0.49, 0.77);
  o.part('orb', 0xffefd0, 0.04, 1.505, 0.02, 0.184, 0.032, 0.18);
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7;
    o.part('ball', 0xffefd0, 0.62 * sin(a), 1.316, 0.62 * cos(a), 0.136, 0.051, 0.152, 0.74, a);
  }
  return o.geo();
}
function flower(color, sunflower = false) {
  const o = new Sculpture(),
    h = sunflower ? 1.52 : 0.42;
  o.part('stem', 0x51872e, 0, h * 0.49, 0, sunflower ? 0.04 : 0.014, h, sunflower ? 0.04 : 0.014);
  for (const s of [-1, 1])
    o.part(
      'peb',
      0x75ad26,
      0.072 * s * h * 2.3,
      0.44 * h + s * 0.049,
      0,
      0.305 * h,
      0.094 * h,
      0.14 * h,
      0,
      0.36,
      s * 0.56,
    );
  const n = sunflower ? 12 : 6,
    tilt = sunflower ? 1.23 : 0.79,
    r = sunflower ? 0.27 : 0.093;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      x = r * sin(a),
      z = r * cos(a),
      q = new T.Quaternion().setFromEuler(new T.Euler(-tilt, a, 0, 'XYZ'));
    o.part(
      'peb',
      color,
      x,
      h + z * sin(tilt),
      z * cos(tilt),
      r * (sunflower ? 0.327 : 0.64),
      r * 0.35,
      r * 0.92,
      q,
    );
  }
  o.part(
    'ball',
    sunflower ? 0x9f5525 : 0xffb218,
    0,
    h + 0.021,
    0.032,
    r * (sunflower ? 0.85 : 0.68),
    r * 0.46,
    r * (sunflower ? 0.85 : 0.68),
    -tilt,
  );
  return o.geo();
}
function grass() {
  const pos = [],
    color = [];
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU,
      x = rand() * 0.42 - 0.21,
      z = rand() * 0.42 - 0.21,
      s = 0.021 + rand() * 0.032,
      dx = s * cos(a),
      dz = s * sin(a),
      h = 0.08 + rand() * 0.24;
    pos.push(x + dx, -0.044, z + dz, x + dz * 2, h, z - dx * 2, x - dx, -0.044, z - dz);
    color.push(0.116, 0.313, 0.03, 0.59, 0.79, 0.121, 0.116, 0.313, 0.03);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  const n = new Float32Array(pos.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new T.BufferAttribute(n, 3));
  return g;
}
function shrub() {
  const o = new Sculpture();
  for (let j = 0; j < 5; j++)
    o.part(
      'ball',
      [0x4d9c2a, 0x80bb2b, 0x6ab62a, 0x479b39, 0x88c734][j],
      0.52 * sin(j * 2),
      0.32 + rand() * 0.24,
      0.43 * cos(j * 2),
      0.74,
      0.52 + rand() * 0.45,
      0.69,
      0,
      j,
    );
  return o.geo();
}
export function flora(scene, blocks, shade) {
  const { put, finish } = batches(scene);
  const trees = {};
  for (const type of ['pine', 'apple', 'oak', 'sakura']) trees[type] = tree(type);
  const mush = mushroom(),
    bush = shrub(),
    rock = new Sculpture().part('ball', 0xffffff, 0, -0.03, 0, 0.97, 0.82, 0.82, 0.21, 0.04, 0.27).geo();
  const blocked = (x, z, r) =>
    Math.hypot(x - mine.mouth.x, z - mine.mouth.z) < 6.8 + r ||
    (x > 57 && Math.abs(z + 48) < 2.1 + r) ||
    buildings.some(([, cx, cz, , cr]) => Math.hypot(x - cx, z - cz) < cr + r + 1.4) ||
    honeySpots.some(([cx, cz]) => Math.abs(x - cx) < r + 0.9 && Math.abs(z - cz) < r + 0.9) ||
    places.some((p) => Math.hypot(x - p.x, z - p.z) < r + 2);
  function plant(type, x, z, s) {
    const y = ground(x, z),
      pine = type === 'pine';
    put(
      trees[type],
      x,
      y - 0.05,
      z,
      s,
      rand() * TAU,
      120,
      true,
      pick([0xffffff, 0xfff7de, 0xd8f5ed, 0xfeffdf]),
    );
    blocks.push([x, z, 0.35 * s, y + 6 * s, pine ? 1.2 * s : 2.32 * s, y + (pine ? 1.2 : 2.14) * s]);
    shade.push([x, z, (pine ? 2.6 : 3.4) * s, 0.44], [x, z, s, 0.52]);
  }
  const planted = [
    ['apple', -7.92, 28.8, 1.19],
    ['oak', 8.45, 31, 1.26],
    ['apple', -11.5, 18, 0.9],
    ['pine', -15.8, 15, 1.3],
    ['pine', -18.8, 18, 1.06],
    ['oak', -21.4, 14.5, 1.2],
    ['apple', -20, 1, 0.8],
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
    if (blocks.some(([cx, cz]) => Math.abs(x - cx) < 3.95 && Math.abs(z - cz) < 3.95)) continue;
    if (grove && rand() < 0.53) {
      const s = 1 + rand() * 2.8,
        y = ground(x, z);
      put(mush, x, y, z, s, rand(), 80);
      blocks.push([x, z, 0.24 * s, y + 1.53 * s]);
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
  const flowers = [0xfffef3, 0xffc500, 0xff7069, 0xc68aff].map((c) => flower(c)),
    sun = flower(0xffb007, true),
    blades = grass();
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
    if (s > 0.6) blocks.push([x, z, s * 0.72, y + s * 0.67]);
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
      put(flowers[k], u, h - 0.024, v, size, angle, 31, false);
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
  for (let i = 0; i < 52000; i++) {
    const x = rand() * 180 - 90,
      z = rand() * 180 - 90,
      y = ground(x, z);
    if (y < 0.68 || road(x, z) < -0.17) continue;
    put(blades, x, y, z, 0.6 + rand() * 0.77, rand() * TAU, 24, false, pick([0xffeed2, 0xc7e86e, 0xfaffdc]));
  }
  for (let i = 0; i < 3300; i++) {
    const x = rand() * 120 - 60,
      z = rand() * 108 - 54,
      y = ground(x, z);
    if (y < 0.5 || road(x, z) > 0.2) continue;
    const s = 0.05 + rand() * 0.119;
    put(rock, x, y, z, s, rand() * TAU, 22, false, 0xffedbe, s * 0.32, s * 0.68);
  }
  return finish();
}
