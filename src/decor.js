import * as T from 'three';
import { windmill, cottage, lighthouse } from './hamlet.js';
import { rabbit, butterfly, duck, gull } from './wildlife.js';
import { Sculpture } from './art.js';
import {
  ground,
  buildings,
  bridges,
  bridgeDeck,
  seed,
  sin,
  cos,
  PI,
  TAU,
  honeySpots,
  floor,
} from './land.js';

const oak = 0xae6233,
  bark = 0x774325,
  wood = 0xe89740,
  cream = 0xffedc5;
function sign() {
  const o = new Sculpture();
  o.part('beam', bark, 0, 1.16, 0, 0.145, 2.66, 0.145, 0, 0, -0.04);
  o.part('disc', wood, 0.05, 2.48, 0, 0.143, 0.082, 0.143);
  for (const [side, y, c] of [
    [-1, 2.06, 0xd4792c],
    [1, 1.49, 0xaf5b26],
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
  return o.mesh();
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
      [0xd59650, 0xc48241, 0xc9823e, 0xd69855][i % 4],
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
      o.part('box', 0xc68342, cx, y + 1.075, u, 0.32, 0.14, 0.32);
      o.part('box', 0xffcb81, cx, y + 1.153, u, 0.297, 0.045, 0.298);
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
  return o.mesh();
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
      0xe9a65d,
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
    shade.push([x, z, 0.58, 0.41]);
    if (last) {
      for (const h of [0.39, 0.83])
        o.beam('box', 0xbe793e, [x, y + h, z], [last.x, last.y + h, last.z], 0.146, 0.178);
      const steps = Math.ceil(Math.hypot(x - last.x, z - last.z) / 0.55);
      for (let j = 0; j <= steps; j++)
        blocks.push([x + ((last.x - x) * j) / steps, z + ((last.z - z) * j) / steps, 0.097, y + 1]);
    }
    last = { x, y, z };
  }
  return o.mesh();
}
function camp(scene, blocks, shade) {
  const o = new Sculpture(),
    x = -47,
    z = 30,
    y = ground(x, z);
  for (let i of [-1, 1]) {
    o.part('box', 0xed9a32, i * 1.04, 1.22, 0, 3.54, 0.16, 4.57, 0, 0, -i * 0.903);
    o.part('box', cream, i * 1.04, 1.22, 2.22, 3.58, 0.19, 0.16, 0, 0, -i * 0.903);
    o.beam('disc', bark, [i * 2, -0.15, 2.36], [-i * 0.37, 3.06, 2.36], 0.098);
    for (let j = 0; j < 22; j++) {
      const w = 1.91 * (1 - j / 22),
        b = w * 0.46;
      o.part('box', cream, (w - b * 0.6) * i, 0.115 * j, 2.064, b * 1.22, 0.15, 0.1);
      if (i === 1) o.part('box', oak, 0, 0.115 * j, -2.08, w * 2, 0.15, 0.1);
    }
  }
  o.part('box', 0x844623, 0, 0, 0, 4, 0.25, 4.6);
  const tent = o.mesh();
  tent.position.set(x, y, z);
  tent.rotation.y = 0.84;
  scene.add(tent);
  blocks.push([x, z, 1.96, y + 3]);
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
  for (let j = 0; j < 5; j++)
    fire.part(
      'cap',
      j % 2 ? 0xffd545 : 0xff6734,
      0.25 * sin(j * 1.8),
      0.65,
      0.25 * cos(j * 1.8),
      0.31,
      0.6 + j * 0.17,
      0.34,
    );
  const flame = fire.mesh();
  flame.position.set(-44, ground(-44, 34), 34);
  scene.add(flame);
}
export function decor(scene, blocks, shade) {
  const anim = [];
  for (const [type, x, z, yaw, r, variant, y] of buildings) {
    const m = type === 'mill' ? windmill() : type === 'light' ? lighthouse() : cottage(variant);
    m.rotation.y = yaw;
    m.position.set(x, y, z);
    scene.add(m);
    blocks.push([x, z, type === 'house' ? 2.86 : r - 0.2, y + (type === 'house' ? 5 : 12)]);
    shade.push([x, z, r * 1.67, 0.58]);
    if (m.userData.update) anim.push(m.userData.update);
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
    scene.add(m);
    blocks.push([x, z, 0.17, y + 2.6]);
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
  camp(scene, blocks, shade);
  return (t) => {
    for (const f of anim) f(t);
  };
}
export function wildlife(scene) {
  const list = [],
    rand = seed(93804);
  function add(animal, x, z, f, range = 43) {
    scene.add(animal);
    list.push({ animal, x, z, f, range });
  }
  for (let j = 0; j < 4; j++)
    add(
      duck(j > 0),
      13,
      17,
      (m, t) => {
        const a = t * 0.24 - j * 0.345;
        m.position.set(13 + 4.5 * cos(a), 0.006, 16.9 + 2.52 * sin(a));
        m.rotation.y = Math.atan2(-4.5 * sin(a), 2.52 * cos(a));
      },
      70,
    );
  for (const [x, z] of [
    [-2.46, 26.9],
    [3.72, 29.37],
    [-13, 4],
    [31, 51],
    [-43, -28],
    [36, -39],
    [-39, 31],
    [54, 32],
    [21, -47],
    [-16, -39],
    [1, -9],
  ]) {
    const offset = rand() * 6;
    add(rabbit(Math.floor(rand() * 3)), x, z, (m, t) => {
      const phase = t * 0.71 + offset,
        a = phase % TAU,
        b = a < 1 ? Math.sin(a * PI) : 0,
        x1 = x + b * 0.54,
        z1 = z - b * 0.27;
      m.position.set(x1, ground(x1, z1) + b * 0.32, z1);
      m.rotation.y = -x * 0.21 + sin(phase) * 0.54;
    });
  }
  for (let i = 0; i < 67; i++) {
    const [x, z] = [
      [-2.5, 29.6],
      [2.65, 27.5],
      [4, 30],
      [-4, 24],
      [-3, 22],
      [2, 18],
    ][i] || [rand() * 130 - 65, rand() * 126 - 63];
    if (ground(x, z) < 0.72) continue;
    add(
      butterfly(i % 3),
      x,
      z,
      (m, t) => {
        const a = t * 0.91 + i * 81,
          dx = 1.11 * cos(a),
          dz = 0.81 * sin(a);
        m.position.set(x + dx, ground(x + dx, z + dz) + 0.84 + sin(3.34 * a) * 0.3, z + dz);
        m.rotation.y = -a;
      },
      16,
    );
  }
  for (let j = 0; j < 10; j++)
    add(
      gull(),
      0,
      0,
      (m, t) => {
        const a = t * 0.093 + j * 0.195 + (j > 4 ? 2.82 : 0),
          r = 31 + (j % 3) * 4;
        m.position.set(3 + r * sin(a), 14 + sin(j * 587) * 2 + sin(a * 3), 8 - r * cos(a));
        m.rotation.y = PI / 2 - a;
        m.rotation.z = 0.16;
      },
      160,
    );
  return (t, player) => {
    for (const { animal: m, x, z, f, range } of list) {
      m.visible = (player.x - x) ** 2 + (player.z - z) ** 2 < range * range;
      if (m.visible) {
        m.userData.update?.(t);
        f(m, t);
      }
    }
  };
}

export function honey(scene, shade) {
  const jar = new Sculpture();
  jar.part('orb', 0xffaa12, 0, -0.03, 0, 0.339, 0.327, 0.339);
  jar.part('disc', 0xd97a11, 0, -0.283, 0, 0.224, 0.065, 0.224);
  jar.part('disc', 0xffdf79, 0, 0.19, 0, 0.291, 0.083, 0.291);
  jar.part('disc', 0xec5032, 0, 0.252, 0, 0.303, 0.066, 0.303);
  jar.part('disc', 0xb76126, 0, 0.334, 0, 0.21, 0.104, 0.21);
  jar.part('disc', 0xffd986, 0, 0.372, 0, 0.216, 0.039, 0.216);
  jar.part('orb', 0xfff7cd, 0, -0.032, 0.308, 0.192, 0.163, 0.041);
  jar.part('orb', 0xfa8915, 0, -0.04, 0.349, 0.072, 0.074, 0.016);
  jar.part('cap', 0xfa8915, 0, 0.019, 0.347, 0.064, 0.105, 0.016);
  const geo = jar.geo(),
    mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x592004 });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fffad7');
  glow.addColorStop(0.3, '#ffde47ae');
  glow.addColorStop(1, '#ffcb2700');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const aura = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const stars = new Sculpture();
  for (const [x, y] of [
    [0.43, 0.31],
    [-0.45, -0.08],
    [-0.27, 0.5],
  ]) {
    stars.part('peb', 0xffffff, x, y, 0, 0.048, 0.137, 0.045);
    stars.part('peb', 0xffffff, x, y, 0, 0.114, 0.047, 0.045);
  }
  const shine = stars.mesh(false, new T.MeshBasicMaterial({ color: 0xfff899 }));
  return honeySpots.map(([x, z], i) => {
    const m = new T.Mesh(geo, mat),
      sprite = new T.Sprite(aura),
      star = shine.clone();
    sprite.scale.setScalar(1.56);
    m.add(sprite, star);
    const y = Math.max(0, floor(x, z));
    m.position.set(x, y + 0.9, z);
    scene.add(m);
    if (y > 0) shade.push([x, z, 0.55, 0.26]);
    return {
      m,
      x,
      z,
      update(t, camera) {
        m.position.y = y + 0.93 + 0.12 * sin(t * 2.6 + i);
        m.rotation.y = Math.atan2(camera.x - x, camera.z - z) + 0.31 * sin(t * 1.84 + i);
        star.scale.setScalar(0.86 + 0.19 * sin(t * 5 + i));
      },
    };
  });
}
