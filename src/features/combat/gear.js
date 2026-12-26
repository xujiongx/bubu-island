import { Sculpture } from '../../render/art.js';
import { TAU, sin, cos } from '../../shared/math.js';

const gold = 0xffb02e,
  red = 0xe74619,
  ivory = 0xfff2c3,
  ice = 0x68e9ff,
  blue = 0x246cbf;
const sides = [-1, 1];

export function weapon(id) {
  const g = new Sculpture();
  if (id === 'sword') {
    g.beam('disc', 0x7c2d26, [0, 0, -0.205], [0, 0, 0.2], 0.054);
    for (let i = -3; i <= 3; i++) g.part('disc', gold, 0, 0, i * 0.053, 0.058, 0.014, 0.058, Math.PI / 2);
    g.part('peb', gold, 0, 0, -0.209, 0.085);
    g.part('box', red, 0, 0, 0.645, 0.082, 0.176, 0.958);
    g.beam('cap', gold, [0, 0, 1.079], [0, 0, 1.397], 0.105, 0.069);
    for (const s of sides) {
      g.beam('beam', gold, [0, 0, 0.191], [0, 0.209 * s, 0.291], 0.069);
      g.beam('cap', red, [0, 0.187 * s, 0.278], [0, 0.253 * s, 0.463], 0.064);
      g.part('peb', ivory, s * 0.046, 0, 0.244, 0.045, 0.119, 0.126);
      g.part('box', gold, 0, 0.084 * s, 0.673, 0.074, 0.035, 0.885);
      g.part('peb', ivory, s * 0.042, 0, 0.732, 0.011, 0.049, 0.45);
      for (let i = 0; i < 3; i++) {
        const z = 0.445 + 0.237 * i;
        g.beam(
          'cap',
          i === 1 ? gold : red,
          [0, s * 0.076, z],
          [0.025, s * (0.178 - i * 0.026), z + 0.248],
          0.052,
        );
      }
    }
  } else {
    g.part('disc', 0x2a4279, 0, 0, 0, 0.053, 0.306, 0.053);
    for (const s of sides) {
      const bend = [0, s * 0.421, -0.09],
        end = [0, s * 0.614, -0.296];
      g.beam('beam', blue, [0, s * 0.125, 0], bend, 0.066);
      g.beam('beam', ice, bend, end, 0.056);
      g.beam('cap', ice, end, [0, s * 0.724, -0.243], 0.045);
      g.beam('disc', 0xe2ffff, end, [0, 0, -0.326], 0.009);
      g.part('disc', gold, 0, s * 0.141, 0, 0.067, 0.052, 0.067);
      g.part('peb', ivory, 0, s * 0.31, -0.033, 0.067, 0.101, 0.063);
      g.part('peb', ice, 0, s * 0.292, 0.075, 0.055, 0.073, 0.149, -s * 0.43);
      g.part('peb', ice, 0, s * 0.19, 0.108, 0.054, 0.048, 0.127, -s * 0.18);
      g.part('peb', ivory, 0, s * 0.612, -0.294, 0.048);
    }
  }
  return g.geo();
}

export function arrow() {
  const g = new Sculpture();
  g.beam('disc', 0xf1fdff, [0, 0, -0.532], [0, 0, 0.264], 0.026);
  g.part('peb', ice, 0, 0, 0.257, 0.117, 0.117, 0.238);
  g.part('peb', blue, 0, 0, 0.146, 0.098, 0.098, 0.137);
  for (const s of sides) {
    g.part('peb', ice, 0, s * 0.054, -0.441, 0.036, 0.067, 0.157, s * 0.48);
    g.part('peb', ice, s * 0.054, 0, -0.441, 0.067, 0.036, 0.157, 0, -s * 0.48);
  }
  g.beam('cap', ice, [0, 0, -0.43], [0, 0, -1.26], 0.046);
  return g.geo();
}

export function loot(id) {
  const g = new Sculpture();
  switch (id) {
    case 'moss':
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7;
        g.part('leaf', i % 2 ? 0x499330 : 0x91d338, 0.112 * sin(a), 0, 0.112 * cos(a), 0.119, 0.128, 0.104);
      }
      g.part('orb', 0x4b893a, 0, 0.045, 0, 0.139);
      g.part('leaf', 0xbbe443, 0.089, 0.157, 0, 0.071, 0.173, 0.065, 0, 0, -0.64);
      g.part('leaf', 0x9ad858, -0.079, 0.117, 0, 0.057, 0.136, 0.076, 0, 0, 0.896);
      g.part('fruit', 0xfa5a3b, 0, 0.123, 0.12, 0.066);
      break;
    case 'sand':
      for (let i = 0; i < 3; i++) {
        g.part('ball', red, 0, -0.118 + i * 0.115, 0.069 - 0.069 * i, 0.225, 0.123, 0.138, 0.349);
        g.part('ball', gold, 0, -0.095 + i * 0.115, 0.069 - 0.069 * i, 0.222, 0.13, 0.15, 0.349);
      }
      g.part('peb', 0x31b5bc, 0, 0.136, 0.101, 0.061, 0.087, 0.043);
      break;
    case 'bog':
      g.part('orb', 0xffcc3a, 0, 0.06, 0, 0.123, 0.195, 0.123);
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7;
        g.part(
          'orb',
          i % 2 ? 0xff91aa : 0xffc0bb,
          0.133 * sin(a),
          -0.031,
          0.133 * cos(a),
          0.094,
          0.074,
          0.166,
          -0.636,
          a,
        );
      }
      g.part('orb', 0x55aa6c, 0, -0.129, 0, 0.238, 0.059, 0.219);
      break;
    case 'frost':
      g.beam('beam', blue, [-0.082, -0.233, 0], [0.119, 0.057, 0], 0.11);
      g.beam('cap', ice, [0.117, 0.029, 0], [0.014, 0.346, 0], 0.075);
      g.beam('cap', ice, [0.067, 0.009, 0], [-0.156, 0.183, 0], 0.062);
      g.part('disc', gold, -0.067, -0.195, 0, 0.116, 0.057, 0.116, 0, 0, -0.594);
      break;
    case 'crystal':
      for (let i = 0; i < 3; i++)
        g.part(
          'peb',
          [0x9660f6, 0xca8cf7, 0x9256d8][i],
          -0.124 + i * 0.113,
          0.061 - 0.036 * i,
          0,
          0.112,
          0.28 - 0.04 * i,
          0.1,
          0,
          0,
          -0.35 * i,
        );
      g.part('peb', ice, -0.138, -0.158, 0, 0.107);
      break;
  }
  return g.geo();
}

// A single circling batch per active effect keeps the two elements legible
// from above, even in zones lit only by the cave's ambient light.
export function element(frozen) {
  const g = new Sculpture();
  for (let k = 0; k < 9; k++) {
    const a = (k * TAU) / 9,
      x = 0.66 * sin(a),
      z = 0.66 * cos(a),
      h = 0.3 + 0.218 * sin(a * 5);
    if (frozen) {
      g.part('peb', k % 2 ? ice : blue, x, h, z, 0.144, 0.47, 0.148, 0.27, a);
      g.part('peb', 0xdafaff, x, h + 0.575, z, 0.047, 0.085, 0.046);
    } else {
      g.part('leaf', red, x, h, z, 0.143, 0.287, 0.142, 0.157, a, 0.38);
      g.part('leaf', gold, 1.074 * x, h - 0.089, 1.074 * z, 0.106, 0.211, 0.104, -0.08, a, -0.181);
      g.part('peb', gold, x * 0.95, h + 0.48, z * 0.95, 0.052, 0.089, 0.055);
    }
  }
  return g.geo();
}
