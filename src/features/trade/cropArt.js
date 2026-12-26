import {
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  MeshLambertMaterial,
  Matrix4,
  Object3D,
  Vector3,
} from 'three';
import { Sculpture } from '../../render/art.js';
import { TAU, sin, cos } from '../../shared/math.js';

// The small secondary stems grow from the foot of a mature plant. Their faces
// are furled at the base with a brighter broken rim and a darker midrib.
const blooms = {
  wildflower: [0.47, 0.156, 7, 0xca4669, 0xffbcb5],
  hibiscus: [0.65, 0.202, 5, 0xe22e32, 0xff9966],
  sunflower: [1.16, 0.277, 13, 0xea6810, 0xffdd30],
  daisy: [0.724, 0.175, 11, 0xeab799, 0xffffef],
  rose: [0.727, 0.182, 8, 0xb1173a, 0xff7387],
};
const green = 0x578538;
function blossom(id) {
  const o = new Sculpture(),
    color = new Color();
  const [height, r, n, base, rim] = blooms[id];
  const sun = id === 'sunflower',
    rose = id === 'rose';
  for (const side of [-1, 1]) {
    const x = side * r * 1.25,
      y = height * (side < 0 ? 0.85 : 1),
      z = r * 0.72 * side;
    const tilt = sun ? 0.98 : 0.39,
      yaw = side * 0.4;
    const stem = [0, y * 0.34, 0];
    o.beam('stem', green, [0, -0.05, 0], stem, 0.02);
    o.beam('stem', green, stem, [x, y, z], sun ? 0.025 : 0.017);
    o.part('peb', 0x74aa38, x * 0.55, y * 0.613, z * 0.55, 0.078, 0.035, 0.24, -0.52, yaw);
    function point(u, v, h, rgb) {
      const w = v * cos(tilt) - h * sin(tilt);
      o.pos.push(
        x + r * (u * cos(yaw) + w * sin(yaw)),
        y + r * (v * sin(tilt) + h * cos(tilt)),
        z + r * (w * cos(yaw) - u * sin(yaw)),
      );
      color.set(rgb);
      o.col.push(color.r, color.g, color.b);
    }
    for (let j = 0; j < (rose ? 2 : 1); j++) {
      const width = (rose ? 3.92 : 2.87) / n,
        radius = j === 1 ? 0.625 : 1;
      for (let k = 0; k < n; k++) {
        const angle = (k * TAU) / n + j * 0.32;
        const tip = (rose ? 0.58 : 0.16) + sin(k * 4.63) * 0.117;
        const offset = o.pos.length / 3;
        function petal(u, v, h, rgb) {
          point(
            (v * sin(angle) + u * width * cos(angle)) * radius,
            (v * cos(angle) - u * width * sin(angle)) * radius,
            h + j * 0.22,
            rgb,
          );
        }
        petal(0, 0.16, 0, base);
        petal(-1, 0.67, 0.17, rim);
        petal(-0.65, 0.91, tip + 0.09, rim);
        petal(0, 1 + sin(k * 2.79) * 0.064, tip, rim);
        petal(0.65, 0.91, tip + 0.09, rim);
        petal(1, 0.67, 0.17, rim);
        petal(0, 0.57, 0.02, base);
        for (let i = 0; i < 6; i++) o.idx.push(offset + 6, offset + i, offset + ((i + 1) % 6));
      }
    }
    // A convex seed head follows the same tilt as the petals. Each little
    // floret has a bright raised tip and a shaded edge, even in winter fog.
    const pollen = sun ? 0x9d4f16 : 0xf5930a;
    const core = o.pos.length / 3;
    point(0, 0, 0.259, pollen);
    const count = sun ? 16 : 11;
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count;
      const a = sin(angle),
        b = cos(angle);
      const k = core + 1 + i * 3,
        l = core + 1 + ((i + 1) % count) * 3;
      point(a * 0.218, b * 0.218, 0.207, sun ? 0x71351a : 0xffbd19);
      point(a * 0.304, b * 0.304, 0.158, i % 2 ? pollen : sun ? 0xffbb31 : 0xffeb72);
      point(a * 0.371, b * 0.371, 0.003, sun ? 0x602719 : 0xca5317);
      o.idx.push(core, k, l, k, k + 1, l, l, k + 1, l + 1, k + 1, k + 2, l + 1, l + 1, k + 2, l + 2);
    }
    for (let i = 0; i < (sun ? 23 : 11); i++) {
      const angle = 2.4 * i,
        rad = 0.276 * Math.sqrt(i / (sun ? 23 : 11));
      const a = sin(angle) * rad,
        b = cos(angle) * rad,
        k = o.pos.length / 3;
      const h = 0.259 - rad * 0.343;
      point(a, b, h + 0.077, i % 3 ? 0xffdd56 : 0xfff7bc);
      for (let j = 0; j < 3; j++) {
        point(a + 0.059 * sin((j * TAU) / 3), b + 0.059 * cos((j * TAU) / 3), h - 0.016, pollen);
        o.idx.push(k, k + 1 + j, k + 1 + ((j + 1) % 3));
      }
    }
    if (id === 'hibiscus') {
      const pistil = [x, y + 0.146, z - 0.052];
      o.beam('stem', 0xffbd4e, [x, y, z], pistil, 0.011);
      o.part('peb', 0xffdd66, ...pistil, 0.029);
    }
  }
  return o;
}
function reeds() {
  const o = new Sculpture();
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4,
      x = 0.19 * sin(a),
      z = 0.19 * cos(a),
      y = 1.37 - 0.118 * i;
    o.beam('stem', 0x94a542, [x * 0.35, -0.07, z * 0.35], [x, y, z], 0.023);
    o.part('beam', 0xbf6f2d, x, y, z, 0.068, 0.286, 0.068);
    for (let k = 0; k < 6; k++) {
      const b = k * 2.4;
      o.part(
        'peb',
        k % 2 ? 0xffefc7 : 0xf4cd89,
        x + 0.048 * cos(b),
        y + 0.026 + k * 0.038,
        z + 0.048 * sin(b),
        0.047,
        0.11,
        0.047,
        0,
        b,
        -0.43,
      );
    }
  }
  return o;
}
function stalks() {
  const o = new Sculpture();
  for (let i = 0; i < 4; i++) {
    const a = 2.4 * i,
      x = 0.09 * sin(a),
      z = 0.09 * cos(a),
      h = 0.309 - i * 0.042;
    o.beam('disc', 0xb58a37, [x * 0.44, -0.05, z * 0.44], [x, h, z], 0.022);
    o.part('disc', 0xffeaad, x, h, z, 0.026, 0.028, 0.026);
    o.part('peb', i % 2 ? 0xa6a342 : 0x839638, x * 1.72, h * 0.5, z * 1.72, 0.081, 0.03, 0.184, -0.26, a);
  }
  return o;
}

// Only build a species when a player first gets close. The entire two-player
// area shares one dynamic buffer per visible species and one for cut stems.
export function cropArt(root) {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const batches = new Map(),
    pose = new Object3D(),
    point = new Vector3(),
    tree = new Matrix4();
  function batch(id) {
    if (batches.has(id)) return batches.get(id);
    let mesh;
    if (id === 'apple') mesh = new InstancedMesh(root.geometry, root.material, 128);
    else {
      const art = id === 'stubble' ? stalks() : id === 'cattail' ? reeds() : blossom(id);
      const geometry = art.geo().deleteAttribute('normal');
      geometry.computeVertexNormals();
      mesh = new InstancedMesh(geometry, material, 128);
      mesh.receiveShadow = true;
    }
    mesh.name = '采集细节 · ' + id;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    batches.set(id, mesh);
    root.add(mesh);
    return mesh;
  }
  function begin() {
    for (const mesh of batches.values()) mesh.count = 0;
  }
  function end() {
    for (const mesh of batches.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function put(mesh, x, y, z, yaw, size) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    pose.position.set(x, y, z);
    pose.rotation.y = yaw;
    pose.scale.setScalar(size);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++, pose.matrix);
  }
  function add(plant, picked, fade, time) {
    const { id, x, y, z, m, i, size } = plant;
    if (id === 'apple') {
      if (picked) return;
      // One small highlight per remaining fruit group, following tree sway.
      const anchors = m.geometry.userData.fruit;
      if (!anchors) return;
      m.getMatrixAt(i, tree);
      const mesh = batch(id);
      for (let k = 0; k < 3; k++) {
        if (m.instanceColor.getComponent(i, k) < 0) continue;
        point.fromArray(anchors[k * 4]).applyMatrix4(tree);
        put(
          mesh,
          point.x + 0.082 * (point.x - x),
          point.y - 0.248 * size,
          point.z + 0.082 * (point.z - z),
          time + k,
          fade * (0.69 + 0.14 * sin(time * 4.1 + k)),
        );
      }
      return;
    }
    const a = m.instanceMatrix.array;
    const yaw = Math.atan2(a[i * 16 + 8], a[i * 16 + 10]);
    const taller = picked && (id === 'sunflower' || id === 'cattail');
    put(
      batch(picked ? 'stubble' : id),
      x,
      y,
      z,
      yaw + 0.046 * sin(time * 2 + x),
      size * fade * (taller ? 1.55 : 1),
    );
  }
  return { begin, end, add };
}
