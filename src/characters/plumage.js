import * as T from 'three';
import { sin, cos, seed } from '../shared/math.js';
// Fine streaks stay fixed to the moving part. Fade before the projected
// fibre size falls below a pixel to avoid sparkling at a distance.
export const coat = new T.MeshLambertMaterial({ vertexColors: true });
coat.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 furPos;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n furPos=position;');
  shader.fragmentShader =
    'varying vec3 furPos;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
    vec3 strand=furPos*vec3(431.,68.,327.);
    float detail=1.-smoothstep(.4,4.,length(fwidth(strand)));
    float coarse=sin(dot(furPos,vec3(74.,31.,-67.))+.55*sin(furPos.y*45.));
    float bend = sin(strand.y + sin(2.*strand.y+.57*strand.x));
    float grain=sin(1.77*strand.x+strand.z+1.4*coarse+.8*bend)*sin(strand.y+.67*strand.z+coarse);
    float guard=sin(strand.z*2.7+.42*strand.y+sin(strand.x*1.41));
    diffuseColor.rgb*=1.+detail*(.124*grain+.022*coarse+.063*guard);
  `,
    );
};
function meshData(points, colors, triangles, normals) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(triangles);
  if (normals) g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  else g.computeVertexNormals();
  return g;
}
// Short tufts inherit the ellipsoid's normals and shadow pass.
export function fringe(g, color, density, length) {
  const { position, normal } = g.attributes;
  const random = seed(position.count * 53 + density);
  const dir = new T.Vector3(),
    p = new T.Vector3(),
    edge = new T.Vector3(),
    rgb = new T.Color(color);
  const pos = [],
    norm = [],
    colors = [],
    idx = [];
  for (let i = 0; i < density; i++) {
    const j = Math.floor(random() * position.count);
    p.fromBufferAttribute(position, j);
    dir.fromBufferAttribute(normal, j);
    const s = length * (0.52 + 0.56 * random());
    edge
      .set(dir.z, 0.18 * random(), -dir.x)
      .normalize()
      .multiplyScalar(s * 0.22);
    const k = 0.6 + random() * 0.43;
    for (const sign of [-1, 1, 0]) {
      const f = sign ? k : k + 0.29;
      const l = sign ? -s * 0.16 : s * 0.59;
      pos.push(
        p.x + dir.x * l + sign * edge.x + (sign ? 0 : (random() - 0.5) * s * 0.51),
        p.y + dir.y * l + sign * edge.y - (sign ? 0 : s * 0.55),
        p.z + dir.z * l + sign * edge.z - (sign ? 0 : s * 0.28),
      );
      norm.push(dir.x, dir.y, dir.z);
      colors.push(rgb.r * f, rgb.g * f, rgb.b * f);
    }
    idx.push(3 * i, 3 * i + 1, 3 * i + 2, 3 * i, 3 * i + 2, 3 * i + 1);
  }
  return meshData(pos, colors, idx, norm);
}
// Each lobe has radiating veins, a dark scalloped margin and a row of spots.
export function butterflyWing(tip, base, edge) {
  const pos = [],
    col = [],
    idx = [];
  const veins = [0.015, 0.051, 0.095, 0.16, 0.31, 0.48, 0.65, 0.77, 0.82, 0.88, 0.92, 0.98, 1];
  const pigment = [tip, base, edge, 0xfff4cb].map((c) => new T.Color(c));
  const tint = new T.Color();
  for (const back of [true, false])
    for (const face of [-1, 1]) {
      const count = back ? 5 : 7;
      for (let j = 0; j <= count * 6; j++) {
        const t = j / (count * 6),
          turn = back ? -1.36 + 1.32 * t : -0.23 + 1.22 * t;
        const scallop = sin((j * Math.PI) / 6) ** 2;
        const span = back
          ? 0.064 + 0.064 * sin(t * Math.PI) ** 0.54
          : 0.068 + 0.145 * sin(t * Math.PI) ** 0.64 * (0.68 + 0.52 * t);
        for (const [k, r] of veins.entries()) {
          const u = r * span * (1 + 0.027 * scallop),
            a = turn - 0.12 * (1 - r),
            n = pos.length / 3;
          const x = u * cos(a),
            z = u * sin(a) + (back ? -0.02 : 0.009);
          pos.push(x, 0.023 * r * (1 - r) + 0.003 * r * scallop + face * 0.00034 - (back ? 0.002 : 0), z);
          tint.copy(pigment[1]).lerp(pigment[0], (back ? 0.25 : 0.54) * r + 0.33 * t);
          const dark = r > 0.8 || k < 2 || j === 0 || j === count * 6;
          if (dark) tint.copy(pigment[2]);
          if (!dark && j % 6 === 0) tint.lerp(pigment[2], 0.89);
          if ((k === 9 && j % 6 === 3) || (k === 11 && j % 6 === 2)) tint.copy(pigment[3]);
          if (back && j > 8 && j < 17 && (k === 5 || k === 6))
            tint.copy(j > 10 && j < 15 ? pigment[2] : pigment[3]);
          const glow = 0.73 + scallop * 0.35;
          col.push(tint.r * glow, tint.g * glow, tint.b * glow);
          if (!j || !k) continue;
          const prev = n - veins.length;
          if (face > 0) idx.push(prev - 1, n - 1, n, prev - 1, n, prev);
          else idx.push(prev - 1, prev, n, prev - 1, n, n - 1);
        }
      }
    }
  return meshData(pos, col, idx);
}
// A cambered, tapered vane with a raised shaft and staggered barbs.
export function vane(x, y, z, dx, dy, dz, width, color, tilt = 0) {
  const points = [],
    col = [],
    idx = [],
    c = new T.Color(color);
  const len = Math.hypot(dx, dz);
  for (const face of [1, -1])
    for (let i = 0; i <= 7; i++) {
      const u = i / 7,
        w = width * (0.07 + 0.93 * sin(Math.PI * u) ** 0.58);
      for (let j = -2; j <= 2; j++) {
        const n = points.length / 3,
          side = j * w * 0.5;
        const arch = w * (0.19 - 0.073 * j * j + face * 0.125);
        const along = u + 0.015 * Math.abs(j) * (i === 7 ? 0 : 1);
        points.push(
          x + dx * along + ((side * dz) / len) * cos(tilt),
          y + dy * along + arch + side * sin(tilt),
          z + dz * along - ((side * dx) / len) * cos(tilt),
        );
        const l = (j === 0 ? 1.16 : Math.abs(j) === 2 ? 0.72 : 0.93) * (0.67 + 0.4 * u);
        col.push(c.r * l, c.g * l, c.b * l);
        if (i && j > -2) {
          if (face > 0) idx.push(n - 6, n - 1, n, n - 6, n, n - 5);
          else idx.push(n - 6, n, n - 1, n - 6, n - 5, n);
        }
      }
    }
  return meshData(points, col, idx);
}
