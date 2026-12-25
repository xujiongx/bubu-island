import { PI, TAU, cos, sin } from '../../../shared/math.js';
import { finish } from '../../../world/surfaces.js';
import { dark, brass, oak, cream, sides } from './landscape.js';

const ink = 0x194354,
  ivory = 0xfff2cf;
const paint = [
  [0xf2b36b, 0x2d796e, 0xa33821, 0xd95931],
  [0xffdcad, 0xb7443d, 0x2f5860, 0x44827e],
  [0xe4a586, 0x246a7b, 0x994033, 0xba5436],
  [0xeae8c2, 0x638032, 0x4b6358, 0x67857a],
];

function windowFrame(b, x, y, z, accent, upper) {
  b.finish = finish.wood;
  b.box(dark, x, y, z, 1.49, 1.63, 0.13);
  for (const s of sides) {
    b.box(cream, x + s * 0.637, y, z + 0.084, 0.087, 1.53, 0.08);
    b.box(cream, x, y + s * 0.716, z + 0.09, 1.39, 0.085, 0.094);
    if (upper) {
      b.box(accent, x + s * 0.865, y, z + 0.048, 0.335, 1.62, 0.15);
      for (let j = -3; j <= 3; j++)
        b.box(accent, x + s * 0.865, y + j * 0.19, z + 0.149, 0.316, 0.109, 0.059);
    }
  }
  b.box(cream, x, y, z + 0.108, 0.065, 1.45, 0.084);
  b.box(cream, x, y + 0.056, z + 0.108, 1.4, 0.056, 0.084);
  b.box(dark, x, y - 0.87, z + 0.094, 1.73, 0.147, 0.39);
  if (upper) {
    b.box(accent, x, y - 0.69, z + 0.26, 1.38, 0.31, 0.31);
    b.box(brass, x, y - 0.53, z + 0.26, 1.46, 0.048, 0.36);
    for (let i = -3; i <= 3; i++) {
      b.part('peb', i % 2 ? 0x598738 : 0x8aaf4b, x + i * 0.17, y - 0.46, z + 0.278, 0.174, 0.146, 0.18);
      b.part(
        'fruit',
        i % 2 ? 0xe24137 : 0xffbf39,
        x + i * 0.17,
        y - 0.37 + 0.038 * cos(i * 7),
        z + 0.334,
        0.084,
      );
    }
  }
}

// The perimeter is built from recessed shop fronts. Their long side walls and
// the backs of the roofs fall beyond the public square's low stone balustrade.
function arcade(v, x, z, yaw, style, extra) {
  const [wall, accent, tile, lighter] = paint[style],
    y = 5.87 + extra;
  const width = 7.2;
  v.model(
    '风铃街 · 店铺廊面',
    x,
    0,
    z,
    (b) => {
      b.finish = finish.plaster;
      b.box(wall, 0, y / 2, -2.96, width, y, 5.92);
      b.finish = finish.stone;
      b.box(0xaf8f75, 0, 0.23, -2.96, width + 0.13, 0.46, 6.16);
      b.finish = finish.wood;
      for (const s of sides) {
        b.box(oak, s * 3.48, y / 2, 0, 0.19, y, 0.22);
        b.box(oak, s * 1.14, y / 2, 0, 0.145, y, 0.16);
        b.box(dark, s * 2.91, y - 0.57, 0.03, 0.165, 1.47, 0.144, -s * 0.82);
      }
      for (const h of [2.96, y - 0.14]) {
        b.box(dark, 0, h, 0.012, width, 0.26, 0.31);
        b.box(brass, 0, h + 0.112, 0.081, width, 0.056, 0.29);
      }
      for (const u of [-2.31, 0, 2.31]) windowFrame(b, u, 4.51 + extra * 0.36, 0.097, accent, true);
      for (const s of sides) windowFrame(b, s * 2.31, 1.49, 0.097, accent, false);
      b.box(dark, 0, 1.23, 0.093, 1.71, 2.46, 0.21);
      for (let i = -3; i <= 3; i++) b.box(accent, i * 0.206, 1.21, 0.211, 0.199, 2.35, 0.089);
      b.box(cream, 0, 1.61, 0.233, 1.15, 1.14, 0.08);
      b.box(cream, 0, 1.61, 0.313, 0.087, 1.12, 0.073);
      b.box(cream, 0, 1.61, 0.313, 1.1, 0.087, 0.073);
      b.orb(brass, 0.49, 1.02, 0.307, 0.08);
      b.finish = finish.fabric;
      for (let i = -6; i <= 6; i++) {
        const c = i % 2 === 0 ? accent : ivory;
        b.part('box', c, i * 0.49, 2.765, 0.57, 0.49, 0.073, 1.37, 0.31);
        b.box(c, i * 0.49, 2.47, 1.209, 0.49, 0.18, 0.066);
        b.part('disc', c, i * 0.49, 2.414, 1.204, 0.244, 0.071, 0.132, PI / 2);
      }
      // Overlapping courses and standing seams follow the slope of the eaves.
      b.finish = finish.tile;
      for (const s of sides) {
        const slope = 0.568;
        for (let j = 0; j < 10; j++) {
          const offset = 0.22 + j * 0.426;
          b.part(
            'box',
            j % 3 ? tile : lighter,
            0,
            y + (4.32 - offset) * sin(slope),
            -2.94 + s * offset * cos(slope),
            7.26,
            0.145,
            0.464,
            s * (slope + 0.089),
          );
        }
        for (let i = -6; i <= 6; i++)
          b.part('box', lighter, i * 0.57, y + 1.21, -2.94 + s * 1.82, 0.062, 0.117, 4.34, s * slope);
      }
      b.box(lighter, 0, y + 2.32, -2.94, 7.31, 0.19, 0.29);
      b.finish = finish.stone;
      b.box(0x975636, 2.27, y + 2.1, -3.81, 0.8, 2.03, 0.69);
      b.box(0xc48361, 2.27, y + 3.04, -3.81, 0.92, 0.22, 0.78);
    },
    yaw,
  );
  v.model(
    '店铺灯光',
    x,
    0,
    z,
    (b) => {
      for (const u of [-2.31, 0, 2.31]) b.box(0xb7dce9, u, 4.51 + extra * 0.36, 0.187, 1.21, 1.37, 0.038);
      for (const s of sides) b.box(0xb7dce9, s * 2.31, 1.49, 0.187, 1.21, 1.37, 0.038);
      b.box(0xb7dce9, 0, 1.61, 0.286, 1.014, 1.018, 0.03);
    },
    yaw,
    v.glass,
  );
}

function clocktower(v) {
  const z = -14;
  v.blocks.push({ x: 0, z, w: 5.04, d: 4.67, h: 12 });
  v.model('铜钟楼', 0, 0, z, (b) => {
    b.finish = finish.stone;
    b.box(0xb98c5e, 0, 0.59, 0, 4.89, 1.18, 4.56);
    for (let i = 0; i < 4; i++) b.box(i % 2 ? 0xdfb889 : 0xebc690, 0, 0.12 + i * 0.29, 0, 5.01, 0.213, 4.67);
    b.finish = finish.plaster;
    b.box(0xffdfab, 0, 4.31, 0, 4.49, 6.31, 4.2);
    b.finish = finish.wood;
    for (const s of sides) {
      b.box(oak, s * 2.11, 4.35, 2.086, 0.29, 6.29, 0.24);
      b.box(dark, s * 1.28, 4.12, 2.119, 0.155, 2.3, 0.161, -s * 0.71);
      b.box(oak, s * 1.79, 8.64, 1.77, 0.25, 2.29, 0.24);
      b.box(oak, s * 1.79, 8.64, -1.77, 0.25, 2.29, 0.24);
      b.box(dark, s * 1.4, 9.24, 1.785, 0.16, 1.19, 0.165, -s * 0.71);
    }
    b.box(dark, 0, 1.99, 2.14, 2.46, 2.21, 0.28);
    b.disc(dark, 0, 2.8, 2.14, 1.23, 0.28);
    for (let i = -5; i <= 5; i++) {
      const h = 1.66 + Math.sqrt(1.15 - (i * 0.19) ** 2);
      b.box(0x256161, i * 0.19, 1.08 + h / 2, 2.276, 0.182, h, 0.1);
    }
    b.finish = finish.metal;
    for (const h of [4.08, 7.33, 9.82]) {
      b.box(0x195051, 0, h, 0, 4.94, 0.304, 4.56);
      b.box(brass, 0, h + 0.14, 0, 5.03, 0.087, 4.66);
    }
    b.disc(ink, 0, 5.73, 2.23, 1.52, 0.33);
    b.disc(brass, 0, 5.73, 2.405, 1.406, 0.103);
    b.disc(ivory, 0, 5.73, 2.484, 1.288, 0.085);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      b.box(ink, sin(a) * 1.116, 5.73 + cos(a) * 1.116, 2.55, i % 3 ? 0.073 : 0.144, 0.203, 0.045, -a);
    }
    b.part('cap', 0x267474, 0, 11.46, 0, 3.43, 3.19, 3.43, 0, PI / 4);
    b.cyl(brass, 0, 13.12, 0, 0.082, 1.53);
    b.orb(brass, 0, 13.72, 0, 0.218);
    b.cyl(brass, 0, 9.61, 0, 0.078, 0.46);
  });
  v.sign('风 铃 镇', 0, 1.85, z + 2.362, 2, 0.64, '#185463');
  const bell = v.model('钟摆', 0, 9.49, z, (b) => {
    b.finish = finish.metal;
    b.orb(brass, 0, -0.53, 0, 0.57, 0.59, 0.57);
    b.part('beam', brass, 0, -0.79, 0, 0.77, 0.61, 0.77);
    b.cyl(0xefb856, 0, -1.09, 0, 0.816, 0.134);
    b.orb(dark, 0, -1.23, 0, 0.13);
  });
  const hands = [1, 0.74].map((length, i) =>
    v.model('钟针', 0, 5.73, z + 2.598 + i * 0.064, (b) => {
      b.box(ink, 0, length * 0.42, 0, 0.073 + i * 0.047, length, 0.053);
      b.disc(brass, 0, 0, 0.027, 0.114, 0.073);
    }),
  );
  v.ticks.push((t) => {
    bell.rotation.z = 0.221 * sin(2.3 * t);
    hands[0].rotation.z = -1.38 - t * 0.14;
    hands[1].rotation.z = 1.46 - (t * 0.14) / 12;
  });
}

export function district(v) {
  for (let j = -3; j <= 3; j++) {
    if (j !== 0) arcade(v, j * 7.3, -19.64, 0, (j + 4) % 4, 1 + 0.76 * sin(5 * j));
    arcade(v, j * 7.3, 20.7, PI, (j + 5) % 4, 1 + 0.6 * cos(j));
  }
  for (const s of sides)
    for (let j = -2; j <= 2; j++)
      arcade(v, s * 24.2, j * 7.3, (-s * PI) / 2, (j + 3 + s) % 4, 1 + 0.72 * cos(j + 3));
  clocktower(v);
}
