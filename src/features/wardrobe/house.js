import * as T from 'three';
import { timber, finish, weatheredSurface } from '../../world/surfaces.js';
import { Sculpture } from '../../render/art.js';
import { boutique } from '../../world/locations.js';
import { cx, cz, plateau } from '../../world/isletGround.js';
import { createTailor } from './tailor.js';

const { PI, sin, cos } = Math;
const cream = 0xffefcd,
  mint = 0x65d5b8,
  teal = 0x24827d,
  peach = 0xffb285,
  coral = 0xf46e6d,
  blush = 0xffa3a4,
  gold = 0xffbf46,
  wood = 0xb96941,
  cocoa = 0x773f31;
const sides = [-1, 1];

// A stitched fabric label with two buttons.
function shopSign() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const c = canvas.getContext('2d');
  c.fillStyle = '#18585e';
  c.fillRect(0, 0, 1024, 224);
  c.beginPath();
  c.roundRect(12, 12, 1000, 200, 35);
  c.strokeStyle = '#ffda89';
  c.setLineDash([16, 10]);
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = c.strokeStyle = '#fff4cf';
  c.font = '900 143px "PingFang SC", "Microsoft YaHei", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.setLineDash([]);
  [...boutique.name].forEach((char, i) => {
    const x = 512 + (i - 2) * 152;
    c.strokeText(char, x, 119);
    c.fillText(char, x, 119);
  });
  for (const x of [80, 944]) {
    c.beginPath();
    c.arc(x, 112, 37, 0, 2 * PI);
    c.fillStyle = '#ff9586';
    c.fill();
    c.stroke();
    for (const dx of sides)
      for (const dy of sides) {
        c.beginPath();
        c.arc(x + dx * 11, 112 + dy * 11, 5.5, 0, 2 * PI);
        c.fillStyle = '#844030';
        c.fill();
      }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.48,
  });
  const sign = new T.Mesh(new T.PlaneGeometry(4.12, 0.9), material);
  sign.position.set(0, 3.67, 3.156);
  return sign;
}

function roof(root, b, lights) {
  // A curved tiled roof with an upright fan shell over the door.
  const vault = new T.CylinderGeometry(1, 1, 5.24, 22, 1, false, -PI / 2, PI)
    .rotateX(-PI / 2)
    .scale(3.5, 2.47, 1);
  const mat = new T.MeshLambertMaterial({ color: 0xf38783 });
  mat.onBeforeCompile = weatheredSurface;
  const arch = new T.Mesh(vault, mat);
  arch.position.y = 3.34;
  arch.castShadow = arch.receiveShadow = true;
  root.add(arch);
  b.part('box', wood, 0, 3.31, 0, 7.13, 0.24, 5.34);
  b.part('box', cream, 0, 3.42, 0, 7.22, 0.14, 5.47);
  b.finish = finish.tile;
  for (let j = -10; j <= 10; j++) {
    const a = (j * PI) / 22,
      x = 3.46 * sin(a),
      y = 3.38 + 2.46 * cos(a);
    b.part('disc', j % 2 ? 0xe35b68 : coral, x, y, 0, 0.22, 5.49, 0.2, PI / 2);
    for (const side of sides) b.part('orb', cream, x, y, side * 2.7, 0.257, 0.222, 0.185);
  }
  for (let j = -5; j <= 5; j++) {
    const a = j * 0.212,
      r = 1.2 - 0.007 * j * j;
    const rib = (color, width, z) =>
      b.part('orb', color, r * sin(a), 3.62 + r * cos(a), z, width, r, 0.145, 0, 0, -a);
    rib(cream, 0.36, 2.845);
    rib(j % 2 ? 0xff9990 : 0xffb4a0, 0.295, 2.92);
  }
  b.finish = finish.metal;
  // Pearl and brass hanger.
  lights.part('orb', cream, 0, 5.61, 3.08, 0.125);
  const hook = [
    [-0.18, 5.36],
    [-0.13, 5.49],
    [0, 5.53],
    [0.155, 5.47],
    [0.17, 5.32],
    [0, 5.14],
    [0, 5.04],
    [-0.79, 4.66],
    [-0.85, 4.54],
    [-0.75, 4.45],
    [0.75, 4.45],
    [0.85, 4.54],
    [0.79, 4.66],
    [0, 5.04],
  ];
  for (let i = 1; i < hook.length; i++) {
    const a = [...hook[i - 1], 3.11],
      c = [...hook[i], 3.11];
    b.beam('disc', 0x874436, a, c, 0.058);
    b.part('orb', 0x874436, ...a, 0.058);
    a[2] = c[2] = 3.16;
    b.beam('disc', gold, a, c, 0.04);
    b.part('orb', gold, ...a, 0.04);
  }
  b.finish = finish.auto;
  b.part('box', wood, 0, 3.67, 2.941, 4.45, 1.14, 0.325);
  b.part('box', gold, 0, 3.67, 3.113, 4.27, 1.024, 0.077);
  if (typeof document !== 'undefined') root.add(shopSign());
  for (const side of sides) {
    // String lights on the fascia.
    let prev = [0.87 * side, 5.056, 2.792];
    for (let i = 1; i <= 8; i++) {
      const p = i / 8;
      const next = [side * (0.87 + 2.43 * p), 5.056 - 0.89 * p - 0.453 * sin(PI * p), 2.79];
      b.beam('disc', wood, prev, next, 0.021);
      if (i > 2 && i < 8) {
        b.part('disc', wood, next[0], next[1] - 0.04, next[2], 0.051, 0.119, 0.051);
        lights.part('orb', gold, next[0], next[1] - 0.164, next[2], 0.1, 0.117, 0.1);
      }
      prev = next;
    }
  }
  for (let j = -6; j <= 6; j++) {
    const tint = j % 2 ? 0xfffbde : 0x4fceb1,
      x = j * 0.52;
    b.part('box', tint, x, 3.02, 2.695, 0.52, 0.11, 1.14, 0.426);
    b.part('orb', tint, x, 2.817, 3.187, 0.271, 0.201, 0.075);
    if (j % 2) lights.part('orb', gold, x, 2.566, 3.183, 0.077);
  }
}

function shopFront(b, lamps) {
  b.finish = finish.plaster;
  b.part('box', cream, 0, 1.52, 0, 6.25, 3.52, 4.36);
  b.part('box', teal, 0, 0.31, 0, 6.39, 0.54, 4.44);
  b.part('box', mint, 0, 0.6, 0, 6.47, 0.12, 4.55);
  b.finish = finish.wood;
  b.part('box', wood, 0, 0.07, 0, 6.44, 0.16, 4.52);
  for (const side of sides) {
    b.finish = finish.wood;
    for (const z of [-2.135, 2.135]) b.part('box', peach, side * 3.104, 1.68, z, 0.214, 3.38, 0.224);
    const offset = side * 3.17;
    for (const [r, u, color] of [
      [0.82, 0, wood],
      [0.738, 0.04, mint],
      [0.635, 0.06, cream],
    ]) {
      (color === cream ? lamps : b).part('disc', color, offset + side * u, 1.85, 0, r, 0.12, r, 0, 0, PI / 2);
    }
    b.part('box', wood, offset + side * 0.12, 1.85, 0, 0.085, 1.362, 0.089);
    b.part('box', wood, offset + side * 0.12, 1.85, 0, 0.085, 0.089, 1.362);
    b.part('box', peach, side * 1.58, 1.83, -2.19, 0.16, 2.8, 0.1);
    // Miniature strawberry dress and dungarees in the display windows.
    const x = 2.013 * side;
    b.part('box', wood, x, 1.69, 2.205, 1.83, 1.94, 0.142);
    b.part('box', blush, x, 1.69, 2.281, 1.7, 1.825, 0.092);
    lamps.part('box', 0xffda9c, x, 1.69, 2.336, 1.548, 1.693, 0.068);
    b.part('box', wood, x, 0.81, 2.37, 1.97, 0.15, 0.54);
    b.part('box', cream, x, 0.875, 2.39, 1.98, 0.075, 0.57);
    for (const edge of sides) {
      const u = x + edge * 0.68;
      b.part('box', wood, u, 0.672, 2.397, 0.073, 0.236, 0.27);
      b.part('peb', gold, u, 0.673, 2.536, 0.042, 0.042, 0.023);
      b.finish = finish.fabric;
      for (let i = 0; i < 3; i++)
        b.part(
          'beam',
          i === 1 ? peach : blush,
          u - edge * i * 0.047,
          1.626,
          2.398,
          0.058,
          0.946,
          0.052,
          0,
          0,
          edge * i * 0.046,
        );
      b.part('box', gold, u - edge * 0.047, 1.519, 2.439, 0.174, 0.05, 0.044);
    }
    b.finish = finish.metal;
    b.part('box', cocoa, x, 2.36, 2.406, 1.53, 0.044, 0.063);
    for (const dir of sides) {
      b.beam('disc', cocoa, [x, 2.236, 2.44], [x + dir * 0.421, 2.029, 2.44], 0.028);
      b.beam('disc', cream, [x + dir * 0.19, 2.105, 2.437], [x + dir * 0.48, 1.873, 2.437], 0.152);
    }
    b.part('box', cocoa, x, 2.284, 2.44, 0.053, 0.191, 0.06);
    b.finish = finish.fabric;
    b.part('box', cream, x, 1.799, 2.452, 0.638, 0.598, 0.098);
    const color = side < 0 ? coral : 0x51a1d8;
    for (const dir of sides) {
      b.part('box', color, x + dir * 0.198, 1.916, 2.514, 0.086, 0.403, 0.04, 0, 0, -dir * 0.178);
      b.part('orb', gold, x + dir * 0.153, 1.77, 2.557, 0.041);
      if (side > 0) b.part('box', color, x + dir * 0.181, 1.343, 2.493, 0.345, 0.34, 0.094);
    }
    b.part('box', color, x, 1.656, 2.507, 0.66, 0.333, 0.064);
    if (side < 0) b.part('beam', color, x, 1.361, 2.5, 0.493, 0.459, 0.093);
    for (let i = -4; i <= 4; i++) {
      b.part('box', cream, x + i * 0.069, 1.749, 2.544, 0.029, 0.011, 0.009);
      b.part('box', cream, x + i * 0.069, 1.523, 2.544, 0.029, 0.011, 0.009);
    }
    b.part('ball', cream, x, 1.61, 2.549, 0.121, 0.099, 0.043);
    b.part('orb', gold, x, 1.61, 2.586, 0.053);
  }
  b.finish = finish.wood;
  for (const [color, r, z] of [
    [wood, 1, 2.23],
    [peach, 0.899, 2.307],
    [teal, 0.808, 2.339],
  ]) {
    b.part('box', color, 0, 0.814, z, 2 * r, 1.625, 0.133);
    b.part('disc', color, 0, 1.62, z, r, 0.133, r, PI / 2);
  }
  b.finish = finish.metal;
  for (const y of [0.438, 1.12]) {
    b.part('box', cocoa, -0.66, y, 2.427, 0.346, 0.06, 0.044);
    for (const x of [-0.738, -0.563]) b.part('peb', gold, x, y, 2.448, 0.028);
  }
  b.part('disc', gold, 0, 1.667, 2.41, 0.461, 0.124, 0.461, PI / 2);
  lamps.part('disc', cream, 0, 1.667, 2.484, 0.388, 0.06, 0.388, PI / 2);
  b.part('box', wood, 0, 1.667, 2.525, 0.777, 0.062, 0.048);
  b.part('box', wood, 0, 1.667, 2.525, 0.064, 0.777, 0.048);
  b.part('orb', gold, 0.552, 0.948, 2.436, 0.121);
  b.part('box', cocoa, 0, 0.047, 2.492, 2.22, 0.095, 0.486);
  b.finish = finish.fabric;
  b.part('box', coral, 0, 0.01, 3.483, 1.95, 0.028, 1.5);
  for (const side of sides) {
    b.part('box', cream, 0.811 * side, 0.028, 3.48, 0.055, 0.012, 1.49);
    for (let i = 0; i < 10; i++)
      b.part('box', cream, i * 0.192 - 0.86, 0.012, 3.48 + 0.799 * side, 0.092, 0.035, 0.1);
  }
}

function garden(b) {
  for (const side of sides) {
    const x = side * 3.17;
    b.part('beam', wood, x, 0.285, 2.68, 0.42, 0.58, 0.42, PI);
    b.part('disc', peach, x, 0.512, 2.68, 0.448, 0.163, 0.448);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.41;
      b.part(
        'leaf',
        i % 2 ? 0x6aba55 : 0x37955f,
        x + sin(a) * 0.302,
        0.7,
        2.68 + cos(a) * 0.302,
        0.153,
        0.153,
        0.356,
        -0.73,
        a,
      );
      if (i % 2 === 0)
        b.part('ball', i % 4 ? gold : blush, x + sin(a) * 0.289, 0.895, 2.68 + cos(a) * 0.289, 0.163);
    }
  }
  // Stacks of coloured thread, using the same silhouette as the sewing buttons.
  for (const [x, y, color] of [
    [2.43, 0, teal],
    [2.43, 0.424, coral],
    [1.76, 0, gold],
  ]) {
    b.part('disc', color, x, y + 0.21, 3.03, 0.273, 0.376, 0.273);
    for (const h of [0.034, 0.396]) b.part('disc', peach, x, y + h, 3.03, 0.327, 0.063, 0.327);
    for (const h of [0.103, 0.179, 0.255, 0.33]) b.part('disc', color, x, y + h, 3.03, 0.292, 0.048, 0.292);
    b.part('disc', cocoa, x, y + 0.427, 3.03, 0.077, 0.01, 0.077);
  }
}

export function createBoutique(island, block, shadows) {
  const { building, owner } = boutique;
  const x = building.x - cx,
    z = building.z - cz;
  const root = new T.Group(),
    b = new Sculpture(),
    lamps = new Sculpture();
  root.name = boutique.name;
  root.position.set(x, plateau, z);
  b.finish = finish.auto;
  roof(root, b, lamps);
  shopFront(b, lamps);
  b.finish = finish.auto;
  garden(b);
  const glow = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xffae48 });
  root.add(b.mesh(true, timber), lamps.mesh(false, glow));
  island.add(root);
  // Separate low props from the building so the follow camera passes over them.
  block(x, z + 0.124, 4.11, plateau + 5.9, null, null, { hx: 3.32, hz: 2.425, yaw: 0 });
  for (const side of sides)
    block(x + side * 2.013, z + 2.39, 1.04, plateau + 0.916, null, null, { hx: 0.99, hz: 0.285, yaw: 0 });
  for (const side of sides) block(x + side * 3.17, z + 2.68, 0.47, plateau + 0.88);
  block(x + 2.21, z + 3.03, 0.76, plateau + 0.82);
  block(owner.x - cx, owner.z - cz, 0.57, plateau + 1.89);
  shadows.push(
    [x, z, 4.85, 0.53],
    [owner.x - cx, owner.z - cz, 0.77, 0.45],
    [x + 2.14, z + 3.03, 0.915, 0.39],
  );
  const greet = createTailor(root);
  return (t, night, player) => {
    glow.emissiveIntensity = 0.035 + 0.796 * night;
    greet(t, player);
  };
}
