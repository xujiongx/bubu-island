import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const sides = [-1, 1];
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const { sin, cos, PI } = Math;
const { clamp, damp } = THREE.MathUtils;

// Each moving part is drawn in one pass, including the seams, pads and face.
function sculpt() {
  const pieces = new Map();
  function joint(parent, x = 0, y = 0, z = 0) {
    const node = new THREE.Group();
    node.position.set(x, y, z);
    parent.add(node);
    pieces.set(node, []);
    return node;
  }
  function add(node, shape, color, x = 0, y = 0, z = 0, tilt = 0, yaw = 0, roll = 0) {
    const base = new THREE.Color(color);
    const stripe = shape.attributes.trim && new THREE.Color(0xffce59);
    const { position } = shape.attributes;
    const colors = new Float32Array(position.count * 3);
    if (!shape.index) shape.setIndex(Array.from({ length: position.count }, (_, i) => i));
    for (let i = 0; i < position.count; ++i) {
      const light = 1 + shape.attributes.normal.getY(i) * 0.17;
      const rgb = shape.attributes.trim?.getX(i) ? stripe : base;
      colors[i * 3] = rgb.r * light;
      colors[i * 3 + 1] = rgb.g * light;
      colors[i * 3 + 2] = rgb.b * light;
    }
    shape.deleteAttribute('trim');
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    shape.rotateX(tilt).rotateY(yaw).rotateZ(roll).translate(x, y, z);
    pieces.get(node).push(shape);
  }
  function oval(node, color, x, y, z, a, b, c, tilt = 0, yaw = 0, roll = 0, n = 12, taper = 0) {
    const shape = new THREE.SphereGeometry(1, n, Math.max(6, (n * 0.625) | 0));
    if (taper) {
      // Keep the cheeks and belly plump without a seam at the equator.
      const { position, normal } = shape.attributes;
      for (let i = 0; i < position.count; ++i) {
        const u = position.getX(i),
          v = position.getY(i),
          w = position.getZ(i);
        const radius = 1 - taper * v;
        position.setXYZ(i, u * radius, v, w * radius);
        normal.setXYZ(i, u, v * radius + taper * (u * u + w * w), w);
      }
    }
    add(node, shape.scale(a, b, c), color, x, y, z, tilt, yaw, roll);
  }
  function box(node, color, x, y, z, width, height, depth, round, tilt = 0, yaw = 0, roll = 0) {
    add(
      node,
      new RoundedBoxGeometry(width, height, depth, width > 0.25 ? 2 : 1, round),
      color,
      x,
      y,
      z,
      tilt,
      yaw,
      roll,
    );
  }
  function cord(node, color, radius, ...points) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => vec(...p)));
    add(node, new THREE.TubeGeometry(curve, 4 * points.length, radius, 7), color);
  }
  function finish() {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
    for (const [node, shapes] of pieces) {
      if (!shapes.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(shapes), material);
      mesh.castShadow = mesh.receiveShadow = true;
      node.add(mesh);
    }
    pieces.clear();
  }
  return { joint, add, oval, box, cord, finish };
}

/** Feet at the origin, nose toward +Z. The world supplies heading and elevation. */
export function createBear() {
  const { joint, add, oval, box, cord, finish } = sculpt();
  const fur = 0xc97a43,
    cinnamon = 0xae5e35,
    honey = 0xdd8c4c,
    cream = 0xffe6b9;
  const cocoa = 0x462329,
    blush = 0xff947b,
    red = 0xea392e,
    cherry = 0xb92126;
  const leather = 0x874022,
    tan = 0xe99840,
    gold = 0xffca53;
  const root = new THREE.Group();
  root.name = '布布';
  const hips = joint(root, 0, 0.39, 0);
  const torso = joint(hips);
  const head = joint(torso, 0, 0.925, 0.028);
  const pack = joint(torso, 0, 0.217, -0.407);
  const arms = [],
    legs = [],
    eyes = [];

  oval(torso, fur, 0, 0.186, 0, 0.389, 0.407, 0.316, 0, 0, 0, 24, 0.14);
  oval(torso, cream, 0, 0.139, 0.216, 0.256, 0.269, 0.125, 0.04, 0, 0, 20);
  oval(hips, honey, 0, -0.126, -0.351, 0.114, 0.113, 0.123, 0, 0, 0, 16);

  // Round face and two little locks of fur on the crown.
  oval(head, fur, 0, 0, 0, 0.559, 0.462, 0.495, 0, 0, 0, 36, 0.115);
  oval(head, honey, -0.025, 0.446, 0.056, 0.071, 0.089, 0.097, -0.52, 0, -0.77, 16, 0.34);
  oval(head, honey, 0.059, 0.437, 0.058, 0.05, 0.074, 0.076, -0.37, 0, -0.9, 14, 0.43);
  oval(head, cream, 0, -0.128, 0.452, 0.207, 0.152, 0.097, 0.19, 0, 0, 24);
  oval(head, cocoa, 0, -0.078, 0.55, 0.077, 0.051, 0.042, 0, 0, 0, 20, -0.23);
  oval(head, 0xd89a78, -0.021, -0.058, 0.586, 0.021, 0.008, 0.007, 0, 0, 0.12);
  cord(head, cocoa, 0.011, [0, -0.107, 0.549], [0, -0.13, 0.551], [0, -0.156, 0.55]);

  for (const side of sides) {
    const s = (x) => x * side;
    oval(head, 0xb96838, s(0.414), 0.352, -0.044, 0.192, 0.19, 0.132, -0.11, s(0.34), 0, 24);
    oval(head, 0x914226, s(0.442), 0.365, 0.048, 0.129, 0.126, 0.043, -0.11, s(0.34), 0, 20);
    oval(head, 0xffb17e, s(0.452), 0.366, 0.078, 0.098, 0.097, 0.02, -0.11, s(0.34), 0, 18);
    const eye = joint(head, s(0.228), 0.006, 0.449);
    eye.rotation.y = s(0.345);
    eyes.push(eye);
    oval(eye, 0x301b1d, 0, 0, 0, 0.057, 0.071, 0.029, 0, 0, 0, 18);
    oval(eye, 0xffffff, -0.013, 0.025, 0.025, 0.017, 0.018, 0.009);
    oval(eye, 0xffce91, 0.019, -0.032, 0.023, 0.008, 0.008, 0.006);
    oval(head, blush, s(0.318), -0.113, 0.408, 0.08, 0.041, 0.019, 0.16, s(0.53), s(0.04), 16);
    cord(
      head,
      cocoa,
      0.011,
      [0, -0.152, 0.55],
      [s(0.032), -0.18, 0.541],
      [s(0.067), -0.179, 0.537],
      [s(0.088), -0.16, 0.539],
    );

    const arm = joint(torso, s(0.337), 0.353, 0);
    arms.push(arm);
    oval(arm, fur, 0, -0.182, 0.025, 0.136, 0.236, 0.145, -0.13, 0, 0, 20, 0.18);
    oval(arm, cinnamon, 0, -0.36, 0.13, 0.068, 0.018, 0.052, -0.89);
    const leg = joint(hips, s(0.174), 0, 0);
    legs.push(leg);
    oval(leg, cinnamon, 0, -0.152, 0, 0.149, 0.202, 0.147, 0, 0, 0, 16);
    oval(leg, fur, 0, -0.246, 0.046, 0.152, 0.145, 0.198, 0, 0, 0, 18);
    oval(leg, 0x89442a, 0, -0.37, 0.023, 0.083, 0.021, 0.072);
    for (let toe = -1; toe <= 1; toe++) {
      oval(
        leg,
        0x89442a,
        toe * 0.055,
        -0.366,
        0.135 - Math.abs(toe) * 0.021,
        0.026,
        0.013,
        0.03,
        -0.42,
        0,
        0,
        8,
      );
    }
  }

  // Soft double-folded neckerchief, tied to one side.
  oval(torso, cherry, 0, 0.461, 0, 0.403, 0.118, 0.353, -0.04, 0, 0.04, 24);
  oval(torso, red, 0, 0.502, 0, 0.422, 0.116, 0.365, 0.016, 0, -0.018, 24);
  oval(torso, red, 0, 0.421, 0.308, 0.221, 0.139, 0.048, -0.08, 0, 0.02, 20, -0.39);
  oval(torso, red, 0.373, 0.477, -0.198, 0.106, 0.098, 0.104, 0, 0, 0, 16);
  const ribbons = [joint(torso, 0.384, 0.471, -0.204), joint(torso, 0.39, 0.484, -0.183)];
  // Bent, tapering cloth strips with a gold stripe near each tip.
  const rings = [
    0, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.77, 0.79, 0.8, 0.85, 0.86, 0.88, 0.92, 0.96, 0.98, 0.99,
    0.995, 0.998, 1,
  ];
  for (const [index, ribbon] of ribbons.entries()) {
    const length = index ? 0.427 : 0.375;
    const cloth = new THREE.PlaneGeometry(1, 1, 8, rings.length - 1);
    const points = cloth.attributes.position,
      trim = new Float32Array(points.count);
    for (let i = 0; i < points.count; ++i) {
      const u = rings[Math.floor(i / 9)];
      const a = ((i % 9) * PI) / 4;
      const rounded = Math.sqrt(1 - Math.max(0, (u - 0.94) / 0.06) ** 2 + 1e-6);
      const x = 0.052 * sin(PI * u) + 0.022 * cos(a) * rounded;
      const y = -0.037 * sin(PI * 1.4 * u) + (0.052 + 0.038 * u) * sin(a) * rounded;
      points.setXYZ(i, x, y, -u * length - 0.016 * sin(a) * rounded);
      trim[i] = +(u >= 0.8 && u <= 0.85);
    }
    cloth.setAttribute('trim', new THREE.BufferAttribute(trim, 1));
    cloth.computeVertexNormals();
    add(ribbon, cloth, index ? red : 0xce2322);
  }

  // Saddle leather rucksack with a stitched flap and brass paw medallion.
  for (const side of sides) {
    cord(
      torso,
      leather,
      0.034,
      [side * 0.233, 0.3, -0.298],
      [side * 0.302, 0.364, -0.171],
      [side * 0.286, 0.314, 0.146],
      [side * 0.251, 0.224, 0.234],
      [side * 0.26, 0.094, 0.245],
      [side * 0.337, 0.012, 0.13],
      [side * 0.302, 0.024, -0.13],
      [side * 0.225, 0.074, -0.3],
    );
  }
  box(pack, leather, 0, 0, 0.017, 0.582, 0.49, 0.244, 0.094);
  box(pack, tan, 0, 0, -0.012, 0.558, 0.46, 0.254, 0.088);
  box(pack, leather, 0, 0.094, -0.091, 0.583, 0.267, 0.165, 0.07);
  box(pack, 0xffb553, 0, 0.108, -0.097, 0.585, 0.257, 0.171, 0.073);
  for (const side of sides) {
    box(pack, leather, side * 0.179, -0.119, -0.136, 0.061, 0.168, 0.045, 0.022);
    box(pack, gold, side * 0.179, -0.083, -0.165, 0.086, 0.064, 0.028, 0.012);
    box(pack, 0x8f421e, side * 0.179, -0.083, -0.18, 0.057, 0.023, 0.009, 0.004);
    box(pack, leather, side * 0.298, -0.042, 0.015, 0.085, 0.203, 0.16, 0.038);
    box(pack, 0xe08b37, side * 0.305, 0.01, 0.01, 0.088, 0.109, 0.17, 0.034);
    for (let i = 0; i < 4; i++) {
      oval(pack, cream, side * (0.124 + i * 0.033), 0.017, -0.175, 0.01, 0.005, 0.008, 0, 0, 0, 8);
    }
  }
  oval(pack, leather, 0, 0.067, -0.183, 0.11, 0.11, 0.028, 0, 0, 0, 20);
  oval(pack, 0x23745e, 0, 0.067, -0.194, 0.097, 0.097, 0.028, 0, 0, 0, 20);
  oval(pack, cream, 0, 0.048, -0.222, 0.045, 0.034, 0.009, 0, 0, 0, 14, 0.23);
  for (let i = -1; i <= 1; i++) {
    oval(pack, cream, i * 0.041, 0.108 - Math.abs(i) * 0.014, -0.219, 0.016, 0.019, 0.007, 0, 0, -i * 0.42);
  }
  finish();

  let stride = 0,
    gait = 0,
    jump = 0,
    swim = 0,
    squash = 0,
    wasInAir = false;
  function update(t, dt, speed, airborne, verticalSpeed, swimming) {
    const run = clamp(speed / 7.5, 0, 1);
    const onFoot = !(airborne || swimming);
    gait = damp(gait, onFoot ? Math.min(speed / 2, 1) : 0, 16, dt);
    jump = damp(jump, airborne && !swimming ? 1 : 0, 18, dt);
    swim = damp(swim, swimming ? 1 : 0, 12, dt);
    if (wasInAir && onFoot) squash = 1;
    wasInAir = airborne;
    squash = damp(squash, 0, 10, dt);
    stride = (stride + dt * (7.5 + run * 10.4) * gait) % (2 * PI);
    const step = sin(stride),
      pass = cos(stride),
      breath = sin(t * 2.72);
    const idle = (1 - gait) * (1 - jump) * (1 - swim);
    const floating = 0.039 * sin(t * 4.5) * swim;
    hips.position.y = 0.39 + (0.026 + 0.084 * run) * step * step * gait + floating - 0.047 * squash;
    hips.rotation.y = step * gait * 0.103;
    torso.scale.y = 1 + 0.016 * breath * idle - squash * 0.084;
    torso.rotation.x = run * 0.19 * gait + jump * clamp(-verticalSpeed * 0.034, -0.21, 0.21) + 0.34 * swim;
    torso.rotation.y = -0.213 * step * gait + 0.036 * sin(t * 6) * swim;
    torso.rotation.z = -0.063 * pass * gait + 0.019 * sin(t * 1.73) * idle;
    head.rotation.x = -0.089 - 0.63 * torso.rotation.x + 0.032 * breath + gait * 0.028 * cos(2 * stride);
    head.rotation.y = 0.086 * step * gait + idle * (0.12 * sin(t * 1.23) - 0.075 * sin(t * 2.1));
    head.rotation.z = idle * 0.046 * cos(t * 1.16) + gait * 0.036 * pass;
    pack.rotation.x = 0.065 + gait * 0.084 * cos(stride * 2 + 0.7);
    pack.position.y = 0.217 + 0.018 * gait * sin(stride * 2 - 0.6);
    const blink = t % 5.9;
    const open = clamp(
      Math.min(Math.abs(blink - 1.93), Math.abs(blink - 4.78), Math.abs(blink - 5.05)) * 13,
      0.08,
      1,
    );
    for (let i = 0; i < 2; ++i) {
      const side = sides[i],
        swing = side * step * gait;
      eyes[i].scale.y = open;
      arms[i].rotation.x =
        swing * (0.7 + run * 0.5) - 0.33 * jump - swim * (0.63 + 0.81 * side * sin(t * 7.4));
      arms[i].rotation.z = side * (0.203 + idle * 0.045 * breath + jump * 1.11 + swim * 0.93 + gait * 0.13);
      legs[i].rotation.x =
        -swing * (0.63 + run * 0.47) + jump * (0.21 + side * 0.52) + swim * (0.98 + side * 0.43 * sin(t * 9));
      legs[i].position.y = Math.max(0, side * pass) * gait * 0.107;
      ribbons[i].rotation.y = -0.51 - i * 0.61 + run * 0.17 + 0.075 * sin(t * 5 + 2 * i);
      ribbons[i].rotation.x =
        -0.63 + i * 0.44 + 0.29 * run + jump * 0.18 + (0.07 + 0.11 * run) * sin(t * (4 + 3 * i) + i);
      ribbons[i].rotation.z = -0.37 + i * 0.49;
    }
  }
  update(0, 0, 0, false, 0, false);
  return { root, update };
}
