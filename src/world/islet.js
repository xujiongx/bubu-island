import * as T from 'three';
import { Sculpture } from '../render/art.js';
import { seed, smooth } from '../shared/math.js';
import { keepInView } from '../render/sight.js';
import { cx, cz, half, count, plateau, samples, isletGround, terrace, shopPath } from './isletGround.js';
import { createBoutique } from '../features/wardrobe/house.js';

const { sin, cos, hypot, PI } = Math;

function groundMesh(rand, shadows) {
  const geo = new T.PlaneGeometry(2 * half, 2 * half, count, count).rotateX(-PI / 2);
  const pos = geo.attributes.position,
    colors = new Float32Array(pos.count * 3);
  const grass = new T.Color(0x82c03a),
    sand = new T.Color(0xffce7d),
    wet = new T.Color(0xeaa96b);
  const col = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = samples[i];
    pos.setY(i, h);
    const d = hypot(x - 3, z),
      grain = rand() - 0.5;
    const variation =
      0.19 * sin(0.61 * x + 0.44 * z) +
      0.23 * sin(x * 0.78 - z * 0.6) +
      0.075 * sin(x * 2.5 + z * 1.1) +
      grain * 0.2;
    const path = Math.min(
      d - 3.68,
      Math.max(Math.abs(z + 0.24 * sin(x * 0.94)) - 1.85, x - 2.5),
      shopPath(x, z),
    );
    const fringe = smooth(0.52, 0.84, h + variation * 0.55) * smooth(-0.45, 0.45, path + variation * 0.84);
    const shellRing = 1 - smooth(0.07, 0.29, Math.abs(d - 3.48));
    col
      .copy(sand)
      .lerp(wet, 1 - smooth(0.0, 0.21, h))
      .lerp(grass, fringe);
    col.multiplyScalar(1 + variation * 0.21 + grain * 0.05 + shellRing * 0.27);
    for (const [sx, sz, r, amount] of shadows) {
      const rr = ((x - sx) ** 2 + (z - sz) ** 2) / (r * r);
      if (rr < 1) col.multiplyScalar(1 - amount * (1 - rr) ** 2);
    }
    col.toArray(colors, 3 * i);
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const cells = [];
  for (let i = 0; i < geo.index.count; i += 3) {
    const a = geo.index.getX(i),
      b = geo.index.getX(i + 1),
      c = geo.index.getX(i + 2);
    if (Math.max(samples[a], samples[b], samples[c]) >= 0) cells.push(a, b, c);
  }
  geo.setIndex(cells);
  const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  return m;
}

// Five-pointed carved star. Two pyramidal fans meet around a faceted gold rim.
function star(x, y, z, r, tilt, flat = false) {
  const b = new Sculpture();
  const point = (u, v, w, color) => {
    b.pos.push(u, v, w);
    b.col.push(...new T.Color(color).toArray());
  };
  point(0, 0, 0.33, 0xffff8e);
  point(0, 0, -0.33, 0xff9534);
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5,
      d = i % 2 ? 0.52 : 1;
    point(d * sin(a), d * cos(a), 0.078, flat ? 0xff672e : 0xffc421);
    point(d * sin(a), d * cos(a), -0.078, flat ? 0xff5424 : 0xe77b1c);
    const p = 2 + i * 2,
      q = 2 + ((i + 1) % 10) * 2;
    b.idx.push(0, q, p, 1, p + 1, q + 1, p, q, q + 1, p, q + 1, p + 1);
  }
  const g = b.geo().deleteAttribute('normal').toNonIndexed();
  g.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    emissive: flat ? 0x0 : 0xffb119,
    emissiveIntensity: 0.15,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(r);
  mesh.rotation.set(flat ? -PI / 2 : 0, flat ? 0 : -PI / 2, tilt, 'YXZ');
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function palms(b, leaves, rand, block, x, y, z, h, bend) {
  const trunk = (t) => [x + 0.38 * sin(t * PI), y - 0.16 + h * t, z + bend * (0.63 * t + 0.37 * t * t)];
  const n = Math.round(h * 2.3);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    b.beam('beam', [0xad6036, 0xbf7846, 0xce824b][i % 3], trunk(t), trunk((i + 1.44) / n), 0.35 - 0.16 * t);
  }
  b.part('ball', 0x9d592d, x, y + 0.12, z, 0.48, 0.43, 0.47);
  block(x, z, 0.35, y + h + 1.4, 1.45, y + h - 1.3);
  const [u, v, w] = trunk(1);
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4 + 0.13 * x,
      p = k > 6 ? 1 : 0;
    const length = (p ? 2.24 : 3.08) * (0.96 + rand() * 0.24);
    const pitch = 0.85 + p * 0.4 + rand() * 0.38;
    const hue = [0x247e4d, 0x369a45, 0x52ad3f, 0x4aab43, 0x84c73c, 0x9bd941][Math.floor(rand() * 3) + p * 3];
    const start = leaves.pos.length / 3;
    for (let j = 0; j <= 9; j++) {
      const t = j / 9,
        s = length * t,
        width = 0.23 * length * Math.sin(t * PI) ** 0.7 * (j % 2 ? 0.89 : 1);
      const mid = v + 0.18 + pitch * sin(t * 2.91) + t * t * (p ? 0.23 : -0.97),
        light = 1.28 - 0.55 * t;
      for (const side of [-1, 0, 1]) {
        const extent = s + Math.abs(side) * width * 0.42;
        leaves.pos.push(
          u + sin(a) * extent + cos(a) * width * side,
          mid - 0.46 * width * Math.abs(side),
          w + cos(a) * extent - sin(a) * width * side,
        );
        leaves.col.push(...new T.Color(hue).multiplyScalar(light * (side ? 0.75 : 1.36)).toArray());
      }
      if (j === 0) continue;
      const f = start + j * 3;
      leaves.idx.push(f - 3, f, f + 1, f - 3, f + 1, f - 2, f - 2, f + 1, f + 2, f - 2, f + 2, f - 1);
    }
  }
  for (let k = 0; k < 5; k++) {
    const a = 2.4 * k;
    b.part(
      'ball',
      k % 2 ? 0xb56a21 : 0x95501e,
      u + 0.35 * sin(a),
      v - 0.1 + 0.13 * cos(a * 4),
      w + 0.39 * cos(a),
      0.31,
      0.4,
      0.31,
      0.32,
      a,
    );
  }
}

function shell(b, x, y, z, s, yaw, open = 0) {
  const pink = [0xf68487, 0xffa19c, 0xffb8b0, 0xffc7b4];
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.26;
    const r = s * (0.59 - 0.07 * Math.abs(a));
    const u = sin(a) * r,
      v = cos(a) * r;
    const q = new T.Quaternion().setFromEuler(new T.Euler(open - PI / 2, yaw, -a, 'YXZ'));
    b.part(
      'ball',
      pink[(4 - Math.abs(i)) % 4],
      x + u * cos(yaw) - v * cos(open) * sin(yaw),
      y + v * sin(open),
      z - u * sin(yaw) - v * cos(open) * cos(yaw),
      0.196 * s,
      r,
      0.157 * s,
      q,
    );
  }
  b.part('ball', 0xffd7b8, x, y, z, 0.39 * s, 0.18 * s, 0.25 * s, 0, yaw);
}

function gate(b, root, block, shadows) {
  const x = 7.34,
    y = 1.21,
    r = 3.57,
    top = y + 2.06;
  const colors = [0xffac9e, 0xf9918a, 0xffc0a7],
    gold = 0xf9b641,
    ivory = 0xffedc4;
  for (const side of [-1, 1]) {
    const z = side * r;
    block(x, z, 0.62, top + 1.1);
    shadows.push([x, z, 1.82, 0.38]);
    b.part('disc', 0xe0956d, x, y - 0.14, z, 0.82, 0.94, 0.82);
    b.part('disc', ivory, x, y + 0.34, z, 0.85, 0.24, 0.85);
    b.part('disc', gold, x, y + 0.52, z, 0.71, 0.16, 0.71);
    b.part('disc', colors[0], x, y + 1.25, z, 0.585, 1.44, 0.58);
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5;
      b.part('disc', colors[2], x + 0.505 * sin(a), y + 1.2, z + 0.505 * cos(a), 0.118, 1.37, 0.118);
    }
    b.part('disc', gold, x, top - 0.24, z, 0.71, 0.15, 0.71);
    b.part('disc', ivory, x, top - 0.085, z, 0.79, 0.23, 0.79);
    shell(b, x - 0.61, y + 0.24, z, 1.17, -PI / 2, 1.28);
    b.part('orb', 0xffefe0, x - 0.94, y + 0.58, z, 0.214);
  }
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * PI) / n,
      vy = sin(a),
      vz = cos(a);
    for (const [radius, thick, breadth, color] of [
      [r, 0.89, 1.01, colors[i % 3]],
      [r + 0.46, 0.22, 1.14, ivory],
      [r - 0.476, 0.15, 1.1, gold],
    ]) {
      b.part(
        'box',
        color,
        x,
        top + vy * radius,
        vz * radius,
        breadth,
        2.16 * radius * Math.tan((0.5 * PI) / n),
        thick,
        -a,
      );
    }
    b.part('orb', ivory, x - 0.51, top + r * vy, r * vz, 0.2, 0.206, 0.206);
  }
  const crest = top + r;
  shell(b, x - 0.55, crest - 0.88, 0, 2.18, -PI / 2, 1.34);
  const charm = star(x - 0.96, crest + 0.09, 0, 1.1, 0);
  root.add(charm);
  return charm;
}

function hibiscus(b, rand, x, y, z, size) {
  const tint = [0xff5361, 0xff7743, 0xffecbc, 0xffdf91, 0xff75ae][Math.floor(rand() * 5)];
  const h = 0.56 * size;
  for (let i = 0; i < 5; i++) {
    const a = i * PI * 0.4;
    b.part(
      'peb',
      i % 2 ? 0x5dbf49 : 0x359b56,
      x + h * 0.42 * sin(a),
      y + h * 0.31,
      z + h * 0.42 * cos(a),
      h * 0.23,
      h * 0.19,
      h * 0.67,
      -0.69,
      a,
    );
    b.part(
      'peb',
      tint,
      x + h * 0.31 * sin(a),
      y + h,
      z + h * 0.31 * cos(a),
      0.238 * h,
      0.17 * h,
      0.425 * h,
      -0.43,
      a,
    );
  }
  b.part('ball', 0xffbd17, x, y + h * 1.08, z, 0.18 * h, 0.24 * h, 0.18 * h);
}

export function createIslet(scene, blocks) {
  const rand = seed(61438),
    root = new T.Group(),
    shadows = [];
  const b = new Sculpture(),
    leaves = new Sculpture(),
    small = new Sculpture();
  const at = (x, z) => isletGround(x + cx, z + cz);
  const block = (x, z, ...data) => blocks.push([x + cx, z + cz, ...data]);
  root.position.set(cx, 0, cz);
  root.name = '星贝岛';
  const charm = gate(b, root, block, shadows);
  const shopTick = createBoutique(root, block, shadows);
  for (const [x, z, h, bend] of [
    [-6.1, -5.53, 5.37, -0.86],
    [-5.3, 5.9, 6.02, 0.92],
    [-0.3, 9.57, 4.82, -1.17],
    [-5.56, -9.37, 4.68, -0.64],
    [5.47, -8.6, 5.89, -0.84],
    [6.5, 7.78, 5.34, 1.21],
    [10.67, -5.83, 4.37, 1.12],
  ]) {
    palms(b, leaves, rand, block, x, at(x, z), z, h, bend);
    shadows.push([x, z, 1.6, 0.44]);
  }
  const leafGeo = leaves.geo().deleteAttribute('normal');
  leafGeo.computeVertexNormals();
  const leafMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  leafMat.onBeforeCompile = keepInView;
  const canopy = new T.Mesh(leafGeo, leafMat);
  canopy.receiveShadow = canopy.castShadow = true;
  root.add(canopy);
  for (const [x, z, r] of [
    [-11.5, 5.5, 1],
    [-11.8, -4.8, 0.79],
    [-9.5, 10.7, 1.26],
    [-7, -11, 0.86],
    [-2, 13.1, 1.47],
    [3, -11.9, 1.16],
    [9, 8.9, 1.23],
    [12.3, -4.1, 1.44],
    [13.4, 2.95, 0.95],
  ]) {
    const h = at(x, z);
    b.part('ball', 0xad9381, x, h + 0.14, z, r, r * 0.94, r * 0.91, 0.23, x * 0.67, 0.04);
    block(x, z, r * 0.77, h + r * 0.92);
    shadows.push([x, z, r * 1.64, 0.43]);
    for (let k = 1; k <= 3; k++) {
      const a = k * 2.43,
        u = x + r * sin(a),
        v = z + r * cos(a),
        s = (0.31 + rand() * 0.25) * r;
      b.part('ball', k % 2 ? 0xd6ae87 : 0xc69876, u, at(u, v), v, s, s * 0.79, s * 0.94, a);
      shadows.push([u, v, s * 1.4, 0.39]);
    }
  }
  // Low flowering bushes on either side of the sand path, no obstacles around the rescue circle.
  for (let i = 0; i < 56; i++) {
    const x = rand() * 18 - 7,
      z = (3.5 + rand() * 6.83) * (i % 2 ? 1 : -1),
      r = 0.49 + rand() * 0.62;
    const h = at(x, z);
    if (h < 0.66 || hypot(x - 3, z) < 4.72 || terrace(x, z) < r || shopPath(x, z) < r) continue;
    b.part('ball', i % 2 ? 0x58b942 : 0x379957, x, h + 0.26 * r, z, r, 0.72 * r, r);
    b.part(
      'ball',
      i % 2 ? 0x86ce32 : 0x70c144,
      x - 0.39 * r,
      h + 0.54 * r,
      z - 0.16 * r,
      r * 0.68,
      0.58 * r,
      0.74 * r,
    );
    shadows.push([x, z, r * 1.53, 0.34]);
  }
  for (let j = 0; j < 123; j++) {
    const x = rand() * 18 - 8.24,
      z = (2.33 + rand() * 7.8) * (j % 2 ? 1 : -1);
    const h = at(x, z);
    if (h < 0.45 || hypot(x - 3, z) < 4.09) continue;
    const size = 0.63 + rand() * 0.67;
    if (terrace(x, z) < 0.4 || shopPath(x, z) < 0.4) {
      rand(); // Keep the seeded layout beyond the shop garden unchanged.
      continue;
    }
    hibiscus(small, rand, x, h, z, size);
    shadows.push([x, z, 0.58, 0.26]);
  }
  for (let i = 0; i < 21; i++) {
    const a = i * 2.46,
      r = 10.9 + 1.96 * rand(),
      x = sin(a) * r,
      z = cos(a) * r;
    const y = at(x, z);
    if (y < 0.11 || Math.abs(z) < 2.68) continue;
    shell(small, x, y + 0.055, z, 0.54 + rand() * 0.38, rand() * 2 * PI, 0.16);
    shadows.push([x, z, 0.79, 0.23]);
  }
  const fish = star(0, 0, 0, 0.38, 0, true);
  for (const [x, z] of [
    [-10.75, -2.73],
    [-9.76, 3.18],
    [-12.85, 2.35],
    [-4, -13],
    [11, 4.2],
    [6.4, 11.1],
  ]) {
    const a = fish.clone();
    a.position.set(x, at(x, z) + 0.08, z);
    a.rotation.z = rand() * PI;
    root.add(a);
    shadows.push([x, z, 0.51, 0.37]);
  }
  for (let i = 0; i < 440; i++) {
    const a = rand() * 2 * PI,
      r = rand() * 14.63,
      x = sin(a) * r,
      z = cos(a) * r,
      y = at(x, z);
    if (y < 0.06 || hypot(x - 3, z) < 3.62) continue;
    const s = 0.043 + 0.076 * rand();
    if (terrace(x, z) < 0.21 || shopPath(x, z) < 0.034) continue;
    small.part('peb', i % 3 === 1 ? 0xe2a75e : 0xffeabb, x, y + 0.009, z, s, s * 0.26, s * 0.75, 0, a);
  }
  const pearls = new Sculpture();
  for (let i = 0; i < 44; i++) {
    const a = (2 * PI * i) / 44;
    pearls.part(
      'ball',
      i % 4 === 0 ? 0xffc44e : 0xfff2cd,
      3 + 3.46 * sin(a),
      plateau - 0.021,
      3.46 * cos(a),
      i % 4 === 0 ? 0.138 : 0.094,
      0.072,
      i % 4 === 0 ? 0.138 : 0.094,
    );
  }
  root.add(groundMesh(rand, shadows), b.mesh(), small.mesh(false), pearls.mesh(false));
  scene.add(root);
  return (t, night, player) => {
    shopTick(t, night, player);
    charm.rotation.z = 0.08 * sin(1.65 * t);
    charm.material.emissiveIntensity = 0.25 + 0.12 * sin(2.6 * t) + 0.58 * night;
  };
}
