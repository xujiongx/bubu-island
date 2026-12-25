import * as T from 'three';
import { Sculpture } from '../../render/art.js';
import { timber, finish } from '../../world/surfaces.js';
import { ground } from '../../world/land.js';
import { mine } from '../../world/locations.js';
import { seed } from '../../shared/math.js';

const { sin, cos, PI } = Math;
const iron = 0x394553,
  brass = 0xfabb48,
  oak = 0xb46b3c,
  bark = 0x704129,
  cream = 0xffde99;
const signs = [-1, 1];

function nameplate() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#246962');
  gradient.addColorStop(1, '#153e42');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#ffcb60';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(15, 15, 994, 226, 32);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(29, 28, 966, 200, 24);
  ctx.stroke();
  for (const x of [88, 936]) {
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x + 32, 127);
    ctx.lineTo(x, 190);
    ctx.lineTo(x - 32, 127);
    ctx.closePath();
    ctx.fillStyle = '#ffb21a';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x + 32, 127);
    ctx.lineTo(x - 32, 127);
    ctx.fillStyle = '#fff2a6';
    ctx.fill();
  }
  ctx.fillStyle = '#fff5cc';
  ctx.lineWidth = 5;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.font = '900 152px "PingFang SC","Microsoft Yahei",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...'蜜晶矿场'].forEach((letter, i) => {
    const x = 512 + (i - 1.5) * 177;
    ctx.strokeText(letter, x, 136);
    ctx.fillText(letter, x, 136);
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.4,
  });
  const sign = new T.Mesh(new T.PlaneGeometry(3.25, 0.813), material);
  sign.position.set(0, 3.79, 1.708);
  return sign;
}

// Hexagonal amber, each facet keeping a different shade in the dark.
function crystal(o, x, y, z, h, lean = 0) {
  const base = new T.Vector3(x, y, z);
  function at(a, r, t) {
    const q = cos(a) * r;
    return new T.Vector3(
      h * (q * cos(lean) + t * sin(lean)),
      h * (t * cos(lean) - q * sin(lean)),
      h * r * sin(a),
    ).add(base);
  }
  const face = (tint, ...pts) => {
    const i = o.pos.length / 3,
      c = new T.Color(tint);
    const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
    for (const p of pts) {
      o.pos.push(...p.toArray());
      const t = 0.55 + 0.64 * Math.min(1, (p.y - y) / h);
      o.col.push(c.r * t, c.g * t, c.b * t);
      o.norm.push(...n.toArray());
    }
    o.idx.push(i, i + 1, i + 2);
    if (pts.length === 4) o.idx.push(i, i + 2, i + 3);
  };
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3 + 0.27,
      b = a + PI / 3;
    const left = at(a, 0.207, 0.69),
      right = at(b, 0.207, 0.69);
    face([0xe86c0e, 0xffc93f, 0xff9707][i % 3], at(a, 0.169, -0.07), left, right, at(b, 0.169, -0.07));
    face([0xffce3d, 0xfff5a7, 0xffc122][i % 3], left, at(0, 0.025, 1), right);
  }
}

function railway(o) {
  // Narrowing braces and darker sleepers give the short tunnel a sense of depth.
  o.part('box', 0x190f20, 0, 1.51, -1.781, 3.277, 3.12, 0.476);
  o.part('box', 0x493830, 0, 0.012, -0.55, 3.2, 0.045, 3.45);
  const track = new Sculpture();
  o.finish = finish.wood;
  for (let j = 0; j < 14; j++) {
    const z = -2.04 + 0.52 * j,
      w = 0.69 + 0.075 * z;
    track.finish = finish.wood;
    track.part('box', z < 0 ? 0x55332a : j % 2 ? 0x935031 : 0x80482e, 0, 0.046, z, w * 2.15, 0.077, 0.228);
    track.finish = finish.metal;
    for (const side of signs) {
      const rail = side * (0.526 + 0.055 * z);
      track.part('box', 0x885239, rail, 0.093, z, 0.258, 0.032, 0.18);
      for (const t of signs) track.part('peb', iron, rail + t * 0.095, 0.118, z, 0.032, 0.018, 0.034);
    }
  }
  for (const side of signs) {
    track.beam('box', iron, [0.4 * side, 0.113, -2.29], [0.797 * side, 0.113, 4.92], 0.111, 0.115);
    track.beam('box', 0x99adb1, [0.4 * side, 0.171, -2.29], [0.797 * side, 0.171, 4.92], 0.122, 0.024);
    o.part('box', 0x58403d, 1.724 * side, 1.53, -0.64, 0.435, 3.18, 3.55);
    for (let i = 0; i < 3; i++) {
      const at = 0.14 - i * 0.98,
        x = side * (1.41 - i * 0.187),
        top = 2.88 - i * 0.4;
      const wood = [0x915336, 0x60382b, 0x432c2a][i];
      o.part('box', wood, x, top / 2, at, 0.243, top, 0.243);
      o.beam('box', wood, [x, top - 0.84, at], [x * 0.5, top, at], 0.19, 0.24);
      o.part('box', wood, x / 2, top, at, Math.abs(x) + 0.15, 0.23, 0.23);
    }
    // Main support posts are shod with iron and pinned with brass.
    const x = 1.78 * side;
    o.part('box', bark, x, 1.6, 1.136, 0.51, 3.4, 0.59);
    o.part('box', oak, x, 1.74, 1.362, 0.407, 3.25, 0.153);
    o.beam('box', oak, [x, 2.314, 1.19], [side * 0.852, 3.36, 1.19], 0.335, 0.46);
    o.finish = finish.metal;
    for (const y of [0.35, 0.68, 2.89]) {
      o.part('box', iron, x, y, 1.136, 0.543, 0.177, 0.656);
      for (const s of signs) o.part('ball', brass, x + s * 0.111, y, 1.47, 0.05, 0.05, 0.026);
    }
    o.finish = finish.stone;
    o.part('box', 0x666271, x, 0.19, 1.14, 0.704, 0.42, 0.743);
    o.finish = finish.wood;
    for (const dx of [-0.09, 0.073]) o.part('box', 0x9e512b, x + dx, 1.38, 1.442, 0.018, 0.94, 0.009);
  }
  o.part('box', bark, 0, 3.38, 1.093, 5.277, 0.524, 0.661);
  o.part('box', oak, 0, 3.414, 1.388, 5.09, 0.371, 0.099);
  for (const side of signs) {
    const x = side * 2.204;
    o.part('box', iron, x, 3.39, 1.09, 0.2, 0.578, 0.757);
    o.part('ball', brass, x, 3.392, 1.48, 0.064, 0.064, 0.035);
  }
  o.part('box', 0x68331c, 0, 3.79, 1.51, 3.8, 1.11, 0.22);
  o.part('box', 0xe9973c, 0, 3.79, 1.603, 3.6, 0.988, 0.203);
  for (const s of signs)
    for (const q of signs) o.part('ball', bark, s * 1.714, 3.79 + q * 0.289, 1.704, 0.049);
  return track.mesh(false, timber);
}

function lantern(o, lit, x, y, z, r = 1) {
  o.part('disc', iron, x, y + 0.413 * r, z, 0.028 * r, 0.432 * r, 0.028 * r);
  o.part('cap', iron, x, y + 0.23 * r, z, 0.237 * r, 0.189 * r, 0.237 * r);
  o.part('disc', iron, x, y - 0.244 * r, z, 0.192 * r, 0.095 * r, 0.192 * r);
  o.part('disc', brass, x, y + 0.122 * r, z, 0.197 * r, 0.06 * r, 0.197 * r);
  lit.part('disc', cream, x, y - 0.04 * r, z, 0.152 * r, 0.34 * r, 0.152 * r);
  for (const s of signs)
    for (const q of signs)
      o.part(
        'disc',
        iron,
        x + s * 0.118 * r,
        y - 0.044 * r,
        z + q * 0.118 * r,
        0.018 * r,
        0.365 * r,
        0.018 * r,
      );
}

function cart(o, gems) {
  const x = 2.113,
    z = 2.84;
  for (const side of signs) {
    o.finish = finish.metal;
    for (const dz of [-0.38, 0.38]) {
      o.part('disc', iron, x + side * 0.718, 0.264, z + dz, 0.246, 0.11, 0.246, 0, 0, PI / 2);
      o.part('disc', brass, x + side * 0.789, 0.264, z + dz, 0.102, 0.053, 0.102, 0, 0, PI / 2);
    }
    o.finish = finish.wood;
    o.part('box', 0xd5904e, x + side * 0.823, 0.823, z, 0.137, 0.725, 1.334, 0, 0, -0.234 * side);
    for (const dx of [-0.673, 0.673])
      o.part('box', iron, x + dx, 0.834, z + 0.703 * side, 0.133, 0.799, 0.072);
  }
  for (let i = 0; i < 4; i++)
    o.part('box', i % 2 ? 0xc17138 : 0xab522a, x, 0.546 + 0.181 * i, z, 1.442 + i * 0.116, 0.173, 1.359);
  o.finish = finish.metal;
  for (const y of [0.45, 1.18]) {
    o.part('box', iron, x, y, z, y < 1 ? 1.661 : 1.974, 0.124, 1.543);
    for (const s of signs)
      for (const q of signs) o.part('ball', brass, x + q * 0.67, y, z + s * 0.774, 0.044, 0.044, 0.034);
  }
  for (let i = 0; i < 12; i++)
    o.part(
      'peb',
      i % 2 ? 0xf6a22a : 0xb66428,
      x + 0.699 * sin(i * 4),
      1.265,
      z + 0.392 * cos(i * 9),
      0.261,
      0.242,
      0.247,
    );
  crystal(gems, x - 0.432, 1.33, z + 0.084, 0.625, -0.49);
  crystal(gems, x + 0.114, 1.28, z - 0.093, 0.849, 0.124);
  crystal(gems, x + 0.291, 1.26, z + 0.274, 0.587, 0.465);
  o.beam('disc', cream, [x - 0.196, 0.619, z + 0.723], [x + 0.103, 0.948, z + 0.723], 0.043);
  o.beam('beam', cream, [x + 0.092, 0.962, z + 0.723], [x + 0.254, 0.754, z + 0.723], 0.061);
  o.beam('beam', cream, [x + 0.092, 0.962, z + 0.723], [x - 0.117, 1.045, z + 0.723], 0.061);
}

function foreman(root, glow) {
  const man = new T.Group();
  man.name = '岩叔';
  man.position.set(mine.owner.x - mine.mouth.x, 0, mine.owner.z - mine.mouth.z);
  root.add(man);
  const cocoa = 0x6a4741,
    pink = 0xee806b,
    ink = 0x361e21,
    beige = 0xffdbb0,
    denim = 0x287877;
  const body = new Sculpture(),
    head = new Sculpture(),
    eyes = new Sculpture(),
    light = new Sculpture();
  body.part('orb', cocoa, 0, 0.594, 0, 0.428, 0.492, 0.372);
  body.part('orb', denim, 0, 0.453, 0.017, 0.454, 0.356, 0.393);
  body.part('box', 0x226667, 0, 0.578, 0.335, 0.474, 0.291, 0.114);
  body.part('box', denim, 0, 0.53, 0.401, 0.247, 0.124, 0.023);
  body.part('orb', 0xee5033, 0, 0.935, 0, 0.437, 0.134, 0.407);
  body.part('ball', 0xff632e, -0.189, 0.85, 0.343, 0.133, 0.158, 0.131);
  head.part('orb', cocoa, 0, 0, 0, 0.62, 0.508, 0.57);
  head.part('orb', beige, 0, -0.14, 0.381, 0.418, 0.278, 0.304);
  head.part('orb', pink, 0, -0.057, 0.679, 0.152, 0.113, 0.104);
  head.part('orb', 0xffc0ac, -0.047, -0.028, 0.771, 0.047, 0.021, 0.012);
  const mouth = new Sculpture();
  mouth.part('orb', ink, 0, 0, 0, 0.069, 0.033, 0.026);
  mouth.part('orb', pink, 0, -0.014, 0.016, 0.037, 0.012, 0.012);
  const arms = [];
  for (const s of signs) {
    body.part('orb', bark, s * 0.229, 0.142, 0.064, 0.189, 0.145, 0.231);
    body.beam('box', denim, [s * 0.261, 0.942, 0.251], [s * 0.154, 0.58, 0.34], 0.112, 0.072);
    body.part('disc', brass, s * 0.176, 0.699, 0.381, 0.044, 0.056, 0.044, PI / 2);
    const arm = new Sculpture();
    arm.part('orb', cocoa, s * 0.072, -0.128, 0, 0.13, 0.218, 0.153);
    arm.part('orb', beige, s * 0.091, -0.291, 0.04, 0.141, 0.149, 0.143);
    for (const j of [-1, 0, 1])
      arm.part('cap', 0xffeccc, s * 0.092 + j * 0.068, -0.419, 0.093, 0.039, 0.132, 0.039, PI - 0.42);
    const limb = arm.mesh();
    limb.position.set(s * 0.363, 0.811, 0.04);
    man.add(limb);
    arms.push(limb);
    head.part('orb', 0x4d2726, s * 0.113, -0.186, 0.663, 0.154, 0.064, 0.046, 0, s * 0.29, -s * 0.33);
    head.part('orb', 0xf28b74, s * 0.403, -0.093, 0.423, 0.084, 0.047, 0.023, 0, s * 0.63);
    eyes.part('orb', ink, s * 0.265, 0, 0.519, 0.059, 0.072, 0.052);
    eyes.part('orb', 0xffffff, s * 0.255, 0.026, 0.562, 0.018);
    head.part('orb', beige, s * 0.274, 0.119, 0.505, 0.077, 0.019, 0.016, 0, s * 0.35, s * 0.2);
  }
  head.part('orb', 0xffb727, 0, 0.302, 0, 0.651, 0.44, 0.606);
  head.part('orb', 0xffbc26, 0, 0.382, 0, 0.09, 0.394, 0.536);
  head.part('disc', 0xffc536, 0, 0.235, 0.048, 0.69, 0.091, 0.693);
  head.part('disc', bark, 0, 0.339, 0, 0.657, 0.105, 0.61);
  for (const [z, r, c] of [
    [0.624, 0.196, iron],
    [0.692, 0.16, brass],
    [0.722, 0.129, iron],
  ])
    head.part('disc', c, 0, 0.409, z, r, 0.115, r, PI / 2);
  light.part('orb', cream, 0, 0.409, 0.774, 0.106, 0.106, 0.036);
  const face = head.mesh(),
    pupils = eyes.mesh();
  pupils.position.y = 0.027;
  face.position.y = 1.329;
  const lips = mouth.mesh(false);
  lips.position.set(0, -0.269, 0.654);
  lips.name = '岩叔口型';
  face.add(pupils, light.mesh(false, glow), lips);
  man.add(body.mesh(), face);
  return (t, p) => {
    const dx = p.x - mine.owner.x,
      dz = p.z - mine.owner.z;
    const wave = Math.max(0, Math.min(1, (8 - Math.hypot(dx, dz)) * 0.36));
    man.rotation.y = 0.108 + wave * Math.min(0.367, Math.max(-0.679, Math.atan2(dx, Math.max(0.35, dz))));
    arms[0].rotation.z = -0.18 - wave * (1.69 + 0.29 * sin(7 * t));
    arms[1].rotation.z = 0.17 + 0.045 * sin(2 * t);
    face.position.y = 1.329 + 0.018 * sin(3 * t);
    face.rotation.z = 0.05 * sin(t * 1.76);
    face.rotation.x = 0.058 * sin(t * 3);
    pupils.scale.y = Math.min(1, Math.abs((t % 4.3) - 0.81) * 12 + 0.073);
  };
}

function outcrop(o, gems) {
  const rand = seed(38942);
  const rocks = [0x8c7b77, 0x655f6c, 0xb99e86, 0x8c7977, 0x85777c];
  const stone = (x, y, z, w, h, d) =>
    o.part(
      'ball',
      rocks[Math.floor(rand() * 5)],
      x,
      y,
      z,
      w,
      h,
      d,
      0.23 * rand(),
      rand() * PI,
      0.3 * rand() - 0.15,
    );
  const rearStart = o.pos.length;
  o.part('ball', 0x736977, 0, 1.381, -3.24, 2.881, 3.111, 1.52);
  stone(0, 3.872, -0.771, 2.805, 1.365, 2.1);
  o.part('box', 0x47383c, 0, 3.296, -0.433, 3.57, 0.487, 3.06);
  for (const s of signs) {
    stone(2.331 * s, 1.16, -1.87, 1.766, 2.752, 1.913);
    stone(2.913 * s, 1.62, 0.051, 1.271, 2.159, 1.484);
    stone(3.89 * s, 0.297, 0.242, 1.137, 1.482, 1.66);
    stone(2.843 * s, 0.492, 1.05, 0.964, 1.672, 0.903);
    stone(3.711 * s, 0.232, 1.866, 0.751, 0.665, 0.644);
    stone(2.473 * s, 3.107, -0.391, 1.162, 1.333, 1.466);
    stone(1.647 * s, 3.819, -0.566, 1.002, 1.007, 1.356);
    crystal(gems, 3.72 * s, 1.255, 0.966, 1.465, 0.286 * s);
    crystal(gems, 3.41 * s, 1.422, 1.31, 0.837, -0.177 * s);
    crystal(gems, 4.1 * s, 1.243, 1.273, 0.87, 0.663 * s);
    for (let j = 0; j < 11; j++) {
      const x = s * (3.366 + rand() * 1.232),
        z = 1.682 + rand() * 0.829;
      const r = 0.09 + 0.297 * rand();
      o.finish = finish.stone;
      stone(x, 0.055, z, r, r * 0.811, r * 0.863);
      o.finish = finish.plain;
      o.part(
        'leaf',
        j % 2 ? 0x92c433 : 0x6cac4c,
        x,
        0.202,
        z,
        0.074,
        0.323,
        0.125,
        0.525 * rand(),
        0.12,
        (rand() - 0.5) * 1.634,
      );
    }
  }
  // Keep the rocks outside the timbered passage, including the ceiling.
  for (let i = rearStart; i < o.pos.length; i += 3) {
    const x = o.pos[i],
      y = o.pos[i + 1],
      z = o.pos[i + 2];
    if (y < 3.33 && Math.abs(x) < 1.765 && z > -2.27) {
      if (y > 2.39) o.pos[i + 1] = 3.376;
      else if (Math.abs(x) > 0.76) o.pos[i] = Math.sign(x) * 1.863;
      else o.pos[i + 2] = -2.292;
    }
    o.pos[i] = Math.max(-5.043, Math.min(5.043, o.pos[i]));
  }
  o.finish = finish.stone;
  for (let j = 0; j < 17; j++) {
    const x = 4.31 * (rand() - 0.5),
      z = rand() * 1.05 - 0.881;
    const y = 4.995 - 0.131 * x * x;
    o.part('leaf', j % 3 ? 0x79af45 : 0xa5cb43, x, y, z, 0.552, 0.251, 0.57);
    if (j % 3 === 1) o.part('ball', 0xffd63d, x, y + 0.211, z + 0.262, 0.085);
  }
  // Pick propped up beside the headman's work area.
  o.beam('disc', oak, [-3.29, 0.07, 2.44], [-2.864, 1.778, 2.018], 0.075);
  o.part('box', iron, -2.86, 1.731, 2.028, 0.382, 0.243, 0.253, 0, 0, -0.263);
  for (const s of signs)
    o.beam(
      'cap',
      0x667788,
      [-2.86 + s * 0.084, 1.721, 2.03],
      [-2.86 + s * 0.702, 1.575 - s * 0.18, 2.03],
      0.117,
    );
}

export function createMineExterior(scene, blocks, shade) {
  const { x, z } = mine.mouth,
    y = ground(x, z),
    root = new T.Group();
  root.position.set(x, y, z);
  root.name = '蜜晶矿场';
  scene.add(root);
  const o = new Sculpture(),
    gems = new Sculpture(),
    lit = new Sculpture();
  const light = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xffbe40 });
  const amber = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xea5b08 });
  root.add(railway(o));
  cart(o, gems);
  o.finish = finish.stone;
  outcrop(o, gems);
  o.finish = finish.metal;
  for (const s of signs) {
    o.beam('disc', iron, [s * 1.243, 2.723, 1.376], [s * 1.243, 3.251, 1.376], 0.027);
    lantern(o, lit, s * 1.243, 2.246, 1.376);
  }
  lantern(o, lit, 0, 2.017, -0.824, 0.624);
  root.add(o.mesh(true, timber), gems.mesh(true, amber), lit.mesh(false, light));
  if (typeof document !== 'undefined') root.add(nameplate());
  const wave = foreman(root, light);
  // A few soft pools of light avoid adding point lights to every material on the island.
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const a = Math.max(0, 1 - Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32);
    pixels.set([255, 153, 39, Math.round(249 * a * a)], i * 4);
  }
  const texture = new T.DataTexture(pixels, 64, 64);
  texture.needsUpdate = true;
  texture.magFilter = T.LinearFilter;
  const halo = new T.SpriteMaterial({
    map: texture,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  for (const [u, h, v, r] of [
    [-1.243, 2.214, 1.552, 1.43],
    [1.243, 2.214, 1.552, 1.43],
    [0, 2, -0.672, 0.937],
  ]) {
    const glow = new T.Sprite(halo);
    glow.position.set(u, h, v);
    glow.scale.set(r, r, 1);
    root.add(glow);
  }
  const obstacle = (u, v, r, h) => blocks.push([x + u, z + v, r, y + h]);
  for (const s of signs) {
    obstacle(2.326 * s, -1.135, 2.069, 3.95);
    obstacle(3.608 * s, 0.558, 1.237, 2.47);
    obstacle(2.651 * s, 1.28, 0.931, 3.113);
    obstacle(1.76 * s, 1.121, 0.45, 3.66);
    obstacle(1.24 * s, 1.37, 0.23, 2.57);
    obstacle(3.63 * s, 1.886, 0.697, 1.678);
  }
  obstacle(0, -1.744, 2.53, 5.45);
  obstacle(-3.05, 2.16, 0.47, 1.93);
  blocks.push([x + 2.113, z + 2.84, 1.27, y + 1.92, null, null, { hx: 0.99, hz: 0.78, yaw: 0 }]);
  blocks.push([mine.owner.x, mine.owner.z, 0.72, y + 2.082]);
  shade.push(
    [x, z, 6.258, 0.766, 4.22],
    [mine.owner.x, mine.owner.z, 1.154, 0.832, 0.807],
    [x + 2.17, z + 2.84, 1.745, 0.688, 1.425],
  );
  return (t, night, p) => {
    const pulse = sin(t * 3.25) * 0.072 + sin(t * 7.042) * 0.02;
    light.emissiveIntensity = 0.72 + 0.87 * night + pulse;
    amber.emissiveIntensity = 0.221 + 0.56 * night + pulse * 0.436;
    const haze = (scene.fog?.density ?? 0) * Math.hypot(x - p.x, z - p.z);
    halo.opacity = (0.433 + 0.331 * night + pulse) * Math.exp(-haze * haze);
    wave(t, p);
  };
}
