import * as T from 'three';
import { keepInView } from './sight.js';

const cache = new Map();
function shape(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const geometry = {
    box: () => new T.BoxGeometry(),
    orb: () => new T.SphereGeometry(1, 10, 7),
    peb: () => new T.IcosahedronGeometry(1, 0),
    ball: () => new T.DodecahedronGeometry(1, 0),
    leaf: () => new T.IcosahedronGeometry(1, 1),
    disc: () => new T.CylinderGeometry(1, 1, 1, 10),
    beam: () => new T.CylinderGeometry(0.7, 1, 1, 8),
    cap: () => new T.CylinderGeometry(0.09, 1, 1, 10),

    stem: () => new T.CylinderGeometry(1, 1, 1, 4, 1, true),
  }[kind]();
  if (['ball', 'leaf', 'peb'].includes(kind)) {
    const v = new T.Vector3(),
      n = new T.Vector3(),
      { normal, position } = geometry.attributes;
    for (let i = 0; i < normal.count; i++) {
      n.fromBufferAttribute(normal, i)
        .lerp(v.fromBufferAttribute(position, i), kind === 'peb' ? 0.22 : 0.54)
        .normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  cache.set(kind, geometry);
  return geometry;
}
const up = new T.Vector3(0, 1, 0);
const matte = new T.MeshLambertMaterial({ vertexColors: true });
matte.onBeforeCompile = keepInView;
export class Sculpture {
  pos = [];
  col = [];
  norm = [];
  idx = [];
  part(kind, color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const g = shape(kind),
      { normal, position } = g.attributes;
    const M = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      rx?.isQuaternion ? rx : new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
      new T.Vector3(sx, sy, sz),
    );
    const N = new T.Matrix3().getNormalMatrix(M),
      v = new T.Vector3(),
      base = this.pos.length / 3;
    const c = new T.Color(color);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(M);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(N);
      this.norm.push(v.x, v.y, v.z);
      const f = ['leaf', 'ball', 'cap', 'peb'].includes(kind) ? 1 + 0.24 * position.getY(i) : 1;
      this.col.push(c.r * f, c.g * f, c.b * f);
      if (!g.index) this.idx.push(base + i);
    }
    if (g.index) for (const i of g.index.array) this.idx.push(base + i);
    return this;
  }
  beam(kind, color, a, b, r, d = r) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      dir = B.clone().sub(A),
      p = A.add(B).multiplyScalar(0.5);
    return this.part(
      kind,
      color,
      p.x,
      p.y,
      p.z,
      r,
      dir.length(),
      d,
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
  }
  geo() {
    const g = new T.BufferGeometry();
    for (const [attr, data] of Object.entries({ position: this.pos, normal: this.norm, color: this.col }))
      g.setAttribute(attr, new T.Float32BufferAttribute(data, 3));
    g.setIndex(this.idx);
    return g;
  }
  mesh(shadow = true, mat = matte) {
    const m = new T.Mesh(this.geo(), mat);
    m.receiveShadow = true;
    m.castShadow = shadow;
    return m;
  }
}
// Group by distance and geometry. Instancing keeps the flower fields and forests cheap.
export function batches(scene) {
  const sets = new Map(),
    chunks = [];
  function put(geo, x, y, z, s = 1, yaw = 0, dist = 100, shadow = true, tint = 0xffffff, sy = s, sz = s) {
    if (!sets.has(geo)) sets.set(geo, new Map());
    const group = sets.get(geo),
      size = dist > 60 ? 42 : 18,
      id = [Math.floor(x / size), Math.floor(z / size), dist, shadow].join(':');
    if (!group.has(id)) group.set(id, { dist, shadow, data: [] });
    group.get(id).data.push([x, y, z, s, yaw, tint, sy, sz]);
  }
  function finish(prepare) {
    const M = new T.Matrix4(),
      c = new T.Color();
    for (const [geo, group] of sets)
      for (const { dist, shadow, data } of group.values()) {
        const m = new T.InstancedMesh(geo, matte, data.length);
        data.forEach(([x, y, z, s, yaw, color, sy, sz], i) => {
          M.makeRotationY(yaw)
            .scale(new T.Vector3(s, sy, sz))
            .setPosition(x, y, z);
          m.setMatrixAt(i, M);
          m.setColorAt(i, c.set(color));
        });
        m.computeBoundingSphere();
        m.castShadow = shadow;
        m.receiveShadow = true;
        prepare?.(m, geo);
        scene.add(m);
        chunks.push([m, dist, shadow ? dist : dist * 0.7]);
      }
    sets.clear();
    return (cam, lowPower) => {
      // Past this range the exponential haze already hides 99.8% of the colour.
      const limit = scene.fog?.isFogExp2 ? 2.5 / scene.fog.density : Infinity;
      for (const [m, fullRange, reducedRange] of chunks) {
        const { center, radius } = m.boundingSphere;
        const range = lowPower ? reducedRange : fullRange;
        m.visible = cam.distanceToSquared(center) < (Math.min(range, limit) + radius) ** 2;
      }
    };
  }
  return { put, finish };
}
