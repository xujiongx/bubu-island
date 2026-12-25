import * as T from 'three';
import { PI, TAU, lerp as mix, sat as clamp } from '../../shared/math.js';
import {
  group,
  contour,
  mesh,
  matte,
  felt,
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
} from '../../characters/geometry.js';
import { bow, ivory, lemon, choco, shade } from './details.js';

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
    contour(
      loft(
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
      ),
      0.012,
    );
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
// Fit seams and panels to the same profiles used by the garment meshes.
function piping(parent, material, at, path, r = 0.012, lift = 0.018) {
  return tube(
    parent,
    material,
    path.map(([x, y]) => [x, y, at(x, y) + lift]),
    r,
  );
}
function panel(parent, material, at, low, high, range, lift = 0.02) {
  const fabric = surface(parent, material, 16, 12, (u, t) => {
    const [a, b] = range(t),
      x = mix(a, b, u),
      y = mix(low, high, t);
    return [x, y, at(x, y) + lift];
  });
  fabric.castShadow = false;
  return fabric;
}
function belt(parent, material, at, y, h, lift = 0.03) {
  loft(
    parent,
    material,
    [-0.5, -0.45, 0.45, 0.5].map((t, i) => {
      const z = at(0, y + h * t) + (i === 0 || i === 3 ? -0.014 : lift);
      return [y + h * t, z + 0.092, z];
    }),
    2.14,
    48,
    12,
  );
}
const tunic = [
  [0.22, 0.025, 0.025],
  [0.238, 0.59, 0.51],
  [0.263, 0.746, 0.643],
  [0.308, 0.751, 0.648],
  [0.506, 0.715, 0.623],
  [0.74, 0.688, 0.598],
  ...jacket.slice(6),
];
const tunicZ = forward(tunic, 2.15);
function yukata(b, m, trim, white) {
  const p = b.clothes,
    obi = '#ffbc53';
  contour(loft(p, m, tunic, 2.15), 0.013);
  sleeves(b, m, true, white);
  for (const { sleeve } of b.arms) ring(sleeve, trim, -0.35, 0.202, 0.202, 0.021);
  // Overlapping lapels, an obi tied at the back and a loose petal trail.
  for (const s of [-1, 1]) {
    const lift = s < 0 ? 0.015 : 0.038;
    const line = (t) => s * mix(-0.128, 0.396, t);
    panel(p, white, tunicZ, 0.774, 1.214, (t) => [line(t) - 0.077, line(t) + 0.077], lift);
    piping(
      p,
      trim,
      tunicZ,
      Array.from({ length: 10 }, (_, i) => [line(i / 9) - s * 0.092, 0.794 + (0.42 * i) / 9]),
      0.019,
      lift + 0.006,
    );
  }
  piping(
    p,
    trim,
    tunicZ,
    [
      [0.215, 0.294],
      [0.192, 0.409],
      [0.152, 0.63],
    ],
    0.014,
  );
  belt(p, obi, tunicZ, 0.693, 0.188, 0.046);
  ring(p, ivory, 0.69, 0.751, 0.664, 0.014);
  flower(p, 0.012, 0.697, 0.67, 0.092, '#f65c78', ivory, 5);
  bow(p, 0, 0.894, -0.632, 1.31, obi).rotation.y = PI;
  for (const s of [-1, 1]) {
    const side = group(p);
    if (s < 0) side.rotation.y = PI;
    for (const [x, y, r] of [
      [-0.362, 0.459, 0.103],
      [-0.206, 0.372, 0.057],
      [0.029, 0.519, 0.072],
      [0.376, 0.417, 0.088],
      [0.474, 0.535, 0.052],
    ]) {
      const f = flower(side, x, y, tunicZ(x, y) + 0.014, r, ivory, '#ff9660', 5);
      f.rotation.set(-0.13, x * 1.38, 2 * x, 'YXZ');
    }
  }
}
function pajamas(b, m, trim, white) {
  const p = b.clothes;
  contour(loft(p, m, jacket, 2.15), 0.012);
  sleeves(b, m, true, white);
  belt(p, white, jZ, 0.438, 0.038, 0.032);
  const seam = [
    [0, 0.46],
    [0, 0.533],
    [0, 0.668],
    [0, 0.782],
    [0, 0.948],
    [0, 1.14],
  ];
  piping(p, trim, jZ, seam, 0.034, 0);
  for (const y of [0.541, 0.704, 0.868]) button(p, 0, y, jZ(0, y) + 0.037, 0.046);
  for (const s of [-1, 1]) {
    const lapel = ball(p, white, s * 0.207, 1.076, 0.496, 0.236, 0.132, 0.067);
    lapel.rotation.set(-0.22, s * 0.29, s * 0.276, 'YXZ');
    const side = group(p);
    if (s < 0) side.rotation.y = PI;
    for (const [x, y, r] of [
      [-0.292, 0.707, 1.05],
      [0.275, 0.842, 0.87],
      [0.308, 0.551, 0.71],
    ]) {
      const cloud = group(side, x, y, jZ(x, y) + 0.015);
      cloud.rotation.set(-0.14, x * 1.36, 0, 'YXZ');
      cloud.scale.setScalar(r);
      ball(cloud, white, 0, 0.025, 0, 0.083, 0.079, 0.031, 18);
      for (const sign of [-1, 1])
        ball(cloud, white, 0.076 * sign, 0, -0.003, 0.064, 0.054, 0.029, 16);
      ball(cloud, white, 0, -0.017, 0.002, 0.101, 0.04, 0.027, 16);
    }
    for (const [x, y] of [
      [-0.216, 0.902],
      [0.212, 0.673],
      [-0.391, 0.526],
    ])
      star(side, lemon, x, y, jZ(x, y) + 0.009, 0.043).rotation.y = x * 1.37;
  }
}
function baseball(b, m, trim, white) {
  const p = b.clothes;
  contour(loft(p, white, jacket, 2.15), 0.012);
  sleeves(b, m, false, white);
  for (const { sleeve } of b.arms) ring(sleeve, white, -0.111, 0.198, 0.2, 0.009);
  belt(p, m, jZ, 0.442, 0.055, 0.036);
  // Sewn varsity numbers on the front and back. Bend each vertex over the jersey.
  const digits = [
    [
      [-19, 32],
      [-12, 38],
      [-5, 38],
      [-5, 7],
      [-1, 7],
      [-1, 0],
      [-18, 0],
      [-18, 7],
      [-13, 7],
      [-13, 27],
      [-19, 23],
    ],
    [
      [1, 32],
      [6, 38],
      [18, 38],
      [24, 32],
      [24, 21],
      [9, 10],
      [9, 7],
      [24, 7],
      [24, 0],
      [1, 0],
      [1, 14],
      [16, 25],
      [16, 31],
      [9, 31],
      [9, 26],
      [1, 26],
    ],
  ];
  for (const s of [-1, 1]) {
    const side = group(p);
    if (s < 0) side.rotation.y = PI;
    for (const x of [-0.494, -0.327, -0.164, 0, 0.164, 0.327, 0.494])
      piping(
        side,
        '#decfc4',
        jZ,
        [0.44, 0.477, 0.559, 0.667, 0.775, 0.892, 1.019, 1.118, 1.175].map((y) => [x, y]),
        0.007,
        0.003,
      );
    if (s > 0)
      piping(
        side,
        m,
        jZ,
        [
          [-0.361, 1.207],
          [-0.17, 1.049],
          [0, 0.965],
          [0.17, 1.049],
          [0.361, 1.207],
        ],
        0.043,
      );
    for (const path of digits) {
      const shape = new T.Shape(
        path.map(
          ([x, y]) =>
            new T.Vector2(
              (x - 2.6) * (s > 0 ? 0.01 : 0.007),
              s > 0 ? y * 0.01 + 0.511 : y * 0.007 + 0.808,
            ),
        ),
      );
      const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.009,
        bevelThickness: 0.003,
        bevelSize: 0.002,
        bevelSegments: 1,
      });
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(i, pos.getZ(i) + jZ(pos.getX(i), pos.getY(i)) + 0.017);
      geo.computeVertexNormals();
      mesh(side, geo, m);
    }
  }
}
function trench(b, m, trim, white) {
  const p = b.clothes,
    cocoa = '#7a4535',
    dark = '#502d2a';
  contour(loft(p, m, tunic, 2.15), 0.013);
  sleeves(b, m, true, trim);
  for (const { sleeve } of b.arms) ring(sleeve, cocoa, -0.334, 0.201, 0.201, 0.024);
  // Folded lapels sit over a cream shirt and a narrow necktie.
  panel(p, white, tunicZ, 0.788, 1.217, (t) => [-0.33 * t, 0.33 * t]);
  panel(p, dark, tunicZ, 0.818, 1.143, (t) => [-0.083 + 0.052 * t, 0.083 - 0.052 * t], 0.031);
  piping(p, trim, tunicZ, [
    [0.27, 0.273],
    [0.237, 0.512],
    [0.234, 0.761],
    [0.206, 0.937],
  ]);
  for (const s of [-1, 1]) {
    const limits = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    panel(p, cocoa, tunicZ, 0.775, 1.022, (t) => limits(0.159 * t, 0.399 * t), 0.036);
    panel(
      p,
      cocoa,
      tunicZ,
      0.953,
      1.212,
      (t) => limits(0.117 + 0.129 * t, 0.235 + 0.242 * t),
      0.049,
    );
    for (const y of [0.451, 0.749]) {
      const x = s * 0.15;
      ball(p, dark, x, y, tunicZ(x, y) + 0.02, 0.052, 0.052, 0.029, 18).rotation.y = s * 0.23;
    }
    piping(
      p,
      trim,
      tunicZ,
      [
        [0.327 * s, 0.379],
        [0.393 * s, 0.444],
        [0.46 * s, 0.504],
      ],
      0.024,
    );
  }
  belt(p, cocoa, tunicZ, 0.588, 0.105, 0.03);
  box(p, '#ffcf68', 0, 0.59, 0.657, 0.214, 0.139, 0.04, 0.014);
  box(p, cocoa, 0, 0.59, 0.68, 0.14, 0.072, 0.016, 0.006);
  box(p, '#ffcf68', 0.05, 0.59, 0.693, 0.098, 0.021, 0.014, 0.005);
}
function apron(b, m, trim, white) {
  const p = b.clothes;
  contour(loft(p, white, tunic, 2.15), 0.012);
  sleeves(b, white, false, m);
  panel(p, m, tunicZ, 0.293, 0.983, (t) => [-0.549 + 0.225 * t, 0.549 - 0.225 * t]);
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      const g = group(p);
      if (side < 0) g.rotation.y = PI;
      panel(
        g,
        m,
        tunicZ,
        side < 0 ? 0.719 : 0.93,
        1.235,
        (t) => [s * (0.243 + 0.148 * t) - 0.047, s * (0.243 + 0.148 * t) + 0.047],
        0.037,
      );
    }
    piping(
      p,
      trim,
      tunicZ,
      Array.from({ length: 9 }, (_, i) => [s * (0.549 - (0.225 * i) / 8), 0.293 + (0.69 * i) / 8]),
      0.015,
      0.023,
    );
    button(p, s * 0.249, 0.911, tunicZ(0.249, 0.911) + 0.044, 0.04);
  }
  belt(p, m, tunicZ, 0.773, 0.098, 0.037);
  bow(p, 0, 0.864, -0.599, 1.06, ivory).rotation.y = PI;
  // A scored mini loaf sticks out of the pouch.
  const bread = group(p, 0.112, 0.708, 0.653);
  bread.rotation.z = -0.48;
  ball(bread, '#ea933a', 0, 0, 0, 0.088, 0.197, 0.044, 22);
  for (const y of [0, 0.066, 0.132])
    ball(bread, '#ffdf99', 0, y, y > 0.1 ? 0.034 : 0.043, 0.048, 0.012, 0.009, 14).rotation.z = 0.3;
  box(p, trim, 0, 0.537, 0.656, 0.444, 0.256, 0.071, 0.064);
  box(p, m, 0, 0.55, 0.678, 0.426, 0.244, 0.06, 0.051);
  tube(
    p,
    ivory,
    [
      [-0.203, 0.636, 0.702],
      [0, 0.623, 0.712],
      [0.203, 0.636, 0.702],
    ],
    0.011,
  );
  heart(p, '#fd766f', 0, 0.521, 0.714, 0.076);
}
function starDress(b, m, trim, white, accessory) {
  const p = b.clothes,
    gold = '#ffcd59';
  // Close the lining under the flounces, above the feet. The full-length
  // jacket and belly would both protrude below this shorter hem.
  const bodice = [
    [0.354, 0, 0],
    [0.361, 0.499, 0.424],
    [0.438, 0.653, 0.546],
    ...jacket.slice(4),
  ];
  contour(loft(p, m, bodice, 2.15), 0.012);
  // A single gathered sleeve keeps the cap and the cuff joined as the arm turns.
  for (const { sleeve } of b.arms) {
    contour(
      loft(
        sleeve,
        m,
        [
          [-0.234, 0.152, 0.155],
          [-0.218, 0.182, 0.185],
          [-0.177, 0.184, 0.189],
          [-0.11, 0.204, 0.208],
          [-0.022, 0.205, 0.208],
          [0.074, 0.17, 0.174],
          [0.134, 0.099, 0.103],
          [0.157, 0, 0],
        ],
        2,
        36,
        24,
      ),
      0.013,
    );
    ring(sleeve, white, -0.203, 0.184, 0.188, 0.014);
  }
  // Two flounces with a wavy top layer. Each fold dips slightly below its star.
  const ruffle = (material, height, flare, wave) => {
    const rows = [
      [height + 0.012, 0.599, 0.517],
      [height, flare - 0.025, flare - 0.145],
      [height + 0.043, flare, flare - 0.114],
      [height + 0.114, flare - 0.02, flare - 0.126],
      ...(material === white
        ? [
            [0.529, 0.715, 0.618],
            [0.6, 0.667, 0.574],
            [0.651, 0.58, 0.516],
          ]
        : [
            [0.627, 0.727, 0.636],
            [0.728, 0.692, 0.607],
            [0.747, 0.62, 0.53],
          ]),
    ];
    const flounce = loft(p, material, rows, 2.15, 120, 30, ([x, y, z], a) => {
      const k = clamp((0.718 - y) / 0.273),
        r = 1 + k * 0.022 * Math.cos(10 * a);
      return [x * r, y - wave * k * Math.cos(10 * a), z * r];
    });
    if (material === white) contour(flounce, 0.013);
    return flounce;
  };
  ruffle(white, 0.314, 0.772, 0.023);
  const skirt = ruffle(m, 0.409, 0.795, 0.042);
  belt(p, trim, jZ, 0.731, 0.102, 0.042);
  belt(p, gold, jZ, 0.706, 0.026, 0.058);
  // Place each star on the actual fold in dress space before the first render.
  const ray = new T.Raycaster();
  for (let i = 0; i < 10; i++) {
    if (i === 5) continue;
    const a = (i * TAU) / 10;
    ray.ray.origin.set(Math.sin(a), 0.514, Math.cos(a));
    ray.ray.direction.set(-Math.sin(a), 0, -Math.cos(a));
    const [hit] = ray.intersectObject(skirt, false);
    const gem = star(p, gold, 0, 0, 0, 0.073);
    gem.position.copy(hit.point).addScaledVector(hit.normal, 0.002);
    const { x, y, z } = hit.normal;
    gem.rotation.set(-Math.atan2(y, Math.hypot(x, z)), Math.atan2(x, z), 0, 'YXZ');
  }
  // The accessory can replace the dress's brooch without clipping it.
  if ([3, 4, 5, 7, 9].includes(accessory)) return;
  const moon = new T.Shape();
  moon.moveTo(0.056, 0.13);
  moon.bezierCurveTo(-0.164, 0.175, -0.192, -0.143, 0.018, -0.14);
  moon.quadraticCurveTo(0.119, -0.14, 0.139, -0.044);
  moon.bezierCurveTo(-0.016, -0.116, -0.072, 0.065, 0.056, 0.13);
  const brooch = group(p, 0, 0.81, 0.629);
  ball(brooch, gold, -0.062, -0.019, -0.024, 0.046, 0.051, 0.039, 16);
  brooch.rotation.x = -0.24;
  brooch.scale.setScalar(0.86);
  mesh(
    brooch,
    new T.ExtrudeGeometry(moon, {
      depth: 0.027,
      bevelSegments: 2,
      bevelSize: 0.006,
      bevelThickness: 0.006,
    }),
    gold,
  );
  star(brooch, ivory, 0.081, 0.06, 0.01, 0.049);
  for (const s of [-1, 1])
    piping(
      p,
      ivory,
      jZ,
      [
        [0, 0.837],
        [0.155 * s, 0.872],
        [0.289 * s, 0.976],
        [0.359 * s, 1.133],
      ],
      0.015,
      0.021,
    );
}
const costumes = [yukata, pajamas, baseball, trench, apron, starDress];
export function dress(b, index, color, accessory) {
  const p = b.clothes,
    m = felt(color, true),
    trim = felt(shade(color, 0.76), true),
    white = felt(ivory, true);
  b.outfit = index;
  b.torso.visible = index !== 11;
  b.tail.position.z = index === 11 ? -0.695 : -0.588;
  if (index === 0) return;
  if (index >= 6) return costumes[index - 6](b, m, trim, white, accessory);
  if (index === 1 || index === 2) {
    const skirt = index === 1;
    contour(loft(p, white, jacket, 2.15), 0.012);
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
        ball(berry, '#6ba549', s * 0.038, 0.069, 0.036, 0.057, 0.024, 0.019, 16).rotation.z =
          -s * 0.4;
      for (let a of [
        [0, -0.044],
        [-0.035, 0.006],
        [0.035, 0.006],
      ])
        ball(berry, ivory, ...a, 0.042, 0.008, 0.011, 0.005, 10);
    }
  } else if (index === 3) {
    contour(loft(p, white, jacket, 2.15), 0.012);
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
    contour(loft(p, m, jacket, 2.15), 0.012);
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
    contour(loft(p, m, jacket, 2.15), 0.012);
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
    if (accessory !== 11)
      for (let s of [-1, 1]) {
        const wing = group(p, 0.409 * s, 0.929, -0.38);
        wing.rotation.y = s * 0.58;
        ball(wing, '#e6faff', 0.299 * s, 0.092, -0.091, 0.359, 0.19, 0.087).rotation.z = s * 0.631;
        ball(wing, '#c1e9ee', 0.209 * s, -0.176, -0.09, 0.26, 0.141, 0.073).rotation.z = -s * 0.418;
      }
    flower(p, 0, 1.011, 0.56, 0.122, '#fffcdf', '#ffb62f');
  }
}
