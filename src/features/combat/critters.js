import { Sculpture } from '../../render/art.js';
import { TAU, cos, sin } from '../../shared/math.js';

const sides = [-1, 1],
  ink = 0x342336,
  coral = 0xff846d,
  cream = 0xffebbd;
function eye(b, x, y, z, r) {
  b.part('orb', ink, x, y, z, r, r * 1.22, r * 0.64);
  b.part('fruit', 0xfffaff, x - r * 0.25, y + r * 0.42, z + r * 0.55, r * 0.3);
}
function smile(b, x, y, z) {
  for (const s of sides) {
    b.beam('disc', ink, [x, y, z], [x + s * 0.072, y - 0.028, z - 0.002], 0.016);
    b.beam('disc', ink, [x + s * 0.072, y - 0.028, z - 0.002], [x + s * 0.105, y + 0.005, z - 0.01], 0.015);
  }
}

// Each species is baked into three batches. The paired side pieces hinge at
// their local origin so paws, pincers and wings can have independent motion.
function moss(b, paw) {
  const chestnut = 0xbd653b,
    mask = 0x633f34;
  for (let i = 0; i < 7; i++)
    b.part(
      'orb',
      i % 2 ? mask : chestnut,
      0.17 + 0.092 * i,
      0.39 + 0.116 * i,
      -0.35 - 0.09 * i,
      0.255,
      0.23,
      0.23,
    );
  b.part('orb', chestnut, 0, 0.53, 0, 0.5, 0.5, 0.42);
  b.part('orb', cream, 0, 0.49, 0.22, 0.35, 0.4, 0.23);
  for (const [i, s] of sides.entries()) {
    b.part('orb', mask, s * 0.26, 0.13, 0.08, 0.197, 0.142, 0.25);
    paw[i].part('orb', mask, 0, -0.14, 0.12, 0.145, 0.23, 0.142, -0.57);
    b.part('cap', mask, 0.49 * s, 1.47, -0.01, 0.267, 0.65, 0.19, 0, 0, -0.32 * s);
    b.part('cap', coral, 0.49 * s, 1.465, 0.068, 0.17, 0.48, 0.16, 0, 0, -0.32 * s);
  }
  b.part('orb', chestnut, 0, 1.066, 0.018, 0.715, 0.56, 0.531);
  b.part('orb', cream, 0, 0.959, 0.195, 0.697, 0.423, 0.44);
  for (const s of sides) {
    b.part('orb', mask, s * 0.334, 1.057, 0.506, 0.323, 0.178, 0.109, 0, 0.5 * s, -0.28 * s);
    eye(b, 0.252 * s, 1.064, 0.62, 0.078);
    b.part('orb', coral, s * 0.394, 0.933, 0.541, 0.093, 0.045, 0.031, 0, s * 0.43);
    b.part('orb', cream, s * 0.089, 0.943, 0.596, 0.129, 0.112, 0.077);
  }
  b.part('orb', ink, 0, 0.991, 0.67, 0.08, 0.055, 0.038);
  smile(b, 0, 0.93, 0.675);
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    b.part(
      'leaf',
      [0x3c8851, 0x93bc4b, 0x6aa432][i % 3],
      0.42 * cos(a),
      1.49 + 0.048 * sin(i * 5),
      0.32 * sin(a),
      0.194,
      0.133,
      0.189,
    );
  }
  b.part('orb', 0x559d38, 0, 1.552, 0, 0.43, 0.178, 0.34);
  b.part('disc', cream, -0.165, 1.767, 0.043, 0.048, 0.225, 0.048, 0, 0, 0.22);
  b.part('orb', 0xe84d35, -0.195, 1.869, 0.043, 0.196, 0.123, 0.18, 0, 0, 0.22);
  b.part('fruit', cream, -0.115, 1.937, 0.145, 0.034);
  b.part('fruit', cream, -0.26, 1.905, 0.177, 0.028);
  b.part('leaf', 0xb3d95c, 0.194, 1.734, 0.135, 0.095, 0.239, 0.049, 0, 0.2, -0.89);
  return [0.441, 0.699, 0.091];
}

function sand(b, claws) {
  const ochre = 0xef8638,
    red = 0xbc472e,
    gold = 0xffc856,
    iron = 0x854236;
  for (let i = 0; i <= 7; i++) {
    const a = -1.24 + i * 0.438;
    b.part(
      'orb',
      i % 2 ? red : ochre,
      0.073 * i,
      1.107 + 0.756 * sin(a),
      -0.436 - 0.666 * cos(a),
      0.195,
      0.19,
      0.196,
    );
  }
  b.part('orb', iron, 0.515, 1.85, -0.256, 0.204, 0.199, 0.209);
  b.beam('cap', 0xfdb345, [0.515, 1.85, -0.246], [0.426, 1.56, 0.22], 0.162);
  b.part('orb', red, 0, 0.48, 0, 0.592, 0.4, 0.646);
  b.part('orb', iron, 0, 0.754, 0.103, 0.552, 0.435, 0.492);
  b.part('orb', ochre, 0, 0.755, 0.184, 0.528, 0.35, 0.47);
  for (const [i, s] of sides.entries()) {
    for (let k = -1; k <= 1; k++) {
      const knee = [s * (0.782 - 0.083 * Math.abs(k)), 0.34, k * 0.407 - 0.074];
      b.beam('disc', iron, [s * 0.26, 0.36, k * 0.2], knee, 0.072);
      b.part('orb', ochre, ...knee, 0.102);
      b.beam('cap', red, knee, [s * 0.88, 0.007, k * 0.51 - 0.069], 0.114);
    }
    const p = claws[i];
    p.beam('disc', iron, [0, 0, 0], [0.29 * s, 0.083, 0.32], 0.093);
    p.part('orb', red, 0.286 * s, 0.115, 0.357, 0.229, 0.253, 0.283);
    p.part('orb', ochre, 0.248 * s, 0.145, 0.407, 0.223, 0.214, 0.241);
    p.beam('cap', ochre, [0.22 * s, 0.224, 0.472], [0.033 * s, 0.286, 0.781], 0.141);
    p.beam('cap', red, [0.21 * s, 0.035, 0.464], [0.02 * s, -0.023, 0.692], 0.103);
    eye(b, 0.193 * s, 0.757, 0.622, 0.067);
    b.part('fruit', coral, 0.316 * s, 0.67, 0.563, 0.085, 0.038, 0.043);
  }
  smile(b, 0, 0.681, 0.651);
  b.part('orb', gold, 0, 1.003, 0.123, 0.607, 0.35, 0.542);
  b.part('disc', iron, 0, 0.946, 0.143, 0.627, 0.078, 0.58);
  b.part('disc', gold, 0, 0.992, 0.143, 0.639, 0.072, 0.584);
  b.part('disc', red, 0, 1.331, 0.114, 0.128, 0.092, 0.133);
  b.part('peb', 0x23b8bd, 0, 1.087, 0.688, 0.139, 0.163, 0.092);
  for (const s of sides) b.part('fruit', cream, 0.334 * s, 1.061, 0.592, 0.044);
  return [0.428, 0.445, 0.22];
}

function bog(b, legs) {
  const jade = 0x37905d,
    mint = 0x74c960;
  b.part('orb', jade, 0, 0.546, -0.054, 0.564, 0.453, 0.476);
  b.part('orb', cream, 0, 0.515, 0.169, 0.493, 0.403, 0.43);
  b.part('orb', mint, 0, 0.966, 0, 0.741, 0.452, 0.559);
  b.part('orb', cream, 0, 0.854, 0.265, 0.631, 0.292, 0.368);
  for (const [i, s] of sides.entries()) {
    const p = legs[i];
    p.part('orb', jade, s * 0.105, 0, -0.07, 0.245, 0.304, 0.327, -0.42);
    p.part('orb', mint, s * 0.132, -0.254, 0.116, 0.215, 0.086, 0.244);
    for (let j = -1; j <= 1; j++) {
      p.part('orb', 0xb2dc4b, s * 0.162 + j * 0.129, -0.26, 0.306 - 0.043 * j * j, 0.068, 0.058, 0.099);
      b.part('fruit', 0xb2dc4b, s * 0.269 + j * 0.082, 0.088, 0.52 - 0.016 * j * j, 0.06, 0.053, 0.08);
    }
    b.beam('disc', mint, [0.39 * s, 0.682, 0.273], [0.272 * s, 0.109, 0.446], 0.111);
    b.part('orb', jade, s * 0.391, 1.23, 0.198, 0.288, 0.307, 0.243);
    b.part('orb', 0xfff9d2, s * 0.391, 1.249, 0.288, 0.258, 0.272, 0.243);
    eye(b, 0.349 * s, 1.262, 0.497, 0.126);
    b.part('orb', coral, 0.506 * s, 0.946, 0.424, 0.123, 0.057, 0.048, 0, s * 0.42);
    b.beam('disc', ink, [0, 0.851, 0.631], [0.181 * s, 0.863, 0.616], 0.017);
    b.beam('disc', ink, [0.181 * s, 0.863, 0.616], [0.309 * s, 0.925, 0.578], 0.017);
    b.part('orb', jade, 0.098 * s, 1.03, 0.584, 0.027, 0.026, 0.018);
  }
  b.part('orb', 0x20735a, 0, 1.448, -0.161, 0.811, 0.104, 0.6, 0, 0, -0.083);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    b.part(
      'leaf',
      0x42a26d,
      0.4 * cos(a),
      1.493 - 0.043 * cos(a),
      -0.16 + 0.31 * sin(a),
      0.2,
      0.066,
      0.253,
      0,
      Math.PI / 2 - a,
    );
    b.part(
      'orb',
      i % 2 ? 0xff87a0 : 0xffc4cb,
      0.188 + 0.13 * cos(a),
      1.648,
      -0.125 + 0.13 * sin(a),
      0.104,
      0.069,
      0.181,
      -0.73,
      Math.PI / 2 - a,
    );
  }
  b.part('orb', 0xffc836, 0.188, 1.721, -0.125, 0.113);
  return [0.438, 0.327, 0];
}

function frost(b, hooves) {
  const ice = 0x83cfec,
    blue = 0x416da4,
    white = 0xe7faff;
  b.part('orb', ice, 0, 0.604, -0.112, 0.593, 0.534, 0.609);
  b.part('orb', white, 0, 0.61, -0.64, 0.205);
  for (const [i, s] of sides.entries()) {
    for (const k of sides) {
      const p = hooves[i];
      p.part('orb', white, k * s * 0.36, -0.058, k * 0.325, 0.175, 0.3, 0.178);
      p.part('beam', blue, k * s * 0.36, -0.313, k * 0.325, 0.155, 0.163, 0.156);
    }
    b.part('orb', ice, 0.624 * s, 1.24, 0.101, 0.232, 0.122, 0.11, 0, 0, 0.394 * s);
    b.part('orb', coral, 0.669 * s, 1.261, 0.166, 0.142, 0.065, 0.059, 0, 0, 0.394 * s);
    const bend = [s * 0.607, 1.791, -0.077];
    b.beam('beam', blue, [0.306 * s, 1.26, 0.01], bend, 0.142);
    b.beam('cap', ice, bend, [0.598 * s, 2.16, 0.049], 0.111);
    b.beam('cap', ice, [0.524 * s, 1.658, -0.07], [0.871 * s, 1.946, -0.092], 0.084);
    b.beam('cap', ice, [0.537 * s, 1.683, -0.068], [0.327 * s, 1.976, 0.027], 0.075);
  }
  b.part('orb', 0xc83936, 0, 0.829, 0.102, 0.606, 0.159, 0.523);
  b.part('orb', 0xffc635, 0, 0.714, 0.593, 0.119);
  b.part('orb', white, 0, 1.208, 0.159, 0.673, 0.553, 0.553);
  b.part('orb', ice, 0, 1.079, 0.569, 0.28, 0.196, 0.173);
  b.part('orb', ink, 0, 1.127, 0.731, 0.089, 0.052, 0.027);
  smile(b, 0, 1.054, 0.742);
  for (const s of sides) {
    eye(b, 0.298 * s, 1.233, 0.643, 0.072);
    b.part('orb', coral, s * 0.4, 1.115, 0.584, 0.082, 0.039, 0.028, 0, 0.53 * s);
    for (let i = s === 1 ? 0 : 1; i < 3; i++)
      b.part('orb', white, 0.215 * s * i, 1.61 - i * 0.035, 0.383 - i * 0.037, 0.194, 0.178, 0.201);
  }
  b.part('peb', 0x349fd6, 0, 1.551, 0.581, 0.106, 0.153, 0.077);
  return [0, 0.402, -0.079];
}

function crystal(b, wings) {
  const plum = 0x48346c,
    orchid = 0x945bd3,
    amethyst = 0xde9cff;
  b.part('orb', plum, 0, 0.958, 0, 0.413, 0.387, 0.309);
  b.part('orb', orchid, 0, 0.91, 0.115, 0.295, 0.317, 0.283);
  for (const [i, s] of sides.entries()) {
    b.part('orb', plum, 0.215 * s, 0.648, 0.097, 0.11, 0.183, 0.105, -0.5);
    b.part('cap', plum, 0.391 * s, 1.673, 0, 0.277, 0.656, 0.188, 0, 0, -0.486 * s);
    b.part('cap', amethyst, 0.391 * s, 1.673, 0.068, 0.183, 0.487, 0.163, 0, 0, -0.486 * s);
    const w = wings[i];
    // Ribbed, overlapping crystal vanes spread like a folding fan.
    for (let k = 0; k < 3; k++) {
      w.part(
        'peb',
        [0x7b48ba, 0xce78df, 0x9159dd][k],
        s * (0.771 - 0.247 * k),
        0.059 - 0.076 * k,
        0,
        0.392,
        0.405,
        0.093,
        0,
        0,
        (0.44 - 0.257 * k) * s,
      );
    }
    const joint = [0.477 * s, 0.46, 0];
    w.beam('beam', plum, [0, 0, 0], joint, 0.089);
    w.beam('beam', plum, joint, [0.996 * s, 0.264, 0], 0.072);
    w.beam('cap', plum, [0.996 * s, 0.264, 0], [1.198 * s, -0.273, 0], 0.064);
    w.part('peb', 0xb67dd8, 0.997 * s, 0.015, 0, 0.144, 0.335, 0.075, 0, 0, 0.63 * s);
    w.part('peb', 0x8ceaf7, 0.913 * s, 0.102, 0.076, 0.041, 0.063, 0.027);
    w.beam('cap', plum, joint, [0.753 * s, -0.341, 0], 0.056);
    w.part('peb', 0x72ebf9, ...joint, 0.094, 0.163, 0.071);
  }
  b.part('orb', plum, 0, 1.298, 0.022, 0.605, 0.473, 0.437);
  b.part('orb', 0xaf79c6, 0, 1.177, 0.197, 0.49, 0.305, 0.301);
  for (const s of sides) {
    eye(b, 0.235 * s, 1.276, 0.441, 0.081);
    b.part('orb', coral, 0.331 * s, 1.147, 0.411, 0.074, 0.04, 0.028, 0, 0.443 * s);
    b.part('cap', cream, 0.084 * s, 1.063, 0.479, 0.044, 0.133, 0.033, Math.PI);
  }
  smile(b, 0, 1.133, 0.5);
  b.part('peb', 0x54cedf, 0, 1.628, 0.338, 0.133, 0.243, 0.104);
  b.part('peb', 0xdbfcff, 0, 1.662, 0.393, 0.055, 0.108, 0.07);
  b.part('peb', amethyst, 0, 0.811, 0.389, 0.086, 0.14, 0.061);
  return [0.344, 1.021, -0.057];
}

export function critter(id) {
  const body = new Sculpture(),
    limbs = [new Sculpture(), new Sculpture()];
  const [x, y, z] = { moss, sand, bog, frost, crystal }[id](body, limbs);
  return { body: body.geo(), limbs: limbs.map((g) => g.geo()), x, y, z };
}
