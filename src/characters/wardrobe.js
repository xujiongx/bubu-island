import * as T from 'three';
import {
  group,
  contour,
  matte,
  felt,
  mesh,
  ball,
  box,
  tube,
  ring,
  loft,
  surface,
  forward,
  star,
  heart,
  flower,
  batchDetails,
  clear,
} from './geometry.js';
import { PI, TAU, sat as clamp } from '../shared/math.js';

import { palette } from './looks.js';

const ivory = '#fff6db',
  lemon = '#ffcb48',
  choco = '#4a281e';
const shade = (color, k) => '#' + new T.Color(color).multiplyScalar(k).getHexString();
function bow(p, x, y, z, s, color) {
  const g = group(p, x, y, z);
  g.scale.setScalar(s);
  const m = felt(color, true);
  for (let side of [-1, 1]) {
    const loop = group(g, 0.112 * side, 0, 0);
    loop.rotation.z = -side * 1.44;
    loft(
      loop,
      m,
      [
        [-0.121, 0, 0],
        [-0.078, 0.067, 0.049],
        [0.066, 0.141, 0.083],
        [0.124, 0.131, 0.077],
        [0.15, 0.082, 0.051],
        [0.153, 0, 0],
      ],
      2.55,
      28,
      18,
    );
    ball(g, shade(color, 0.81), 0.092 * side, -0.106, -0.024, 0.057, 0.111, 0.029, 18).rotation.z =
      side * 0.48;
  }
  box(g, m, 0, 0, 0.04, 0.133, 0.167, 0.148, 0.054);
  return g;
}
function button(p, x, y, z, r = 0.052) {
  const b = group(p, x, y, z);
  b.rotation.y = x * 1.25;
  ball(b, matte('#ffdf84', 0.47), 0, 0, 0, r, r, 0.027, 18);
  for (const s of [-1, 1]) ball(b, '#ac692f', s * 0.31 * r, 0, 0.026, 0.006, 0.009, 0.003, 10);
  return b;
}
function sleeves(b, material, full = false, edging = material) {
  for (const arm of b.arms) {
    const l = full ? 0.434 : 0.198;
    const sleeve = loft(
      arm.sleeve,
      material,
      [
        [-l - 0.02, 0.156, 0.165],
        [-l, 0.196, 0.2],
        [-l + 0.05, 0.2, 0.204],
        [-0.025, 0.19, 0.197],
        [0.076, 0.16, 0.162],
        [0.142, 0.112, 0.109],
        [0.165, 0, 0],
      ],
      2,
      32,
      22,
    );
    contour(sleeve, 0.012);
    ring(arm.sleeve, edging, -l + 0.022, 0.193, 0.198, 0.016);
  }
}
const jacket = [
  [0.189, 0.02, 0.02],
  [0.207, 0.352, 0.357],
  [0.277, 0.56, 0.482],
  [0.388, 0.658, 0.548],
  [0.59, 0.688, 0.597],
  [0.79, 0.678, 0.587],
  [1, 0.62, 0.539],
  [1.17, 0.54, 0.476],
  [1.306, 0.405, 0.365],
  [1.321, 0, 0],
];
const jZ = forward(jacket, 2.15);
function dress(b, index, color) {
  const p = b.clothes,
    m = felt(color, true),
    trim = felt(shade(color, 0.76), true),
    white = felt(ivory, true);
  if (index === 0) return;
  contour(loft(p, index <= 3 ? white : m, jacket, 2.15), 0.012);
  if (index === 1 || index === 2) {
    const skirt = index === 1;
    sleeves(b, white, false, skirt ? m : white);
    // Separate fabric bib and straps wrap the shirt instead of a printed decal.
    const rows = skirt
      ? [
          [0.29, 0.592, 0.52],
          [0.275, 0.826, 0.694],
          [0.32, 0.848, 0.714],
          [0.405, 0.821, 0.69],
          [0.633, 0.725, 0.636],
          [0.726, 0.696, 0.606],
          [0.799, 0.684, 0.596],
          [0.81, 0.645, 0.549],
        ]
      : [
          [0.179, 0.016, 0.016],
          [0.185, 0.318, 0.303],
          [0.238, 0.523, 0.493],
          [0.371, 0.657, 0.57],
          [0.585, 0.713, 0.619],
          [0.711, 0.701, 0.609],
          [0.75, 0.687, 0.598],
          [0.766, 0.653, 0.563],
        ];
    const ripple = ([x, y, z], a) => {
      const t = 1 + Math.cos(a * 14) * 0.023 * clamp((0.7 - y) / 0.39);
      return [t * x, y, t * z];
    };
    contour(loft(p, m, rows, 2.16, 84, 32, skirt ? ripple : null), 0.013);
    const waist = skirt ? 0.76 : 0.706;
    ring(p, trim, waist, 0.699, 0.613, 0.022);
    ring(p, m, waist + 0.022, 0.697, 0.609, 0.022);
    if (skirt) {
      const edge = Array.from({ length: 84 }, (_, i) => {
        let a = (i * TAU) / 84;
        return ripple(
          [
            0.854 * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 2 / 2.16),
            0.325,
            0.72 * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 2 / 2.16),
          ],
          a,
        );
      });
      tube(p, ivory, edge, 0.017, true, 100, 8);
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.29,
          x = 0.783 * Math.sin(a),
          z = 0.683 * Math.cos(a),
          y = 0.498 + 0.054 * Math.cos(11 * a);
        const f = flower(p, x, y, z, 0.045, ivory, lemon, 5);
        f.rotation.y = a;
      }
    } else {
      for (let { cuff } of b.legs) {
        loft(
          cuff,
          m,
          [
            [-0.18, 0, 0],
            [-0.159, 0.24, 0.24],
            [-0.097, 0.286, 0.281],
            [0.02, 0.305, 0.301],
            [0.132, 0.271, 0.254],
            [0.2, 0, 0],
          ],
          2,
          32,
          18,
        );
        ring(cuff, trim, -0.11, 0.273, 0.267, 0.024);
      }
      const pocket = box(p, trim, 0, 0.563, 0.608, 0.362, 0.232, 0.055, 0.05);
      pocket.rotation.x = 0.065;
      box(p, m, 0, 0.579, 0.62, 0.341, 0.209, 0.055, 0.044);
      tube(
        p,
        ivory,
        [
          [-0.156, 0.65, 0.65],
          [0, 0.645, 0.655],
          [0.156, 0.65, 0.65],
        ],
        0.006,
      );
      star(p, lemon, 0, 0.557, 0.646, 0.068);
    }
    // Front panel and matching back panel meet the trousers at the waist.
    for (let sign of [1, -1]) {
      surface(p, m, 24, 14, (u, t) => {
        const y = (skirt ? 0.75 : 0.712) + t * (skirt ? 0.174 : 0.219),
          x = (u - 0.5) * (0.92 - 0.12 * t) * sign;
        return [x, y, (jZ(x, y) + 0.044) * sign];
      });
      tube(
        p,
        trim,
        Array.from({ length: 17 }, (_, i) => {
          let x = (i - 8) * 0.05;
          return [x, 0.924, (jZ(x, 0.924) + 0.046) * sign];
        }),
        0.014,
      );
      for (let side of [-1, 1]) {
        const ribbon = surface(p, m, 8, 16, (u, t) => {
          const x = side * (0.303 + 0.105 * t) + (u - 0.5) * 0.131 * sign,
            y = 0.84 + t * 0.436;
          return [x, y, sign * (jZ(x, y) + 0.046)];
        });
        ribbon.castShadow = false;
        button(p, side * 0.315, 0.888, sign * (jZ(0.315, 0.888) + 0.065));
      }
    }
    if (skirt) {
      const berry = group(p, 0, 0.851, 0.645);
      heart(berry, '#ed3f56', 0, 0, 0.006, 0.105);
      for (let s of [-1, 1])
        ball(berry, '#6ba549', s * 0.038, 0.069, 0.036, 0.057, 0.024, 0.019, 16).rotation.z = -s * 0.4;
      for (let a of [
        [0, -0.044],
        [-0.035, 0.006],
        [0.035, 0.006],
      ])
        ball(berry, ivory, ...a, 0.042, 0.008, 0.011, 0.005, 10);
    }
  } else if (index === 3) {
    sleeves(b, white, false, m);
    for (let y of [0.434, 0.491]) ring(p, m, y, 0.687, 0.596, 0.019);
    for (let s of [-1, 1]) {
      const lapel = ball(p, m, s * 0.222, 1.028, 0.492, 0.317, 0.133, 0.063);
      lapel.rotation.set(-0.1, s * 0.29, s * 0.519, 'YXZ');
      tube(
        p,
        ivory,
        [
          [s * 0.42, 1.105, 0.451],
          [s * 0.261, 1.011, 0.552],
          [s * 0.116, 0.937, 0.598],
          [0, 0.89, 0.603],
        ],
        0.013,
      );
    }
    bow(p, 0, 0.891, 0.614, 0.74, '#f2534a');
  } else if (index === 4) {
    sleeves(b, m, true, trim);
    ring(p, trim, 0.392, 0.66, 0.561, 0.029);
    ring(p, m, 0.422, 0.666, 0.571, 0.022);
    const hood = ring(p, m, 1.127, 0.51, 0.456, 0.145);
    hood.scale.z = 1.15;
    hood.position.z = -0.032;
    for (let s of [-1, 1]) {
      const th = [s * 0.175, 0.841, 0.595];
      tube(p, ivory, [[s * 0.11, 1.101, 0.579], [s * 0.15, 0.966, 0.599], th], 0.015);
      ball(p, ivory, ...th, 0.025, 0.036, 0.022, 14);
    }
    box(p, trim, 0, 0.621, 0.59, 0.496, 0.231, 0.069, 0.061);
    box(p, m, 0, 0.634, 0.599, 0.451, 0.19, 0.069, 0.057);
    heart(p, ivory, 0, 0.634, 0.633, 0.068);
  } else if (index === 5) {
    sleeves(b, m, false, choco);
    for (let y of [0.513, 0.807])
      loft(
        p,
        felt(choco),
        [-0.07, -0.065, 0.06, 0.07].map((d, i) => {
          let rz = jZ(0, y + d) + (i === 0 || i === 3 ? -0.008 : 0.02);
          return [y + d, rz + 0.09, rz];
        }),
        2.15,
        48,
        14,
      );
    for (let s of [-1, 1]) {
      const wing = group(p, 0.409 * s, 0.929, -0.38);
      wing.rotation.y = s * 0.58;
      ball(wing, '#e6faff', 0.299 * s, 0.092, -0.091, 0.359, 0.19, 0.087).rotation.z = s * 0.631;
      ball(wing, '#c1e9ee', 0.209 * s, -0.176, -0.09, 0.26, 0.141, 0.073).rotation.z = -s * 0.418;
    }
    flower(p, 0, 1.011, 0.56, 0.122, '#fffcdf', '#ffb62f');
  }
}
function hat(b, index, color) {
  const h = b.hat,
    m = felt(color, true);
  if (index === 1) {
    let g = bow(h, -0.592, 1.567, 0.445, 1.324, color);
    g.rotation.set(-0.241, -0.422, 0.334, 'YXZ');
  }
  if (index === 2) {
    const cap = group(h, -0.081, 1.573, 0.051);
    cap.rotation.set(0.175, -0.106, 0.146);
    loft(
      cap,
      m,
      [
        [-0.034, 0.502, 0.505],
        [0, 0.658, 0.639],
        [0.096, 0.719, 0.712],
        [0.203, 0.586, 0.596],
        [0.279, 0.35, 0.36],
        [0.299, 0, 0],
      ],
      2,
      60,
      26,
    );
    ring(cap, shade(color, 0.78), 0.006, 0.652, 0.639, 0.034);
    ball(cap, m, 0, 0.316, 0, 0.06, 0.069, 0.059);
    flower(cap, 0.366, 0.115, 0.614, 0.115, ivory, '#ff9c43').rotation.set(-0.28, 0.51, 0, 'YXZ');
  }
  if (index === 3) {
    const c = group(h, -0.08, 1.704, 0.051);
    c.rotation.z = 0.167;
    const gold = matte(color, 0.436, 0.159);
    loft(
      c,
      gold,
      [
        [-0.061, 0.255, 0.255],
        [0.025, 0.28, 0.28],
        [0.281, 0.321, 0.321],
        [0.245, 0.296, 0.296],
        [0.063, 0.222, 0.222],
        [-0.031, 0.22, 0.22],
      ],
      2,
      72,
      18,
      ([x, y, z], a) => [x, y - 0.154 * (1 - Math.cos(6 * a)) * 0.5 * Math.pow(Math.max(0, y / 0.28), 2), z],
    );
    ring(c, gold, 0.006, 0.266, 0.266, 0.031);
    for (let i = 0; i < 6; i++) {
      let a = (i * PI) / 3;
      ball(c, gold, 0.316 * Math.sin(a), 0.283, 0.316 * Math.cos(a), 0.039);
    }
    heart(c, '#f95a73', 0, 0.116, 0.31, 0.063);
  }
  if (index === 4) {
    const f = flower(h, 0.645, 1.539, 0.421, 0.252, color, lemon, 7);
    f.rotation.set(-0.24, 0.51, 0.12, 'YXZ');
  }
  if (index === 5) {
    tube(
      h,
      '#598242',
      [
        [0, 1.69, 0],
        [0.03, 1.82, 0.02],
        [0, 1.92, 0.013],
      ],
      0.026,
    );
    for (let s of [-1, 1]) ball(h, m, s * 0.124, 1.94, 0.017, 0.168, 0.078, 0.066).rotation.z = s * 0.44;
  }
}
function extra(b, index, color) {
  const p = b.extras,
    frame = matte(color, 0.416, 0.084);
  if (index === 1 || index === 2) {
    const g = b.glasses;
    for (let s of [-1, 1]) {
      const lens = group(g, s * 0.38, 0.655, 0.965);
      lens.rotation.y = s * 0.241;
      const rim = mesh(lens, new T.TorusGeometry(0.249, 0.022, 12, 50), frame);
      if (index === 2) {
        rim.scale.y = 0.797;
        ball(lens, matte('#291c21', 0.185, 0.05), 0, 0, 0, 0.247, 0.205, 0.031);
        tube(
          lens,
          '#adaba9',
          [
            [-0.129, 0.06, 0.032],
            [-0.1, 0.09, 0.031],
            [-0.05, 0.123, 0.024],
          ],
          0.011,
        );
      }
      tube(
        g,
        frame,
        [
          [s * 0.618, 0.655, 0.903],
          [s * 0.837, 0.64, 0.654],
          [s * 0.97, 0.6, 0.372],
          [s * 1.033, 0.568, 0.031],
          [s * 1.021, 0.431, -0.119],
        ],
        0.019,
      );
    }
    tube(
      g,
      frame,
      [
        [-0.142, 0.668, 1.024],
        [0, 0.716, 1.042],
        [0.142, 0.668, 1.024],
      ],
      0.018,
    );
  } else if (index === 3) {
    b.strap = tube(
      p,
      choco,
      [
        [-0.521, 1.296, 0],
        [-0.446, 1.123, 0.421],
        [-0.262, 0.991, 0.59],
        [0, 0.812, 0.675],
        [0.315, 0.599, 0.657],
        [0.502, 0.47, 0.48],
      ],
      0.043,
    );
    const bag = group(p, 0.356, 0.519, 0.654);
    b.bag = bag;
    bag.rotation.set(0.041, 0.413, -0.139);
    box(bag, frame, 0, 0, 0, 0.493, 0.366, 0.184, 0.072);
    box(bag, shade(color, 0.81), 0, 0.059, 0.08, 0.51, 0.202, 0.092, 0.044);
    flower(bag, 0, -0.012, 0.139, 0.083, ivory, lemon);
  } else if (index === 4) {
    ring(p, felt(color, true), 1.091, 0.573, 0.55, 0.118);
    box(p, felt(color, true), 0.213, 0.928, 0.616, 0.225, 0.422, 0.081, 0.04).rotation.z = 0.236;
    for (let i = 0; i < 4; i++)
      ball(p, ivory, 0.172 + i * 0.052, 0.711 + i * 0.013, 0.624, 0.023, 0.061, 0.022, 14);
  } else if (index === 5) bow(p, 0, 1.004, 0.622, 0.928, color);
}
// Fit the paws around the hem and make room for the heart between the hands.
// Apply after posing and immediately when changing clothes while seated.
export function fitWardrobe(b) {
  const seat = b.motion?.seated ?? 0;
  const outfit = b.look?.[0][0] ?? 0;
  const skirt = outfit === 1;
  const tucked = outfit ? 0 : seat;
  for (const arm of b.arms) {
    arm.socket.scale.z = 1 - 0.233 * tucked;
    arm.socket.position.z = seat * (skirt ? 0.15 : outfit ? 0.128 : 0.07);
    arm.socket.position.x = arm.side * (outfit ? 0.026 : 0) * (1 - seat);
    arm.sleeve.scale.y = 1 - 0.135 * seat;
  }
  const extension = seat * (skirt ? 0.471 : outfit ? 0.327 : 0.299);
  for (const leg of b.legs) {
    leg.hip.position.z = extension;
    leg.thigh.position.z = -0.047 * tucked;
    leg.thigh.position.x = -leg.side * seat * 0.054;
  }
  if (b.bag) {
    const side = b.heart.visible ? 1 : seat;
    b.extras.rotation.y = 0.067 + 0.43 * side;
    b.bag.scale.setScalar(1 - 0.245 * side);
    b.bag.position.z = 0.654 + 0.045 * side;
    b.bag.position.y = 0.519 + 0.291 * side;
    b.strap.scale.y = 1 - 0.38 * side;
    b.strap.position.y = 0.458 * side;
  }
}

// A new hat or colour should leave the other garments and all joints intact.
export function wardrobe(b, choices) {
  b.look ??= [];
  b.bib.visible = b.white && choices[0][0] === 0 && choices[2][0] < 4;
  [dress, hat, extra].forEach((make, slot) => {
    const [item, color] = choices[slot];
    const previous = b.look[slot];
    if (previous && previous[0] === item && previous[1] === color) return;
    if (make === dress) {
      clear(b.clothes);
      for (const arm of b.arms) clear(arm.sleeve);
      for (const leg of b.legs) clear(leg.cuff);
    } else if (make === hat) clear(b.hat);
    else {
      b.bag = b.strap = null;
      b.extras.rotation.y = 0;
      clear(b.extras);
      clear(b.glasses);
    }
    make(b, item, palette[color]);
    if (make === dress) batchDetails(b.clothes);
    b.look[slot] = [item, color];
  });
  fitWardrobe(b);
}
