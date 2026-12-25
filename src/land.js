import * as T from 'three';
import { isletGround } from './isletGround.js';
export const mine = {
  name: '蜜晶矿场',
  x: -2,
  z: -20.7,
  angle: 0,
  owner: { x: -3.95, z: -22 },
  mouth: { x: -2, z: -25 },
};
export const harbor = { name: '蜂蜜码头', x: 74.65, z: -48, angle: -Math.PI / 2, from: 65, to: 76 };
export const landing = { name: '星贝岛', x: 111.25, z: -48, angle: Math.PI / 2, from: 116.5, to: 110 };
export const friend = { name: '一二宝', x: 130, z: -48 };

export const sin = Math.sin,
  cos = Math.cos,
  PI = Math.PI,
  TAU = 2 * PI;
export const sat = (v) => Math.max(0, Math.min(1, v));
export function smooth(a, b, t) {
  const u = sat((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export const lerp = (a, b, t) => a + (b - a) * t;
export function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const sq = (x) => x * x;
export const islandRadius = (a) =>
  90 + 6 * sin(3 * a + 1) + 4 * cos(5 * a) + 3 * sin(8 * a) + 1.4 * sin(13 * a);
export const coast = (x, z) => islandRadius(Math.atan2(z, x)) - Math.sqrt(x * x + z * z);
export const river = (x) =>
  9 + (3.2 * sin(0.074 * x) + 1.2 * sin(0.18 * x)) * smooth(1, 12, Math.abs(x)) * (x < 0 ? 0.38 : 1);
export const lake = (x, z) =>
  Math.sqrt(sq(x - 19) + sq((z - 11.7) * 1.04)) - 14 + 0.52 * sin(0.39 * x + 0.6 * z) + 0.25 * cos(z * 0.8);
export function shore(x, z) {
  return Math.min(
    coast(x, z),
    Math.abs(z - river(x)) - 3.9 - 0.45 * sin(x * 0.21) - 0.2 * cos(0.52 * x),
    lake(x, z),
  );
}
function hump(x, z, cx, cz, rx, rz) {
  const d = sq((x - cx) / rx) + sq((z - cz) / rz);
  return d > 1 ? 0 : sq(1 - d);
}
export const buildings = [
  // model, x, z, yaw, radius, variation
  ['mill', -11, -2, 0.4, 3.0, 0],
  ['house', -22, -3, 0.65, 3.55, 0],
  ['house', -8, -19, 1.96, 3.55, 1],
  ['house', 8, -10, -0.8, 3.55, 0],
  ['house', 17, -19, -0.34, 3.55, 2],
  ['light', 72, 28, -1.3, 3.3, 0],
  ['house', 57, 38, -1.7, 3.5, 1],
  ['house', -57, 25, 1.8, 3.55, 2],
  ['house', -25, -54, 0.3, 3.55, 0],
];
function relief(x, z) {
  const d = shore(x, z);
  const h =
    1.45 +
    0.36 * sin(0.21 * x + 0.12 * z) +
    0.2 * sin(0.32 * z - 0.135 * x) +
    0.52 * cos(0.16 * x - 0.21 * z) +
    0.21 * sin(x * 0.3) * sin(0.38 * z) +
    2.15 * hump(x, z, -3, 38, 22, 22) +
    3.5 * hump(x, z, -15, -8, 21, 15) +
    1.4 * hump(x, z, 14, -11, 17, 17) +
    9 * hump(x, z, -46, -41, 30, 30) +
    6 * hump(x, z, -10, -66, 43, 31) +
    11 * hump(x, z, 39, -43, 36, 31) +
    5.6 * hump(x, z, -55, 37, 28, 30) +
    6.3 * hump(x, z, 28, 61, 34, 22) +
    3.35 * hump(x, z, 72, 27, 17, 13);
  if (d <= 0) return Math.max(-3, d * 0.49);
  const beach = smooth(55, 78, x) * 0.77 + smooth(61, 89, z) * 0.65;
  return 0.57 * smooth(-1.3, 2.7, d) - 0.13 + Math.max(0.38, h - 0.44) * smooth(0, 8 + beach * 8, d);
}
buildings.forEach((b) => b.push(relief(b[1], b[2])));
const mineBase = relief(mine.mouth.x, mine.mouth.z);
function height(x, z) {
  let h = relief(x, z);
  for (const [, cx, cz, , r, , y] of buildings) {
    if (Math.abs(x - cx) > r + 4 || Math.abs(z - cz) > r + 4) continue;
    h = lerp(y, h, smooth(r, r + 3.8, Math.hypot(x - cx, z - cz)));
  }
  const d = Math.hypot(x - mine.mouth.x, z - mine.mouth.z);
  return lerp(mineBase, h, smooth(6.1, 8.35, d));
}
export const places = [
  { name: '风铃草甸', x: 0, z: 32, angle: 0, icon: 'meadow', text: '顺着小路走，沿河的风车一直在转。' },
  {
    name: '麦穗风车村',
    x: -4.2,
    z: -0.34,
    angle: 1.28,
    icon: 'mill',
    text: '顺着村中小路往北，就能找到岩叔的蜜晶矿场。',
  },
  { name: '松果营地', x: -41, z: 33, angle: 1.05, icon: 'tent', text: '沿着松林找一找，帐篷边也藏着蜂蜜。' },
  { name: '蘑菇森林', x: -46, z: -34, angle: 0, icon: 'mush', text: '巨大的红蘑菇，在林间撑起了一把把伞。' },
  { name: '绯樱山丘', x: 38, z: -37, angle: 0, icon: 'bloom', text: '从山顶的花树下，可以看到大半座岛。' },
  { name: '海角灯塔', x: 61, z: 29.8, angle: -1.36, icon: 'light', text: '白色灯塔守着沙滩和礁石间的海湾。' },
  { name: '向日葵坡', x: 22, z: 56, angle: -2.3, icon: 'sun', text: '沿着金黄的花田，一路走到海边。' },
  { name: '涟漪湖', x: 18, z: 28.8, angle: 0, icon: 'water', text: '跳进湖里游一游，和小鸭子们打声招呼。' },
];
export function region(x, z) {
  if (Math.hypot(x - mine.mouth.x, z - mine.mouth.z) < 7.8) return mine.name;
  if (Math.hypot(x - 127, z + 48) < 25) return landing.name;
  if (x > 61 && x < 81 && Math.abs(z + 48) < 5) return harbor.name;
  if (coast(x, z) < 0) return '薄荷海';
  if (lake(x, z) < 3.1) return '涟漪湖';
  let near = Infinity,
    name;
  for (const p of places) {
    const d = sq(x - p.x) + sq(z - p.z);
    if (d < near) {
      near = d;
      name = p.name;
    }
  }
  return name;
}
export const honeySpots = [
  [0, 11.8],
  [-2.46, 0.12],
  [-15, -9],
  [11, -15],
  [22, -5],
  [43, 0],
  [32, 18],
  [20, 9],
  [14, 31],
  [53, 33],
  [74, 23],
  [38, 53],
  [16, 64],
  [1, 52],
  [-20, 40],
  [-43, 33],
  [-59, 18],
  [-43, 4],
  [-45, -33],
  [-60, -44],
  [-24, -47],
  [-5, -61],
  [37, -42],
  [55, -35],
];
export const bridges = [0, -43, 43].map((x) => ({
  x,
  z: river(x),
  half: x === 0 ? 7.7 : 7.6,
  w: x === 0 ? 1.9 : 1.52,
}));
export const trails = [
  [
    2.05,
    [
      [0, 54],
      [-0.81, 41],
      [0, 32],
      [-0.85, 27],
      [0.55, 22],
      [0.1, 17],
      [0, 1],
      [-3, -3],
      [-3, -13],
      [4, -17],
      [17, -15],
      [26, -22],
      [32, -31],
      [38, -37],
      [41, -45],
      [36, -54],
      [20, -59],
      [-4, -60],
      [-24, -48],
      [-37, -42],
      [-46, -34],
    ],
  ],
  [
    1.6,
    [
      [-3, -4],
      [-9, 1.8],
      [-17, 1],
      [-24, 1.6],
      [-34, -2],
      [-43, river(-43) - 8],
      [-43, river(-43) + 8],
      [-41, 24],
      [-42, 33],
      [-33, 39],
      [-19, 37],
      [-10, 36],
      [0, 36],
    ],
  ],
  [
    1.35,
    [
      [0, 36],
      [7, 34],
      [17.5, 29],
      [28, 27],
      [38, 22],
      [43, river(43) + 8],
      [43, river(43) - 8],
      [43, -8],
      [28, -15],
      [16, -15],
    ],
  ],
  [
    1.44,
    [
      [38, 22],
      [45, 25],
      [53, 32],
      [62, 30],
      [68, 29],
    ],
  ],
  [
    1.4,
    [
      [53, 32],
      [47, 44],
      [35, 51],
      [21, 56],
      [14, 53],
      [0, 54],
      [-12, 59],
      [-24, 51],
      [-33, 39],
    ],
  ],
  [
    1.12,
    [
      [-3, -13],
      [-13, -19],
      [-31, -17],
      [-40, -22],
      [-46, -34],
      [-58, -40],
      [-65, -39],
    ],
  ],
  [
    1.1,
    [
      [-43, river(-43) - 8],
      [-51, -6],
      [-48, -17],
      [-40, -22],
    ],
  ],
  [
    1.1,
    [
      [-42, 33],
      [-51, 31],
      [-53, 25],
    ],
  ],
  [
    1.62,
    [
      [-2.4, -13],
      [-1.9, -17],
      [-2, -20.6],
      [-2, -25],
    ],
  ],
].map(([r, ctrl]) => ({
  r,
  points: new T.CatmullRomCurve3(ctrl.map(([x, z]) => new T.Vector3(x, 0, z))).getSpacedPoints(
    Math.ceil(ctrl.length * 7),
  ),
}));
const tiles = new Map();
for (const { r, points } of trails) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const seg = { x: a.x, z: a.z, dx, dz, r, l: 1 / (dx * dx + dz * dz) };
    for (
      let u = Math.floor((Math.min(a.x, b.x) - 5) / 6);
      u <= Math.floor((Math.max(a.x, b.x) + 5) / 6);
      u++
    ) {
      for (
        let v = Math.floor((Math.min(a.z, b.z) - 5) / 6);
        v <= Math.floor((Math.max(a.z, b.z) + 5) / 6);
        v++
      ) {
        const key = 100 * u + v;
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key).push(seg);
      }
    }
  }
}
export function road(x, z) {
  const segs = tiles.get(Math.floor(x / 6) * 100 + Math.floor(z / 6));
  if (!segs) return 10;
  let min = 10;
  for (const s of segs) {
    const u = x - s.x,
      v = z - s.z,
      t = sat((u * s.dx + v * s.dz) * s.l);
    min = Math.min(min, Math.sqrt(sq(u - t * s.dx) + sq(v - t * s.dz)) - s.r);
  }
  return min + 0.105 * sin(2.1 * x + z) + 0.15 * sin(x * 0.8 - z * 0.7) + 0.07 * cos(x * 5 + z * 3);
}
// The visual mesh and the collision surface share the same samples and diagonals.
export const half = 106,
  step = 0.5,
  N = (half * 2) / step;
const heights = new Float32Array((N + 1) ** 2);
for (let v = 0; v <= N; v++)
  for (let u = 0; u <= N; u++) heights[v * (N + 1) + u] = height(u * step - half, v * step - half);
export function ground(x, z) {
  if (x > 106) return isletGround(x, z);
  const u = (x + half) / step,
    v = (z + half) / step;
  if (u < 0 || v < 0 || u >= N || v >= N) return -3;
  const i = Math.floor(v) * (N + 1) + Math.floor(u),
    a = u % 1,
    b = v % 1;
  const A = heights[i],
    B = heights[i + 1],
    C = heights[i + N + 1],
    D = heights[i + N + 2];
  return a + b <= 1 ? A + (B - A) * a + (C - A) * b : D + (C - D) * (1 - a) + (B - D) * (1 - b);
}
export function bridgeDeck(b, z) {
  const t = (z - b.z) / b.half;
  return (
    lerp(ground(b.x, b.z - b.half), ground(b.x, b.z + b.half), 0.5 + 0.5 * t) + 0.09 + 0.94 * (1 - t * t)
  );
}
export function floor(x, z) {
  if (
    Math.abs(z - harbor.z) <= 1.65 &&
    ((x >= harbor.from && x <= harbor.to) || (x >= landing.to && x <= landing.from))
  )
    return Math.max(0.64, ground(x, z));
  for (const b of bridges)
    if (Math.abs(x - b.x) <= b.w + 0.05 && Math.abs(z - b.z) <= b.half)
      return Math.max(ground(x, z), bridgeDeck(b, z));
  return ground(x, z);
}
