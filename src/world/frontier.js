import { lerp, sin, smooth } from '../shared/math.js';
import { verticalHeight, verticalSites, verticalZone, isUnderground } from './vertical/profile.js';

export const worldLimit = 4096;
export const biomeNames = {
  meadow: '金穗原野',
  forest: '雾杉森林',
  hills: '逐风丘陵',
  desert: '琥珀沙海',
  swamp: '月苇湿地',
  ocean: '潮歌海',
  alpine: '白棱雪岭',
  sky: '云上天阶',
  cavern: '萤石地脉',
};
// Camps are accessible from the first journey. A stamp records an actual visit.
export const camps = [
  [
    'cedars',
    '雾杉古林',
    -1860,
    -450,
    'forest',
    [16, 43],
    '绕过树根，循林中石拱寻找古老的日晷。粗树干可以攀爬。',
  ],
  ['wind', '逐风丘陵', -2000, 776, 'hills', [18, 61], '风旗沿着山脊排开。向南穿过草甸，水声会把你引向湿地。'],
  ['fen', '月苇湿地', -1560, 2250, 'swamp', [26, 80], '穿过浅滩和睡莲，顺着提灯找到沼泽里的老渡口。'],
  ['dunes', '琥珀沙海', 1990, -820, 'desert', [78, 37], '穿过日轮石门看风蚀岩柱。沙丘间开着仙人掌花。'],
  ['tide', '潮歌环礁', 2250, 2060, 'ocean', [79, 79], '沿白沙滩走到石塔，越过礁盘，游向另一侧海岸。'],
  ['ice', '白棱雪岭', -1450, -2440, 'alpine', [29, 18], '在松林和雪脊间寻找蓝冰，沿山口瞭望山下的雾杉林。'],
  [
    'prairie',
    '金穗原野',
    1690,
    570,
    'meadow',
    [82, 59],
    '风车下有闪光的野花，沿南面的滨海草坡一路走到沙滩。',
  ],
].map(([id, name, x, z, biome, label, text]) => ({ id, name, x, z, biome, label, text, angle: 0 }));
const ribbon = [
  [38, 42],
  [60, 35],
  [47, 25],
  [61, 55],
  [40, 64],
  [52, 74],
];
export const worldSites = [...camps, ...verticalSites.map((p, i) => ({ ...p, label: ribbon[i] }))];
export const sitesById = new Map(worldSites.map((p) => [p.id, p]));
export const outlying = (x, z) => Math.hypot(x, z) > 108 && Math.hypot(x - 127, z + 48) > 24;
export const wetFeet = (x, z, h) => h < -0.35 && !isUnderground(x, z);

// Lattice values depend only on the absolute cell, never on traversal order.
function hash(i, j) {
  let v = Math.imul(i, 0x165667b1) ^ Math.imul(j, 0x27d4eb2f);
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
  v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
  return (v ^ (v >>> 16)) / 2147483648;
}
export function noise(x, z, size) {
  const a = x / size,
    b = z / size,
    i = Math.floor(a),
    j = Math.floor(b),
    u = a - i,
    v = b - j;
  const t = u * u * (3 - 2 * u);
  return lerp(
    lerp(hash(i, j), hash(i + 1, j), t),
    lerp(hash(i, j + 1), hash(i + 1, j + 1), t),
    v * v * (3 - 2 * v),
  );
}
// Relief, biome colour and the paper atlas sample the same climate boundaries.
export function sample(x, z, s = {}) {
  const radius = Math.hypot(x, z);
  const inlet = 132 + 54 * smooth(0.65, 0.99, x / (radius || 1)) + 7 * sin(x * 0.045 + z * 0.021);
  const warp = noise(x, z, 280) * 155 + noise(x, z, 85) * 32;
  const u = x + warp,
    v = z + warp * 0.7;
  const desert = smooth(360, 1010, u) * smooth(450, -440, v);
  const alpine = smooth(-1150, -2160, v + Math.max(0, x) * 0.23);
  const marsh = smooth(-560, -1170, u) * smooth(990, 1740, v);
  const forest = smooth(-215, -865, u) * smooth(750, 0, v);
  const hills = smooth(240, 840, -u) * smooth(-40, 620, v);
  const coast = Math.min(3650 + warp * 1.6 - radius, 2870 - v - u * 0.64 + noise(x, z, 420) * 290);
  const channel = Math.min(radius - inlet, 1.8 * (Math.max(Math.abs(x), Math.abs(z)) - 116));
  const zone = verticalZone(x, z);
  const rolling = noise(x, z, 109),
    bank = noise(z + 47, x, 39),
    gravel = noise(x + 23, z, 12);
  let y = 21 + noise(x, z, 327) * 14 + rolling * 9 + bank * 3 + gravel * 0.85 + noise(x, z, 5) * 0.23;
  y += forest * 6 + hills * (16 + 32 * noise(z, x, 135) + 9 * bank);
  if (desert) {
    const wave = x * 0.043 + z * 0.023 + rolling * 2.9 + bank * 0.46;
    y = lerp(
      y,
      16 +
        rolling * 7 +
        7.5 * sin(wave) +
        2.6 * sin(2 * wave) +
        0.85 * gravel +
        smooth(0.23, 0.69, noise(x + 40, z, 165)) * 25,
      desert,
    );
  }
  if (alpine)
    y += alpine * (70 + 107 * (1 - Math.abs(noise(z, x, 241))) + rolling * 32 + bank * 12 + gravel * 3.7);
  if (marsh) y = lerp(y, 0.24 + rolling * 1.33 + bank * 1.33 + gravel * 0.64 + 0.22 * noise(z, x, 5), marsh);
  const reef = Math.hypot(x - 2250, z - 2150) + 11 * bank + 8 * gravel;
  if (coast < 210) {
    const water = Math.max(-8, coast * 0.072) + 1.1 * bank + gravel * 0.46;
    y = lerp(water, y, smooth(8, 210, coast));
    if (coast < 0)
      y = Math.max(y, 4.4 - Math.abs(reef - 92) * 0.129, (noise(x, z, 179) - 0.68) * 42 + 3 * bank);
  }
  const apron = smooth(815, 630, Math.abs(x)) * smooth(2000, 1780, Math.abs(z));
  y = lerp(y, Math.max(10, Math.min(40, y)), apron);
  y = lerp(y, 16, smooth(28, 5, Math.abs(x)) * smooth(185, 233, Math.abs(z)) * smooth(290, 258, Math.abs(z)));
  y = lerp(Math.max(-3, channel * 0.17), y, smooth(2, 105, channel));
  // Level only the footprint of the camps, keeping the surrounding topography.
  for (let i = 0; i < camps.length; i++) {
    const p = camps[i];
    if (Math.abs(p.x - x) > 72 || Math.abs(p.z - z) > 72) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    const pad = [24, 37, 1.05, 42, 2.05, 193, 15][i];
    y = lerp(pad, y, smooth(12, p.biome === 'alpine' || p.biome === 'desert' ? 72 : 36, d));
  }
  // Tidal cuts next to the landing and fen, with dry platforms above the high-water mark.
  if (Math.abs(x - 2250) < 185 && Math.abs(z - 2060) < 145) {
    const cut =
      smooth(2047, 2033, z + 3 * bank) *
      smooth(145, 97, Math.abs(z - 2060)) *
      smooth(185, 122, Math.abs(x - 2250));
    y = lerp(y, Math.min(y, -2.9 + bank * 1.16), cut);
  }
  if (Math.abs(x + 1560) < 130 && Math.abs(z - 2250) < 180) {
    const cut =
      smooth(19, 6, Math.abs(z - 2221 + 5 * bank + 3 * sin(x * 0.09))) * smooth(130, 80, Math.abs(x + 1560));
    y = lerp(y, -0.93 + 0.48 * gravel, cut * smooth(12, 19, Math.hypot(x + 1560, z - 2250)));
  }
  s.height = verticalHeight(x, z, y);
  s.zone = zone;
  s.biome =
    zone ||
    (marsh > 0.52
      ? 'swamp'
      : y < 0.2 || reef < 172
      ? 'ocean'
      : alpine > 0.5
      ? 'alpine'
      : desert > 0.52
      ? 'desert'
      : forest > 0.48
      ? 'forest'
      : hills > 0.32
      ? 'hills'
      : 'meadow');
  s.dry = desert;
  s.ice = alpine;
  s.forest = forest;
  s.marsh = marsh;
  s.shade = 0.5 + 0.26 * bank + 0.23 * gravel + 0.15 * rolling;
  return s;
}
export function biomeAt(x, z) {
  if (!outlying(x, z)) {
    if (Math.hypot(x - 127, z + 48) < 24) return 'meadow';
    if (x < -32 && z < -14) return 'forest';
    if (x > 22 && z < -30) return 'hills';
    return Math.hypot(x, z) > 94 ? 'ocean' : 'meadow';
  }
  return sample(x, z).biome;
}

// Collision follows the two rendered triangles in the finest mesh. Cache a
// small direct-mapped window for camera probes, both bears and local foliage.
const keys = new Int32Array(65536).fill(-1),
  values = new Float32Array(65536),
  scratch = {};
export function vertex(x, z) {
  const k = (x + 8192) * 16384 + (z + 8192),
    slot = (Math.imul(x, 1357) + Math.imul(z, 317)) & 65535;
  if (keys[slot] !== k) {
    keys[slot] = k;
    values[slot] = sample(x, z, scratch).height;
  }
  return values[slot];
}
export function outerGround(x, z) {
  const i = Math.floor(x * 0.5) * 2,
    j = Math.floor(z * 0.5) * 2,
    a = (x - i) * 0.5,
    b = (z - j) * 0.5;
  const B = vertex(i + 2, j),
    C = vertex(i, j + 2);
  if (a + b <= 1) {
    const A = vertex(i, j);
    return A + (B - A) * a + (C - A) * b;
  }
  const D = vertex(i + 2, j + 2);
  return D + (C - D) * (1 - a) + (B - D) * (1 - b);
}

// Two timber causeways land on the original beaches at different heights.
export function causeway(x, z) {
  if (Math.abs(x) > 2.36) return -Infinity;
  const d = Math.abs(z),
    start = z > 0 ? 84 : 90;
  if (d < start || d > 146) return -Infinity;
  return lerp(0.76, 2.35, smooth(start, 146, d)) + 0.47 * sin((Math.PI * (d - start)) / (146 - start));
}
