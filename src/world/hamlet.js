import * as THREE from 'three';
import { panelData } from '../render/art.js';
import { finish, weatheredSurface } from './surfaces.js';

const { sin, cos, PI, atan2, hypot } = Math;
const turn = 2 * PI;
const beam = 0x664332,
  oak = 0x945c3b,
  dark = 0x512f29,
  ivory = 0xf1e5ca,
  brass = 0xd9a14e;
const glass = 0x367086,
  slate = 0x344a53,
  vermilion = 0xae3d32;
const cube = new THREE.BoxGeometry();
const pebble = new THREE.IcosahedronGeometry(1, 0);
// A curved tile with its long axis along the slope. A continuous backing
// below the overlapping tiles closes the underside of the eaves.
const pantile = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false, -PI / 2, PI)
  .rotateX(-PI / 2)
  .rotateY(PI / 2);
// These sit against the wall. The exposed half of a folded leaf is enough.
const leaf = new THREE.BufferGeometry();
leaf.setAttribute(
  'position',
  new THREE.Float32BufferAttribute([0, 1, 0, -1, 0, 0, 0, -1, 0, 1, 0, 0, 0, 0, 1], 3),
);
leaf.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
leaf.computeVertexNormals();
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });

export const glow = { value: 0 };
paint.onBeforeCompile = (shader) => {
  weatheredSurface(shader);
  shader.uniforms.uLight = glow;
  shader.vertexShader =
    'attribute float lit; varying float glow;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n glow=lit;');
  shader.fragmentShader =
    'uniform float uLight; varying float glow;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.512,.064)*glow*uLight;',
    );
};
// Accumulate colored solids in local coordinates. Each static building is one draw call.
class Builder {
  matrix = new THREE.Matrix4();
  positions = [];
  normals = [];
  colors = [];
  indices = [];
  lit = [];
  panels = [];
  finish = finish.auto;

  at(x, y, z, build, yaw = 0, roll = 0, pitch = 0) {
    const old = this.matrix;
    const tr = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YZX'));
    this.matrix = old.clone().multiply(tr.setPosition(x, y, z));
    build();
    this.matrix = old;
  }

  add(geo, color, x, y, z, sx = 1, sy = 1, sz = 1) {
    const M = this.matrix.clone().multiply(new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z));
    const N = new THREE.Matrix3().getNormalMatrix(M);
    const point = new THREE.Vector3();
    const tint = new THREE.Color(color);
    const offset = this.positions.length / 3;
    const { position, normal } = geo.attributes;
    const tag =
      color === glass || color === 0x649cb0
        ? finish.glass
        : color === brass || color === slate
          ? finish.metal
          : color === beam || color === oak || color === dark
            ? finish.wood
            : this.finish;
    panelData(this.panels, offset, geo, sx, sy, sz, tag);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(M);
      this.positions.push(point.x, point.y, point.z);
      point.fromBufferAttribute(normal, i).applyNormalMatrix(N);
      this.normals.push(point.x, point.y, point.z);
      this.colors.push(tint.r, tint.g, tint.b);
      this.lit.push([glass, 0x649cb0, 0xffcd62, 0xffd564, 0xffeba8].includes(color) ? 1 : 0);
    }
    if (geo.index) {
      for (const i of geo.index.array) this.indices.push(offset + i);
    } else {
      for (let i = 0; i < position.count; i++) this.indices.push(offset + i);
    }
  }

  box(c, x, y, z, w, h, d, angle = 0) {
    if (angle) this.at(x, y, z, () => this.add(cube, c, 0, 0, 0, w, h, d), 0, angle);
    else this.add(cube, c, x, y, z, w, h, d);
  }

  orb(c, x, y, z, rx, ry = rx, rz = rx) {
    this.add(pebble, c, x, y, z, rx, ry, rz);
  }

  taper(c, low, bottomR, high, topR, sides = 20) {
    this.add(new THREE.CylinderGeometry(topR, bottomR, high - low, sides), c, 0, (high + low) / 2, 0);
  }

  disc(c, x, y, z, r, depth, sides = 16) {
    this.at(x, y, z, () => this.taper(c, -depth / 2, r, depth / 2, r, sides), 0, 0, PI / 2);
  }

  ring(count, radius, fn, offset = 0) {
    for (let i = 0; i < count; i++) {
      const a = (turn * i) / count + offset;
      this.at(sin(a) * radius, 0, cos(a) * radius, () => fn(i), a);
    }
  }

  mesh() {
    const g = new THREE.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('surface', new THREE.Float32BufferAttribute(this.panels, 4));
    g.setAttribute('lit', new THREE.Float32BufferAttribute(this.lit, 1));
    const mesh = new THREE.Mesh(g, paint);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function roundWindow(b, x, y, z, r, trim = ivory) {
  b.disc(dark, x, y, z, r * 1.16, 0.11);
  b.disc(trim, x, y, z + 0.059, r, 0.12);
  b.disc(glass, x, y, z + 0.13, r * 0.79, 0.05);
  b.box(trim, x, y, z + 0.16, r * 1.69, r * 0.14, 0.04);
  b.box(trim, x, y, z + 0.16, r * 0.14, r * 1.69, 0.04);
}

// Overlapping cups, stems and pointed leaves stay in the building's mesh.
function blossom(b, x, y, z, color, size, angle) {
  for (let j = 0; j < 5; j++) {
    const a = angle + (j * turn) / 5;
    b.at(
      x - sin(a) * size * 0.55,
      y + cos(a) * size * 0.55,
      z,
      () => {
        b.add(leaf, color, 0, 0, 0, size * 0.48, size * 0.67, size * 0.33);
      },
      0,
      a,
      0.28,
    );
  }
  b.orb(0xffcd46, x, y, z + size * 0.31, size * 0.37);
}

function flowers(b, c = 0xff704e) {
  b.box(beam, 0, -0.635, 0.18, 1.13, 0.24, 0.32);
  b.box(oak, 0, -0.545, 0.18, 1.2, 0.09, 0.37);
  b.box(0x412a24, 0, -0.491, 0.18, 1.09, 0.036, 0.28);
  for (const side of [-1, 1]) {
    b.box(slate, side * 0.449, -0.643, 0.35, 0.055, 0.22, 0.037);
    b.orb(brass, side * 0.449, -0.662, 0.371, 0.022);
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.149,
      y = -0.363 - sin(i * 2) * 0.074;
    b.box(0x52813a, x, (y - 0.51) * 0.5, 0.281, 0.017, y + 0.51, 0.018);
    for (let j = 0; j < 4; j++) {
      const a = 1.78 * j + 0.63 * i;
      b.at(
        x + 0.06 * cos(a),
        -0.478 + 0.03 * sin(a),
        0.27 + 0.069 * sin(a),
        () => {
          b.add(leaf, j % 2 ? 0x659638 : 0x83b746, 0, 0, 0, 0.051, 0.128, 0.038);
        },
        a,
        0.57 * sin(i + j),
        0.39 + 0.5 * j,
      );
    }
    blossom(b, x, y, 0.342, i % 3 === 1 ? ivory : c, 0.077 + 0.02 * cos(i * 5), i * 3.2);
  }
}

function windowBox(b, shutters, planted = true, bloom) {
  b.box(beam, 0, 0, -0.08, 1.02, 1.23, 0.3);
  b.box(ivory, 0, 0, 0.076, 0.915, 1.1, 0.085);
  b.box(glass, 0, 0, 0.115, 0.75, 0.91, 0.045);
  b.box(0x649cb0, 0, -0.21, 0.14, 0.736, 0.44, 0.012);
  b.box(ivory, 0, 0, 0.151, 0.06, 0.97, 0.041);
  b.box(ivory, 0, 0, 0.153, 0.78, 0.065, 0.042);
  b.box(beam, 0, 0.628, 0.035, 1.21, 0.12, 0.34);
  b.box(ivory, 0, -0.59, 0.052, 1.19, 0.13, 0.38);
  if (shutters)
    for (const sign of [-1, 1]) {
      b.at(
        0.689 * sign,
        0,
        0.127,
        () => {
          b.box(shutters, 0, 0, -0.048, 0.349, 1.07, 0.13);
          for (let j = -3; j <= 3; j++) {
            b.at(0, j * 0.099, 0.047, () => b.box(shutters, 0, 0, 0, 0.29, 0.088, 0.049), 0, 0, -0.39);
          }
          for (const y of [-0.409, 0.409]) {
            b.box(slate, 0, y, 0.035, 0.354, 0.049, 0.043);
            b.orb(brass, sign * 0.119, y, 0.067, 0.021);
          }
        },
        0.183 * sign,
      );
    }
  if (planted) flowers(b, bloom);
}

// Use the existing sill for goods so shop displays stay inside the facade.
function storefront(b, id, c) {
  const goods = ['bakery', 'books', 'art', 'fishing'].includes(id);
  windowBox(b, c.doors, !goods, c.flower);
  if (!goods) return;
  b.box(oak, 0, -0.534, 0.247, 1.154, 0.073, 0.302);
  if (id === 'bakery') {
    for (let j = -1; j <= 1; j++) {
      b.orb(0xd78b34, j * 0.331, -0.389, 0.256, 0.202, 0.125, 0.132);
      for (let i = -1; i <= 1; i++)
        b.box(0xffdb81, j * 0.331 + 0.079 * i, -0.342, 0.375, 0.028, 0.092, 0.016, -0.49);
    }
  } else if (id === 'books') {
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.107,
        h = 0.35 + 0.116 * cos(4 * i);
      b.box([slate, vermilion, 0x398580, 0x5b617e][(i + 4) % 4], x, h / 2 - 0.496, 0.257, 0.101, h, 0.201);
      for (const y of [0.04, h - 0.062]) b.box(brass, x, y - 0.496, 0.369, 0.101, 0.019, 0.021);
    }
  } else if (id === 'art') {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.205;
      b.box(beam, x, -0.251, 0.26, 0.019, 0.332, 0.028, -0.23);
      b.orb(
        [0xe65a40, 0xf6c82a, 0x86bc4a, 0x3ab5b5, 0x9663a8][i + 2],
        x + 0.04,
        -0.076,
        0.261,
        0.047,
        0.075,
        0.056,
      );
      b.at(x, -0.49, 0.29, () => b.taper(ivory, 0, 0.071, 0.18, 0.09, 8));
    }
  } else {
    for (let i = 0; i < 20; i++) {
      const a = (i * turn) / 20;
      b.box(
        i % 5 < 2 ? ivory : vermilion,
        0.269 * sin(a),
        -0.166 + 0.269 * cos(a),
        0.304,
        0.107,
        0.112,
        0.111,
        -a,
      );
    }
  }
}

function dial(b) {
  b.disc(beam, 0, 0, 0.059, 0.487, 0.141, 24);
  b.disc(brass, 0, 0, 0.143, 0.426, 0.069, 24);
  b.disc(ivory, 0, 0, 0.178, 0.382, 0.036, 24);
  for (let j = 0; j < 12; j++) {
    const a = (j * turn) / 12;
    b.box(beam, 0.321 * sin(a), 0.321 * cos(a), 0.199, 0.024, j % 3 ? 0.047 : 0.082, 0.016, -a);
  }
  b.box(beam, -0.082, 0.057, 0.223, 0.039, 0.238, 0.027, 0.964);
  b.box(beam, 0.117, 0.084, 0.241, 0.028, 0.308, 0.021, -0.946);
  b.orb(brass, 0, 0, 0.261, 0.044);
}

function door(b, color, frame = beam) {
  // Arched oak doorway with a sunken reveal, plank seams and a little brass porthole.
  b.box(frame, 0, 0.935, -0.103, 1.45, 1.63, 0.5);
  b.disc(frame, 0, 1.75, -0.103, 0.725, 0.5, 20);
  b.box(dark, 0, 0.962, 0.151, 1.218, 1.576, 0.07);
  b.disc(dark, 0, 1.75, 0.151, 0.61, 0.07, 20);
  for (let j = -5; j <= 5; j++) {
    const a = (j * PI) / 11;
    b.box(
      j % 2 ? 0x966240 : 0x805539,
      0.678 * sin(a),
      1.749 + 0.678 * cos(a),
      0.161,
      0.178,
      j ? 0.104 : 0.161,
      0.112,
      -a,
    );
  }
  b.finish = finish.wood;
  for (let i = -3; i <= 3; i++) {
    const x = 0.165 * i;
    const h = 1.53 + Math.sqrt(0.58 ** 2 - x * x);
    b.box(color, x, 0.201 + h / 2, 0.201, 0.154, h, 0.045);
  }
  b.finish = finish.metal;
  for (const y of [0.436, 1.32]) {
    b.box(slate, -0.398, y, 0.242, 0.462, 0.073, 0.049);
    b.box(slate, -0.596, y, 0.25, 0.063, 0.144, 0.061);
    for (const x of [-0.556, -0.39, -0.219]) b.orb(brass, x, y, 0.272, 0.025);
  }
  b.box(slate, 0.365, 0.931, 0.236, 0.121, 0.28, 0.046);
  b.disc(brass, 0.365, 0.99, 0.266, 0.091, 0.028);
  b.disc(0x291923, 0.365, 0.87, 0.264, 0.021, 0.021);
  b.orb(brass, 0.365, 0.987, 0.326, 0.079);
  roundWindow(b, 0, 1.755, 0.21, 0.215, brass);
  b.finish = finish.stone;
  b.box(0xd0b093, 0, 0.124, 0.38, 1.638, 0.262, 0.78);
  b.box(0xb28e72, 0, 0.038, 0.859, 1.838, 0.18, 0.35);
  for (let i = -1; i <= 1; i++) b.box(i ? 0xc4a082 : 0xd6b196, i * 0.61, 0.126, 0.859, 0.598, 0.038, 0.359);
  b.finish = finish.auto;
}

function lantern(b, x, y, z) {
  b.box(slate, x, y + 0.288, z, 0.088, 0.07, 0.5);
  b.at(x, y, z + 0.195, () => {
    b.taper(slate, -0.225, 0.104, -0.145, 0.178, 6);
    b.taper(0xffcd62, -0.15, 0.138, 0.15, 0.167, 6);
    b.taper(slate, 0.15, 0.226, 0.282, 0.065, 6);
    b.ring(6, 0.15, () => b.box(slate, 0, 0, 0, 0.021, 0.323, 0.024));
    b.orb(brass, 0, -0.232, 0, 0.051);
  });
}

function ivy(b, count, bloom) {
  for (let i = 0; i < count; i++) {
    const x = sin(i * 1.09) * 0.159 + 0.13 * cos(3 * i),
      y = 0.151 * i;
    b.orb(i % 2 ? 0x385c35 : 0x557c33, x, y, 0, 0.219, 0.199, 0.172);
    for (let j = 0; j < 8; j++) {
      const a = i * 2.4 + (j * turn) / 8;
      b.at(
        x + 0.205 * cos(a),
        y + 0.146 * sin(a),
        0.155 + 0.052 * cos(3 * a),
        () => {
          b.add(leaf, [0x72aa42, 0x63933c, 0x94ba56][j % 3], 0, 0, 0, 0.088, 0.156, 0.039);
        },
        0.86 * cos(a),
        a + 0.33,
        cos(i),
      );
    }
    if (i % 3 === 1) blossom(b, x + 0.061, y + 0.048, 0.243, bloom, 0.108, 0.7 * i);
  }
}

const stones = [0xab8b76, 0xd2b297, 0xb69884, 0x987b69, 0xc19d7d];
function roundFoundation(b, r) {
  b.finish = finish.stone;
  b.taper(stones[4], -1.1, r, 0.881, r, 24);
  for (let j = 0; j < 3; j++) {
    b.ring(
      24,
      r,
      (i) => {
        b.box(stones[(i * 13 + j * 6) % 5], 0.01, j * 0.363, -0.069, r * 0.252, 0.341, 0.19);
      },
      (j * PI) / 24,
    );
  }
  b.taper(stones[1], 0.87, r + 0.074, 0.993, r + 0.04, 24);
  b.finish = finish.auto;
}

function balcony(b, radius, level, rail, posts, count) {
  const lip = radius + 0.11,
    w = 2 * radius * Math.tan(PI / count);
  b.taper(posts, level - 0.32, radius - 0.23, level - 0.13, lip, count);
  b.taper(rail, level - 0.13, lip, level, lip, count);
  b.ring(count, radius, () => {
    b.box(posts, 0, level + 0.342, 0, 0.093, 0.718, 0.093);
    b.at(
      0,
      level - 0.47,
      -0.361,
      () => {
        b.box(posts, 0, 0, 0, 0.136, 1.134, 0.152);
      },
      0,
      0,
      0.663,
    );
    b.box(rail, 0, level + 0.733, 0, 0.14, 0.129, 0.14);
  });
  b.ring(
    count,
    radius * cos(PI / count),
    () => {
      b.box(rail, 0, level + 0.695, 0, w, 0.088, 0.106);
      b.box(rail, 0, level + 0.31, 0, w, 0.062, 0.068);
    },
    PI / count,
  );
}

function sails() {
  const b = new Builder();
  for (let j = 0; j < 4; j++) {
    b.at(
      0,
      0,
      0,
      () => {
        b.box(beam, 0, 2.334, 0, 0.167, 4.45, 0.18);
        b.box(oak, 0, 2.336, 0.093, 0.11, 4.445, 0.026);
        b.box(beam, -0.839, 2.84, -0.011, 0.088, 3.28, 0.112, 0.139);
        // Stretched canvas panels widen near the tips. The spars cast their own shadows.
        for (let i = 0; i < 6; i++) {
          const width = 0.66 + i * 0.074,
            y = 1.248 + 0.526 * i;
          b.finish = finish.fabric;
          b.box(i === 5 ? vermilion : 0xfff8d6, -width / 2, y + 0.25, -0.052, width, 0.535, 0.051);
          b.finish = finish.auto;
          b.box(i === 0 ? beam : oak, -width / 2, y, 0.009, width + 0.195, 0.068, 0.098);
          if (i === 4) b.box(vermilion, -width / 2, y + 0.29, -0.013, width, 0.09, 0.044);
        }
        b.box(beam, -0.53, 4.388, 0.019, 1.27, 0.119, 0.132);
        b.box(brass, 0, 0.706, 0, 0.197, 0.124, 0.213);
      },
      0,
      (j * PI) / 2,
    );
  }
  b.disc(beam, 0, 0, -0.687, 0.245, 1.34, 12);
  b.disc(dark, 0, 0, 0.019, 0.527, 0.35);
  b.disc(brass, 0, 0, 0.243, 0.435, 0.14);
  b.disc(vermilion, 0, 0, 0.325, 0.328, 0.121);
  b.disc(brass, 0, 0, 0.406, 0.174, 0.119, 8);
  return b.mesh();
}

export function windmill() {
  const b = new Builder();
  roundFoundation(b, 2.65);
  b.taper(0xf1deb8, 0.75, 2.593, 7.86, 1.756, 24);
  b.taper(beam, 0.995, 2.63, 1.057, 2.63, 24);
  b.at(0, 0, 2.608, () => door(b, 0xc05936));
  for (const side of [-1, 1]) {
    const a = side * 0.465;
    b.at(2.4 * sin(a), 1.78, 2.4 * cos(a), () => lantern(b, 0, 0, 0.061), a);
    b.at(2.578 * sin(a), 0.124, 2.578 * cos(a), () => ivy(b, side > 0 ? 7 : 10, 0xffad37), a);
  }
  b.ring(6, 2.4, (i) => {
    if (i !== 0) b.at(0, 1.973, 0, () => windowBox(b, 0x377c75));
  });
  b.ring(6, 2.185, () => b.at(0, 3.897, 0, () => windowBox(b, 0x527c73, true, 0xff934b)), PI / 6);
  b.taper(beam, 2.798, 2.426, 2.908, 2.426, 24);
  b.taper(oak, 2.914, 2.412, 2.976, 2.389, 24);
  balcony(b, 2.595, 5.263, oak, beam, 16);
  b.ring(
    12,
    1.911,
    () => {
      b.at(0, 6.501, 0, () => b.box(beam, 0, 0, 0, 0.16, 2.57, 0.18), 0, 0, -0.119);
    },
    PI / 12,
  );
  b.ring(6, 1.86, (i) => {
    if (i) roundWindow(b, 0, 6.715, 0, 0.344, brass);
  });
  b.taper(beam, 7.641, 1.868, 7.905, 2.451, 24);
  b.taper(oak, 7.89, 2.457, 8.029, 2.481, 24);
  // Bell roof with overhanging courses and a gold finial.
  const profile = [2.595, 2.08, 1.748, 1.422, 1.107, 0.823, 0.564, 0.341, 0.133];
  for (let j = 0; j < profile.length - 1; j++) {
    const y = 8 + j * 0.349;
    b.taper(0xa03729, y - 0.047, profile[j], y + 0.041, profile[j], 24);
    b.taper(j % 2 ? 0xc45a40 : 0xaf4433, y + 0.04, profile[j], y + 0.399, profile[j + 1] - 0.087, 24);
  }
  b.taper(brass, 10.764, 0.125, 11.917, 0.041, 8);
  b.orb(brass, 0, 10.943, 0, 0.227);
  const root = new THREE.Group();
  const rotor = sails();
  rotor.name = '风车叶轮';
  rotor.position.set(0, 7.39, 3.039);
  rotor.rotation.z = 0.518;
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.49, 12, 2),
    new THREE.MeshLambertMaterial({ color: vermilion, side: THREE.DoubleSide }),
  );
  flag.position.y = 11.53;
  root.add(b.mesh(), rotor, flag);
  // Pin the hoist to the finial. The fly ripples faster and lifts as the breeze rises.
  const { position, uv } = flag.geometry.attributes;
  root.userData.update = (t, { breeze, wind }) => {
    rotor.rotation.z = 0.518 - 0.088 * t - breeze * 0.76;
    flag.rotation.y = -root.rotation.y - 0.337;
    for (let i = 0; i < position.count; i++) {
      const v = uv.getY(i) - 0.5,
        u = uv.getX(i) * (v ? 1 : 0.82);
      const wave = sin(6 * u - 2 * t - 8 * breeze);
      position.setXYZ(
        i,
        u * 1.32,
        v * 0.51 + u * (0.06 * wave - 0.24 * (1 - wind)),
        u * wave * (0.09 + 0.19 * wind),
      );
    }
    position.needsUpdate = true;
    flag.geometry.computeVertexNormals();
  };
  return root;
}

const chimney = new THREE.Vector3(-1.456, 5.06, -0.908);
const cottages = [
  { wall: 0xe6c99a, doors: 0x307f79, tiles: [0xac4935, 0xb35137, 0xb95440, 0xc36a4f], flower: 0xf54f47 },
  { wall: 0xf0e3cd, doors: 0xb54e34, tiles: [0x357884, 0x40898d, 0x498985, 0x518e91], flower: 0xffb229 },
  { wall: 0xe8c498, doors: 0x4c7195, tiles: [0xbd6e36, 0xb26133, 0xc56e3b, 0xc27345], flower: 0xef6c8b },
];

function cottageRoof(b, c) {
  const angle = atan2(2.05, 2.95),
    length = hypot(2.95, 2.05);
  const face = new THREE.Shape();
  face.moveTo(-2.519, 2.806);
  face.lineTo(0, 4.556);
  face.lineTo(2.519, 2.806);
  face.closePath();
  b.add(new THREE.ExtrudeGeometry(face, { depth: 4.099, bevelEnabled: false }), c.wall, 0, 0, -2.0495);
  for (const sign of [-1, 1]) {
    b.at(
      0,
      4.598,
      0,
      () => {
        b.box(beam, (sign * length) / 2, 0, 0, length + 0.1, 0.151, 4.854);
        b.finish = finish.tile;
        b.box(c.tiles[0], (sign * length) / 2, 0.094, 0, length + 0.072, 0.049, 4.955);
        for (let j = 0; j < 6; j++) {
          const x = (sign * (j + 0.5) * length) / 6;
          for (let i = 0; i < 11; i++) {
            const color = c.tiles[(i * 7 + j * 11 + i * j * 2) % 4];
            b.at(
              x,
              0.114,
              (i - 5) * 0.451,
              () => b.add(pantile, color, 0, 0, 0, length / 6 + 0.082, 0.129, 0.226),
              0,
              0.078 * sign,
            );
          }
        }
        b.finish = finish.auto;
        for (const half of [-1, 1]) {
          b.box(ivory, (sign * length) / 2, -0.02, half * 2.481, length + 0.155, 0.229, 0.15);
          b.box(oak, (sign * length) / 2, 0.126, half * 2.501, length + 0.152, 0.092, 0.136);
        }
      },
      0,
      -sign * angle,
    );
    b.box(beam, sign * 2.856, 2.551, 0, 0.148, 0.223, 4.781);
    b.box(slate, sign * 3.014, 2.581, 0, 0.19, 0.074, 4.919);
    b.box(slate, sign * 3.102, 2.654, 0, 0.033, 0.117, 4.919);
    for (const z of [-2.09, -1.04, 0, 1.04, 2.09]) {
      b.box(oak, sign * 2.718, 2.419, z, 0.547, 0.114, 0.13, sign * 0.628);
      b.box(brass, sign * 3.125, 2.625, z, 0.02, 0.129, 0.049);
    }
    b.at(sign * 2.688, 0, -2.09, () => {
      b.taper(slate, 0.218, 0.067, 2.364, 0.067, 9);
      b.box(slate, sign * 0.167, 2.428, 0, 0.458, 0.117, 0.119, sign * 0.617);
      for (const h of [0.343, 1.456, 2.281]) b.taper(brass, h, 0.078, h + 0.037, 0.078, 9);
    });
  }
  for (let i = -5; i <= 5; i++) b.disc(c.tiles[(i + 5) % 3], 0, 4.752, i * 0.465, 0.168, 0.461, 8);
  b.at(chimney.x, 0, chimney.z, () => {
    b.box(0xb95d40, 0, 4.129, 0, 0.579, 1.615, 0.642);
    for (let i = 0; i < 4; i++) {
      b.box(0xef9963, i % 2 ? 0.113 : -0.111, 3.959 + 0.209 * i, 0.322, 0.268, 0.136, 0.018);
      b.box(0x924635, -0.289, 4.014 + 0.196 * i, i % 2 ? 0.13 : -0.13, 0.018, 0.131, 0.278);
    }
    b.box(beam, 0, 4.767, 0, 0.684, 0.095, 0.747);
    b.box(0xed9160, 0, 4.952, 0, 0.748, 0.2, 0.801);
    b.box(dark, 0, 5.052, 0, 0.526, 0.018, 0.55);
  });
}

// A coloured enamel plaque above the lintel also identifies the door from the road.
function nameplate(house) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#' + house.accent.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 640, 144);
  const patina = ctx.createLinearGradient(0, 0, 0, 144);
  patina.addColorStop(0, '#fff7d458');
  patina.addColorStop(0.46, '#fff7d408');
  patina.addColorStop(1, '#370d0966');
  ctx.fillStyle = patina;
  ctx.fillRect(0, 0, 640, 144);
  ctx.fillStyle = ctx.strokeStyle = '#fff1bc';
  ctx.lineWidth = 5;
  ctx.strokeRect(9, 9, 622, 126);
  ctx.lineWidth = 1.75;
  ctx.strokeRect(17, 17, 606, 110);
  for (const x of [39, 601])
    for (const y of [38, 106]) {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, turn);
      ctx.fill();
    }
  ctx.shadowColor = '#3a1611c4';
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 3;
  ctx.font = 'bold 86px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(house.name, 320, 77, 512);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95, 0.44),
    new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x777777 }),
  );
  mesh.position.set(-0.956, 2.783, 2.328);
  return mesh;
}

export function cottage(variant = 0, house) {
  const b = new Builder();
  const c = { ...cottages[variant % cottages.length] };
  if (house) {
    c.wall = house.wall;
    c.doors = house.accent;
    b.box(beam, -0.956, 2.783, 2.189, 2.056, 0.528, 0.265);
    if (['bakery', 'flowers', 'fishing'].includes(house.id)) {
      for (let j = -3; j <= 3; j++) {
        const x = 1.218 + j * 0.289,
          color = j % 2 ? ivory : house.accent;
        b.at(x, 2.414, 2.55, () => b.box(color, 0, 0, 0, 0.289, 0.076, 0.9), 0, 0, 0.38);
        b.disc(color, x, 2.251, 2.965, 0.144, 0.094);
      }
    }
    if (house.id === 'cabin') {
      for (let i = 0; i < 8; i++) {
        const y = 0.6 + i * 0.266;
        b.box(i % 2 ? oak : 0xb97c4c, 0, y, 0, 5.19, 0.241, 4.18);
      }
    }
  }
  b.finish = finish.plaster;
  b.box(c.wall, 0, 1.584, 0, 5.038, 2.454, 4.1);
  b.finish = finish.stone;
  b.box(0xaf8c76, 0, -0.22, 0, 5.117, 1.178, 4.182);
  for (let face = 0; face < 4; face++) {
    const count = face % 2 ? 7 : 9,
      width = face % 2 ? 4.19 : 5.17;
    b.at(
      0,
      0,
      0,
      () => {
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < count + j; i++) {
            const step = width / count,
              lo = Math.max(0, i - j * 0.5),
              hi = Math.min(count, i + 1 - j * 0.5);
            b.box(
              stones[(3 * i + j + face) % 5],
              (lo + hi) * step * 0.5 - width / 2,
              0.191 - j * 0.328,
              face % 2 ? 2.557 : 2.092,
              (hi - lo) * step - 0.019,
              0.304,
              0.063,
            );
          }
      },
      (face * PI) / 2,
    );
  }
  b.finish = finish.auto;
  b.box(beam, 0, 0.411, 0, 5.198, 0.12, 4.262);
  b.box(beam, 0, 2.735, 0, 5.21, 0.202, 4.275);
  for (const sign of [-1, 1]) {
    b.at(
      0,
      0,
      sign * 2.05,
      () => {
        for (const side of [-1, 1]) {
          b.box(beam, side * 2.482, 1.542, 0, 0.214, 2.315, 0.224);
          b.box(oak, side * 1.644, 3.116, 0.079, 1.045, 0.132, 0.19, -0.603 * side);
          b.box(beam, side * 1.034, 3.305, 0.049, 0.128, 0.928, 0.181);
          b.box(beam, side * 2.19, 2.344, 0.029, 0.129, 1.018, 0.136, -0.752 * side);
        }
        if (house?.id === 'clock' && sign > 0) b.at(0, 3.469, 0.05, () => dial(b));
        else roundWindow(b, 0, 3.469, 0.05, 0.422, ivory);
        b.box(beam, 0.091, 1.563, 0.008, 0.129, 2.25, 0.143);
        b.at(1.218, 1.599, 0.031, () => storefront(b, sign > 0 ? house?.id : null, c));
        if (sign > 0) {
          b.at(-0.956, 0, 0, () => door(b, c.doors));
          lantern(b, -1.926, 1.848, 0.145);
          b.at(-2.337, 0.14, 0.198, () => ivy(b, 9, c.flower));
        } else b.at(-1.118, 1.599, 0.031, () => windowBox(b, c.doors, false));
      },
      sign > 0 ? 0 : PI,
    );
    b.at(
      2.519 * sign,
      0,
      0,
      () => {
        b.box(beam, 0, 1.543, 0.036, 0.171, 2.35, 0.143);
        for (const side of [-1, 1]) {
          b.at(side * 0.985, 1.601, 0, () => windowBox(b, 0, side === sign, c.flower));
          b.box(beam, side * 1.803, 2.377, 0.079, 0.134, 0.854, 0.143, -0.752 * side);
        }
        b.at(1.744, 0.075, 0.147, () => ivy(b, sign > 0 ? 11 : 6, c.flower));
      },
      (PI / 2) * sign,
    );
  }
  cottageRoof(b, c);
  const root = new THREE.Group();
  root.userData.chimney = chimney.clone();
  if (house && typeof document !== 'undefined') root.add(nameplate(house));
  root.add(b.mesh());
  return root;
}

export function lighthouse() {
  const b = new Builder();
  roundFoundation(b, 2.526);
  const radius = (y) => 2.452 - (y - 1) * 0.115;
  for (let j = 0; j < 5; j++) {
    const y = 0.979 + 1.787 * j;
    b.taper(j % 2 ? 0xc4493e : 0xf2ecdc, y, radius(y), y + 1.787, radius(y + 1.787), 24);
  }
  b.at(0, 0, 2.47, () => door(b, 0x307486, slate));
  for (const sign of [-1, 1]) {
    const a = 0.477 * sign;
    b.at(2.421 * sin(a), 1.74, 2.421 * cos(a), () => lantern(b, 0, 0, 0.092), a);
  }
  for (let i = 0; i < 12; i++) {
    const y = 1.843 + i * 0.598,
      a = PI * 0.5 + (i * PI) / 3;
    const r = radius(y);
    b.at(sin(a) * r, y, cos(a) * r, () => roundWindow(b, 0, 0, 0.035, 0.298, brass), a, 0, -0.114);
  }
  b.taper(slate, 9.718, 1.515, 10.229, 2.163);
  balcony(b, 2.128, 10.379, 0xd6422e, slate, 16);
  b.taper(slate, 10.353, 1.388, 10.825, 1.328, 12);
  b.taper(brass, 10.758, 1.35, 10.887, 1.35, 12);
  b.taper(0xffd564, 10.859, 1.207, 12.267, 1.207, 12);
  b.ring(12, 1.209, () => {
    b.box(slate, 0, 11.53, 0, 0.124, 1.48, 0.128);
  });
  b.ring(
    12,
    1.171,
    () => {
      b.box(0xffeba8, -0.098, 11.721, 0, 0.179, 0.685, 0.022, -0.134);
      b.box(slate, 0, 12.016, 0.021, 0.612, 0.038, 0.075);
    },
    PI / 12,
  );
  b.taper(slate, 12.213, 1.397, 12.426, 1.629, 12);
  b.taper(0xb52e29, 12.423, 1.709, 12.534, 1.709, 12);
  b.taper(0xe74332, 12.527, 1.712, 13.323, 0.25, 12);
  b.taper(brass, 13.317, 0.184, 14.321, 0.032, 8);
  b.orb(brass, 0, 13.533, 0, 0.246);
  const root = new THREE.Group();
  // A softly edged rotating cone through the mist, fading before the far end.
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 3.7, 42, 24, 1, true).translate(0, -21, 0).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { power: { value: 0 } },
      vertexShader: `varying vec3 n, eye;
        varying float along;
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.);
          along=position.z/42.;
          n=normalMatrix*normal;
          eye=-mv.xyz;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `varying vec3 n, eye;
        varying float along;
        uniform float power;
        void main(){
          float edge=smoothstep(0.,.76,dot(normalize(n),normalize(eye)));
          float fade=1.-smoothstep(0.,1.,along);
          gl_FragColor=vec4(1.,.84,.52,power*edge*fade*fade);
        }`,
    }),
  );
  lens.name = '灯塔光束';
  lens.position.y = 11.54;
  lens.rotation.order = 'YXZ';
  lens.rotation.x = 0.11;
  root.add(b.mesh(), lens);
  root.userData.update = (t, { fog, night, rain }, player) => {
    const visibility = Math.max(fog, night, rain * 0.8);
    const distance = hypot(player.x - root.position.x, player.z - root.position.z);
    lens.visible = visibility > 0.02 && distance < 96;
    lens.rotation.y = t * 0.63;
    lens.material.uniforms.power.value =
      visibility * 0.57 * Math.exp(-((distance * (0.01 + fog * 0.023)) ** 2));
  };
  return root;
}
