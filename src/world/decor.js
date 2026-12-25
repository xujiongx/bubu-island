import { Color } from 'three';
import { timber, dampness } from './surfaces.js';
import { hearths } from './hearths.js';
import { windmill, cottage, lighthouse } from './hamlet.js';
import { houses, localPoint, tentSite } from '../features/houses/doors.js';
import { Sculpture } from '../render/art.js';
import { ground, buildings, bridges, bridgeDeck } from './land.js';
import { sin, cos, PI, TAU } from '../shared/math.js';

const oak = 0x945d3b,
  bark = 0x65412d,
  wood = 0xc68948,
  cream = 0xffedc5;
function chime() {
  const bell = new Sculpture();
  bell.part('stem', bark, 0, -0.085, 0, 0.012, 0.17, 0.012);
  bell.part('orb', 0xc59746, 0, -0.177, 0, 0.093, 0.078, 0.093);
  bell.part('beam', 0x418079, 0, -0.237, 0, 0.128, 0.14, 0.128);
  bell.part('disc', 0xe8af58, 0, -0.304, 0, 0.142, 0.035, 0.142);
  bell.part('orb', 0xa76733, 0, -0.346, 0, 0.048);
  bell.part('box', 0xb64438, 0, -0.469, 0, 0.078, 0.211, 0.017);
  bell.part('box', cream, 0, -0.537, 0, 0.081, 0.022, 0.019);
  const m = bell.mesh();
  m.position.set(0.68, 1.29, 0.145);
  return m;
}
function sign() {
  const o = new Sculpture();
  o.part('beam', bark, 0, 1.16, 0, 0.145, 2.66, 0.145, 0, 0, -0.04);
  o.part('disc', wood, 0.05, 2.48, 0, 0.143, 0.082, 0.143);
  for (const [side, y, c] of [
    [-1, 2.06, 0xbd733b],
    [1, 1.49, 0x975331],
  ]) {
    const p = 0.18 * side;
    o.part('box', c, p, y, 0.14, 1.51, 0.468, 0.185, 0, 0, 0.035 * side);
    o.part('box', c, p + 0.74 * side, y + 0.02, 0.14, 0.34, 0.34, 0.178, 0, 0, PI * 0.25);
    o.part('box', cream, 0.55 * side, y + 0.017, 0.239, 0.51, 0.071, 0.023);
    for (const v of [-1, 1])
      o.part(
        'box',
        cream,
        0.758 * side,
        y + v * 0.07 + 0.017,
        0.242,
        0.244,
        0.066,
        0.022,
        0,
        0,
        -v * side * 0.72,
      );
    for (let j = -1; j <= 1; j += 2)
      o.part('disc', 0x683b21, -0.454 * side, y + j * 0.118, 0.237, 0.041, 0.03, 0.041, PI / 2);
  }
  for (let j = -1; j <= 1; j += 2)
    o.part('ball', 0x73bc29, 0.09 + j * 0.124, 2.62, 0.01, 0.196, 0.064, 0.093, 0, 0, j * 0.52);
  const m = o.mesh(true, timber),
    bell = chime();
  m.add(bell);
  m.userData.update = (t, { wind, breeze }) => {
    const phase = t * 3.4 + breeze * 3 + m.position.z;
    bell.rotation.z = wind * 0.26 + sin(phase) * (0.08 + wind * 0.45);
    bell.rotation.x = wind * 0.21 * cos(phase * 1.27);
  };
  return m;
}
function bridge(b, shade) {
  const o = new Sculpture(),
    { x, z, half, w } = b,
    n = 30;
  for (let i = 0; i < n; i++) {
    const u = z - half + (2 * half * (i + 0.5)) / n,
      y = bridgeDeck(b, u),
      rx = -Math.atan((bridgeDeck(b, u + 0.2) - bridgeDeck(b, u - 0.2)) / 0.4);
    o.part(
      'box',
      [0xb1845a, 0x9e6f49, 0xab744b, 0xb8865a][i % 4],
      x,
      y - 0.095,
      u,
      w * 2 + 0.19 * sin(i * 4),
      0.195,
      (2 * half) / n - 0.021,
      rx,
    );
    for (const s of [-1, 1]) o.part('disc', bark, x + s * (w - 0.32), y, u, 0.042, 0.013, 0.042, rx);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const u = z - half + (2 * half * i) / 6,
        y = bridgeDeck(b, u),
        cx = x + s * (w - 0.13);
      o.part('box', bark, cx, y - 0.34, u, 0.229, 2.86, 0.258);
      o.part('box', 0xa3724b, cx, y + 1.075, u, 0.32, 0.14, 0.32);
      o.part('box', 0xe4b77c, cx, y + 1.153, u, 0.297, 0.045, 0.298);
      for (let j = 0; j < 3; j++) o.part('box', 0xedc68f, cx, y + 0.72 + j * 0.054, u, 0.259, 0.048, 0.28);
      shade.push([cx, u, 0.46, 0.42]);
      if (i) {
        const a = u - half / 3;
        for (const h of [0.43, 0.94, -0.27])
          o.beam(
            'box',
            h < 0 ? bark : oak,
            [cx, y + h, u],
            [cx, bridgeDeck(b, a) + h, a],
            h < 0 ? 0.24 : 0.14,
            h < 0 ? 0.34 : 0.154,
          );
      }
    }
  return o.mesh(true, timber);
}
function fence(points, blocks, shade) {
  const o = new Sculpture();
  let last;
  for (const [x, z] of points) {
    const y = ground(x, z),
      j = sin(x * 31 + z * 17);
    o.part('box', oak, x, y + 0.51, z, 0.245, 1.27 + j * 0.13, 0.234, 0, 0.14 * j, j * 0.085);
    o.part(
      'box',
      0xc5945c,
      x - j * 0.047,
      y + 1.145 + 0.065 * j,
      z,
      0.251,
      0.046,
      0.242,
      0,
      0.14 * j,
      j * 0.085,
    );
    for (const h of [0.39, 0.83])
      for (const side of [-1, 1])
        o.part(
          'disc',
          0x544c40,
          x - j * (h - 0.51) * 0.085,
          y + h,
          z + 0.119 * side,
          0.036,
          0.029,
          0.036,
          PI / 2,
        );
    shade.push([x, z, 0.58, 0.41]);
    if (last) {
      for (const h of [0.39, 0.83])
        o.beam('box', 0x9e6743, [x, y + h, z], [last.x, last.y + h, last.z], 0.146, 0.178);
      const steps = Math.ceil(Math.hypot(x - last.x, z - last.z) / 0.55);
      for (let j = 0; j <= steps; j++)
        blocks.push([x + ((last.x - x) * j) / steps, z + ((last.z - z) * j) / steps, 0.097, y + 1]);
    }
    last = { x, y, z };
  }
  return o.mesh(true, timber);
}
function camp(scene, blocks, shade) {
  const o = new Sculpture(),
    [, x, z, yaw] = tentSite,
    y = ground(x, z);
  function flap(left, right, z, tint) {
    const index = o.pos.length / 3;
    const color = new Color(tint);
    const normal = Math.sign(right - left);
    o.pos.push(left, 0, z, right, 0, z, 0, 2.58, z);
    for (let i = 0; i < 3; i++) {
      o.col.push(color.r, color.g, color.b);
      o.norm.push(0, 0, normal);
    }
    o.idx.push(index, index + 1, index + 2);
  }
  flap(-2.06, 2.06, -2.08, oak);
  flap(2.06, -2.06, -2.08, oak);
  flap(-2.06, -1.01, 2.08, cream);
  flap(1.01, 2.06, 2.08, cream);
  flap(-1.01, -2.06, 2.08, cream);
  flap(2.06, 1.01, 2.08, cream);
  for (const i of [-1, 1]) {
    o.part('box', 0xc38945, i * 1.04, 1.22, 0, 3.54, 0.16, 4.57, 0, 0, -i * 0.903);
    o.part('box', cream, i * 1.04, 1.22, 2.22, 3.58, 0.19, 0.16, 0, 0, -i * 0.903);
    for (const u of [-1.97, 0, 1.97]) {
      o.beam('disc', 0xe1c399, [0, 2.66, u], [i * 2.14, 0.02, u], 0.03);
      if (u) {
        const stake = i * 2.92;
        const base = ground(x + stake * cos(yaw) + u * sin(yaw), z - stake * sin(yaw) + u * cos(yaw)) - y;
        o.beam('disc', 0xd3be97, [i * 1.06, 1.41, u], [stake, base + 0.13, u], 0.017);
        o.part('disc', bark, stake, base + 0.04, u, 0.062, 0.43, 0.062, 0, 0, -i * 0.34);
      }
    }
    o.beam('disc', bark, [i * 2, -0.15, 2.36], [-i * 0.37, 3.06, 2.36], 0.098);
    o.beam('disc', 0xe2c292, [i * 1.01, 0, 2.08], [0, 2.58, 2.08], 0.028);
    for (const u of [0.16, 0.49, 0.84]) o.part('orb', bark, i * 1.01 * (1 - u), 2.58 * u, 2.102, 0.04);
  }
  o.part('box', 0x78472a, 0, 0, 0, 4, 0.25, 4.6);
  const tent = o.mesh(true, timber);
  tent.position.set(x, y, z);
  tent.rotation.y = yaw;
  scene.add(tent);
  blocks.push([x, z, 3.23, y + 3.1, null, null, { hx: 2.19, hz: 2.37, yaw }]);
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const stake = localPoint(x, z, yaw, side * 2.92, end * 1.97);
    blocks.push([stake.x, stake.z, 0.18, ground(stake.x, stake.z) + 0.28]);
  }
  shade.push([x, z, 3.95, 0.5]);
  const fire = new Sculpture();
  for (let j = 0; j < 11; j++)
    fire.part(
      'ball',
      0x85817c,
      sin((j * TAU) / 11) * 0.92,
      0.06,
      cos((j * TAU) / 11) * 0.92,
      0.31,
      0.215,
      0.24,
    );
  for (let j = 0; j < 4; j++)
    fire.part('disc', bark, 0, 0.12 + 0.054 * j, 0, 0.13, 1.48, 0.13, PI / 2, j * 0.8);
  const pit = fire.mesh(true, timber);
  pit.position.set(-44, ground(-44, 34), 34);
  scene.add(pit);
  blocks.push([-44, 34, 1.01, pit.position.y + 0.59]);
  shade.push([-44, 34, 1.43, 0.5]);
  const source = pit.position.clone();
  source.y += 0.33;
  return source;
}
export function decor(scene, blocks, shade) {
  const anim = [],
    chimneys = [];
  for (const [index, [type, x, z, yaw, r, variant, y]] of buildings.entries()) {
    const m = type === 'mill' ? windmill() : type === 'light' ? lighthouse() : cottage(variant, houses[index]);
    m.name = houses[index].name;
    m.rotation.y = yaw;
    m.position.set(x, y, z);
    scene.add(m);
    // House corners, projecting flower boxes and the doorstep all rotate with the facade.
    if (type === 'house') {
      blocks.push([x, z, 3.92, y + 5, null, null, { hx: 2.97, hz: 2.55, yaw }]);
    } else blocks.push([x, z, type === 'mill' ? 2.98 : 2.88, y + (type === 'mill' ? 12 : 14.3)]);
    const step = localPoint(x, z, yaw, type === 'house' ? -0.956 : 0,
      type === 'house' ? 2.79 : type === 'mill' ? 3.35 : 3.21);
    blocks.push([step.x, step.z, 0.97, y + 0.27, null, null, { hx: 0.91, hz: 0.29, yaw }]);
    shade.push([x, z, r * 1.67, 0.58]);
    if (m.userData.update) anim.push(m.userData.update);
    if (m.userData.chimney) chimneys.push(m.localToWorld(m.userData.chimney));
  }
  for (const b of bridges) scene.add(bridge(b, shade));
  for (const [x, z, a, s] of [
    [3.03, 26.35, -0.37, 1.09],
    [-5.4, -4.5, 0.41, 0.94],
    [-38, 32, 0.9, 1],
    [19, 54, -0.38, 1],
    [34, 22, 0.52, 1],
    [-46, -19, 0.25, 0.93],
    [34, -38, -0.55, 0.97],
  ]) {
    const m = sign(),
      y = ground(x, z);
    m.position.set(x, y, z);
    m.rotation.y = a;
    m.scale.setScalar(s);
    anim.push(m.userData.update);
    scene.add(m);
    const board = localPoint(x, z, a, 0.055 * s, 0.08 * s);
    blocks.push([board.x, board.z, 1.19 * s, y + 2.7 * s, null, null, { hx: 1.17 * s, hz: 0.2 * s, yaw: a }]);
    shade.push([x, z, 0.82, 0.52]);
  }
  for (const pts of [
    [
      [-3.83, 26.8],
      [-3.68, 24.5],
      [-3.41, 22.2],
      [-3.27, 19.9],
      [-3.58, 17.6],
    ],
    [
      [4.38, 24.6],
      [4.99, 22.74],
      [5.26, 20.65],
    ],
    [
      [-16.5, 3.16],
      [-14.4, 3.12],
      [-12.3, 3.1],
      [-10.2, 3.17],
      [-8.1, 3.29],
      [-6, 3.35],
    ],
    [
      [3, 1.6],
      [5.2, 1.75],
      [7.4, 1.87],
      [9.6, 1.96],
      [11.8, 2],
      [14, 2],
    ],
    [
      [-21, -8],
      [-18.5, -8],
      [-16, -8],
      [-13.5, -8],
    ],
    [
      [20, 52],
      [22, 51],
      [24, 50],
      [26, 49],
      [28, 48],
    ],
    [
      [69, 33],
      [71, 33],
      [73, 33],
      [75, 32.5],
      [77, 32],
    ],
  ])
    scene.add(fence(pts, blocks, shade));
  anim.push(hearths(scene, chimneys, camp(scene, blocks, shade)));
  return (t, weather, player) => {
    dampness.value = weather.wet;
    for (const f of anim) f(t, weather, player);
  };
}
