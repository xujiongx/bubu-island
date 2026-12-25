import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { sin, cos, PI } = Math;
const { clamp, damp } = T.MathUtils;

/** A sea otter from Star Shell Island. Feet at the origin, facing +Z. */
export function createOtter() {
  const root = new T.Group();
  root.name = '一二宝';
  // Merge each joint's shapes once. Only the joints need to move after that.
  const parts = new Map();
  function joint(parent, x = 0, y = 0, z = 0) {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent.add(node);
    parts.set(node, []);
    return node;
  }
  function add(node, shape, color) {
    const { position, normal } = shape.attributes;
    const c = new T.Color(color),
      rgb = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const k = 1 + 0.15 * normal.getY(i);
      rgb[i * 3] = c.r * k;
      rgb[i * 3 + 1] = c.g * k;
      rgb[i * 3 + 2] = c.b * k;
    }
    shape.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.get(node).push(shape);
  }
  function oval(node, color, x, y, z, a, b, c, tilt = 0, yaw = 0, roll = 0, n = 14, taper = 0) {
    const shape = new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * 0.625)));
    if (taper) {
      const { position, normal } = shape.attributes;
      for (let i = 0; i < position.count; i++) {
        const u = position.getX(i),
          v = position.getY(i),
          w = position.getZ(i),
          r = 1 - taper * v;
        position.setXYZ(i, u * r, v, w * r);
        normal.setXYZ(i, u, v * r + taper * (u * u + w * w), w);
      }
    }
    shape.scale(a, b, c).rotateX(tilt).rotateY(yaw).rotateZ(roll).translate(x, y, z);
    add(node, shape, color);
  }
  function thread(node, color, r, ...points) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(node, new T.TubeGeometry(path, points.length * 3, r, 6), color);
  }
  const ivory = 0xffedce,
    cream = 0xfff5de,
    sand = 0xd0ab85,
    fur = 0xe8c49f,
    ear = 0x714131;
  const ink = 0x38211d,
    blue = 0x169abe,
    sea = 0x12618f,
    gold = 0xffb724;
  const hips = joint(root, 0, 0.319, 0),
    body = joint(hips),
    head = joint(body, 0, 0.786, 0.024);
  const tail = joint(hips, 0, 0.02, -0.187),
    arms = [],
    legs = [],
    eyes = [];
  const worry = joint(head),
    smile = joint(head);
  oval(body, ivory, 0, 0.16, 0, 0.349, 0.387, 0.299, 0, 0, 0, 24, 0.16);
  oval(body, cream, 0, 0.091, 0.202, 0.218, 0.256, 0.117, 0, 0, 0, 20);
  // A tapered paddle trailing behind the feet.
  oval(tail, sand, 0, -0.085, -0.241, 0.177, 0.109, 0.384, -0.25, 0, 0, 18);
  oval(tail, 0xae7753, 0, -0.151, -0.531, 0.138, 0.059, 0.186, -0.14, 0, 0, 16);
  oval(head, fur, 0, 0, 0, 0.523, 0.431, 0.439, 0, 0, 0, 32, 0.14);
  oval(head, ivory, 0, -0.039, 0.138, 0.487, 0.373, 0.36, 0, 0, 0, 32, 0.11);
  oval(head, ink, 0, -0.064, 0.546, 0.072, 0.047, 0.044, 0, 0, 0, 18, -0.2);
  oval(head, 0xfecaa3, -0.014, -0.05, 0.585, 0.018, 0.008, 0.005);
  oval(smile, ink, 0, -0.167, 0.501, 0.065, 0.056, 0.023, 0.16, 0, 0, 16);
  oval(smile, 0xf38278, 0, -0.191, 0.519, 0.041, 0.023, 0.009);
  oval(worry, ink, 0, -0.184, 0.499, 0.031, 0.036, 0.021);
  for (const s of [-1, 1]) {
    oval(head, ear, s * 0.454, 0.183, -0.047, 0.134, 0.132, 0.103, -0.04, s * 0.44, 0, 18);
    oval(head, 0xd38a6b, s * 0.475, 0.184, 0.029, 0.084, 0.08, 0.039, -0.04, s * 0.44);
    const eye = joint(head, s * 0.219, 0.024, 0.451);
    eye.rotation.y = s * 0.31;
    eyes.push(eye);
    oval(eye, ink, 0, 0, 0, 0.057, 0.07, 0.032, 0, 0, 0, 18);
    oval(eye, 0xffffff, -0.015, 0.027, 0.027, 0.017, 0.017, 0.009, 0, 0, 0, 10);
    oval(eye, 0xffc87b, 0.019, -0.03, 0.025, 0.009, 0.009, 0.006, 0, 0, 0, 8);
    oval(worry, ear, s * 0.206, 0.13, 0.411, 0.062, 0.014, 0.021, 0.02, s * 0.43, -s * 0.43);
    oval(head, 0xff9085, s * 0.332, -0.081, 0.396, 0.067, 0.037, 0.02, 0.09, s * 0.54);
    oval(head, cream, s * 0.087, -0.117, 0.465, 0.135, 0.095, 0.088, 0.11, 0, s * 0.09, 22);
    for (let i = 0; i < 3; i++) {
      oval(
        head,
        0x96644b,
        s * (0.123 + i * 0.019),
        -0.097 - (i % 2) * 0.031,
        0.55 - i * 0.005,
        0.009,
        0.009,
        0.008,
        0,
        0,
        0,
        8,
      );
      thread(
        head,
        0x734636,
        0.0058,
        [s * 0.18, -0.143 + i * 0.024, 0.514],
        [s * 0.329, -0.179 + i * 0.054, 0.482],
        [s * 0.538, -0.232 + i * 0.098, 0.403],
      );
    }
    const arm = joint(body, s * 0.305, 0.27, 0);
    arms.push(arm);
    oval(arm, ivory, 0, -0.138, 0.024, 0.108, 0.199, 0.114, -0.12, 0, 0, 18);
    oval(arm, 0xb47b59, 0, -0.288, 0.058, 0.112, 0.119, 0.109, -0.11, 0, 0, 16);
    oval(arm, 0xf9b99b, 0, -0.307, 0.156, 0.057, 0.054, 0.015);
    const foot = joint(hips, s * 0.149, 0, 0);
    legs.push(foot);
    oval(foot, ivory, 0, -0.092, 0, 0.128, 0.153, 0.125, 0, 0, 0, 16);
    oval(foot, 0xb47b59, 0, -0.212, 0.044, 0.139, 0.109, 0.183, 0, 0, 0, 18);
    for (let j = -1; j <= 1; j++)
      oval(foot, 0xe0a777, 0.055 * j, -0.207, 0.195 - 0.017 * Math.abs(j), 0.035, 0.033, 0.038, 0, 0, 0, 10);
    // Twin folded collar points in front and white nautical piping on the back.
    oval(body, blue, s * 0.081, 0.276, 0.32, 0.056, 0.139, 0.033, 0.14, 0, -s * 0.68);
    thread(body, cream, 0.011, [s * 0.291, 0.367, -0.203], [s * 0.197, 0.332, -0.305], [0, 0.276, -0.342]);
  }
  oval(body, sea, 0, 0.375, 0, 0.383, 0.121, 0.344, 0, 0, 0, 26);
  oval(body, blue, 0, 0.394, 0, 0.385, 0.109, 0.348, 0, 0, 0, 26);
  oval(body, blue, 0, 0.334, -0.275, 0.225, 0.14, 0.076, -0.17, 0, 0, 20);
  oval(body, gold, 0, 0.335, 0.346, 0.066, 0.064, 0.056);
  oval(body, cream, -0.017, 0.357, 0.395, 0.016, 0.014, 0.008);
  // A rounded five-armed sea star with a raised row of pearl dots on each arm.
  const star = joint(head, -0.321, 0.277, 0.277);
  star.rotation.set(-0.38, -0.5, 0.16);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5;
    oval(star, gold, 0.069 * sin(a), 0.069 * cos(a), 0, 0.056, 0.115, 0.042, 0, 0, -a, 14, 0.29);
    for (const r of [0.078, 0.117])
      oval(star, 0xffed90, r * sin(a), r * cos(a), 0.039, 0.012, 0.012, 0.009, 0, 0, 0, 8);
  }
  oval(star, 0xffc744, 0, 0, 0.01, 0.081, 0.081, 0.046);
  oval(star, cream, 0, 0, 0.051, 0.031, 0.031, 0.014);
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  for (const [node, shapes] of parts) {
    if (!shapes.length) continue;
    const mesh = new T.Mesh(mergeGeometries(shapes), material);
    mesh.castShadow = mesh.receiveShadow = true;
    node.add(mesh);
  }
  parts.clear();
  let stride = 0,
    gait = 0,
    paddle = 0,
    fear = 0,
    celebrate = 0;
  function update(t, dt, speed = 0, swim = false, trapped = false) {
    const run = clamp(speed / 7.6, 0, 1);
    if (worry.visible && !trapped) celebrate = 1;
    worry.visible = trapped;
    smile.visible = !trapped;
    celebrate = Math.max(0, celebrate - dt * 0.88);
    const cheer = celebrate > 0 ? Math.abs(sin(celebrate * PI * 2)) * celebrate : 0;
    gait = damp(gait, swim || trapped ? 0 : Math.min(1, speed / 2), 15, dt);
    paddle = damp(paddle, swim ? 1 : 0, 12, dt);
    fear = damp(fear, trapped ? 1 : 0, 13, dt);
    stride = (stride + dt * (8.7 + run * 10.7) * gait) % (2 * PI);
    const step = sin(stride),
      pass = cos(stride),
      breath = sin(t * 2.96),
      idle = (1 - gait) * (1 - paddle);
    hips.position.y =
      0.319 + (0.029 + 0.07 * run) * step * step * gait + 0.038 * sin(t * 4.8) * paddle + 0.19 * cheer;
    hips.rotation.y = step * gait * 0.085;
    body.scale.y = 1 + 0.015 * breath * idle;
    body.rotation.x = 0.13 * gait + 0.41 * paddle;
    body.rotation.z = -0.062 * pass * gait + 0.025 * sin(t * 1.9) * idle;
    head.rotation.x = -0.12 - 0.72 * body.rotation.x + 0.039 * breath;
    head.rotation.y = idle * 0.131 * sin(t * 1.54) + gait * 0.09 * step;
    head.rotation.z = 0.062 * cos(t * 1.28) * idle + fear * 0.073 * sin(t * 3.2);
    tail.rotation.y = 0.203 * sin(t * 3.2) + 0.16 * step * gait + 0.28 * sin(t * 7.7) * paddle;
    tail.rotation.x = 0.12 + 0.23 * paddle + 0.091 * sin(t * 3.1);
    const blink = t % 5.7,
      open = clamp(Math.min(Math.abs(blink - 1.38), Math.abs(blink - 4.46)) * 14, 0.085, 1);
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1,
        swing = s * step * gait;
      eyes[i].scale.y = open;
      arms[i].rotation.x =
        swing * (0.72 + 0.39 * run) - paddle * (0.82 + 0.91 * s * sin(t * 7.2)) - fear * (i ? 0.26 : 0.92);
      arms[i].rotation.z =
        s *
        (0.22 +
          0.06 * breath +
          0.16 * gait +
          0.83 * paddle +
          1.46 * cheer +
          fear * (i ? 1.48 + 0.47 * sin(t * 7.7) : 0.23));
      legs[i].rotation.x = -swing * (0.67 + 0.37 * run) + paddle * (0.96 + s * 0.46 * sin(t * 8.6));
      legs[i].position.y = Math.max(0, s * pass) * gait * 0.086;
    }
  }
  worry.visible = false;
  update(0, 0);
  return { root, update };
}
