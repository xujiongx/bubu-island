import { boutique } from './locations.js';
import { smooth } from '../shared/math.js';

const { sin, cos, hypot } = Math;
const cx = 127,
  cz = -48,
  half = 20,
  count = 120,
  step = (2 * half) / count;
const plateau = 1.36;
const shopX = boutique.building.x - cx,
  shopZ = boutique.building.z - cz;

// Signed distance to the shop terrace. Coordinate space is local to Star Shell Island.
export function terrace(x, z) {
  return Math.max(Math.abs(x - shopX) - 3.8, Math.abs(z - shopZ - 0.68) - 3.2);
}

export function shopPath(x, z) {
  return Math.max(Math.abs(x - shopX + 0.83 * smooth(-5, -1, z)) - 1.12, z, shopZ - z);
}

// Independent grid so the mainland's terrain and trail generation remain unchanged.
function relief(x, z) {
  const radius = hypot(x, z);
  if (radius >= half) return -3;
  const a = Math.atan2(z, x);
  const shore = 15 + 0.81 * sin(4 * a) + 1.18 * sin(3 * a) + 0.49 * sin(9 * a);
  const depth = shore - radius;
  if (depth <= 0) return Math.max(-3, depth * 1.24);
  const sand = Math.min(plateau, depth * 0.145 + Math.max(0, depth - 4) * 0.105);
  const dunes =
    (0.15 * sin(x * 0.81 + z * 0.52) + 0.15 * cos(1.1 * z - x * 0.24)) *
    Math.min(1, depth * 0.3) *
    Math.min(1, Math.abs(z) * 0.37);
  const t = Math.min(1, Math.max(0, (hypot(x - 3, z) - 4) / 2.6));
  const slope = smooth(0, 1.8, Math.min(terrace(x, z), shopPath(x, z)));
  return plateau + (Math.max(0.008, sand + dunes) - plateau) * t * t * (3 - 2 * t) * slope;
}
const samples = new Float32Array((count + 1) ** 2);
for (let i = 0; i < samples.length; ++i)
  samples[i] = relief((i % (count + 1)) * step - half, Math.floor(i / (count + 1)) * step - half);

export function isletGround(x, z) {
  const u = (x - cx + half) / step,
    v = (z - cz + half) / step;
  if (u < 0 || u >= count || v < 0 || v >= count || (x - cx) ** 2 + (z - cz) ** 2 >= half ** 2) return -3;
  const i = Math.floor(u) + Math.floor(v) * (count + 1);
  const a = u % 1,
    b = v % 1,
    A = samples[i],
    B = samples[i + 1],
    C = samples[i + count + 1],
    D = samples[i + count + 2];
  return a + b <= 1 ? A + (B - A) * a + (C - A) * b : D + (C - D) * (1 - a) + (B - D) * (1 - b);
}

export { cx, cz, half, count, plateau, samples };
