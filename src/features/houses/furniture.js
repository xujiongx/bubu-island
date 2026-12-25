import { PI, TAU, cos, sin } from '../../shared/math.js';
import { finish } from '../../world/surfaces.js';

const oak = 0xa6663d,
  pine = 0xd79651,
  dark = 0x57312b,
  cream = 0xffefc7;
const gold = 0xeab548,
  brass = 0xb57334,
  slate = 0x3d4b52,
  red = 0xc04431,
  aqua = 0x438c90;
const colors = [red, 0x509675, gold, 0x456f9e, 0x9d565f, cream, 0xa46c43];
const sides = [-1, 1];

function bouquet(b, x, y, z, color) {
  const phase = x * 1.7 + y * 3.3 + (color % 11);
  b.finish = finish.tile;
  b.part('beam', 0xc16946, x, y + 0.18, z, 0.28, 0.36, 0.28, PI);
  b.cyl(0xe38e56, x, y + 0.35, z, 0.29, 0.087);
  b.cyl(0xf7c17d, x, y + 0.307, z, 0.28, 0.022);
  b.cyl(0x863d2b, x, y + 0.021, z, 0.211, 0.041);
  b.finish = finish.stone;
  b.cyl(dark, x, y + 0.4, z, 0.25, 0.031);
  b.finish = finish.plain;
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + phase,
      r = j ? 0.267 : 0.027;
    const u = r * sin(a),
      v = r * cos(a);
    const h = j ? 0.93 + 0.14 * cos(a * 1.35 + phase) - v * 0.32 : 1.23;
    const px = x + u,
      py = y + h,
      pz = z + v;
    b.beam('stem', 0x48754a, [x + u * 0.4, y + 0.37, z + v * 0.4], [px, py, pz], 0.018);
    for (const side of sides) {
      const leaf = a + side * 0.64;
      b.part(
        'ball',
        j % 2 ? 0x749c48 : 0x3c8054,
        x + u * 0.64 + 0.106 * sin(leaf),
        y + 0.59 + side * 0.06,
        z + v * 0.64 + 0.106 * cos(leaf),
        0.09,
        0.199,
        0.037,
        0.81,
        leaf,
      );
    }
    const n = 5 + ((color + j) % 3);
    for (let k = 0; k < n; k++) {
      const t = a + (k * TAU) / n;
      b.part(
        'peb',
        j === 2 ? cream : color,
        px + 0.077 * sin(t),
        py + 0.061 * cos(t),
        pz - 0.052 * cos(t),
        0.058,
        0.095,
        0.043,
        -0.69,
        0,
        -t,
      );
    }
    b.part('ball', gold, px, py + 0.025, pz + 0.032, 0.055);
  }
  b.finish = finish.auto;
}

function jar(b, x, y, z, color) {
  b.finish = finish.glass;
  b.cyl(color, x, y + 0.208, z, 0.18, 0.375);
  b.orb(color, x, y + 0.363, z, 0.179, 0.061, 0.179);
  b.finish = finish.fabric;
  b.cyl(cream, x, y + 0.194, z, 0.185, 0.141);
  b.disc(color, x, y + 0.195, z + 0.183, 0.047, 0.011);
  b.part('beam', color === red ? 0xfbe0ac : cream, x, y + 0.396, z, 0.209, 0.079, 0.209);
  b.finish = finish.metal;
  b.cyl(brass, x, y + 0.435, z, 0.166, 0.048);
  b.cyl(gold, x, y + 0.46, z, 0.158, 0.012);
  b.finish = finish.auto;
}

function loaf(b, x, y, z) {
  const phase = sin(7.83 * x + y * 8.31 + z * 4);
  const r = 0.266 + 0.027 * phase,
    h = 0.133 - 0.016 * phase;
  b.finish = finish.plaster;
  b.orb(0xb95720, x, y + h * 0.78, z, r, h, 0.178);
  b.orb(phase < -0.3 ? 0xcf782f : 0xe6973b, x, y + h * 1.12, z, r * 0.96, h * 0.88, 0.17);
  for (const dx of [-0.122, 0, 0.122]) {
    const t = y + 1.915 * h - Math.abs(dx) * 0.119;
    b.part('orb', 0x964314, x + dx, t - 0.007, z, 0.037, 0.029, 0.112, 0, 0.39);
    b.part('orb', 0xffda91, x + dx + 0.011, t, z, 0.024, 0.028, 0.105, 0, 0.39);
  }
  for (let i = 0; i < 9; i++) {
    const u = 0.192 * sin(i * 2.4 + phase),
      v = 0.093 * cos(i * 2.4 + phase);
    b.part(
      'peb',
      cream,
      x + u,
      y + h * (1.12 + 0.88 * Math.sqrt(1 - (u / r) ** 2 - (v / 0.17) ** 2)),
      z + v,
      0.012,
      0.009,
      0.023,
      0,
      i * 1.6,
    );
  }
  b.finish = finish.auto;
}

function face(b, x, y, z, r) {
  b.disc(dark, x, y, z, r, 0.19);
  b.finish = finish.metal;
  b.disc(gold, x, y, z + 0.082, r * 0.94, 0.116);
  b.disc(brass, x, y, z + 0.126, r * 0.85, 0.05);
  b.finish = finish.plain;
  b.disc(cream, x, y, z + 0.139, r * 0.808, 0.045);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    b.box(dark, x + r * 0.663 * sin(a), y + r * 0.663 * cos(a), z + 0.176, r * 0.064, r * 0.15, 0.03, -a);
  }
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const a = (i * TAU) / 60;
    b.box(brass, x + r * 0.726 * sin(a), y + r * 0.726 * cos(a), z + 0.168, r * 0.015, r * 0.054, 0.012, -a);
  }
  b.finish = finish.metal;
  b.box(red, x + r * 0.245, y - r * 0.098, z + 0.203, r * 0.022, r * 0.703, 0.02, 1.19);
  b.box(slate, x - r * 0.16, y + r * 0.135, z + 0.191, r * 0.083, r * 0.474, 0.046, 0.85);
  b.orb(brass, x, y, z + 0.221, r * 0.087);
  b.finish = finish.auto;
}

function gear(b) {
  b.disc(oak, 0, 0, 0, 0.935, 0.224);
  b.disc(dark, 0, 0, 0.109, 0.753, 0.057);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    b.box(pine, 0.975 * sin(a), 0.975 * cos(a), 0, 0.187, 0.234, 0.226, -a);
    if (i % 2 === 0) b.box(oak, 0.45 * sin(a), 0.45 * cos(a), 0.15, 0.131, 0.85, 0.08, -a);
  }
  b.finish = finish.metal;
  for (let j = 0; j < 8; j++)
    b.disc(gold, 0.805 * sin((j * PI) / 4), 0.805 * cos((j * PI) / 4), 0.118, 0.037, 0.035);
  b.disc(brass, 0, 0, 0.205, 0.29, 0.17);
  b.disc(gold, 0, 0, 0.314, 0.121, 0.105);
}

function painting(b, x, y, z, r, sea = false) {
  b.box(dark, x, y, z, r * 2, r * 1.65, 0.11);
  b.box(cream, x, y, z + 0.06, r * 1.91, r * 1.56, 0.07);
  b.box(0x86cbe3, x, y, z + 0.103, r * 1.68, r * 1.35, 0.02);
  b.orb(gold, x + r * 0.525, y + r * 0.363, z + 0.124, 0.174 * r, 0.174 * r, 0.017);
  b.orb(cream, x - r * 0.41, y + r * 0.4, z + 0.123, r * 0.232, r * 0.073, 0.018);
  b.box(sea ? aqua : 0x98c962, x, y - 0.385 * r, z + 0.137, r * 1.68, r * 0.58, 0.031);
  if (sea) {
    b.box(oak, x - 0.126, y, z + 0.164, 0.046, 0.74 * r, 0.036);
    b.box(red, x, y - 0.21 * r, z + 0.193, 0.839 * r, 0.142 * r, 0.04);
    for (let i = 0; i < 9; i++)
      b.box(
        cream,
        x - 0.064 + 0.019 * i,
        y + r * (0.32 - i * 0.049),
        z + 0.18,
        0.066 + i * 0.038,
        r * 0.062,
        0.026,
      );
  } else {
    for (const dx of [-0.53, -0.14, 0.39]) {
      b.box(dark, x + r * dx, y - r * 0.23, z + 0.161, 0.065, 0.337 * r, 0.021);
      b.orb(dx < 0 ? 0x528558 : 0xf0a3b0, x + r * dx, y + dx * 0.148, z + 0.187, 0.225 * r, 0.24 * r, 0.035);
    }
  }
}

function bookStack(b, x, y, z) {
  for (let i = 0; i < 4; i++) {
    b.box(colors[i + 1], x + 0.032 * i, y + i * 0.114 + 0.053, z, 0.543, 0.106, 0.404);
    b.box(cream, x + 0.032 * i, y + i * 0.114 + 0.053, z + 0.008, 0.512, 0.068, 0.398);
  }
}

function bunting(b, width, y) {
  const point = (u) => [(u - 0.5) * width, y - sin(u * PI) * 0.52, 0.09];
  for (let i = 0; i < 12; i++) {
    b.beam('disc', oak, point(i / 12), point((i + 1) / 12), 0.018);
    const [x, h, z] = point((i + 0.5) / 12);
    b.part('cap', colors[i % 5], x, h - 0.126, z, width / 26, 0.33, 0.026, PI);
  }
}

export function furnish(house, w, d, add, moving) {
  const { id, accent } = house;
  const rear = -d + 0.69;
  function shelf(x, z, width, rows, kind, yaw = 0) {
    const h = 0.717 * rows + 0.19;
    add(
      kind,
      x,
      z,
      width,
      0.79,
      h,
      (b) => {
        b.box(dark, 0, h / 2, -0.32, width, h, 0.12);
        for (const s of sides) b.box(oak, (width / 2 - 0.078) * s, h / 2, 0, 0.15, h, 0.76);
        b.box(pine, 0, h + 0.041, 0, width + 0.101, 0.082, 0.842);
        for (const side of sides) {
          const x = side * (width * 0.5 - 0.077);
          b.box(pine, x, h * 0.5, 0.39, 0.039, h, 0.028);
          for (const y of [0.148, h - 0.079]) b.box(brass, x, y, 0.402, 0.159, 0.236, 0.046);
        }
        for (let row = 0; row <= rows; row++) {
          const y = 0.18 + row * 0.717;
          b.box(oak, 0, y - 0.062, 0, width + 0.083, 0.122, 0.78);
          b.box(pine, 0, y - 0.041, 0.395, width + 0.083, 0.052, 0.04);
          if (row === rows) break;
          const n = Math.floor((width - 0.29) / (kind === '书柜' ? 0.203 : kind === '面包架' ? 0.71 : 0.475));
          for (let j = 0; j < n; j++) {
            const u = ((j + 0.5) / n - 0.5) * (width - 0.29),
              color = colors[(j * 9 + row * 3 + Math.floor(Math.abs(x + z) * 7) + (j % 3)) % colors.length];
            if (kind === '书柜') {
              const height = 0.436 + 0.124 * sin(j * 3.9 + row * 11 + x);
              const depth = 0.497 + 0.068 * cos(j * 4.3 + z + row);
              const spine = depth / 2;
              b.finish = finish.fabric;
              b.box(color, u, y + height / 2, 0, 0.183, height, depth);
              b.box(cream, u, y + height - 0.012, -0.008, 0.141, 0.025, depth - 0.044);
              b.finish = finish.metal;
              for (const f of [0.156, 0.819]) b.box(gold, u, y + height * f, spine, 0.175, 0.018, 0.013);
              if ((j + row) % 3 === 0) b.box(cream, u, y + height * 0.54, spine, 0.102, 0.065, 0.016);
              else b.box(brass, u, y + height * 0.56, spine, 0.059, 0.059, 0.016, PI / 4);
              b.finish = finish.auto;
            } else if (kind === '面包架') loaf(b, u, y, 0.047 + 0.074 * sin(j * 6.9 + row * 2));
            else jar(b, u, y, 0, color);
          }
        }
      },
      yaw,
    );
  }
  function table(x, z, width, depth, draw, yaw = 0) {
    add(
      '木桌',
      x,
      z,
      width,
      depth,
      1.51,
      (b) => {
        for (const a of sides)
          for (const v of sides) {
            const px = a * (width / 2 - 0.127),
              pz = v * (depth / 2 - 0.133);
            b.box(dark, px, 0.476, pz, 0.164, 0.944, 0.169);
            b.box(brass, px, 0.141, pz, 0.183, 0.061, 0.184);
          }
        b.box(oak, 0, 0.825, 0, width - 0.122, 0.23, depth - 0.114);
        b.box(pine, 0, 0.934, 0, width, 0.132, depth);
        b.box(cream, 0, 0.78, depth / 2 - 0.046, width - 0.25, 0.023, 0.036);
        draw(b);
      },
      yaw,
    );
  }
  function bed(x, z, roll = false) {
    add(roll ? '睡袋' : '床铺', x, z, 1.84, 2.94, roll ? 0.41 : 0.86, (b) => {
      const y = roll ? 0.05 : 0.47;
      if (!roll) {
        b.box(dark, 0, 0.25, 0, 1.75, 0.47, 2.94);
        b.box(oak, 0, 0.68, -1.36, 1.85, 1.36, 0.18);
        for (const s of sides) b.orb(gold, s * 0.789, 1.345, -1.36, 0.107);
      }
      b.finish = finish.fabric;
      b.box(cream, 0, y + 0.12, 0, 1.71, 0.243, 2.82);
      b.orb(0xfff8ea, 0, y + 0.306, -0.88, 0.745, 0.126, 0.375);
      b.box(accent, 0, y + 0.24, 0.456, 1.776, 0.23, 1.973);
      b.orb(cream, 0, y + 0.343, -0.421, 0.913, 0.081, 0.124);
      for (let j = -3; j <= 3; j++) {
        b.box(cream, j * 0.233, y + 0.359, 1.028, 0.014, 0.006, 0.113);
        b.box(cream, j * 0.233, y + 0.359, -0.177, 0.014, 0.006, 0.199);
      }
      for (const v of [-0.373, 1.139, 1.251]) b.box(cream, 0, y + 0.262, v, 1.788, 0.204, 0.071);
      for (let j = -2; j <= 2; j++)
        b.part('box', gold, j * 0.31, y + 0.36, 0.362, 0.144, 0.012, 0.144, 0, PI / 4);
    });
  }
  function hearth(x, z, oven) {
    const stove = add(oven ? '烤炉' : '壁炉', x, z, 2.39, 1.316, 3.4, (b) => {
      const brick = oven ? 0xad4f33 : 0x777777;
      b.finish = finish.stone;
      b.box(oven ? 0x814229 : 0x484447, 0, 1.85, -0.22, 1.55, 3.7, 0.76);
      const bricks = oven ? [0xcd6f42, brick, 0xb85c39, 0xbd603f] : [0x938981, brick, 0x8d786b, 0x887f78];
      for (let j = 0; j < 7; j++) {
        for (let i = 0; i < (j % 2 ? 5 : 4); i++) {
          const clip = j % 2 && (i === 0 || i === 4);
          const x = (i - (j % 2 ? 2 : 1.5)) * 0.392;
          b.box(
            bricks[(i * 3 + j) % 4],
            clip ? x * 0.875 : x,
            2.209 + j * 0.226,
            0.178,
            clip ? 0.182 : 0.378,
            0.213,
            0.056,
          );
        }
      }
      b.box(dark, 0, 0.941, 0.17, 1.94, 1.734, 0.742);
      b.box(0x382127, 0, 0.859, 0.552, 1.55, 1.33, 0.037);
      for (let i = 0; i < 6; i++) {
        for (const side of sides)
          b.box(
            i % 2 ? brick : oven ? 0xda8050 : 0x9d8b7b,
            0.918 * side,
            0.147 + 0.303 * i,
            0,
            0.424,
            0.292,
            1.326,
          );
      }
      for (const y of [0.134, 1.787]) b.box(brick, 0, y, 0, 2.31, 0.265, 1.38);
      for (let j = -4; j <= 4; j++) {
        const a = 0.283 * j;
        b.box(bricks[(j + 5) % 4], 0.77 * sin(a), 0.997 + 0.662 * cos(a), 0.671, 0.197, 0.356, 0.156, -a);
      }
      b.finish = finish.wood;
      b.box(oak, 0, 2, 0, 2.45, 0.193, 1.41);
      b.box(pine, 0, 1.951, 0.709, 2.42, 0.046, 0.056);
      for (let i = -1; i <= 1; i++)
        b.part(
          'disc',
          0x51291c,
          0,
          0.328 + 0.058 * (i + 1),
          0.641 + i * 0.043,
          0.061,
          0.968,
          0.061,
          0.13 * i,
          0,
          PI * 0.5 + i * 0.14,
        );
      b.finish = finish.metal;
      for (let i = -4; i <= 4; i++) b.box(0x392a24, i * 0.152, 0.386, 0.804, 0.026, 0.294, 0.038);
      for (const y of [0.346, 0.477]) b.box(slate, 0, y, 0.815, 1.398, 0.032, 0.039);
      face(b, 0, 2.905, 0.192, 0.526);
      for (const side of sides) jar(b, 0.92 * side, 2.1, 0.407, cream);
      if (oven) {
        b.box(slate, 0, 0.88, 0.557, 1.376, 0.097, 0.347);
        for (const side of sides) loaf(b, 0.35 * side, 0.93, 0.552);
      }
    });
    moving(
      stove,
      0,
      0.27,
      0.589,
      (b) => {
        b.finish = finish.plain;
        for (let j = -3; j <= 3; j++) {
          const height = (oven ? 0.453 : 0.845) * (1 - 0.145 * Math.abs(j) + 0.16 * sin(j * 2.4));
          b.part('cap', 0xff6418, j * 0.17, height / 2, 0, 0.173, height, 0.115);
          b.part('cap', 0xffdd54, j * 0.17, height / 3, 0.074, 0.086, height * 0.657, 0.07);
        }
      },
      (m, t) => {
        m.rotation.z = 0.068 * cos(t * 5.4);
        m.scale.y = 1 + 0.12 * sin(t * 9.3) + 0.072 * cos(t * 13);
      },
    );
  }
  function barrel(x, z, flower = false) {
    add('木桶', x, z, 1.05, 1.05, flower ? 2.04 : 1.23, (b) => {
      b.finish = finish.wood;
      b.cyl(dark, 0, 0.624, 0, 0.464, 1.228);
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16;
        b.part(
          'box',
          [0x995d33, 0xb27339, 0xae682d, 0x9e5e31][i % 4],
          0.458 * sin(a),
          0.625,
          0.458 * cos(a),
          0.184,
          1.229,
          0.057,
          0,
          a,
        );
      }
      b.finish = finish.metal;
      for (const y of [0.127, 0.365, 1.083]) {
        b.cyl(slate, 0, y, 0, 0.52, 0.083);
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10;
          b.part('peb', 0xb49a78, 0.524 * sin(a), y, 0.524 * cos(a), 0.026);
        }
      }
      b.finish = finish.wood;
      if (flower)
        bouquet(
          b,
          0,
          1.241,
          0,
          id === 'flowers'
            ? [0xf89542, 0xe9597f, 0xfffded, 0x9b6ae0][(Math.round(z * 2) + (x < 0 ? 5 : 4)) % 4]
            : 0xff7780,
        );
      else {
        for (let i = -2; i <= 2; i++)
          b.box(
            i % 2 ? pine : 0xca8b49,
            i * 0.164,
            1.244,
            0,
            0.158,
            0.031,
            2 * Math.sqrt(0.42 ** 2 - (i * 0.164) ** 2),
          );
        b.cyl(oak, 0.19, 1.274, 0.183, 0.048, 0.035);
      }
    });
  }
  function clock(x, z, r) {
    const base = add('落地钟', x, z, r * 2.28, 0.947, 2.59 + r, (b) => {
      b.box(oak, 0, 1.32, 0, r * 1.9, 2.645, 0.759);
      b.box(dark, 0, 1.137, 0.394, r * 1.27, 1.605, 0.044);
      for (const s of sides) {
        b.cyl(pine, s * r * 0.802, 1.11, 0.366, 0.058, 1.827);
        b.cyl(brass, s * r * 0.48, 1.457, 0.437, 0.014, 0.929);
        b.cyl(gold, s * r * 0.48, 0.998, 0.437, 0.055, 0.35);
      }
      for (const y of [0.184, 1.967]) b.box(pine, 0, y, 0, r * 2.21, 0.166, 0.883);
      face(b, 0, 2.54, 0.316, r);
    });
    moving(
      base,
      0,
      2.54,
      0.534,
      (b) => b.box(dark, 0, r * 0.32, 0, 0.036, r * 0.64, 0.042),
      (m, t) => {
        m.rotation.z = -t * 0.16;
      },
    );
    moving(
      base,
      0,
      1.79,
      0.454,
      (b) => {
        b.box(gold, 0, -0.473, 0, 0.044, 1, 0.043);
        b.disc(gold, 0, -1.09, 0, 0.189, 0.065);
      },
      (m, t) => {
        m.rotation.z = 0.165 * sin(t * 3.14);
      },
    );
  }

  if (id === 'mill') {
    const mill = add('水平方向的传动轴', 0, -3.34, 2.92, 1.39, 4, (b) => {
      for (const s of sides) b.box(dark, s * 1.19, 1.76, -0.21, 0.257, 3.52, 0.261);
      b.box(pine, 0, 3.55, -0.21, 2.798, 0.22, 0.313);
      b.box(dark, 0, 1.18, -0.21, 2.798, 0.16, 0.313);
      b.finish = finish.stone;
      b.cyl(0x7e716a, 0, 0.397, 0, 1.066, 0.791);
      b.cyl(oak, 0, 0.469, 0, 1.096, 0.19);
    });
    moving(mill, 0, 2.286, 0.161, gear, (m, t) => {
      m.rotation.z = -0.39 * t;
    });
    moving(
      mill,
      0,
      0.883,
      0,
      (b) => {
        b.finish = finish.stone;
        b.cyl(0xb69d89, 0, 0, 0, 1.048, 0.26);
        for (let i = 0; i < 15; i++) {
          const a = (i * TAU) / 15;
          b.part('box', 0x776658, 0.686 * sin(a), 0.131, 0.686 * cos(a), 0.018, 0.004, 0.602, 0, a + 0.261);
        }
        b.finish = finish.wood;
        b.box(dark, 0, 0.143, 0, 1.873, 0.05, 0.129);
      },
      (m, t) => {
        m.rotation.y = 0.9 * t;
      },
    );
    for (const side of sides) {
      barrel(side * 2.36, -2.304);
      add('麦穗', side * 3.41, -0.733, 1.25, 1.26, 2.34, (b) => {
        b.finish = finish.fabric;
        b.orb(0xe5cca1, 0, 0.589, 0, 0.612, 0.627, 0.612);
        for (let i = -3; i <= 3; i++)
          b.box(0x906541, 0.129 * sin(i * 0.5), 0.592 + i * 0.066, 0.601, 0.055, 0.016, 0.038, PI / 6);
        b.cyl(0xc49b66, 0, 0.084, 0, 0.336, 0.167);
        b.cyl(oak, 0, 1.056, 0, 0.459, 0.123);
        for (let i = 0; i < 25; i++) {
          const x = 0.485 * sin(i * 2.4),
            z = 0.446 * cos(i * 2.4),
            y = 1.657 + 0.379 * sin(i * 4.1);
          b.beam('disc', gold, [0, 0.829, 0], [x, y, z], 0.025);
          for (let j = 0; j < 6; j++) {
            const t = (j - 2.5) * 0.068;
            b.part(
              'peb',
              j % 2 ? gold : 0xf9ce68,
              x + x * 0.6 * t + (j % 2 ? -0.028 : 0.028),
              y + t,
              z + 0.5 * z * t,
              0.054,
              0.111,
              0.043,
              0,
              0,
              (j % 2 ? 0.51 : -0.51) - x * 0.69,
            );
          }
        }
      });
    }
  } else if (id === 'light') {
    const beacon = add('灯塔透镜', 0, -3.07, 2.44, 1.79, 3.62, (b) => {
      b.finish = finish.metal;
      b.cyl(slate, 0, 0.617, 0, 1.121, 1.23);
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        b.cyl(0x665441, 1.117 * sin(a), 0.639, 1.117 * cos(a), 0.029, 0.916);
        for (const y of [0.149, 1.14, 1.363, 2.945]) b.orb(gold, 1.154 * sin(a), y, 1.154 * cos(a), 0.042);
      }
      for (const y of [0.149, 1.14, 1.363, 2.945]) b.cyl(brass, 0, y, 0, 1.153, 0.14);
      b.part('cap', red, 0, 3.246, 0, 1.234, 0.555, 1.234);
      b.orb(gold, 0, 3.59, 0, 0.136);
      b.disc(cream, 0, 0.627, 1.117, 0.32, 0.089);
      b.box(red, 0, 0.627, 1.181, 0.077, 0.523, 0.049, 0.641);
    });
    moving(
      beacon,
      0,
      2.15,
      0,
      (b) => {
        b.finish = finish.glass;
        for (let i = -4; i <= 4; i++)
          b.cyl(i % 2 ? 0xffffaa : 0xffc24e, 0, i * 0.156, 0, 0.848 - 0.063 * Math.abs(i), 0.168);
        for (let i = 0; i < 8; i++) b.cyl(slate, sin((i * PI) / 4), 0, cos((i * PI) / 4), 0.049, 1.535);
      },
      (m, t) => {
        m.rotation.y = t * 0.63;
      },
    );
    table(
      -3.042,
      0.05,
      2.73,
      1.29,
      (b) => {
        b.box(cream, 0, 1.021, 0, 2.054, 0.026, 1.034);
        for (let j = 0; j < 11; j++)
          b.cyl(aqua, sin(j * 2.4) * 0.75, 1.043, cos(j * 2.4) * 0.34, 0.052 + 0.01 * j, 0.013);
        jar(b, 0.98, 1.049, -0.199, red);
      },
      PI / 2,
    );
    barrel(3.22, -1.16);
    barrel(3.22, 0.13);
  } else if (id === 'bakery') {
    hearth(-0.67, rear + 0.29, true);
    shelf(-3.31, rear, 2.623, 3, '面包架');
    shelf(2.601, rear, 3.28, 4, '果酱架');
    table(-2.537, -0.483, 3.734, 1.24, (b) => {
      b.box(cream, 0, 1.02, 0, 3.154, 0.028, 1.065);
      for (const s of sides) for (let j = -2; j <= 2; j++) loaf(b, j * 0.602, 1.046, s * 0.241);
    });
    barrel(3.767, -0.664, true);
    barrel(3.767, 0.593);
  } else if (id === 'clock') {
    clock(0, rear + 0.052, 0.913);
    for (const s of sides) clock(2.49 * s, rear, 0.659);
    table(
      -2.974,
      -0.328,
      2.84,
      1.39,
      (b) => {
        face(b, 0.497, 1.47, 0.08, 0.461);
        bookStack(b, -0.752, 1, 0.2);
        jar(b, -0.627, 1, -0.289, brass);
      },
      PI / 2,
    );
    shelf(3.523, 0.168, 2.67, 3, '书柜', -PI / 2);
  } else if (id === 'flowers') {
    const frame = add('花架', 0, rear, 7.01, 0.95, 3.62, (b) => {
      for (let i = -5; i <= 5; i++) b.box(0x719161, i * 0.664, 1.68, -0.3, 0.114, 3.36, 0.106);
      for (const y of [0.263, 1.863, 3.53]) b.box(oak, 0, y, 0, 7.02, 0.137, 0.94);
      for (let i = -3; i <= 3; i++)
        for (const y of [0.337, 1.934]) bouquet(b, i, y, 0, colors[(i + 3 + Math.floor(y)) % 7]);
    });
    moving(
      frame,
      0,
      3.384,
      0.508,
      (b) => bunting(b, 6.978, 0),
      (m, t) => {
        m.rotation.x = 0.218 * sin(t * 1.57);
      },
    );
    for (const s of sides) for (let i = -1; i < 2; i++) barrel(3.31 * s, i * 1.46, true);
  } else if (id === 'art') {
    add('画廊', 0, -d + 0.32, 7.26, 0.26, 3.97, (b) => {
      for (const i of [-1, 0, 1]) painting(b, i * 2.56, 2.45, 0.044, 1.088, i !== 0);
    });
    for (const s of sides)
      add(
        '画架',
        2.45 * s,
        -1.57,
        1.956,
        1.156,
        3.22,
        (b) => {
          for (const i of sides) b.box(oak, i * 0.44, 1.29, 0, 0.145, 2.759, 0.124, i * 0.313);
          b.box(oak, 0, 1.634, 0, 0.182, 3.296, 0.146);
          b.box(pine, 0, 0.901, 0.108, 2.061, 0.125, 0.319);
          painting(b, 0, 1.767, 0.163, 0.979, s === 1);
        },
        -s * 0.298,
      );
    table(
      -3.52,
      1.545,
      2.637,
      1.153,
      (b) => {
        for (let i = -2; i <= 2; i++) jar(b, i * 0.455, 1, 0, colors[i + 2]);
      },
      PI / 2,
    );
    barrel(3.35, 1.199, true);
  } else if (id === 'fishing') {
    bed(-2.964, -1.739);
    add('渔网与船桨', 0.911, rear, 4.902, 0.703, 3.643, (b) => {
      for (const s of sides) {
        b.box(oak, 0, 2.271, 0, 0.093, 4.039, 0.109, s * 1.043);
        b.orb(pine, s * 1.605, 1.318, 0, 0.194, 0.465, 0.114, s * 1.043);
      }
      b.finish = finish.fabric;
      const knot = (i, j) => [
        i * 0.251,
        3.19 - j * 0.258 - 0.73 * cos(i * 0.163),
        -0.132 + 0.09 * cos(i * 0.331 + j * 0.91),
      ];
      for (let j = 0; j < 6; j++)
        for (let i = -9; i <= 9; i++) {
          if ((i + j) % 2 !== 0) continue;
          for (const s of sides)
            if (Math.abs(i + s) <= 9) b.beam('stem', 0xba8c56, knot(i, j), knot(i + s, j + 1), 0.013);
          if (j === 0) b.orb(i % 4 ? cream : red, ...knot(i, j), 0.069);
        }
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24;
        b.box(i % 6 < 3 ? red : cream, sin(a) * 0.675, 2.348 + cos(a) * 0.675, 0.18, 0.312, 0.228, 0.2, -a);
      }
    });
    for (const x of [1.35, 2.66]) barrel(x, -1.847);
    table(
      3.35,
      0.735,
      2.529,
      1.196,
      (b) => {
        for (let i = -1; i <= 1; i++) {
          b.orb(aqua, 0.736 * i, 1.085, 0, 0.173, 0.117, 0.328);
          b.part('cap', 0x327690, 0.736 * i, 1.091, 0.337, 0.145, 0.185, 0.073, -PI / 2);
          b.orb(slate, 0.736 * i, 1.185, -0.118, 0.035);
        }
      },
      -PI / 2,
    );
  } else if (id === 'cabin') {
    bed(-3.039, -1.994);
    hearth(0.455, rear + 0.297, false);
    shelf(2.975, rear, 2, 3, '书柜');
    table(2.636, -0.243, 1.948, 1.204, (b) => {
      bouquet(b, -0.52, 1, 0, 0xff9e53);
      bookStack(b, 0.395, 1, 0);
    });
    barrel(-3.345, 1.241, true);
  } else if (id === 'books') {
    for (const i of [-1, 0, 1]) shelf(i * 2.916, rear, 2.897, 5, '书柜');
    for (const s of sides) shelf(s * (w - 0.73), -0.35, 3.672, 4, '书柜', (-s * PI) / 2);
    table(0, -0.777, 3.175, 1.489, (b) => {
      for (const s of sides) {
        b.box(cream, s * 0.271, 1.098, 0, 0.551, 0.086, 0.747, 0.217 * s);
        for (let j = -2; j <= 2; j++) b.box(oak, s * 0.264, 1.148, j * 0.122, 0.37, 0.016, 0.012, 0.217 * s);
      }
      bookStack(b, -1.064, 1, -0.213);
      b.cyl(brass, 1.112, 1.41, -0.348, 0.047, 0.819);
      b.cyl(dark, 1.112, 1.047, -0.348, 0.153, 0.095);
      b.part('beam', 0x47925e, 1.112, 1.797, -0.348, 0.32, 0.37, 0.32);
      b.orb(gold, 1.112, 1.997, -0.348, 0.065);
    });
  } else if (id === 'tent') {
    for (const s of sides) bed(2.115 * s, -0.544, true);
    const camp = add('营地挂灯', 0, rear, 1.634, 0.661, 3.245, (b) => {
      b.box(oak, 0, 1.556, 0, 0.135, 3.133, 0.135);
      bunting(b, 6.246, 3.233);
      b.box(pine, 0, 0.327, 0, 1.574, 0.634, 0.718);
      for (const s of sides) b.box(dark, 0.512 * s, 0.347, 0, 0.102, 0.699, 0.736);
      b.box(brass, 0, 0.522, 0.367, 0.17, 0.223, 0.059);
    });
    moving(
      camp,
      0,
      2.755,
      0.31,
      (b) => {
        b.cyl(dark, 0, -0.235, 0, 0.024, 0.47);
        b.finish = finish.glass;
        b.cyl(0xffd260, 0, -0.851, 0, 0.313, 0.649);
        b.finish = finish.metal;
        for (let i = 0; i < 8; i++)
          b.cyl(brass, 0.32 * sin((i * PI) / 4), -0.851, 0.32 * cos((i * PI) / 4), 0.017, 0.69);
        for (const h of [-0.486, -1.186]) b.cyl(slate, 0, h, 0, 0.365, 0.107);
      },
      (m, t) => {
        m.rotation.z = 0.12 * sin(t * 2.21);
      },
    );
  }
}
