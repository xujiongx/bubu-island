import { Group, MeshBasicMaterial } from 'three';
import { Sculpture } from '../render/art.js';
import { cos, PI, seed, sin, TAU } from '../shared/math.js';
import { camps, outerGround } from './frontier.js';
import { finish, timber } from './surfaces.js';

const oak = 0x9a6039,
  dark = 0x583a32,
  bronze = 0x895637,
  brass = 0xe6a847,
  gold = 0xffdb85,
  teal = 0x277c7b,
  red = 0xb4422d,
  ivory = 0xffedce;
const sides = [-1, 1];

// Local footprints are cheap to register even if nobody visits the site.
// x, z, radius (or box half-width), height, optional half-depth. The centre
// strip stays clear for the pair, including their arrival and camera boom.
const plans = {
  cedars: [
    grove,
    [
      [-3.45, -8, 0.81, 4.6, 0.81],
      [3.45, -8, 0.81, 4.6, 0.81],
      [4.1, -3, 1, 1.52],
      [-5, -3, 0.78, 1.45, 0.78],
    ],
  ],
  wind: [
    ridge,
    sides.flatMap((d) => [
      [d * 3.65, -8, 0.41, 5.8],
      [d * 5, -5, 0.41, 4.7],
      [d * 6, -2, 0.41, 3.6],
    ]),
  ],
  fen: [
    ferry,
    [
      [4.7, -5.4, 1.15, 0.88, 2.53],
      [-4.56, -5.1, 1.65, 0.01, 3.49],
      ...[-6, -3.12].flatMap((x) =>
        [-8.38, -5.1, -1.82].map((z) => [x, z, 0.18, x > -4 && z < -8 ? 4.4 : 1.2]),
      ),
      [3.68, -8.6, 0.19, 4.4],
    ],
  ],
  dunes: [
    sunGate,
    [
      [-3.85, -8, 1.13, 6.6, 1.13],
      [3.85, -8, 1.13, 6.6, 1.13],
      [-6.4, -3.1, 1.25, 4.8],
      [5.9, -3.15, 1.07, 2.53],
    ],
  ],
  tide: [
    beacon,
    [
      [-4.55, -7.5, 1.85, 7.53],
      [4.72, -6.4, 0.37, 5.74],
      [5.1, -3.2, 1.13, 1.94],
      [-4.5, -2.6, 0.31, 1.28],
    ],
  ],
  ice: [
    pass,
    [
      [-4.6, -7, 1.85, 5.6],
      [5.2, -8, 1.45, 3.7],
      [4, -3.4, 0.94, 2.36],
      [-5.4, -2, 0.85, 2.2],
    ],
  ],
  prairie: [
    mill,
    [
      [-4.5, -7.75, 1.58, 5.9, 1.37],
      [4.9, -7.5, 2.15, 1.38, 0.19],
      [4.2, -5.7, 0.74, 1.4],
      [6, -5.38, 0.67, 1.21],
    ],
  ],
};

function band(o, x, y, z, radius, height, color = brass) {
  o.part('disc', color, x, y, z, radius, height, radius);
}

function rope(o, a, b, sag) {
  o.finish = finish.fabric;
  const point = (u) => a.map((v, j) => v + (b[j] - v) * u - (j === 1 ? sin(PI * u) * sag : 0));
  for (let i = 0; i < 16; i++) o.beam('disc', 0xb88f55, point(i / 16), point((i + 1) / 16), 0.029);
  return point;
}

function lantern(o, lit, x, y, z) {
  o.finish = finish.metal;
  for (const d of sides) band(o, x, y + 0.2 * d, z, 0.197, 0.065, bronze);
  o.part('cap', 0x43545b, x, y + 0.292, z, 0.25, 0.14, 0.25);
  for (const u of sides)
    for (const v of sides) o.part('box', bronze, x + 0.12 * u, y, z + 0.12 * v, 0.029, 0.43, 0.029);
  lit.part('disc', 0xffc15b, x, y, z, 0.151, 0.38, 0.151);
  band(lit, x, y, z, 0.16, 0.12, 0xffeda0);
}

function grove(o, lit, moving) {
  const rand = seed(172);
  const slate = [0x768781, 0x948d75, 0xb5b297, 0x677f73];
  o.finish = finish.stone;
  for (const [x, z, courses] of [
    [-3.45, -8, 7],
    [3.45, -8, 7],
    [-5, -3, 3],
  ]) {
    for (let i = 0; i < courses; i++) {
      const width = i === 0 || i === courses - 1 ? 1.56 : 1.28;
      o.part('box', slate[i % 4], x, 0.23 + i * 0.47, z, width, 0.464, width, 0, rand() * 0.06);
      o.part('box', 0x657b51, x - 0.41, 0.244 + i * 0.47, z + width / 2, 0.16, 0.45, 0.09);
    }
    if (courses > 3) {
      o.part('box', 0x415c56, x, 1.85, z + 0.699, 0.56, 1.46, 0.072);
      for (const d of sides)
        o.part('box', brass, x, 1.85 + d * 0.35, z + 0.74, 0.32, 0.32, 0.07, 0, 0, PI / 4);
    }
  }
  for (let i = 0; i < 19; i++) {
    const a = ((i + 0.5) / 19) * PI,
      x = 3.45 * cos(a),
      y = 3.29 + 3.45 * sin(a);
    o.part('box', slate[(i + 1) % 4], x, y, -8, i === 9 ? 1.62 : 1.09, 0.571, 1.19, 0, 0, a);
    o.part('box', 0x597746, x + 0.53 * cos(a), y + 0.53 * sin(a), -8, 0.112, 0.66, 1.25, 0, 0, a);
    const vine = 3 + Math.floor(rand() * 9);
    for (let j = 0; j < vine; j++) {
      const u = x + 0.49 * cos(a) + sin(j * 1.8) * 0.1;
      o.part(
        'peb',
        j % 2 ? 0x538134 : 0x82a64c,
        u,
        y + 0.52 * sin(a) - 0.112 * j,
        -7.35,
        0.155,
        0.128,
        0.082,
        0,
        0,
        sin(j * 1.8),
      );
    }
  }
  // The gnomon and hour lines are actual solids so the sun casts a shadow.
  for (const [y, r, h] of [
    [0.12, 1, 0.24],
    [0.42, 0.74, 0.36],
    [0.85, 0.53, 0.58],
    [1.22, 0.92, 0.18],
  ])
    band(o, 4.1, y, -3, r, h, 0xbcbba0);
  o.finish = finish.metal;
  band(o, 4.1, 1.34, -3, 1.01, 0.1, bronze);
  band(o, 4.1, 1.4, -3, 0.95, 0.026, 0x357773);
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48;
    o.part(
      'box',
      gold,
      4.1 + 0.76 * sin(a),
      1.42,
      -3 + 0.76 * cos(a),
      0.026,
      0.022,
      i % 4 ? 0.1 : 0.32,
      0,
      a,
    );
  }
  o.beam('box', brass, [4.1, 1.4, -3.34], [4.1, 1.96, -2.87], 0.096, 0.126);
  lit.part('orb', gold, 0, 6.61, -7.25, 0.28);
  moving.finish = finish.metal;
  moving.part('hoop', brass, 0, 0, 0, 0.59, 0.46, 0.59, PI / 2);
  for (const d of sides) moving.part('cap', brass, 0, d * 0.6, 0, 0.139, 0.74, 0.087, 0, 0, d < 0 ? PI : 0);
  return (m, t) => {
    m.position.set(0, 6.61, -7.22);
    m.rotation.z = t * 0.16;
  };
}

function ridge(o, lit, moving) {
  const flags = [red, teal, 0xe69c30, 0x2d5d80];
  const free = [];
  moving.finish = finish.fabric;
  for (const [i, [x, z, , h]] of plans.wind[1].entries()) {
    o.finish = finish.stone;
    band(o, x, 0.23, z, 0.42, 0.48, 0x948b76);
    o.finish = finish.wood;
    band(o, x, h / 2, z, 0.107, h, oak);
    o.finish = finish.metal;
    for (const height of [0.5, h - 1.38, h - 0.15]) band(o, x, height, z, 0.15, 0.12);
    o.part('cap', brass, x, h + 0.17, z, 0.15, 0.42, 0.15);
    lit.part('orb', gold, x, h + 0.42, z, 0.082);
    for (let j = 0; j < 18; j++) {
      const trim = j === 2 || j === 14;
      const start = moving.pos.length;
      moving.part('box', trim ? gold : flags[i % 4], x + (j + 0.5) * 0.106, h - 0.75, z, 0.106, 1.16, 0.013);
      for (let k = start; k < moving.pos.length; k += 3) {
        const u = (moving.pos[k] - x) / 1.908;
        moving.pos[k + 1] -= (moving.pos[k + 1] - h + 0.75) * 0.51 * u * u + sin(u * PI) * 0.12;
        free.push(Math.min(1, 2 * u));
      }
    }
  }
  const line = rope(o, [-3.65, 4.4, -8], [3.65, 4.4, -8], 0.62);
  for (let i = 1; i < 18; i++) {
    const [x, y, z] = line(i / 18);
    moving.part('cap', flags[i % 4], x, y - 0.24, z, 0.181, 0.49, 0.019, 0, 0, PI);
  }
  const rest = new Float32Array(moving.pos);
  return (m, t, { wind, breeze }) => {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = i * 3,
        x = rest[u],
        y = rest[u + 1];
      const phase = 3.5 * x + 0.42 * y - 3.8 * t - 4 * breeze;
      p.setZ(i, rest[u + 2] + sin(phase) * (0.058 + 0.17 * wind) * (free[i] ?? 0.4));
    }
    p.needsUpdate = true;
    m.geometry.computeVertexNormals();
  };
}

function ferry(o, lit) {
  o.finish = finish.wood;
  for (let i = 0; i < 24; i++) {
    const z = -8.42 + 0.29 * i;
    o.part('box', [oak, 0xbc8853, 0xb17243][i % 3], -4.56, -0.08, z, 3.29, 0.18, 0.28, 0, 0.006 * sin(i));
    for (const x of [-5.81, -3.31]) band(o, x, 0.013, z, 0.032, 0.016, dark);
  }
  for (const [x, z, , h] of plans.fen[1].slice(2)) {
    o.finish = finish.wood;
    band(o, x, h / 2, z, 0.164, h, dark);
    for (let i = 0; i < 4; i++) o.part('hoop', 0xdab274, x, h - 0.22 + i * 0.045, z, 0.18);
    if (h < 2 && x < -4) lantern(o, lit, x, h + 0.23, z);
  }
  const line = rope(o, [-3.12, 4.19, -8.38], [3.68, 4.19, -8.6], 0.49);
  for (let i = 1; i < 6; i++) {
    const [x, y, z] = line(i / 6);
    lantern(o, lit, x, y - 0.35, z);
  }
  for (const z of [-8.38, -5.1]) rope(o, [-6, 0.97, z], [-6, 0.97, z + 3.28], 0.24);
  for (let i = 0; i < 6; i++)
    o.part('hoop', 0xd2a56a, -5.28, 0.049, -3.63, 0.59 - i * 0.078, 0.29, 0.45 - i * 0.055);
  // The beached skiff has individual strakes, seats, gunwales and oars.
  o.finish = finish.wood;
  for (const d of sides) {
    const hull = (i, j) => {
      const u = i / 6 - 1;
      return [4.7 + d * (1 - u * u) * (0.68 + j * 0.086), 0.063 + j * 0.158 + u ** 4 * 0.33, -5.4 + 2.46 * u];
    };
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 5; j++)
        o.beam('disc', [dark, oak, 0xc68c5a, teal, ivory][j], hull(i, j), hull(i + 1, j), 0.097);
    o.part('box', 0xb97f46, 4.7, 0.59, -5.4 + d * 0.81, 1.63, 0.096, 0.38);
    o.beam('disc', 0xd4975a, [4.7 + d * 0.51, 0.78, -6.86], [4.7 - d * 0.73, 0.8, -4], 0.054);
  }
  o.part('leaf', dark, 4.7, 0.1, -5.4, 0.81, 0.16, 2.21);
}

function sunGate(o, lit, moving) {
  const stone = [0xb7572e, 0xca7240, 0xd98744, 0xe5a455, 0xffc77e];
  for (const d of sides) {
    const x = d * 3.85;
    o.finish = finish.stone;
    for (let i = 0; i < 10; i++) {
      const w = 2.25 - 0.074 * i;
      o.part('box', stone[(i * 7) % 5], x, 0.29 + i * 0.59, -8, w, 0.587, w);
    }
    o.part('box', 0xac5431, x, 6.19, -8, 2.14, 0.58, 2.11);
    o.part('box', 0xf8bd7d, x, 6.58, -8, 2.4, 0.205, 2.38);
    o.finish = finish.metal;
    o.part('box', 0x256260, x, 3.24, -6.91, 0.69, 4.28, 0.35);
    for (const sign of sides) o.part('box', brass, x + sign * 0.34, 3.24, -6.71, 0.072, 4.28, 0.054);
    for (let j = 0; j < 7; j++) {
      const y = 1.61 + 0.536 * j;
      o.part('box', gold, x, y, -6.705, 0.3, 0.3, 0.059, 0, 0, PI / 4);
      lit.part('box', 0x5be8be, x, y, -6.662, 0.145, 0.145, 0.05, 0, 0, PI / 4);
    }
  }
  o.finish = finish.stone;
  for (const [x, z, r, h] of plans.dunes[1].slice(2)) {
    for (let i = 0; i < 19; i++) {
      const w = r * (0.7 + 0.24 * cos(i * 0.38) + 0.081 * sin(i * 2.5));
      o.part(
        'disc',
        stone[(i * 3) % 5],
        x + sin(i * 0.42) * 0.18,
        ((i + 0.42) * h) / 19,
        z,
        w,
        h / 18,
        w * 0.88,
        0,
        i * 0.153,
        0.034 * sin(i),
      );
    }
  }
  for (let i = -4; i <= 4; i++) {
    o.part('box', 0xb86839, i * 0.65, 5.86, -8, 0.643, 0.84, 1.14);
    o.part('box', 0xf9b969, i * 0.65, 6.31, -8, 0.641, 0.16, 1.32);
  }
  o.finish = moving.finish = finish.metal;
  o.part('disc', teal, 0, 5.93, -7.29, 1.35, 0.36, 1.35, PI / 2);
  o.part('hoop', bronze, 0, 5.93, -7.08, 1.32, 0.94, 1.32, PI / 2);
  lit.part('orb', 0xffbd39, 0, 5.93, -7, 0.62, 0.62, 0.29);
  moving.part('hoop', gold, 0, 0, 0, 0.62, 0.61, 0.62, PI / 2);
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12;
    moving.part('cap', i % 2 ? brass : gold, sin(a), cos(a), 0, 0.105, i % 2 ? 0.42 : 0.74, 0.082, 0, 0, -a);
  }
  return (m, t) => {
    m.position.set(0, 5.93, -7);
    m.rotation.z = t * 0.092;
  };
}

function beacon(o, lit, moving) {
  const x = -4.55,
    z = -7.5;
  o.finish = finish.stone;
  const limestone = [0xdad4ba, 0xc7bfa6, 0xeee8cc, 0xd5c6ae];
  for (let j = 0; j < 11; j++) {
    const r = 1.52 - j * 0.052;
    for (let i = 0; i < 14; i++) {
      const a = ((i + j * 0.5) * TAU) / 14;
      const tint = j === 3 || j === 8 ? teal : limestone[(i * 7 + j * 11) % 4];
      o.part(
        'box',
        tint,
        x + r * sin(a),
        0.22 + j * 0.45,
        z + r * cos(a),
        0.45 * (r + 0.24),
        0.446,
        0.48,
        0,
        a,
      );
    }
  }
  o.finish = finish.metal;
  band(o, x, 5, z, 1.64, 0.23, 0x3e6c71);
  band(o, x, 5.16, z, 1.66, 0.096);
  for (let i = 0; i < 3; i++) {
    o.part('hoop', bronze, x, 0.83 + i * 1.19, z + 1.7 - i * 0.14, 0.324, 0.55, 0.324, PI / 2);
    o.part('disc', 0x255064, x, 0.83 + i * 1.19, z + 1.67 - i * 0.14, 0.306, 0.12, 0.306, PI / 2);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    band(o, x + 1.11 * sin(a), 5.76, z + 1.11 * cos(a), 0.056, 1.31, 0x284854);
  }
  o.part('cap', 0x31778c, x, 6.88, z, 1.64, 1.16, 1.64);
  band(o, x, 6.29, z, 1.63, 0.093);
  o.part('orb', brass, x, 7.49, z, 0.2);
  lit.part('orb', 0xffde7f, x, 5.76, z, 0.51, 0.58, 0.51);
  moving.finish = finish.metal;
  for (const d of sides) {
    moving.part('disc', brass, 0, 0, 0.69 * d, 0.5, 0.19, 0.5, PI / 2);
    moving.part('orb', 0x77dee3, 0, 0, 0.79 * d, 0.413, 0.413, 0.123);
  }
  // A reef marker with a striped triangular sail and a salvaged anchor.
  o.finish = finish.wood;
  band(o, 4.72, 2.85, -6.4, 0.128, 5.72, dark);
  band(o, -4.5, 0.64, -2.6, 0.28, 1.28, oak);
  band(o, -4.5, 1.19, -2.6, 0.318, 0.12, bronze);
  o.finish = finish.fabric;
  for (let i = 0; i < 7; i++) o.part('hoop', 0xd5aa6c, -4.5, 0.63 + i * 0.07, -2.6, 0.32, 0.275, 0.32);
  rope(o, [-4.5, 0.99, -2.6], [-4.5, 0.86, -6], 0.47);
  o.beam('disc', oak, [4.72, 2.18, -6.4], [8.13, 2.18, -6.4], 0.058);
  for (let i = 0; i < 22; i++) {
    const start = o.pos.length;
    o.part('box', i % 6 < 2 ? red : ivory, 6.33, 5.445 - i * 0.15, -6.4, 3.22, 0.15, 0.045);
    for (let k = start; k < o.pos.length; k += 3) {
      const u = (5.52 - o.pos[k + 1]) / 3.3;
      o.pos[k] = 4.72 + (o.pos[k] - 4.72) * (0.014 + u);
      o.pos[k + 2] += 0.28 * sin(PI * u);
    }
  }
  o.finish = finish.metal;
  o.part('hoop', 0x425365, 5.1, 1.8, -3.2, 0.22, 0.46, 0.22, PI / 2);
  o.part('box', 0x344a57, 5.1, 0.88, -3.2, 0.162, 1.61, 0.19);
  o.part('box', bronze, 5.1, 1.41, -3.2, 1.24, 0.14, 0.19);
  for (const d of sides) {
    o.beam('disc', 0x425365, [5.1, 0.07, -3.2], [5.1 + 0.84 * d, 0.45, -3.2], 0.103);
    o.part('cap', 0x344a57, 5.1 + 0.84 * d, 0.57, -3.2, 0.219, 0.48, 0.17);
  }
  return (m, t) => {
    m.position.set(x, 5.76, z);
    m.rotation.y = t * 0.77;
  };
}

function pass(o, lit, moving) {
  const rand = seed(775);
  for (const [x, z, r, h] of plans.ice[1]) {
    if (x === 4) continue;
    o.finish = finish.glass;
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 7,
        u = i ? r * 0.64 * sin(a) : 0,
        v = i ? r * 0.64 * cos(a) : 0;
      const height = i ? h * (0.25 + 0.49 * rand()) : h;
      const w = i ? r * 0.29 : r * 0.55;
      const low = [x + u * 0.77, -0.21, z + v * 0.77],
        high = [x + 1.23 * u, height, z + 1.23 * v];
      const tip = low.map((v, j) => v + 0.69 * (high[j] - v));
      o.beam('beam', [0x328db9, 0x8ee6ec, 0x4bbbbf, 0x6295d8][i % 4], low, tip, w);
      o.beam('cap', i % 2 ? 0x9cf9fa : 0x6fbcf0, tip, high, 0.7 * w);
      lit.beam('cap', 0x95e4ff, [low[0], 0.2, low[2] + w * 0.96], [tip[0], tip[1], tip[2] + w * 0.69], 0.039);
      o.part('leaf', 0xe1f8fa, x + u, 0.2, z + v, 0.8 * w, 0.42, 0.85 * w);
    }
  }
  // A brass spotting scope aimed across the pass.
  o.finish = finish.wood;
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    o.beam('box', oak, [4 + 0.87 * sin(a), 0, -3.4 + 0.87 * cos(a)], [4, 1.69, -3.4], 0.146);
  }
  band(o, 4, 1.7, -3.4, 0.33, 0.22, bronze);
  moving.finish = finish.metal;
  for (const [z, r, w, color] of [
    [0.55, 0.14, 0.48, dark],
    [0, 0.196, 0.92, brass],
    [-0.7, 0.257, 0.68, bronze],
    [-1, 0.29, 0.17, gold],
  ])
    moving.part('disc', color, 0, 0, z, r, w, r, PI / 2);
  moving.finish = finish.glass;
  moving.part('orb', 0x3bc3dc, 0, 0, -1.1, 0.23, 0.23, 0.07);
  return (m, t) => {
    m.position.set(4, 1.92, -3.4);
    m.rotation.set(0.16, 0.55 + 0.4 * sin(t * 0.21), 0, 'YXZ');
  };
}

function mill(o, lit, moving) {
  const x = -4.5,
    z = -7.75;
  o.finish = finish.wood;
  for (const d of sides)
    for (const f of sides) {
      const base = [x + d * 1.41, 0, z + f * 1.23];
      o.beam('box', dark, base, [x + d * 0.59, 4.83, z + f * 0.59], 0.28);
      o.beam('box', oak, base, [x - d * 0.75, 3.92, z + f * 0.72], 0.166);
    }
  o.part('box', dark, x, 4.53, z, 1.83, 1.46, 1.91);
  for (let i = 0; i < 14; i++)
    o.part('box', i % 2 ? oak : 0xa8794b, x - 0.91 + i * 0.14, 4.52, z + 0.971, 0.134, 1.46, 0.093);
  o.part('cap', red, x, 5.69, z, 1.66, 0.91, 1.66);
  moving.finish = finish.wood;
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    moving.part('box', dark, 1.47 * sin(a), 1.47 * cos(a), 0, 0.124, 3.12, 0.174, 0, 0, -a);
    for (let j = 0; j < 11; j++) {
      const r = 0.91 + 0.194 * j;
      moving.part(
        'box',
        j > 8 ? red : ivory,
        r * sin(a) + 0.34 * cos(a),
        r * cos(a) - 0.34 * sin(a),
        0,
        0.75,
        0.184,
        0.067,
        0,
        0,
        -a,
      );
    }
  }
  moving.part('disc', bronze, 0, 0, 0, 0.37, 0.41, 0.37, PI / 2);
  moving.part('orb', brass, 0, 0, 0.226, 0.254);
  for (let i = 0; i < 10; i++)
    o.part('box', oak, 3 + i * 0.428, 0.63, -7.5, 0.303, 1.31, 0.153, 0, 0, 0.04 * sin(i));
  for (const y of [0.28, 0.86]) o.part('box', dark, 4.9, y, -7.61, 4.24, 0.14, 0.13);
  for (const [u, v, r] of plans.prairie[1].slice(2)) {
    for (let i = 0; i < 15; i++)
      band(
        o,
        u,
        r * (0.064 + 0.124 * i),
        v,
        r * Math.sqrt(1 - (i / 15) ** 2),
        0.13 * r,
        i % 2 ? 0xb77838 : 0xe0a13d,
      );
    o.part('orb', dark, u, 0.248, v + r, 0.182, 0.19, 0.062);
  }
  const rand = seed(529);
  for (let i = 0; i < 50; i++) {
    const u = (i % 2 ? 1 : -1) * (2.54 + 4.5 * rand()),
      v = -4.1 + 5.9 * rand(),
      h = 0.23 + 0.48 * rand();
    o.part('stem', 0x69943e, u, h / 2, v, 0.019, h, 0.019);
    for (const d of sides)
      o.part('peb', 0x70a94c, u + d * 0.077, h * 0.47, v, 0.125, 0.051, 0.059, 0, 0, d * 0.63);
    for (let j = 0; j < 5; j++)
      o.part(
        'peb',
        [ivory, 0xff9e54, 0xe37673][i % 3],
        u + 0.084 * sin((j * TAU) / 5),
        h,
        v + 0.084 * cos((j * TAU) / 5),
        0.079,
        0.041,
        0.079,
      );
    lit.part('peb', 0xffd445, u, h + 0.039, v, 0.059);
  }
  return (m, t, { breeze }) => {
    m.position.set(x, 4.65, z + 1.34);
    m.rotation.z = -t * 0.19 - 0.58 * breeze;
  };
}

// Small plants and gravel collect around the edges of the worn central path.
// Leave the outer ring to the streamed landscape and its collectible plants.
function borders(o, id) {
  const rand = seed(316 + id.charCodeAt(1));
  const stones = {
    tide: [0xf0c59a, 0xede0c7, 0xdb9574],
    dunes: [0xd08c49, 0xd19a5e, 0xa96534],
    ice: [0xcee7ef, 0xe6f0f2, 0x7d98a1],
  }[id];
  o.finish = stones ? finish.stone : finish.plain;
  for (let i = 0; i < 67; i++) {
    const x = (i % 2 ? -1 : 1) * (2.37 + 5.15 * rand());
    const z = 2.5 - 10.52 * rand();
    if (Math.hypot(x, z) > 9 || (id === 'fen' && x < -2.63 && x > -6.28 && z < -1.57)) continue;
    if (stones) {
      for (let j = 0; j < 3; j++) {
        const r = 0.035 + 0.13 * rand();
        o.part(
          'peb',
          stones[j],
          x + 0.4 * rand(),
          0.019,
          z + 0.25 * rand(),
          r,
          r * 0.69,
          r * 1.29,
          0,
          rand() * PI,
        );
      }
      continue;
    }
    const h = (0.18 + 0.23 * rand()) * (id === 'fen' ? 1.77 : 1);
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5;
      const tip = [x + 0.22 * sin(a), h * (0.64 + 0.6 * rand()), z + 0.22 * cos(a)];
      o.beam('cap', j % 2 ? 0x7e9c36 : 0x567331, [x, -0.048, z], tip, 0.033, 0.058);
      if (id === 'fen' && j === 0) o.part('orb', 0x864325, ...tip, 0.049, 0.143, 0.049, 0.28);
    }
  }
}

function build(site, y) {
  const group = new Group();
  group.name = site.name;
  group.position.set(site.x, y, site.z);
  const body = new Sculpture(),
    lit = new Sculpture(),
    moving = new Sculpture();
  const animate = plans[site.id][0](body, lit, moving);
  borders(body, site.id);
  const glow = new MeshBasicMaterial({ vertexColors: true });
  group.add(body.mesh(true, timber), lit.mesh(false, glow));
  const part = animate && moving.mesh(true, timber);
  if (part) group.add(part);
  group.userData.update = (t, weather) => {
    glow.color.setScalar(1 + 0.63 * weather.night + 0.18 * sin(t * 3));
    animate?.(part, t, weather);
  };
  return group;
}

// Each site has two or three draw calls. Cache at most seven groups. Individual
// timbers, ropes, metalwork and tiles are all merged in local coordinates.
export function createWaystations(scene, blocks) {
  const stations = camps.map((site) => {
    const y = outerGround(site.x, site.z);
    for (const [x, z, r, h, depth] of plans[site.id][1]) {
      const box = depth ? { hx: r, hz: depth, yaw: 0 } : null;
      blocks.push([site.x + x, site.z + z, depth ? Math.hypot(r, depth) : r, y + h, null, null, box]);
    }
    return { site, y };
  });
  return (position, t, weather, quality) => {
    for (const station of stations) {
      const { site, y } = station;
      const range = Math.hypot(position.x - site.x, position.z - site.z);
      if (range > (quality ? 145 : 230)) {
        if (station.group) station.group.visible = false;
        continue;
      }
      if (!station.group) {
        station.group = build(site, y);
        scene.add(station.group);
      }
      const group = station.group;
      if (!group.visible || !station.last || range < 45 || t - station.last > 0.13) {
        group.userData.update(t, weather);
        station.last = t;
      }
      group.visible = true;
    }
  };
}
