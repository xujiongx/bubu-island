import { cos, lerp, sin, smooth } from '../../shared/math.js';

// The two expeditions share a distance axis pointing away from the island.
// The landings meet the two-metre grid. Every tread is at the height of its
// uphill edge, so a downhill step stays within the controller's 16 cm limit.
export const flights = [
  [280, 520],
  [576, 816],
  [968, 1208],
  [1264, 1424],
];
export const stride = 0.4;
export const halfStep = 3.8;
export const crossing = { distance: 888, start: 14, end: 190, halfWidth: 3, island: 213 };
export const bridge = { start: 904, end: 952, halfWidth: 4.4 };

export const verticalSites = [
  ['skyFoot', '天阶山门', -260, '穿过金翼山门，沿北面的白石长阶登上云海。'],
  ['skyGarden', '风琴云庭', -896, '风穿过铜管。沿云庭东西两边的石廊去风岛看风轮。'],
  ['skyCrown', '曜轮天台', -1456, '在转动的星轨下看云海，沿石阶向南返回。'],
  ['caveMouth', '萤石裂口', 260, '跟随青色萤石向南下行，穿过地裂走进钟乳洞。'],
  ['caveBridge', '悬灯石桥', 896, '顺着悬灯向南过桥，东西两侧的石廊通往巨伞菇林。'],
  ['caveHeart', '星髓晶宫', 1456, '在蓝紫晶簇之间寻找发光的菌伞，向北返回地面。'],
].map(([id, name, z, text]) => ({
  id,
  name,
  x: 0,
  z,
  text,
  angle: z < 0 ? 0 : Math.PI,
  biome: z < 0 ? 'sky' : 'cavern',
}));

// A narrow entrance opens into two wings. The outer apron blends into the
// surrounding hills, including the far side where the routes rejoin the world.
export const width = (d) => 72 + 548 * smooth(240, 930, d);
export const isUnderground = (x, z) => z > 230 && z < 1780 && Math.abs(x) < width(z);
export function verticalZone(x, z) {
  if (Math.abs(x) >= 620) return null;
  if (isUnderground(x, z)) return 'cavern';
  return isUnderground(x, -z) ? 'sky' : null;
}
export const verticalWaterMask =
  'if(pos.y > 230. && pos.y < 1780. && abs(pos.x) < 72. + 548.*smoothstep(240.,930.,pos.y)) discard;';
export function cavernDepth(x, z) {
  if (!isUnderground(x, z)) return 0;
  return smooth(310, 458, z) * smooth(1700, 1540, z) * smooth(width(z) * 0.79, width(z) * 0.55, Math.abs(x));
}

export function elevation(d, cave) {
  let run = 0;
  for (const [a, b] of flights) run += Math.max(0, Math.min(d, b) - a);
  return 16 + run * (cave ? -0.25 : 0.3125);
}

export function verticalHeight(x, z, base) {
  const u = Math.abs(x),
    d = Math.abs(z);
  if (d <= 230 || d >= 1780 || u >= 620) return base;
  const radius = width(d);
  if (u >= radius) return base;
  const blend = smooth(230, 256, d) * smooth(1780, 1536, d) * smooth(radius, radius * 0.71, u);
  const cave = z > 0;
  let y = elevation(d, cave);
  if (u > 6) {
    const court = smooth(10, 30, Math.min(Math.abs(d - 274), Math.abs(d - 915), Math.abs(d - 1475)));
    const rim = lerp(32, 6, court);
    const ridge = smooth(rim, rim + 35, u);
    const wave = sin(0.039 * x + 0.013 * z) + 0.5 * cos(0.049 * z - 0.027 * x);
    const ripple = 0.84 * sin(0.16 * x + 0.079 * z) + 0.36 * cos(0.21 * z - x * 0.23);
    // Low saddles lead west and east from each landing. The cross-valley
    // routes stay gentle even where the side walls are several storeys tall.
    const cross = Math.min(Math.abs(d - 548), Math.abs(d - 888), Math.abs(d - 1232), Math.abs(d - 1472));
    const hollow = smooth(8, 92, cross);
    if (cave) {
      const carve = 0.6 + 0.4 * cos(0.066 * x - 0.017 * d);
      const cliff = 32 * smooth(14, 54, u) * smooth(280, 434, d) * hollow * carve;
      y += ridge * (wave * (4 + 6 * hollow) + ripple + cliff);
      const gorge = smooth(894, 919, d) * smooth(962, 937, d);
      y -= gorge * smooth(6, 28, u) * 29;
    } else {
      const valley = smooth(284, 940, d) * hollow * smooth(8, 89, u);
      const island = smooth(180, 52, Math.hypot(u - 247, cross - 54));
      const apron = smooth(370, 840, d) * smooth(1520, 1470, d) * (0.67 + 0.33 * cos(d * 0.041));
      const spine = smooth(rim, rim + 41, u) * apron * hollow * court;
      y += ridge * (wave * 5 + ripple + (island * 42 - 61) * valley) - 37 * spine;
    }
  }
  // Two broad terraces lie across the ravines from the middle landing. A
  // narrow rock spine supports the causeways. The pinnacles and the hollow
  // around them are part of the terrain, not distant decorative sky props.
  const across = Math.abs(d - crossing.distance);
  if (u > 6 && u < 312 && across < 108) {
    const island = Math.hypot(u - crossing.island, across);
    const ridge = smooth(28, 84, u) * smooth(295, 250, u) * smooth(108, 60, across);
    const flank = smooth(3, 44, across);
    const edge = smooth(29, 68, island);
    const ravine = ridge * flank * edge;
    const deck = smooth(9, 4, across) * smooth(crossing.island + 6, crossing.island, u);
    const pad = smooth(54, 29, island);
    const gully = elevation(crossing.distance, cave) - (cave ? 28 : 56) + 3 * sin(x * 0.121 + d * 0.034);
    y = lerp(lerp(y, gully, ravine), elevation(crossing.distance, cave), Math.max(deck, pad));
  }
  return lerp(base, y, blend);
}

export function verticalFloor(x, z, ground) {
  const u = Math.abs(x),
    d = Math.abs(z);
  if (Math.abs(d - crossing.distance) <= crossing.halfWidth && u >= crossing.start && u <= crossing.end)
    return elevation(crossing.distance, z > 0) + 0.085;
  if (d < 254 || d > 1462 || u > 5.6) return ground;
  for (const center of [260, 896, 1456]) {
    if (u * u + (d - center) ** 2 < 5.6 ** 2) return ground + 0.048;
  }
  if (u > bridge.halfWidth) return ground;
  if (z >= bridge.start && z <= bridge.end) return elevation(z, true) + 0.12;
  if (u > halfStep) return ground;
  for (const [a, b] of flights) {
    if (d < a || d >= b) continue;
    const high = Math.floor((d - a) / stride) + (z < 0 ? 1 : 0);
    return Math.max(ground, elevation(a + stride * high, z > 0) + 0.022);
  }
  return ground;
}
