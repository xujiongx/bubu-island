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
  star,
  flower,
} from '../../characters/geometry.js';

// The accessory roots are owned and disposed by the wardrobe, including their pose callbacks.
const { cos, sin } = Math;
const milk = '#fff7e7',
  gold = '#ffcb57',
  cocoa = '#713f2b',
  leaf = '#70b86a';
const tint = (color, weight) =>
  '#' + new T.Color(color).lerp(new T.Color(milk), weight).getHexString();

function moon(p, color, x, y, z, radius) {
  const crescent = new T.Shape();
  crescent.moveTo(0.49, 0.92);
  crescent.bezierCurveTo(-1.3, 1.19, -1.18, -1.43, 0.5, -0.87);
  crescent.quadraticCurveTo(1, -0.67, 0.84, -0.61);
  crescent.bezierCurveTo(-0.24, -0.74, -0.46, 0.47, 0.49, 0.92);
  const geo = new T.ExtrudeGeometry(crescent, {
    depth: 0.12,
    bevelThickness: 0.055,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 16,
  });
  const g = mesh(p, geo, matte(color, 0.45, 0.08), x, y, z);
  g.scale.setScalar(radius);
  g.rotation.z = 0.24;
  return g;
}
function hairpin(h, color, side) {
  const pin = group(h, side * 0.613, 1.513, 0.437);
  pin.rotation.set(-0.326, side * 0.535, side * -0.19, 'YXZ');
  for (const s of [-1, 1]) {
    ball(pin, leaf, s * 0.176, 0.096, -0.015, 0.128, 0.058, 0.041, 16).rotation.z = s * 0.55;
  }
  flower(pin, 0, 0, 0.043, 0.209, color, gold, 5);
  flower(pin, -side * 0.205, -0.056, 0.05, 0.131, milk, color, 5);
  flower(pin, side * 0.166, 0.118, 0.057, 0.105, milk, gold, 5);
  // Pendant charm below the blossom, like the red tassel in reference 026.
  const charm = group(pin, side * 0.121, -0.1, 0.012);
  charm.rotation.set(-0.418, 0, side * 0.138);
  tube(
    charm,
    gold,
    [
      [0, 0, 0],
      [0, -0.208, 0.045],
    ],
    0.012,
    false,
    4,
  );
  ball(charm, milk, 0, -0.111, 0.02, 0.047);
  ball(charm, gold, 0, -0.18, 0.041, 0.043, 0.039, 0.043);
  loft(
    group(charm, 0, -0.25, 0.048),
    felt(color),
    [
      [-0.112, 0, 0],
      [-0.089, 0.063, 0.048],
      [0.016, 0.048, 0.045],
      [0.068, 0.033, 0.03],
      [0.074, 0, 0],
    ],
    2,
    20,
    12,
  );
}

function nightcap(h, color, side) {
  const cap = group(h, 0, 1.505, 0.052);
  cap.rotation.set(0.124, 0, -side * 0.072);
  // Sweep the taper sideways and tip its last rings down towards the pompom.
  const rows = [
    [0, 0.72, 0.671],
    [0.116, 0.661, 0.605],
    [0.212, 0.538, 0.505],
    [0.295, 0.391, 0.386],
    [0.327, 0.248, 0.255],
    [0.304, 0.15, 0.163],
    [0.244, 0.089, 0.093],
    [0.112, 0.022, 0.027],
  ];
  const shell = loft(cap, felt(color, true), rows, 2, 80, 36, ([x, y, z], a, t) => {
    const bend = t * t * 1.83;
    return [side * 0.846 * t * t + x * cos(bend), y - side * x * sin(bend), z + 0.263 * t * t];
  });
  // Two fabric colours share one mesh so that the stripes follow the folds.
  const geo = shell.geometry,
    groups = [[], []],
    indices = geo.getIndex().array;
  for (let offset = 0; offset < indices.length; offset += 6) {
    const band = Math.floor(offset / 24) % 2;
    groups[band].push(...indices.subarray(offset, offset + 6));
  }
  geo.setIndex(groups.flat());
  geo.addGroup(0, groups[0].length, 0);
  geo.addGroup(groups[0].length, groups[1].length, 1);
  shell.material = [shell.material, felt(tint(color, 0.7), true)];
  ring(cap, felt(milk), 0.018, 0.691, 0.665, 0.068);
  contour(ball(cap, felt(milk), side * 0.826, 0.087, 0.295, 0.127), 0.009);
}

// Procedural woven check shared by all colourways of the deerstalker.
const checks = new Map();
let tartan;
function weave() {
  const n = 512;
  const data = new Uint8Array(4 * n * n);
  const stripe = (u) => (u < 0.23 ? 0.39 : u >= 0.35 && u < 0.397 ? 0.5 : 0);
  for (let y = 0, i = 0; y < n; y++) {
    const horizontal = stripe((2 * y / n) % 1);
    for (let x = 0; x < n; x++) {
      const vertical = stripe((12 * x / n) % 1);
      const weight = (1 - horizontal) * (1 - vertical);
      data[i++] = mix(68, 255, weight);
      data[i++] = mix(40, 245, weight);
      data[i++] = mix(22, 223, weight);
      data[i++] = 255;
    }
  }
  const map = new T.DataTexture(data, n, n);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = map.needsUpdate = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  return map;
}
function checkFabric(color) {
  if (!checks.has(color)) {
    tartan ??= weave();
    checks.set(
      color,
      new T.MeshStandardMaterial({ map: tartan, color: tint(color, 0.24), roughness: 0.96 }),
    );
  }
  return checks.get(color);
}
function sportCap(h, color, checked) {
  const cap = group(h, 0, 1.527, 0.055);
  cap.rotation.set(checked ? 0.026 : 0.064, checked ? -0.174 : 0.108, checked ? 0.043 : -0.041);
  const cloth = checked ? checkFabric(color) : felt(color, true);
  const rows = [
    [0, 0.736, 0.718],
    [0.124, 0.718, 0.676],
    [0.257, 0.59, 0.542],
    [0.357, 0.38, 0.339],
    [0.398, 0.168, 0.166],
    [0.41, 0, 0],
  ];
  contour(loft(cap, cloth, rows, 2, 60, 28), 0.012);
  ring(cap, checked ? cocoa : color, 0, 0.722, 0.705, 0.024);
  for (const s of checked ? [-1, 1] : [1]) {
    const visor = group(cap, 0, 0.003, s * 0.595);
    visor.rotation.x = s * 0.16;
    contour(
      loft(
        visor,
        checked ? cocoa : cloth,
        [
          [-0.043, 0.014, 0.012],
          [-0.032, 0.547, 0.388],
          [-0.012, 0.646, 0.45],
          [0.016, 0.605, 0.429],
          [0.03, 0.458, 0.344],
          [0.036, 0, 0],
        ],
        2.09,
        48,
        16,
        ([x, y, z]) => [x, y - 0.133 * x * x, z],
      ),
      0.009,
    );
  }
  if (checked) {
    for (const s of [-1, 1]) {
      const flap = group(cap, s * 0.55, 0.249, 0.017);
      flap.rotation.z = -s * 0.518;
      ball(flap, cloth, 0, 0, 0, 0.269, 0.076, 0.212);
      ball(cap, cocoa, s * 0.114, 0.43, 0, 0.138, 0.058, 0.084).rotation.z = s * 0.21;
    }
    ball(cap, color, 0, 0.416, 0, 0.067);
  } else {
    for (let j = 0; j < 6; j++) {
      const a = ((j + 0.5) * TAU) / 6;
      tube(
        cap,
        tint(color, 0.31),
        rows.map(([y, x, z]) => [x * sin(a), y + 0.004, z * cos(a)]),
        0.01,
        false,
        15,
        6,
      );
    }
    ball(cap, cloth, 0, 0.408, 0, 0.072, 0.047, 0.072);
    star(cap, milk, 0, 0.159, 0.674, 0.13).rotation.x = -0.48;
  }
}
function chefHat(h, color) {
  const cap = group(h, -0.045, 1.56, 0.043);
  cap.rotation.set(0.137, -0.073, 0.112);
  const m = felt(milk, true);
  loft(cap, m, [
    [0, 0.525, 0.526],
    [0.171, 0.554, 0.555],
    [0.266, 0.553, 0.543],
    [0.325, 0.543, 0.543],
    [0.438, 0.414, 0.412],
    [0.47, 0, 0],
  ]);
  ring(cap, color, 0.056, 0.531, 0.524, 0.052);
  for (let j = 0; j < 9; j++) {
    const a = (j * TAU) / 9;
    ball(cap, m, sin(a) * 0.437, 0.326 + 0.028 * cos(3 * a), cos(a) * 0.42, 0.26, 0.201, 0.247, 24);
  }
  const badge = group(cap, 0, 0.089, 0.615);
  badge.rotation.z = -0.48;
  carrot(badge, '#ff9846', 0.396);
}
function moonHat(h, color) {
  const hat = group(h, -0.043, 1.571, 0.051);
  hat.rotation.set(0.182, -0.04, 0.163);
  const cloth = felt(color, true);
  contour(
    loft(
      hat,
      cloth,
      [
        [-0.065, 0, 0],
        [-0.038, 0.767, 0.704],
        [0.007, 0.823, 0.759],
        [0.047, 0.79, 0.74],
        [0.081, 0.55, 0.54],
        [0.105, 0, 0],
      ],
      2,
      56,
      16,
      ([x, y, z]) => [x, y + 0.122 * x * x, z],
    ),
    0.012,
  );
  contour(
    loft(
      hat,
      cloth,
      [
        [0.044, 0.54, 0.54],
        [0.181, 0.438, 0.43],
        [0.302, 0.305, 0.31],
        [0.426, 0.182, 0.187],
        [0.507, 0.086, 0.089],
        [0.531, 0, 0],
      ],
      2,
      48,
      22,
      ([x, y, z]) => [x + 0.337 * (y / 0.531) ** 3, y, z],
    ),
    0.011,
  );
  ring(hat, '#594059', 0.152, 0.465, 0.463, 0.051);
  ring(hat, gold, 0.112, 0.499, 0.496, 0.013);
  moon(hat, gold, 0, 0.194, 0.501, 0.126).rotation.set(-0.49, 0, 0.21);
  star(hat, milk, 0.056, 0.231, 0.492, 0.044).rotation.x = -0.39;
  star(hat, gold, 0.37, 0.502, 0.045, 0.091);
  for (const s of [-1, 1])
    star(hat, milk, 0.234 * s, 0.278, 0.25, 0.05).rotation.set(-0.68, 0.68 * s, 0, 'YXZ');
}
export function themedHat(b, index, color) {
  const h = b.hat,
    side = b.index ? 1 : -1;
  if (index === 6) hairpin(h, color, side);
  if (index === 7) nightcap(h, color, side);
  if (index === 8 || index === 9) sportCap(h, color, index === 9);
  if (index === 10) chefHat(h, color);
  if (index === 11) moonHat(h, color);
}

function carrot(parent, color, size = 1) {
  const root = group(parent);
  root.scale.setScalar(size);
  contour(
    loft(
      root,
      felt(color, true),
      [
        [-0.256, 0, 0],
        [-0.23, 0.048, 0.044],
        [-0.064, 0.126, 0.089],
        [0.082, 0.161, 0.123],
        [0.168, 0.121, 0.087],
        [0.19, 0, 0],
      ],
      2,
      28,
      20,
    ),
    0.007,
  );
  for (const i of [-1, 0, 1]) {
    ball(
      root,
      i ? leaf : '#3f955a',
      0.074 * i,
      i ? 0.219 : 0.246,
      0,
      0.044,
      i ? 0.087 : 0.099,
      0.036,
      14,
    ).rotation.z = -0.593 * i;
    ball(
      root,
      milk,
      i === 0 ? -0.074 : 0.05,
      0.008 + i * 0.083,
      i === -1 ? 0.073 : i ? 0.105 : 0.093,
      0.038,
      0.01,
      0.009,
      14,
    ).rotation.y = i === 0 ? -0.55 : 0.44;
  }
  return root;
}
function fan(p, color, side) {
  const handle = group(p);
  box(handle, cocoa, 0, 0.177, 0, 0.046, 0.45, 0.044, 0.017);
  ball(handle, gold, 0, -0.047, 0, 0.027);
  const face = group(handle, 0, 0.469, 0);
  ball(face, felt(tint(color, 0.676)), 0, 0, 0, 0.248, 0.244, 0.027);
  mesh(face, new T.TorusGeometry(0.246, 0.022, 10, 40), felt(color));
  for (const s of [-1, 1]) {
    const panel = group(face);
    panel.rotation.y = s < 0 ? PI : 0;
    for (let i = -2; i <= 2; i++)
      tube(
        panel,
        '#be8447',
        [
          [0, -0.249, 0.011],
          [i * 0.041, -0.189, 0.019],
          [i * 0.063, -0.127, 0.021],
        ],
        0.005,
        false,
        6,
        5,
      );
    flower(panel, -0.046, 0.043, 0.026, 0.11, color, gold, 5);
    flower(panel, 0.104, -0.013, 0.031, 0.062, milk, gold, 5);
    ball(panel, leaf, 0.066, 0.103, 0.022, 0.051, 0.025, 0.018, 16).rotation.z = 0.55;
  }
  p.userData.fit = (b, occupied, seat) => {
    // Work in body space: the handle follows the outer paw, while its face
    // remains upright even when the arm swings through a complete arc.
    const arm = b.arms[b.index],
      pivot = arm.pivot;
    const pos = handle.position.set(0, -0.467, 0.137);
    pos
      .multiply(pivot.scale)
      .applyQuaternion(pivot.quaternion)
      .add(pivot.position)
      .multiply(arm.socket.scale)
      .add(arm.socket.position);
    const stow = Math.max(seat, occupied ? 1 : clamp((0.43 - side * pos.x) * 6));
    pos.x = mix(pos.x, 0.499 * side, stow);
    pos.y = mix(pos.y, 0.513 + 0.192 * seat, stow);
    pos.z = mix(pos.z, b.outfit ? 0.517 : 0.408, stow);
    const lean = T.MathUtils.clamp(0.86 - 0.945 * (pos.x * side - 0.6), 0.244, 0.95);
    const sweep = clamp(1 - pos.z * 2.2);
    handle.rotation.set(
      mix(0.295, 0.09, stow),
      side * 0.137,
      -side * mix(mix(lean, 1.265, sweep), 1.05, stow),
      'YXZ',
    );
    handle.scale.setScalar(1 - 0.229 * stow - 0.105 * clamp((side * pos.x - 0.827) * 3));
  };
}
function necklace(p, color, b) {
  const chain = group(p);
  for (const s of [-1, 1]) {
    const path = [
      [0.344 * s, 1.22, 0.412],
      [0.318 * s, 1.09, 0.533],
      [0.211 * s, 0.962, 0.613],
      [0, 0.884, 0.676],
    ];
    tube(chain, gold, path, 0.016, false, 16);
    for (const pt of path.slice(1, 3)) ball(chain, milk, ...pt, 0.035, 0.035, 0.034, 14);
  }
  ball(chain, gold, 0, 0.885, 0.675, 0.039);
  moon(chain, gold, 0, 0.758, 0.676, 0.148);
  moon(chain, tint(color, 0.394), 0, 0.758, 0.703, 0.113);
  star(chain, gold, 0.066, 0.791, 0.728, 0.064);
  p.userData.fit = (b, occupied, seat) => {
    const k = Math.max(occupied ? 1 : 0, seat);
    chain.rotation.y = (b.index ? 1 : -1) * 0.978 * k;
    chain.position.y = 0.075 * k;
    chain.position.z = b.outfit ? 0.025 : -0.086;
  };
}
function headphones(b, color) {
  const p = group(b.glasses);
  const band = tube(
    p,
    felt(color),
    [
      [-1.029, 0.825, 0.117],
      [-1.048, 1.024, -0.111],
      [-0.953, 1.233, -0.225],
      [-0.543, 1.612, -0.266],
      [0, 1.716, -0.271],
      [0.543, 1.612, -0.266],
      [0.953, 1.233, -0.225],
      [1.048, 1.024, -0.111],
      [1.029, 0.825, 0.117],
    ],
    0.069,
    false,
    42,
    10,
  );
  for (const s of [-1, 1]) {
    const cup = group(p, s * 0.984, 0.748, 0.177);
    if (s === (b.index ? -1 : 1)) {
      // In partner poses the soft inner cup compresses between the two heads.
      p.userData.fit = (actor) => {
        const k = (actor.motion?.orbit || 0) * (actor.moveId === 7 ? 1 : 0.48);
        band.scale.x = 1 - 0.038 * k;
        cup.position.x = s * (0.984 - 0.069 * k);
        cup.scale.set(1 - 0.12 * k, 1, 1 - 0.27 * k);
      };
    }
    cup.rotation.y = s * 0.936;
    contour(ball(cup, '#543a39', 0, 0, -0.024, 0.235, 0.286, 0.103), 0.012);
    ball(cup, milk, 0, 0, 0.04, 0.231, 0.271, 0.076);
    ball(cup, matte(color, 0.42), 0, 0, 0.099, 0.209, 0.243, 0.096);
    star(cup, milk, 0, 0.012, 0.178, 0.107);
  }
}
function camera(parent, color) {
  const p = group(parent);
  const chrome = matte('#eae5d5', 0.371, 0.36);
  contour(box(p, felt(color), 0, 0, 0, 0.537, 0.348, 0.203, 0.065), 0.009);
  box(p, chrome, 0, 0.113, 0.006, 0.539, 0.114, 0.208, 0.036);
  box(p, chrome, 0, 0.174, 0, 0.211, 0.103, 0.161, 0.031);
  box(p, '#473235', 0, 0.172, 0.086, 0.135, 0.058, 0.026, 0.011);
  box(p, '#eafaff', -0.178, 0.112, 0.113, 0.091, 0.052, 0.026, 0.012);
  box(p, '#eb6253', 0.187, 0.18, 0, 0.083, 0.051, 0.09, 0.017);
  ball(p, gold, 0.188, 0.093, 0.116, 0.028);
  mesh(p, new T.TorusGeometry(0.119, 0.027, 12, 36), chrome, 0, -0.023, 0.16);
  ball(p, '#2f3046', 0, -0.023, 0.131, 0.127, 0.127, 0.096);
  ball(p, matte('#344c6e', 0.21, 0.14), 0, -0.023, 0.193, 0.085, 0.085, 0.045);
  ball(p, milk, -0.033, 0.009, 0.235, 0.024, 0.024, 0.009, 14);
  return p;
}
function pendant(p, color, side, isCamera) {
  const sling = group(p),
    strap = group(sling);
  if (!isCamera) {
    tube(
      strap,
      '#ce8542',
      [
        [-side * 0.467, 1.242, 0.26],
        [-side * 0.39, 1.058, 0.495],
        [-side * 0.229, 0.925, 0.61],
        [-side * 0.104, 0.824, 0.664],
        [0, 0.765, 0.699],
      ],
      0.027,
      false,
      23,
    );
  } else
    for (const s of [-1, 1]) {
      tube(
        strap,
        cocoa,
        [
          [s * 0.394, 1.249, 0.354],
          [s * 0.345, 1.07, 0.547],
          [s * 0.284, 0.892, 0.634],
          [s * 0.231, 0.728, 0.689],
        ],
        0.025,
        false,
        16,
      );
    }
  const item = isCamera ? camera(sling, color) : carrot(sling, color);
  p.userData.fit = (b, occupied, seat) => {
    // Lift the strap and turn the pendant to the outside to clear both hands.
    const k = Math.max(occupied ? 1 : 0, seat);
    sling.rotation.y = side * mix(isCamera ? 0 : 0.357, 1.035, k);
    const shift = 0.151 * k;
    const forward = b.outfit ? 0.05 : -0.027;
    strap.scale.y = 1 - 0.317 * k;
    strap.position.set(0, 0.397 * k, forward);
    item.position.set(0, 0.633 + shift, 0.678 + forward);
    item.rotation.set(0, -side * 0.19 * k, side * (isCamera ? -0.038 : -0.348));
    item.scale.setScalar((isCamera ? 1 : 1.071) - 0.254 * k);
  };
}
function wings(p, color) {
  for (const side of [-1, 1]) {
    const wing = group(p, side * 0.304, 0.788, -0.478);
    wing.rotation.y = side * 0.212;
    ball(wing, felt(color), side * 0.167, 0.002, 0.043, 0.268, 0.194, 0.147, 24);
    for (let i = 0; i < 3; i++) {
      const feather = group(wing, side * (0.457 - i * 0.055), 0.186 - i * 0.209, -i * 0.058);
      feather.rotation.z = side * (0.41 - i * 0.33);
      contour(
        ball(feather, felt(tint(color, 0.185 * i)), 0, 0, 0, 0.421 - i * 0.052, 0.149, 0.085, 24),
        0.009,
      );
      ball(
        feather,
        milk,
        side * (0.044 + 0.011 * i),
        0,
        -0.039,
        0.313 - i * 0.045,
        0.116,
        0.058,
        20,
      );
    }
    star(wing, gold, 0.282 * side, -0.041, -0.143, 0.122);
    wing.userData.side = side;
  }
  p.userData.fit = (b) => {
    for (const wing of p.children) {
      const side = wing.userData.side;
      wing.rotation.y = side * (0.212 + Math.min(0.42, (b.motion?.hop || 0) * 0.9));
      wing.rotation.z = side * ((b.motion?.hop || 0) * 0.31 - (b.motion?.tuck || 0) * 0.18);
    }
  };
}
export function themedAccessory(b, index, color) {
  const side = b.index ? 1 : -1;
  if (index === 8) return headphones(b, color);
  const p = group(b.extras);
  if (index === 6) fan(p, color, side);
  if (index === 7) necklace(p, color, b);
  if (index === 9 || index === 10) pendant(p, color, side, index === 9);
  if (index === 11) wings(p, color);
}
export function fitTrimmings(b) {
  const fit = b.extras.children[0]?.userData.fit || b.glasses.children[0]?.userData.fit;
  if (fit) fit(b, b.heart.visible || [6, 9, 13, 14].includes(b.moveId), b.motion?.seated || 0);
}
