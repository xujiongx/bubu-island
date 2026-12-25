import * as T from 'three';
import { Sculpture } from '../../render/art.js';
import { keepInView, focusPoint } from '../../render/sight.js';
import { PI, TAU, cos, sin, seed } from '../../shared/math.js';
import { furnish } from './furniture.js';

const oak = 0x985c3a,
  walnut = 0x5a372e,
  honey = 0xd1944d,
  ivory = 0xffedc5;
const wood = [0xc5834a, 0xd59254, 0xce8851, 0xd99860, 0xb97b48];
const sides = [-1, 1];
const dimensions = {
  mill: [4.55, 4.55],
  light: [4.3, 4.3],
  tent: [3.7, 3.25],
  bakery: [5, 4.05],
  clock: [4.3, 4.05],
  flowers: [4.9, 3.85],
  art: [4.55, 4.2],
  fishing: [4.4, 3.8],
  cabin: [4.55, 4.1],
  books: [5, 4.15],
};

// Cutaway walls have an inward-facing local Z axis. The camera may orbit outside
// a room, but only wall sections between the camera and the room are hidden.
function panel(b, width, house, facing, night) {
  const { id, wall, accent } = house;
  const canvas = id === 'tent',
    tower = id === 'light' || id === 'mill';
  const height = canvas ? 3.33 : 4.18;
  b.box(wall, 0, height / 2, -0.096, width + 0.19, height, 0.19);
  if (canvas) {
    for (let j = -4; j <= 4; j++) b.box(0xe0a85d, (width * j) / 9, 1.65, 0.005, width / 21, 3.28, 0.022);
  } else {
    const count = Math.round(width * 2.6);
    for (let j = 0; j < count; j++) {
      const x = width * ((j + 0.5) / count - 0.5);
      b.box(j % 2 ? oak : 0xaf7047, x, 0.48, 0.04, width / count - 0.008, 0.95, 0.08);
      if (id === 'books' || id === 'clock')
        for (let k = 0; k < 5; k++) b.box(0xe2bd8a, x, 1.35 + k * 0.6, 0.002, 0.1, 0.1, 0.016, PI / 4);
    }
    b.box(walnut, 0, 0.94, 0.07, width, 0.14, 0.16);
    b.box(honey, 0, 1.02, 0.078, width, 0.054, 0.18);
  }
  for (const y of [0.1, height - 0.1]) b.box(walnut, 0, y, 0.06, width + 0.28, 0.21, 0.25);
  b.box(honey, 0, height - 0.23, 0.04, width, 0.07, 0.17);
  for (const s of sides) {
    b.box(oak, s * (width / 2 - 0.096), height / 2, 0.04, 0.2, height, 0.19);
    if (!canvas) b.box(walnut, s * (width / 2 - 0.48), height - 0.54, 0.075, 0.135, 1.11, 0.19, s * 0.78);
  }
  if (facing === 'door') {
    b.box(walnut, 0, 1.42, 0.103, 2.06, 2.84, 0.21);
    for (let i = -3; i <= 3; i++) b.box(accent, i * 0.246, 1.36, 0.231, 0.239, 2.67, 0.073);
    b.disc(honey, 0, 1.93, 0.293, 0.467, 0.113);
    b.disc(night ? 0x55749c : 0xbee6e5, 0, 1.93, 0.354, 0.386, 0.045);
    b.box(ivory, 0, 1.93, 0.389, 0.76, 0.061, 0.033);
    b.box(ivory, 0, 1.93, 0.389, 0.061, 0.76, 0.033);
    b.orb(0xffc247, 0.584, 1.09, 0.317, 0.12);
  } else if (facing === 'window') {
    for (const x of tower || canvas ? [0] : [-width / 4, width / 4]) {
      const y = canvas ? 1.8 : 2.46;
      if (tower) {
        b.disc(walnut, x, y, 0.063, 0.96, 0.18);
        b.disc(honey, x, y, 0.159, 0.9, 0.079);
        b.disc(night ? 0x405880 : 0xb2ebff, x, y, 0.202, 0.76, 0.039);
        for (let i = 0; i < 12; i++)
          b.orb(ivory, x + 0.834 * sin((TAU * i) / 12), y + 0.834 * cos((TAU * i) / 12), 0.216, 0.036);
      } else {
        b.box(oak, x, y, 0.081, 2.24, 2.05, 0.15);
        b.box(night ? 0x394772 : 0x9edaf1, x, y, 0.16, 2, 1.84, 0.035);
        b.orb(night ? ivory : 0xffec9e, x + 0.47, y + 0.48, 0.19, 0.216, 0.216, 0.021);
        for (const s of sides) {
          b.orb(night ? 0x3e5968 : 0x8cbf91, x - 0.3 * s, y - 0.69, 0.19, 0.708, 0.33 - 0.12 * s, 0.021);
          for (let j = 0; j < 3; j++) {
            const a = x + s * (0.928 + j * 0.103);
            b.orb(j % 2 ? ivory : accent, a, y + 0.44, 0.25, 0.145, 0.736, 0.122, s * 0.138);
            b.orb(accent, a, y - 0.6, 0.24, 0.145, 0.49, 0.1, -s * 0.104);
          }
          b.box(honey, x + 1.054 * s, y - 0.22, 0.347, 0.43, 0.093, 0.075);
        }
        b.box(walnut, x, y + 1.021, 0.271, 2.739, 0.092, 0.094);
        b.box(oak, x, y - 1.044, 0.214, 2.43, 0.134, 0.385);
      }
      b.box(ivory, x, y, 0.245, tower ? 1.56 : 2, 0.063, 0.041);
      b.box(ivory, x, y, 0.245, 0.063, tower ? 1.56 : 1.84, 0.041);
    }
  }
}

function flooring(b, w, d, tower, house) {
  const random = seed(house.id.charCodeAt(0));
  const width = (z) => (tower ? Math.min(w, w * Math.SQRT2 - Math.abs(z)) : w);
  const rows = Math.round(d * 5),
    size = (2 * d) / rows;
  for (let j = 0; j < rows; j++) {
    const z = (j + 0.5) * size - d,
      x = width(z);
    // Stagger seams. Don't extrude the plank joins through the diagonal tower walls.
    b.box(walnut, 0, -0.22, z, x * 2 + 0.11, 0.31, size + 0.002);
    let start = -x;
    while (start < x) {
      let end = Math.min(x, start + (start === -x ? 0.6 + random() * 2.7 : 2.45 + random() * 1.2));
      if (x - end < 0.5) end = x;
      b.box(
        wood[Math.floor(random() * wood.length)],
        (start + end) / 2,
        -0.038,
        z,
        end - start - 0.012,
        0.076,
        size - 0.01,
      );
      start = end;
    }
  }
  if (tower) {
    // Cut both ends of each floorboard flush with the octagonal foundations.
    for (let i = 0; i < b.pos.length; i += 3) {
      const x = b.pos[i],
        z = b.pos[i + 2];
      if (Math.abs(x) >= width(z) - size * 0.55) b.pos[i] = Math.sign(x) * width(z);
    }
  }
  const { accent } = house;
  if (tower || house.id === 'flowers' || house.id === 'clock') {
    for (const [r, c, y] of [
      [2.11, walnut, 0.008],
      [2.08, accent, 0.015],
      [1.93, ivory, 0.022],
      [1.87, accent, 0.029],
      [0.76, ivory, 0.036],
      [0.707, accent, 0.043],
    ])
      b.cyl(c, 0, y, 0.31, r, 0.012);
    for (let i = 0; i < 20; i++) {
      const a = (i * TAU) / 20;
      b.part(
        'box',
        i % 2 ? ivory : 0xf8b34b,
        1.59 * sin(a),
        0.04,
        0.31 + 1.59 * cos(a),
        0.17,
        0.012,
        0.17,
        0,
        a + PI / 4,
      );
    }
  } else {
    for (const [r, c, y] of [
      [0, walnut, 0.008],
      [0.03, accent, 0.015],
      [0.19, ivory, 0.022],
      [0.25, accent, 0.029],
    ])
      b.box(c, 0, y, 0.34, 4.05 - r, 0.012, 2.91 - r);
    for (const s of sides) {
      for (let j = -14; j <= 14; j++) b.box(ivory, 2.046 * s, 0.013, 0.34 + j * 0.096, 0.21, 0.018, 0.055);
      for (let j = -5; j <= 5; j++)
        b.part(
          'box',
          j % 2 ? ivory : 0xe5a555,
          j * 0.316,
          0.039,
          0.34 + s * 1.056,
          0.14,
          0.012,
          0.14,
          0,
          PI / 4,
        );
    }
  }
}

class Model extends Sculpture {
  box(c, x, y, z, w, h, d, roll = 0) {
    this.part('box', c, x, y, z, w, h, d, 0, 0, roll);
  }
  orb(c, x, y, z, r, h = r, d = r, roll = 0) {
    this.part('orb', c, x, y, z, r, h, d, 0, 0, roll);
  }
  cyl(c, x, y, z, r, h) {
    this.part('disc', c, x, y, z, r, h, r);
  }
  disc(c, x, y, z, r, depth) {
    this.part('disc', c, x, y, z, r, depth, r, PI / 2);
  }
}

// A room owns its geometry and shadow resources. Only the active one stays resident.
export function createInterior(house, night = false) {
  const { id } = house,
    [w, d] = dimensions[id];
  const tower = id === 'light' || id === 'mill';
  const scene = new T.Scene(),
    blocks = [],
    walls = [],
    animators = [];
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = keepInView;
  const solid = new T.MeshLambertMaterial({ vertexColors: true });
  const hemi = new T.HemisphereLight(0xfff5dd, 0xe9b48d, 1.57);
  const sun = new T.DirectionalLight(0xffebc4, 1.82);
  sun.position.set(-3, 9, 4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { top: 7, bottom: -7, left: -7, right: 7, near: 1, far: 23 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00035;
  const lamp = new T.PointLight(0xffbe74, 10, 9, 2);
  lamp.position.set(-1.2, 3.3, -1.16);
  scene.add(hemi, sun, sun.target, lamp);
  scene.name = house.name;
  scene.background = new T.Color(0x3d2b30);

  function block(x, z, width, depth, top, yaw) {
    const hx = width / 2,
      hz = depth / 2;
    blocks.push([x, z, Math.hypot(hx, hz), top, null, null, { hx, hz, yaw }]);
  }
  function model(name, parent, x, y, z, yaw, draw, material = mat) {
    const b = new Model();
    draw(b);
    const mesh = b.mesh(true, material);
    mesh.name = name;
    mesh.rotation.y = yaw;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const boards = model('地板', scene, 0, 0, 0, 0, (b) => flooring(b, w, d, tower, house), solid);
  boards.castShadow = false;
  const n = tower ? 8 : 4;
  for (let i = 0; i < n; i++) {
    const yaw = (i * TAU) / n,
      dx = sin(yaw),
      dz = cos(yaw);
    const width = tower ? 2 * w * Math.tan(PI / 8) : (i % 2 ? d : w) * 2;
    const radius = i % 2 ? w : d;
    const kind = i === n / 2 ? 'door' : i % 2 ? 'window' : 'wall';
    const mesh = model(
      kind,
      scene,
      -dx * radius,
      0,
      -dz * radius,
      yaw,
      (b) => panel(b, width, house, kind, night),
      solid,
    );
    walls.push({ mesh, dx, dz, radius, kind, width });
    block(-dx * radius, -dz * radius, width + 0.45, 0.59, 4.3, yaw);
    model(
      '踢脚线',
      scene,
      -dx * radius,
      -0.143,
      -dz * radius,
      yaw,
      (b) => {
        b.box(walnut, 0, 0, 0, width + 0.106, 0.362, 0.221);
        b.box(oak, 0, 0.116, 0, width, 0.056, 0.263);
      },
      solid,
    );
  }
  function add(name, x, z, width, depth, height, draw, yaw = 0) {
    block(x, z, width, depth, height, yaw);
    return model(name, scene, x, 0, z, yaw, draw);
  }
  function moving(parent, x, y, z, draw, tick) {
    const mesh = model('活动部件', parent, x, y, z, 0, draw);
    animators.push((t) => tick(mesh, t));
  }
  furnish(house, w, d, add, moving);
  return {
    scene,
    blocks,
    frame(camera, player, t, currentNight) {
      focusPoint.value.copy(player);
      focusPoint.value.y += 1;
      for (const { mesh, dx, dz, radius, kind, width } of walls) {
        // Windows and portholes have baked vertex colours. Refresh just those
        // panels if the player switches the time of day without leaving the room.
        if (night !== currentNight && kind !== 'wall') {
          const b = new Model();
          panel(b, width, house, kind, currentNight);
          mesh.geometry.dispose();
          mesh.geometry = b.geo();
        }
        mesh.visible = dx * camera.position.x + dz * camera.position.z + radius > 0.25;
      }
      night = currentNight;
      for (const tick of animators) tick(t);
      lamp.intensity = (night ? 18 : 8) + sin(t * 1.44) * 0.6;
      sun.intensity = night ? 0.81 : 1.94;
      hemi.intensity = night ? 1.08 : 1.64;
      scene.background.set(night ? 0x241e30 : 0x553d38);
    },
    dispose() {
      scene.traverse((o) => o.geometry?.dispose());
      mat.dispose();
      solid.dispose();
      sun.shadow.dispose();
    },
  };
}
