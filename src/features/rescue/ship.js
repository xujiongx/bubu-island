import * as T from 'three';
import { finish, timber } from '../../world/surfaces.js';
import { Sculpture } from '../../render/art.js';

const oak = 0x9c5129,
  dark = 0x603525,
  maple = 0xd78e48,
  sand = 0xffe7ae;
const teal = 0x128c87,
  red = 0xf24c31,
  gold = 0xffbb2f,
  white = 0xfff6dc;
const { sin, cos, PI } = Math;

function polygon(model, tint, ...points) {
  const start = model.pos.length / 3,
    color = new T.Color(tint);
  const a = new T.Vector3(...points[0]);
  const normal = new T.Vector3(...points[1])
    .sub(a)
    .cross(new T.Vector3(...points[2]).sub(a))
    .normalize();
  for (const p of points) {
    model.pos.push(...p);
    model.col.push(color.r, color.g, color.b);
    model.norm.push(normal.x, normal.y, normal.z);
  }
  for (let i = 2; i < points.length; i++) model.idx.push(start, start + i - 1, start + i);
}

// Five-sided folded rays, used both on the end of the pier and on the transom.
function star(model, x, y, z, r, flat = false) {
  const at = (i, scale, h) => {
    const a = (i * PI) / 5,
      dx = r * scale * sin(a),
      dy = r * scale * cos(a);
    return flat ? [x + dy, y + h, z - dx] : [x + dx, y + dy, z - h];
  };
  for (let i = 0; i < 10; i++)
    polygon(
      model,
      i % 2 ? 0xffb105 : 0xffdf41,
      at(0, 0, flat ? 0.024 : 0.073),
      at(i, i % 2 ? 0.51 : 1, 0),
      at(i + 1, i % 2 ? 1 : 0.51, 0),
    );
}
function hull(o) {
  const stations = [
    [-2.55, 0.63],
    [-2.33, 0.86],
    [-1.87, 1.03],
    [-1.22, 1.11],
    [-0.45, 1.145],
    [0.38, 1.12],
    [1.11, 0.98],
    [1.73, 0.74],
    [2.19, 0.43],
    [2.58, 0.035],
  ];
  const contour = [...stations.map(([z, x]) => [x, z]).reverse(), ...stations.map(([z, x]) => [-x, z])];
  const loop = (scale, height, flare) =>
    contour.map(([x, z]) => [
      x * scale,
      height + flare * (z > 0 ? (z / 2.58) ** 3 : 0.34 * (z / 2.55) ** 6),
      z * scale,
    ]);
  let prev = loop(0.7, -0.36, 0);
  for (const [k, y, flare, color] of [
    [0.87, 0.05, 0.12, 0x135555],
    [0.94, 0.24, 0.18, teal],
    [0.96, 0.31, 0.21, sand],
    [0.99, 0.47, 0.25, oak],
    [1, 0.495, 0.25, dark],
    [1.01, 0.67, 0.27, 0xc67435],
    [1.02, 0.76, 0.29, dark],
    [1.02, 0.83, 0.29, maple],
    [0.948, 0.83, 0.29, sand],
    [0.945, 0.62, 0, oak],
  ]) {
    const next = loop(k, y, flare);
    for (let i = 0; i < contour.length; i++) {
      const j = (i + 1) % contour.length;
      polygon(o, color, prev[i], prev[j], next[j], next[i]);
    }
    prev = next;
  }
  // Cut the floorboards to the curved gunwale and seal the gaps with a dark floor.
  for (let i = 1; i < stations.length; i++) {
    const [z1, x1] = stations[i - 1],
      [z2, x2] = stations[i];
    const count = Math.ceil((z2 - z1) / 0.35);
    const corner = (t, sign, h) => [0.945 * (x1 + (x2 - x1) * t) * sign, h, 0.945 * (z1 + (z2 - z1) * t)];
    polygon(o, dark, corner(0, -1, 0.601), corner(1, -1, 0.601), corner(1, 1, 0.601), corner(0, 1, 0.601));
    for (let j = 0; j < count; j++) {
      const a = (j + 0.019) / count,
        b = (j + 0.981) / count;
      polygon(
        o,
        [0xeaa55c, 0xe19a51, 0xf7bc73][(j + i) % 3],
        corner(a, -1, 0.62),
        corner(b, -1, 0.62),
        corner(b, 1, 0.62),
        corner(a, 1, 0.62),
      );
    }
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = sign * (1.17 - 0.036 * Math.pow(j - 2, 2)),
        z = (j - 2) * 0.63;
      o.part('ball', gold, x, 0.596, z, 0.046);
    }
    // Throw ring held by two little hemp loops above the hull stripe.
    for (let j = 0; j < 24; j++) {
      const p = (k) => [1.174 * sign, 0.689 + 0.271 * sin((PI * k) / 12), 0.399 + 0.271 * cos((PI * k) / 12)];
      o.beam('disc', (j + 1) % 6 < 3 ? white : red, p(j - 0.022), p(j + 1.022), 0.076);
    }
    for (const dz of [-0.139, 0.139])
      o.beam('disc', sand, [1.025 * sign, 0.848, 0.4 + dz], [1.203 * sign, 0.955, 0.4 + dz], 0.024);
    o.beam('disc', sand, [0, 4.045, 0.86], [0.99 * sign, 0.835, -0.05], 0.016);
    o.beam('disc', dark, [0.91 * sign, 0.89, 1.14], [0.63 * sign, 1.01, 1.75], 0.036);
  }
  star(o, 0, 0.572, -2.589, 0.231);
}

// Curved square sail. The bee applique and stripes are painted once in cloth coordinates.
function sailPrint() {
  const w = 256,
    h = 224,
    pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - w / 2) / w,
        v = (y + 0.5 - h / 2) / h;
      const ellipse = (dx, dy, a, b) => ((u - dx) / a) ** 2 + ((v - dy) / b) ** 2 < 1;
      const side = u < 0 ? -1 : 1;
      let c = Math.abs(v) > 0.361 || Math.abs(u) > 0.46 ? 0xffab11 : 0xfff7d6;
      if (Math.abs(v) > 0.454 || Math.abs(Math.abs(v) - 0.327) < 0.012) c = 0xffda57;
      if (Math.abs(u) > 0.478 || Math.abs(v) > 0.482) c = 0xd78012;
      if (Math.abs(u) > 0.405 && Math.abs(u) < 0.411 && Math.floor(y / 7) % 2 === 0) c = 0xecac62;
      const line = 0x713720;
      if (ellipse(side * 0.109, 0.108, 0.102, 0.122)) c = line;
      if (ellipse(side * 0.109, 0.108, 0.085, 0.103)) c = 0xb0e7ed;
      if (ellipse(side * 0.121, 0.123, 0.026, 0.045)) c = 0xffffff;
      if (ellipse(0, -0.059, 0.18, 0.19)) c = line;
      if (ellipse(0, -0.059, 0.161, 0.17)) c = (v < -0.098 && v > -0.138) || v < -0.185 ? line : 0xffb612;
      if (ellipse(side * 0.067, 0.015, 0.016, 0.025)) c = line;
      if (ellipse(side * 0.106, -0.026, 0.024, 0.016)) c = 0xf45f3b;
      if (Math.abs(u) < 0.032 && Math.abs(v + 0.039 - u * u * 21) < 0.007) c = line;
      const p = 4 * (x + y * w);
      pixels[p] = c >> 16;
      pixels[p + 1] = c >> 8;
      pixels[p + 2] = c;
      pixels[p + 3] = 255;
    }
  const texture = new T.DataTexture(pixels, w, h);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}
let clothMaterial;
function sail() {
  const geo = new T.PlaneGeometry(1, 1, 12, 9),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      v = p.getY(i) + 0.5;
    p.setXYZ(
      i,
      u * (1.18 - 0.17 * v),
      2.18 + 1.83 * v + (1 - u * u) * 0.1 * (v - 1),
      0.14 + 0.53 * sin(PI * v) * (1 - u * u * 0.23),
    );
  }
  geo.computeVertexNormals();
  clothMaterial ??= new T.MeshLambertMaterial({ map: sailPrint(), side: T.DoubleSide, emissive: 0x241606 });
  const m = new T.Mesh(geo, clothMaterial);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function createShip() {
  const root = new T.Group(),
    o = new Sculpture();
  root.name = '蜂蜜号';
  o.finish = finish.auto;
  hull(o);
  o.finish = finish.wood;
  const mast = 0.86;
  o.part('beam', oak, 0, 1.37, mast, 0.089, 1.58, 0.089);
  o.part('disc', oak, 0, 4.314, mast, 0.057, 0.565, 0.057);
  o.part('disc', dark, 0, 0.717, mast, 0.18, 0.195, 0.18);
  o.finish = finish.metal;
  o.part('disc', gold, 0, 0.85, mast, 0.14, 0.08, 0.14);
  o.part('orb', gold, 0, 4.615, mast, 0.093);
  o.finish = finish.fabric;
  for (let i = 0; i < 6; i++) o.part('hoop', sand, 0, 0.93 + i * 0.051, mast, 0.097, 0.194, 0.097);
  const rig = new T.Group(),
    yard = new Sculpture();
  yard.finish = finish.auto;
  rig.position.z = mast;
  rig.rotation.y = 0.38;
  for (const [r, h] of [
    [1.22, 2.19],
    [1.075, 4.045],
  ]) {
    yard.beam('disc', oak, [-r, h, 0.11], [r, h, 0.11], 0.048);
    yard.part('disc', gold, 0, h, 0.041, 0.105, 0.113, 0.105);
    for (const sign of [-1, 1]) yard.part('orb', gold, r * sign, h, 0.11, 0.068);
  }
  rig.add(yard.mesh(true, timber), sail());
  const flagGeo = new T.PlaneGeometry(1, 1, 9, 1),
    fp = flagGeo.attributes.position;
  const flag = new T.Mesh(flagGeo, new T.MeshLambertMaterial({ color: red, side: T.DoubleSide }));
  flag.castShadow = true;
  flag.position.set(0, 4.37, mast);
  const update = (t, weather) => {
    const wind = weather?.wind ?? 0.28;
    const phase = t * 1.85 + (weather?.breeze ?? 0) * 5;
    rig.rotation.y = 0.38 + wind * 0.12 * sin(t * 0.98);
    for (let i = 0; i < fp.count; i++) {
      const u = (i % 10) / 9;
      fp.setXYZ(
        i,
        (0.08 + wind * 0.16) * u * sin(u * 6 - phase),
        0.176 * (i < 10 ? 1 : -1) * (1 - u) + 0.06 * sin(u * 4 - phase) * u - (1 - wind) * u * 0.15,
        -0.91 * u,
      );
    }
    fp.needsUpdate = true;
    flagGeo.computeVertexNormals();
  };
  update(0);
  root.userData.update = update;
  root.add(o.mesh(true, timber), rig, flag);
  return root;
}
// Local X runs out from the beach. The last 3.5 metres are kept clear for boarding.
export function createDock(length = 7) {
  const root = new T.Group(),
    o = new Sculpture(),
    lights = new Sculpture();
  root.name = '星灯码头';
  const count = Math.ceil(length / 0.39),
    step = length / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step;
    o.finish = finish.wood;
    o.part(
      'box',
      [0xe29d52, 0xd68548, 0xd99046, 0xe8aa64][i % 4],
      x,
      0.545,
      0,
      step - 0.014,
      0.19,
      3.266 + 0.031 * sin(i * 37),
    );
    o.finish = finish.metal;
    for (const side of [-1, 1]) o.part('disc', dark, x, 0.643, 1.215 * side, 0.034, 0.009, 0.034);
  }
  o.finish = finish.wood;
  star(o, length - 1, 0.649, 0, 0.665, true);
  for (const side of [-1, 1]) {
    const z = side * 1.469;
    o.part('box', dark, length * 0.5, 0.338, z, length, 0.258, 0.21);
    const posts = length > 4.15 ? 1 + Math.ceil((length - 4.05) / 2.35) : 0;
    for (let j = 0; j < posts; j++) {
      const space = (length - 4.05) / (posts - 1),
        x = 0.34 + j * space;
      o.finish = finish.wood;
      o.part('disc', oak, x, 0.36, z, 0.128, 2.373, 0.128);
      o.part('disc', dark, x, 1.481, z, 0.162, 0.148, 0.162);
      o.part('disc', maple, x, 1.558, z, 0.161, 0.052, 0.161);
      o.finish = finish.metal;
      o.part('disc', teal, x, 0.772, z, 0.14, 0.166, 0.14);
      o.part('disc', gold, x, 0.841, z, 0.147, 0.024, 0.147);
      o.finish = finish.fabric;
      for (let k = 0; k < 3; k++) o.part('hoop', sand, x, 1.175 + k * 0.071, z, 0.138, 0.25, 0.138);
      if (j > 0) {
        const sag = (t) => [x - space * t, 1.249 - 0.23 * sin(t * PI), z];
        for (let k = 0; k < 6; k++) o.beam('disc', sand, sag(k / 6), sag((k + 1) / 6), 0.033);
      }
      if (j === posts - 1) {
        o.finish = finish.metal;
        o.part('disc', teal, x, 1.624, z, 0.17, 0.099, 0.17);
        o.part('disc', gold, x, 1.694, z, 0.155, 0.048, 0.155);
        lights.part('disc', white, x, 1.907, z, 0.135, 0.382, 0.135);
        for (const dx of [-0.098, 0.098])
          for (const dz of [-0.098, 0.098]) o.part('box', dark, x + dx, 1.905, z + dz, 0.021, 0.422, 0.021);
        o.part('cap', teal, x, 2.158, z, 0.18, 0.169, 0.18);
        o.part('disc', dark, x, 2.069, z, 0.178, 0.04, 0.178);
        o.part('orb', gold, x, 2.253, z, 0.062);
      }
    }
    o.finish = finish.wood;
    o.part('disc', oak, length - 0.213, -0.197, z, 0.146, 1.244, 0.146);
  }
  const mat = new T.MeshLambertMaterial({ color: 0xffdc89, emissive: 0xffb32c });
  root.add(o.mesh(true, timber));
  if (lights.pos.length) root.add(lights.mesh(false, mat));
  root.userData.update = (t, night = 0) => {
    mat.emissiveIntensity = 0.35 + night * (1.21 + 0.09 * sin(2.7 * t));
  };
  root.userData.update(0);
  return root;
}
