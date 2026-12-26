import { Sculpture } from '../render/art.js';
import { sprigs } from './canopy.js';
import { causeway } from './frontier.js';
import { finish, timber } from './surfaces.js';
import { TAU, cos, sin, seed } from '../shared/math.js';

export function boardwalks(scene, blocks) {
  const rand = seed(552);
  for (const dir of [-1, 1]) {
    const start = dir < 0 ? 90 : 84,
      walkway = new Sculpture(),
      end = 146;
    const y = (d) => causeway(0, d * dir);
    for (let d = start; d < end; d += 0.5) {
      walkway.finish = finish.wood;
      walkway.part(
        'box',
        [0xae6944, 0xc98452, 0xd29860][Math.floor(rand() * 3)],
        0,
        y(d + 0.25) - 0.087,
        (d + 0.25) * dir,
        4.76 + rand() * 0.1,
        0.174,
        0.49,
        -dir * Math.atan((y(d + 0.5) - y(d)) * 2),
      );
      walkway.finish = finish.metal;
      for (const k of [-1, 1])
        walkway.part('disc', 0x664534, k * 1.92, y(d + 0.25), dir * (d + 0.25), 0.038, 0.02, 0.038);
    }
    for (const side of [-1, 1])
      for (let d = start + 1; d < end - 1; d += 4) {
        const h = y(d),
          x = side * 2.18,
          z = d * dir;
        blocks.push([x, z, 0.137, h + 1.04]);
        walkway.finish = finish.wood;
        walkway.part('beam', 0x82472c, x, (h - 3) / 2, z, 0.18, h + 5.1, 0.18);
        walkway.finish = finish.metal;
        walkway.part('disc', 0x456563, x, h + 1.03, z, 0.143, 0.12, 0.143);
        walkway.part('disc', 0xffca69, x, h + 1.115, z, 0.126, 0.059, 0.126);
        walkway.finish = finish.fabric;
        for (let j = 0; j < 4; j++)
          walkway.part('hoop', 0xe8c587, x, h + 0.7 + j * 0.05, z, 0.147, 0.21, 0.147);
        if (d + 4 >= end - 1) continue;
        const point = (t) => [x, 0.79 + h + (y(d + 4) - h) * t - 0.22 * sin(Math.PI * t), dir * (d + 4 * t)];
        for (let j = 0; j < 8; j++) walkway.beam('disc', 0xf2c286, point(j / 8), point((j + 1) / 8), 0.04);
        blocks.push([x, dir * (d + 2), 2.01, h + 0.91, null, null, { hx: 0.05, hz: 2, yaw: 0 }]);
      }
    const mesh = walkway.mesh(true, timber);
    mesh.name = dir < 0 ? '天阶长桥' : '萤石长桥';
    scene.add(mesh);
  }
}

// Layered, undercut sandstone with alternating bands of iron-rich sediment.
export function hoodoo() {
  const o = new Sculpture(),
    cols = 13;
  for (const [i, [height, r]] of [
    [-1.8, 1.15],
    [0.1, 1],
    [0.9, 0.87],
    [1, 0.99],
    [1.3, 0.98],
    [1.42, 0.75],
    [1.96, 0.62],
    [2.6, 0.46],
    [2.69, 0.87],
    [2.9, 0.96],
    [3, 1.05],
    [3.35, 1.06],
    [3.54, 0.79],
    [3.6, 0.02],
  ].entries()) {
    for (let j = 0; j < cols; j++) {
      const a = (j * TAU) / cols,
        radius = r * (1 + 0.114 * cos(3 * a) + 0.074 * sin(7 * a + height));
      const v =
        (0.8 + 0.13 * cos(i * 6.4 + j * 0.35) + 0.07 * sin(j * 4 + i * 2)) *
        (i === 7 ? 0.49 : i === 3 || i === 10 ? 1.14 : 1);
      o.pos.push(
        radius * sin(a) + height * 0.085,
        height + 0.08 * cos(a * 3 + height * 0.22),
        radius * cos(a) * 0.84,
      );
      o.col.push(0.83 * v, 0.32 * v * v, 0.127 * v * v);
      const k = i * cols + j,
        l = i * cols + ((j + 1) % cols);
      if (i) o.idx.push(k - cols, l - cols, k, k, l - cols, l);
    }
  }
  const geo = o.geo();
  geo.deleteAttribute('normal');
  geo.computeVertexNormals();
  return geo;
}
export function cactus() {
  const o = new Sculpture();
  for (const [x, b, h, r] of [
    [0, -0.24, 2.46, 0.22],
    [0.45, 0.81, 1.7, 0.135],
    [-0.49, 1.12, 2.12, 0.14],
  ]) {
    if (x) o.beam('beam', 0x578454, [0, b, 0], [x, b + 0.16, 0], r);
    o.part('disc', 0x3f845a, x, (h + b) / 2, 0, r, h - b, r);
    o.part('orb', 0x6da15d, x, h, 0, r, 0.18, r);
    for (let j = 0; j < 9; j++) {
      const a = (j * TAU) / 9,
        u = x + r * sin(a),
        v = r * cos(a);
      o.part('stem', 0x87ad61, u, (h + b) / 2, v, 0.013, h - b, 0.013);
      for (let k = 1; k <= 4; k++) o.part('peb', 0xffd59d, u, b + ((h - b) * k) / 5, v, 0.015, 0.039, 0.017);
    }
    for (let k = 0; k < 6; k++)
      o.part('peb', 0xff4663, x + 0.07 * cos(k), h + 0.2, 0.07 * sin(k), 0.062, 0.09, 0.046, 0.57, -k);
    o.part('fruit', 0xffc64e, x, h + 0.23, 0, 0.059);
  }
  return o.geo();
}
export function palm() {
  const o = new Sculpture();
  const trunk = (t) => [0.73 * t * t, 5.7 * t - 0.45, 0.18 * sin(4 * t)];
  for (let j = 0; j < 21; j++)
    o.beam('beam', j % 2 ? 0x8d5539 : 0xab7144, trunk(j / 21), trunk((j + 1) / 21), 0.24 - j * 0.004);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      len = 2.45 + sin(i * 4) * 0.63,
      tall = 2.63 + i * 0.12;
    const leaf = (t) => [0.73 + len * sin(a) * t, 5.25 + tall * t - 3.36 * t * t, len * cos(a) * t - 0.12];
    for (let j = 0; j < 10; j++) {
      const b = leaf(j * 0.1),
        tip = leaf(j * 0.1 + 0.16);
      o.beam('stem', 0x99aa52, b, leaf((j + 1) * 0.1), 0.032);
      for (const side of [-1, 1]) {
        const w = side * (0.19 + 0.34 * sin(j * 0.39));
        const k = o.pos.length / 3;
        o.pos.push(...b, ...leaf((j + 1) / 10), tip[0] + w * cos(a), tip[1] - 0.25, tip[2] - w * sin(a));
        o.col.push(0.1, 0.27, 0.046, 0.16, 0.41, 0.04, 0.3, 0.5, 0.07);
        o.idx.push(k, k + 1, k + 2);
      }
    }
  }
  for (let j = 0; j < 5; j++)
    o.part('fruit', 0x865235, 0.73 + 0.22 * cos(j * 1.3), 5.11, -0.1 + 0.22 * sin(j * 1.3), 0.15, 0.22, 0.15);
  const g = o.geo().deleteAttribute('normal');
  g.computeVertexNormals();
  return g;
}
export function lotus() {
  const o = new Sculpture();
  for (let j = 0; j < 4; j++) {
    const s = 0.26 + 0.1 * sin(j);
    o.part(
      'disc',
      j % 2 ? 0x72954a : 0x59925d,
      0.61 * cos(j * 1.85),
      0,
      0.61 * sin(j * 1.85),
      s,
      0.018,
      s * 0.94,
    );
  }
  for (let j = 0; j < 13; j++)
    o.part(
      'peb',
      j < 7 ? 0xff95b8 : 0xffebe1,
      0.11 * sin(j * 2.4),
      0.11,
      0.11 * cos(j * 2.4),
      0.07,
      0.042,
      0.142,
      0.5 + j * 0.042,
      j * 2.4,
    );
  o.part('fruit', 0xffca59, 0, 0.14, 0, 0.064);
  return o.geo();
}
export function silhouette(pine) {
  const o = new Sculpture(),
    rand = seed(pine ? 49621 : 33744);
  o.part('beam', 0x60412b, 0, 1.95, 0, 0.25, 4.9, 0.25);
  const leaves = sprigs(o, false);
  for (let j = 0; j < 54; j++) {
    const t = j / 54,
      a = j * 2.4;
    if (pine) {
      const length = 2.2 - 1.6 * t;
      leaves.add(
        [0, 1.6 + 5 * t, 0],
        a,
        1.15 * t - 0.87 + rand() * 0.58,
        length,
        length * 1.29,
        t < 0.5 ? 0x38654d : 0x63995b,
      );
    } else {
      const r = 1.15 * (1 - t * t),
        base = 3 + 2.45 * t;
      leaves.add(
        [sin(a) * r, base, cos(a) * r],
        a + rand() - 0.5,
        rand() * 2.2 - 1.12 + t,
        1.83,
        2.12,
        t < 0.4 ? 0x517b38 : 0x93b54d,
      );
    }
  }
  return leaves.geo();
}
