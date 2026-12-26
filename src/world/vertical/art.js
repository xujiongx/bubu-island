import { Color } from 'three';
import { Sculpture } from '../../render/art.js';
import { cos, PI, seed, sin, TAU } from '../../shared/math.js';
import { finish } from '../surfaces.js';
import { bridge, crossing, halfStep, stride } from './profile.js';

const sides = [-1, 1];
const chalk = 0xece4c8,
  limestone = 0xcfbea0,
  azure = 0x298593,
  bronze = 0xa86835,
  gold = 0xf2bd58;
const slate = 0x536483,
  basalt = 0x35435f,
  copper = 0x9e6455,
  neon = 0x91ffff,
  amber = 0xffcf84;

// All architecture uses the same local frame. Positive Z is the front of a
// facade, Y zero is the support height. Keep the emitting parts separate so
// their colour survives the cold ambient light in the caves.
class Carving extends Sculpture {
  finish = finish.stone;
  slab(c, x, y, z, w, h, d, roll = 0) {
    this.part('box', c, x, y, z, w, h, d, 0, 0, roll);
  }
  round(c, x, y, z, r, h) {
    this.part('disc', c, x, y, z, r, h, r);
  }
  ring(c, x, y, z, r, thick) {
    // Straight runs between the keystones let the rings read as masonry.
    for (let i = 0; i < 32; i++) {
      const a = (TAU * i) / 32;
      this.part('box', c, x + r * sin(a), y + r * cos(a), z, r * 0.202, thick, thick, 0, 0, -a);
    }
  }
}

function make(build) {
  const rock = new Carving(),
    glow = new Sculpture();
  build(rock, glow);
  return { solid: rock.pos.length ? rock.geo() : null, light: glow.pos.length ? glow.geo() : null };
}

// Cut the inlay into radial pieces rather than stacking nearly coplanar
// discs. The compass points north on the sky road and south underground.
function mosaic(s, cave) {
  const stone = cave ? slate : chalk,
    trim = cave ? 0x43b0c3 : gold;
  const point = (r, i, y = 0.048) => [r * sin((TAU * i) / 64), y, r * cos((TAU * i) / 64)];
  const tint = new Color();
  const ray = (j) => (j % 4 === 0 ? (j % 8 ? 3.24 : 4.12) : 1.71);
  function face(c, ...points) {
    tint.set(c);
    const start = s.pos.length / 3;
    for (const v of points) {
      s.pos.push(...v);
      s.norm.push(0, 1, 0);
      s.col.push(tint.r, tint.g, tint.b);
    }
    s.idx.push(start, start + 1, start + 2);
    if (points.length === 4) s.idx.push(start + 2, start + 3, start);
  }
  for (let i = 0; i < 64; i++) {
    face(cave ? 0x345074 : azure, point(0, i), point(0.95, i), point(0.95, i + 1));
    for (const [inner, outer, color] of [
      [0.95, 1.07, trim],
      [1.07, ray, i % 2 ? stone : trim],
      [ray, 4.32, cave ? basalt : azure],
      [4.32, 4.44, trim],
      [4.44, 5.18, i % 4 ? stone : trim],
      [5.18, 5.6, cave ? basalt : limestone],
    ]) {
      const r1 = typeof inner === 'function' ? inner : () => inner;
      const r2 = typeof outer === 'function' ? outer : () => outer;
      face(color, point(r1(i), i), point(r2(i), i), point(r2(i + 1), i + 1), point(r1(i + 1), i + 1));
    }
    face(
      cave ? basalt : limestone,
      point(5.6, i),
      point(5.6, i, -0.06),
      point(5.6, i + 1, -0.06),
      point(5.6, i + 1),
    );
  }
}

function tread(s, cave) {
  const r = halfStep;
  s.slab(cave ? slate : chalk, 0, -0.112, 0, 3.48, 0.224, stride - 0.005);
  for (const side of sides) {
    s.slab(cave ? 0x475578 : 0xe0d7be, (side * (r + 1.74)) / 2, -0.112, 0, r - 1.74, 0.224, stride - 0.005);
  }
  s.finish = finish.metal;
  for (const side of sides) s.slab(cave ? copper : gold, side * (r - 0.23), -0.015, 0, 0.095, 0.038, stride);
}

function lamp(s, g, x, y, z, cave) {
  s.finish = finish.metal;
  s.round(bronze, x, y - 0.33, z, 0.33, 0.09);
  s.part('cap', cave ? copper : azure, x, y + 0.45, z, 0.48, 0.45, 0.48);
  s.round(gold, x, y + 0.24, z, 0.455, 0.06);
  s.part('ball', gold, x, y + 0.72, z, 0.09);
  for (const side of sides) s.round(bronze, x + 0.25 * side, y, z, 0.043, 0.57);
  g.part('beam', cave ? neon : amber, x, y, z, 0.246, 0.6, 0.246, PI);
}

function beacon(s, g, cave) {
  s.round(cave ? basalt : limestone, 0, 0.07, 0, 0.58, 0.62);
  s.part('beam', cave ? slate : chalk, 0, 0.88, 0, 0.41, 1.3, 0.41);
  s.round(cave ? copper : azure, 0, 1.46, 0, 0.42, 0.19);
  lamp(s, g, 0, 1.87, 0, cave);
}

function pillar(s, x, z, height, cave) {
  const base = cave ? basalt : limestone,
    trim = cave ? copper : azure;
  s.finish = finish.stone;
  s.round(base, x, 0.06, z, 1.31, 0.93);
  s.round(trim, x, 0.59, z, 1.08, 0.15);
  s.round(cave ? slate : chalk, x, height * 0.5, z, 0.8, height - 1.08);
  for (let i = 0; i < 10; i++) {
    const a = (TAU * (i + 0.5)) / 10;
    s.round(base, x + 0.754 * sin(a), 0.5 * height, z + 0.754 * cos(a), 0.09, height - 1.7);
  }
  s.finish = finish.metal;
  for (const y of [0.74, height * 0.48, height - 0.82]) {
    s.round(trim, x, y, z, 0.9, 0.17);
    s.round(gold, x, y + 0.092, z, 0.903, 0.04);
  }
  s.finish = finish.stone;
  s.round(base, x, height - 0.35, z, 1.05, 0.35);
  s.round(trim, x, height - 0.07, z, 1.25, 0.23);
}

function gate(s, g) {
  for (const side of sides) {
    const x = 5.8 * side;
    pillar(s, x, 0, 7.3, false);
    lamp(s, g, x, 7.71, 0, false);
    for (let i = 0; i < 5; i++) {
      const span = 5.9 - i * 0.85;
      s.slab(
        i % 2 ? gold : chalk,
        x + side * (span * 0.46 - 0.25),
        7.24 - 0.52 * i,
        0,
        span,
        0.44,
        0.6,
        0.46 * side,
      );
    }
    for (let i = 0; i < 11; i++) {
      const a = ((i + 0.5) * PI) / 22;
      s.finish = finish.stone;
      s.slab(
        i % 2 ? chalk : limestone,
        5.78 * side * cos(a),
        5.18 + 5.78 * sin(a),
        0,
        1.03,
        0.79,
        1.34,
        a * side,
      );
      s.finish = finish.metal;
      s.slab(azure, 5.78 * side * cos(a), 5.18 + 5.78 * sin(a), 0.675, 0.68, 0.73, 0.05, a * side);
      s.slab(gold, 5.82 * side * cos(a), 5.18 + 5.82 * sin(a), 0.712, 0.32, 0.32, 0.06, a * side + PI / 4);
    }
    s.round(bronze, 3.5 * side, 8.21, 0, 0.042, 2.7);
    lamp(s, g, 3.5 * side, 6.28, 0, false);
  }
  s.slab(azure, 0, 10.76, 0, 1.86, 1.86, 1.51, PI / 4);
  s.ring(gold, 0, 10.76, 0.81, 0.77, 0.15);
  g.part('orb', amber, 0, 10.76, 0.82, 0.55);
}

function organ(s, g) {
  for (const side of sides) {
    pillar(s, 5.6 * side, 0, 8, false);
    lamp(s, g, 5.6 * side, 8.4, 0, false);
    for (let i = 0; i < 13; i++) {
      const x = (6.6 + 1.18 * i) * side,
        z = -1.8 - 4.7 * sin((PI * i) / 14);
      const h = 7.2 + 11 * sin((PI * i) / 14) - (i % 2) * 2.5;
      s.finish = finish.stone;
      s.round(limestone, x, -1.5, z, 0.83, 6.5);
      s.finish = finish.metal;
      s.round(i % 2 ? bronze : gold, x, 0.5 * h + 1, z, 0.49, h);
      for (const ring of [2.18, h * 0.6, h - 0.72]) {
        s.round(i % 2 ? gold : bronze, x, ring, z, 0.558, 0.19);
        s.round(azure, x, ring - 0.14, z, 0.544, 0.051);
      }
      s.round(limestone, x, 1.77, z, 0.72, 0.18);
      s.round(azure, x, h + 0.84, z, 0.595, 0.23);
      s.round(gold, x, h + 0.99, z, 0.64, 0.074);
      s.round(0x492b1c, x, h + 1.037, z, 0.49, 0.013);
      s.slab(0x55352f, x, 3.08, z + 0.46, 0.44, 0.75, 0.12);
      g.part('box', amber, x, 2.71, z + 0.525, 0.44, 0.084, 0.04);
    }
  }
  s.beam('disc', bronze, [-5.6, 7.7, 0], [5.6, 7.7, 0], 0.115);
  for (let i = -7; i <= 7; i++) {
    const l = 1.35 + 1.16 * cos(i * 0.72);
    s.round(bronze, i * 0.57, 7.15, 0, 0.027, 1.1);
    s.round(gold, i * 0.57, 6.65 - l / 2, 0, 0.133, l);
    g.part('ball', amber, i * 0.57, 6.53 - l, 0, 0.128);
  }
}

function observatory(s, g) {
  for (const side of sides) {
    pillar(s, 7 * side, 0, 10.6, false);
    s.finish = finish.metal;
    s.slab(bronze, side * 6, 10.4, 0, 2.3, 0.54, 0.56);
    s.part('orb', gold, side * 7, 10.9, 0, 0.79);
    for (let i = 1; i <= 5; i++) {
      const x = (8 + 3.6 * i) * side,
        z = -5 * sin(i * 0.8);
      pillar(s, x, z, 10 - i * 1.15, false);
      lamp(s, g, x, 10.39 - i * 1.15, z, false);
    }
  }
  s.ring(azure, 0, 10.4, 0, 5.96, 0.52);
  s.ring(gold, 0, 10.4, 0.29, 5.95, 0.12);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    if (cos(a) < -0.71) continue;
    s.slab(gold, 6.55 * sin(a), 10.4 + 6.55 * cos(a), 0, 0.28, i % 3 ? 1 : 2.1, 0.24, -a);
  }
  g.part('orb', 0xffde84, 0, 10.4, 0, 1.81);
}

function orbit(s, g) {
  s.finish = finish.metal;
  s.ring(gold, 0, 0, 0, 4.9, 0.2);
  s.ring(bronze, 0, 0, 0, 4.58, 0.09);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    s.part('ball', azure, 4.71 * sin(a), 4.71 * cos(a), 0, i % 3 ? 0.23 : 0.51);
    g.part('ball', neon, 4.71 * sin(a), 4.71 * cos(a), 0.21, i % 3 ? 0.09 : 0.39);
  }
}

function crystal(s, g, x, y, z, r, h, roll, violet) {
  const face = violet ? 0x9c73e0 : 0x279eae,
    edge = violet ? 0xd7aeff : neon;
  // Tapered prisms catch different colours on adjacent facets.
  const a = sin(roll),
    b = cos(roll);
  const cx = x - h * a,
    cy = y + h * b;
  s.part('beam', face, x - h * 0.5 * a, y + h * 0.5 * b, z, r, h, r, 0, 0, roll);
  g.part('cap', edge, cx - r * a * 0.68, cy + r * b * 0.68, z, r * 0.7, r * 1.4, r * 0.7, 0, 0, roll);
  for (const side of sides) {
    g.beam(
      'stem',
      edge,
      [x - h * a * 0.32 + 0.83 * side * r * b, y + h * b * 0.32 + 0.83 * side * r * a, z + r * 0.34],
      [cx + 0.6 * side * r * b, cy + 0.6 * side * r * a, z + r * 0.35],
      0.03 * r,
    );
  }
}

function geode(s, g) {
  s.part('ball', basalt, 0, 0, 0, 1.35, 0.56, 1.37);
  crystal(s, g, 0, 0.1, 0, 0.47, 2.24, -0.11, false);
  crystal(s, g, -0.46, 0.13, 0.12, 0.36, 1.48, 0.41, true);
  crystal(s, g, 0.36, 0.16, 0.5, 0.26, 1.02, -0.73, false);
}

function rift(s, g) {
  for (const side of sides) {
    for (let i = 0; i < 5; i++) {
      const x = side * (5.9 + 1.72 * i),
        h = 8.8 + 5 * sin(1.66 * i) + (side === 1 ? 2.9 : 0);
      s.part(
        'beam',
        i % 2 ? slate : basalt,
        x,
        h / 2 - 0.76,
        -0.76 * i,
        2.36,
        h + 2.5,
        2.16,
        0,
        0,
        -side * 0.15,
      );
      crystal(s, g, x, -0.4, 1.83 - 0.73 * i, 0.57, 2.93 + i * 0.67, side * sin(i + 1) * 0.19, i % 3);
    }
    for (let i = 0; i < 5; i++) {
      s.part(
        'ball',
        i % 2 ? slate : basalt,
        side * (5.27 - 1.12 * i),
        6.73 + i * 0.94,
        0,
        2.65,
        2.14,
        2.12,
        0,
        0,
        -0.42 * side,
      );
      s.part('cap', slate, side * (1.12 * i + 0.5), 8.42 - 0.74 * i, 0.24, 0.76, 2.54, 0.67, PI);
    }
    s.beam('disc', copper, [0, 7.13, 2.61], [side * 6.41, 9.45, 2.61], 0.062);
    for (let i = 0; i < 3; i++) {
      const x = side * (i * 1.38 + 0.73),
        l = 0.77 + (i % 2);
      s.round(copper, x, 7.36 + i * 0.5 - l * 0.5, 2.61, 0.046, l);
      lamp(s, g, x, 6.79 + i * 0.5 - l, 2.61, true);
    }
  }
}

function palace(s, g) {
  for (const side of sides) {
    pillar(s, 6.7 * side, 0, 11, true);
    for (let i = 0; i < 13; i++) {
      const x = (7.25 + i * 1.29) * side,
        z = -3.36 - 2 * sin(i);
      const h = 14 + 7 * sin(i * 0.78 + side) - i * 0.36;
      s.part('ball', i % 2 ? basalt : slate, x, -0.72, z, 3.3, 5.18, 3.29);
      crystal(s, g, x, 0, z, 1.57, h, -side * 0.29 * sin(0.57 * i), i % 3 === 1);
      crystal(s, g, x, -0.49, z + 4.2, 0.67, h * 0.47, side * 0.34, i % 3 !== 1);
    }
  }
  s.ring(copper, 0, 10.1, 0, 5.82, 0.78);
  s.ring(0x52afc6, 0, 10.1, 0.41, 5.83, 0.16);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    if (cos(a) < -0.69) continue;
    crystal(s, g, 5.83 * sin(a), 10.1 + 5.83 * cos(a), 0, 0.75, i % 2 ? 1.54 : 3.79, -a, i % 2);
  }
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    s.slab(gold, 5.15 * sin(a), 10.1 + 5.15 * cos(a), 0, 0.14, 0.57, 0.15, -a);
  }
}

// Give the suspended crystal individually coloured table, girdle and
// pavilion facets. Its bright edges remain visible as the stone turns.
function heart(s, g) {
  const tint = new Color();
  const p = (i, r, h) => [r * sin((i * TAU) / 8), h, r * cos((i * TAU) / 8)];
  function triangle(a, b, c, color) {
    const k = g.pos.length / 3;
    tint.set(color);
    g.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      g.norm.push(0, 1, 0);
      g.col.push(tint.r, tint.g, tint.b);
    }
    g.idx.push(k, k + 1, k + 2);
  }
  for (let i = 0; i < 8; i++) {
    const a = p(i, 1.62, 0.49),
      b = p(i + 1, 1.62, 0.49);
    const c = p(i + 0.5, 1.28, -0.68),
      d = p(i - 0.5, 1.28, -0.68);
    triangle(a, b, p(0, 0, 3.14), i % 2 ? 0x77efff : 0xc7ffff);
    triangle(a, c, b, i % 3 ? 0x42c0df : 0x917ce9);
    triangle(a, d, c, i % 2 ? 0x9edaff : 0x4e94ed);
    triangle(d, p(0, 0, -3.14), c, i % 3 ? 0x72bcff : 0x827ae0);
    g.beam('stem', 0xeaffff, a, p(0, 0, 3.14), 0.023);
  }
}

function walk(s, g, cave) {
  const r = crossing.halfWidth;
  s.slab(cave ? slate : limestone, 0, -0.225, 0, 8, 0.62, r * 2);
  for (const side of sides) {
    const z = (r - 0.23) * side;
    s.slab(cave ? basalt : azure, 0, 0.076, z, 8, 0.244, 0.46);
    s.slab(cave ? copper : gold, 0, 0.09, z * 0.82, 8, 0.013, 0.116);
    s.slab(cave ? slate : chalk, 0, 0.5, z, 0.63, 0.97, 0.63);
    g.part('disc', cave ? neon : amber, 0, 1.12, z, 0.19, 0.41, 0.19);
    s.part('cap', cave ? copper : azure, 0, 1.53, z, 0.44, 0.44, 0.44);
    s.beam('disc', bronze, [0, 0.84, z], [-4, 0.54, z], 0.042);
    s.beam('disc', bronze, [0, 0.84, z], [4, 0.54, z], 0.042);
  }
}

function turbine(s, g) {
  s.round(limestone, 0, 0.3, 0, 2.25, 0.6);
  s.round(azure, 0, 0.69, 0, 1.94, 0.18);
  s.part('beam', chalk, 0, 5.68, 0, 1.73, 10.1, 1.73);
  s.finish = finish.metal;
  for (const h of [2.8, 6.83, 10.57]) s.round(azure, 0, h, 0, 1.86 - h * 0.052, 0.43);
  s.part('cap', gold, 0, 12.19, 0, 1.84, 3.5, 1.84);
  s.part('disc', bronze, 0, 9.04, 1.28, 0.64, 1.46, 0.64, PI / 2);
  g.part('ball', amber, 0, 14.03, 0, 0.35);
}

function blades(s, g) {
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    s.finish = finish.metal;
    s.slab(gold, 4.12 * sin(a), 4.12 * cos(a), 0, 0.175, 8.23, 0.16, -a);
    for (let k = 0; k < 6; k++) {
      const r = 3.57 + 0.79 * k,
        d = 0.41 + k * 0.09;
      s.finish = finish.fabric;
      s.slab(
        k === 4 ? gold : i % 2 ? azure : chalk,
        r * sin(a) + d * cos(a),
        r * cos(a) - d * sin(a),
        0,
        d * 2,
        0.78,
        0.089,
        -a,
      );
    }
    g.part('ball', amber, 8.5 * sin(a), 8.5 * cos(a), 0, 0.21);
  }
  s.part('orb', gold, 0, 0, 0.32, 1.08);
  g.part('orb', amber, 0, 0, 1.03, 0.52);
}

function umbrella(s, g) {
  const random = seed(8023);
  s.part('beam', 0x785d8a, 0, 5.09, 0, 1.72, 10.58, 1.64);
  s.part('orb', 0x8d4a98, 0, 10.59, 0, 7.31, 3.36, 7.32);
  g.part('disc', 0xb57cff, 0, 9.58, 0, 7.13, 0.21, 7.14);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24,
      r = 5.73 + 0.92 * random(),
      y = 3 + random() * 4;
    const x = sin(a) * r,
      z = cos(a) * r;
    s.beam('disc', 0xad70be, [0, 6.48, 0], [x, 9.52, z], 0.18);
    g.beam('stem', 0x9c79de, [x, 9.56, z], [x, y, z], 0.028);
    g.part('orb', i % 2 ? neon : 0xe497ff, x, y, z, 0.17, 0.38, 0.17);
    g.part('ball', 0xf9c7ff, x * 0.78, 13.07, z * 0.78, 0.28, 0.32, 0.28);
  }
}

function span(s, g) {
  // An eight-metre repeat. Slabs meet at the cable's suspension point.
  const w = bridge.halfWidth;
  for (let i = 0; i < 10; i++) s.slab(i % 2 ? slate : 0x677896, 0, -0.19, i * 0.8 - 3.6, w * 2, 0.62, 0.793);
  for (const side of sides) {
    const x = side * (w - 0.21);
    s.slab(basalt, x, 0.18, 0, 0.48, 0.56, 8);
    s.slab(0x55435b, x, 1.08, 0, 0.17, 0.16, 8);
    for (let i = 0; i < 4; i++) s.round(copper, x, 0.71, i * 2 - 3.9, 0.11, 0.87);
    s.round(slate, x, 1.92, -4, 0.26, 3.99);
    s.round(copper, x, 3.88, -4, 0.32, 0.15);
    s.beam('disc', copper, [x, 3.94, -4], [x, 2.97, 0], 0.054);
    s.beam('disc', copper, [x, 2.97, 0], [x, 3.94, 4], 0.054);
    lamp(s, g, x, 2.35, 0, true);
    s.part('cap', basalt, x, -2.3, -4, 0.77, 6.37, 1.34, PI);
  }
}

function waymark(s, g, cave) {
  // Broken rib-vaults descend with the trail. On the high road each
  // lintel is held between two half-open wings.
  for (const side of sides) {
    const x = 6.4 * side;
    if (cave) {
      s.part('beam', slate, x, 4.28, 0, 1.95, 10.8, 1.93, 0, 0, 0.15 * side);
      crystal(s, g, x, 0, 1.85, 0.58, 3.8, side * 0.38, false);
      for (let j = 0; j < 5; j++) {
        const a = (PI * j) / 10;
        s.part(
          'ball',
          j % 2 ? slate : basalt,
          5.61 * side * cos(a),
          7.18 + 5.08 * sin(a),
          0,
          1.98,
          1.62,
          1.27,
          0.2,
          0,
          -a * side,
        );
        if (j > 1)
          g.part(
            'cap',
            j % 2 ? neon : 0x8f84e8,
            side * 5.61 * cos(a),
            5.23 + 4.57 * sin(a),
            0,
            0.31,
            j % 2 ? 3.5 : 4.95,
            0.31,
            PI,
          );
      }
    } else {
      pillar(s, x, 0, 7.35, false);
      s.finish = finish.metal;
      s.beam('disc', bronze, [x, 7.28, 0], [side * 1.71, 7.28, 0], 0.096);
      for (let j = 0; j < 6; j++) {
        const r = 2.5 - 0.33 * j;
        s.slab(
          j % 2 ? gold : azure,
          x + j * side * 0.58,
          7.2 + 0.54 * j,
          0,
          0.44,
          r * 2,
          0.46,
          -0.471 * side,
        );
        g.part('ball', amber, x + (j * 0.58 + r * 0.451) * side, 7.2 + j * 0.54 + r * 0.884, 0, 0.218);
      }
      for (const j of [2.45, 4.1]) {
        s.round(bronze, side * j, 6.41, 0, 0.04, 1.74);
        lamp(s, g, side * j, 4.97, 0, false);
      }
    }
  }
  if (!cave) {
    s.ring(azure, 0, 7.28, 0, 1.67, 0.26);
    s.ring(gold, 0, 7.28, 0.12, 1.54, 0.125);
    g.part('peb', amber, 0, 7.28, 0, 0.63, 1.01, 0.63);
  }
}

function basaltColumn(s) {
  s.part('beam', basalt, 0, 0.14, 0, 1.1, 0.7, 1.04);
  s.part('beam', slate, 0, 0.76, 0, 1.32, 0.67, 1.2, PI);
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    s.part(
      'beam',
      i % 2 ? slate : 0x47516c,
      sin(a) * 0.81,
      0.22,
      cos(a) * 0.81,
      0.29,
      0.6 + 0.31 * sin(i * 7),
      0.28,
    );
  }
}

function stalactite(s) {
  s.part('cap', slate, 0, -0.27, 0, 1.06, 1.37, 1.02, PI);
  s.part('cap', basalt, 0.71, -0.07, 0, 0.57, 0.97, 0.62, PI + 0.1);
  s.part('cap', 0x526a81, 0.07, -0.16, 0.44, 0.45, 0.86, 0.45, PI - 0.06);
}

function fungi(s, g) {
  const random = seed(3737);
  for (let i = 0; i < 3; i++) {
    const x = 1.52 * (random() - 0.5),
      z = 1.32 * (random() - 0.5),
      r = 0.14 + 0.23 * random();
    const y = 1.81 * r;
    s.part('stem', 0x5b8098, x, y * 0.29, z, 0.22 * r, y * 1.51, 0.21 * r);
    g.part('disc', i % 2 ? neon : 0xe589ff, x, y, z, r, 0.05, r);
    s.part('peb', i % 2 ? 0x1b948e : 0xad56c3, x, y + r * 0.07, z, r, r * 0.62, r);
    g.part('peb', amber, x, y + r * 0.72, z, 0.057, 0.02, 0.054);
  }
}

function cypress(s, detailed = true) {
  s.finish = finish.wood;
  s.part('beam', 0x6d5142, 0, 1.71, 0, 0.34, 5.36, 0.35);
  s.finish = finish.plain;
  const tones = [0x2e6056, 0x3a7969, 0x448373, 0x5b9870, 0x8cb88a];
  for (let j = 0; j < 5; j++) {
    const r = 1.43 - j * 0.18,
      y = 2.77 + j * 0.87;
    s.part('cap', tones[j], 0, y, 0, r, 2.81, r, 0, j * 1.3, -0.04);
    if (!detailed) continue;
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5 + j * 0.8;
      s.part(
        'peb',
        tones[j],
        0.7 * r * sin(a),
        y - 0.74 + 0.16 * sin(7 * a),
        r * 0.7 * cos(a),
        r * 0.39,
        0.43,
        r * 0.85,
        0.48,
        a,
        0.16,
      );
    }
  }
}

function daisies(s) {
  const random = seed(7886);
  s.finish = finish.plain;
  for (let i = 0; i < 7; i++) {
    const x = random() * 1.64 - 0.82,
      z = random() * 1.72 - 0.86;
    const h = random() * 0.57 + 0.28;
    s.part('peb', i % 2 ? 0x82af51 : 0x4e934d, x, 0.13, z, 0.128, h * 0.74, 0.076, 0.13, i * 4.66, 0.4);
    if (i % 2) {
      s.part('stem', 0x75aa4a, x, h * 0.4, z, 0.022, h * 1.19, 0.022);
      for (let k = 0; k < 5; k++) {
        const a = (TAU * k) / 5;
        s.part(
          'peb',
          i % 3 ? 0xffeedb : 0xffae75,
          x + 0.104 * sin(a),
          h + 0.024,
          z + 0.104 * cos(a),
          0.081,
          0.037,
          0.097,
          -0.31,
          a,
        );
      }
      s.part('peb', gold, x, h + 0.068, z, 0.087, 0.077, 0.087);
    }
  }
}

function isle(s) {
  s.part('cap', 0x8c847c, 0, -5, 0, 8, 12, 7.6, PI);
  s.part('ball', 0xaaa191, 0, -1.09, 0, 8.51, 2.56, 7.63);
  s.part('ball', 0x81a65b, 0, 0, 0, 8.6, 1.85, 7.63);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    s.part('cap', 0xa29c87, sin(a) * 5, -3.1, 4.55 * cos(a), 2.4, 8 + 3 * cos(8 * i), 2.41, PI);
    s.part(
      'cap',
      i % 2 ? 0x3e7960 : 0x457b69,
      4.19 * sin(a),
      3.54,
      3.2 * cos(a),
      1.59,
      6.6 + 2 * cos(9 * i),
      1.56,
    );
  }
  s.finish = finish.metal;
  s.round(azure, 0, 4.18, 0, 0.92, 6);
  s.part('cap', gold, 0, 8.31, 0, 1.64, 3.02, 1.64);
}

const builders = {
  skyFoot: gate,
  skyGarden: organ,
  skyCrown: observatory,
  caveMouth: rift,
  caveBridge: span,
  caveHeart: palace,
  skyCourt: (s) => mosaic(s, false),
  caveCourt: (s) => mosaic(s, true),
  skyStep: (s) => tread(s, false),
  caveStep: (s) => tread(s, true),
  skyLamp: (s, g) => beacon(s, g, false),
  caveLamp: (s, g) => beacon(s, g, true),
  skyWalk: (s, g) => walk(s, g, false),
  caveWalk: (s, g) => walk(s, g, true),
  skyArch: (s, g) => waymark(s, g, false),
  caveArch: (s, g) => waymark(s, g, true),
  turbine,
  blades,
  umbrella,
  heart,
  geode,
  orbit,
  fungi,
  cypress,
  daisies,
  isle,
  basaltColumn,
  stalactite,
  distantPine: (s) => cypress(s, false),
};
export function carving(name) {
  return make(builders[name]);
}
