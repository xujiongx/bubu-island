import { group, matte, felt, ball, tube, loft, surface, forward, heart } from './geometry.js';
import { TAU } from '../shared/math.js';

const faceProfile = [
  [0, 0, 0, 0.01],
  [0.012, 0.42, 0.38, 0.02],
  [0.043, 0.73, 0.63, 0.023],
  [0.112, 0.916, 0.79, 0.025],
  [0.211, 1.005, 0.87, 0.025],
  [0.339, 1.047, 0.91, 0.024],
  [0.46, 1.04, 0.925, 0.015],
  [0.572, 1.017, 0.936, 0.009],
  [0.743, 1.029, 0.943, 0],
  [0.926, 1.015, 0.922, 0],
  [1.109, 0.966, 0.872, 0],
  [1.28, 0.881, 0.798, 0],
  [1.441, 0.747, 0.679, 0],
  [1.572, 0.58, 0.541, 0],
  [1.673, 0.36, 0.344, 0],
  [1.72, 0.17, 0.164, 0],
  [1.732, 0, 0, 0],
];
const depth = forward(faceProfile, 2.27);
const bodyProfile = [
  [0.19, 0, 0],
  [0.207, 0.318, 0.31],
  [0.268, 0.51, 0.444],
  [0.389, 0.611, 0.513],
  [0.601, 0.654, 0.567],
  [0.768, 0.645, 0.556],
  [0.99, 0.578, 0.509],
  [1.17, 0.487, 0.432],
  [1.31, 0.369, 0.32],
  [1.43, 0, 0],
];
function makeFace(b) {
  const h = b.head,
    velour = b.fur,
    cocoa = b.dark;
  loft(h, velour, faceProfile, 2.27, 80, 72).name = '脸颊与额头';
  b.eyes = [];
  for (const side of [-1, 1]) {
    const ear = group(h, 0.716 * side, 1.56, -0.018, '耳朵');
    ear.rotation.z = -side * 0.3;
    ear.rotation.y = side * 0.32;
    ball(ear, b.white ? cocoa : velour, 0, 0, 0, 0.265, 0.28, 0.193, 40);
    if (!b.white) ball(ear, matte('#663625'), 0, 0.004, 0.089, 0.173, 0.185, 0.123, 36);
    const cheekMat = felt(b.white ? '#ff9297' : '#ffc26c');
    // A projected round blush stays flush with the cheek on profile views.
    const blush = surface(
      h,
      cheekMat,
      40,
      10,
      (u, t) => {
        const a = -u * TAU,
          r = t * 0.181,
          x = side * 0.697 + r * Math.cos(a),
          y = 0.389 + r * Math.sin(a);
        return [x, y, depth(x, y) + 0.005 + 0.007 * (1 - t * t)];
      },
      true,
    );
    blush.castShadow = false;
    const x = 0.391 * side,
      y = 0.631,
      z = depth(x, y),
      g = group(h, x, y, z + 0.004, '眼睛');
    g.rotation.y = 0.303 * side;
    const opened = group(g),
      closed = group(g);
    ball(opened, matte('#321812', 0.28), 0, 0, 0, 0.099, 0.101, 0.056, 32);
    ball(opened, matte('#fff9e9', 0.23), -0.024, 0.031, 0.051, 0.016, 0.016, 0.008, 12).castShadow = false;
    const points = [
      [-0.089, -0.012, 0],
      [-0.051, 0.025, 0.005],
      [0, 0.041, 0.01],
      [0.049, 0.028, 0.005],
      [0.09, -0.012, 0],
    ];
    tube(closed, cocoa, points, 0.018);
    for (let i of [0, 4]) ball(closed, cocoa, ...points[i], 0.018, 0.018, 0.018, 12);
    b.eyes.push({ opened, closed });
    closed.visible = false;
  }
  const smile = (b.smile = group(h, 0, 0.573, depth(0, 0.573) + 0.012, '微笑'));
  const line = [
    [-0.101, 0.008, -0.006],
    [-0.096, -0.026, -0.003],
    [-0.063, -0.043, 0],
    [-0.027, -0.035, 0],
    [0, -0.007, 0],
    [0.027, -0.035, 0],
    [0.063, -0.043, 0],
    [0.096, -0.026, -0.003],
    [0.101, 0.008, -0.006],
  ];
  tube(smile, cocoa, line, 0.018, false, 36, 10);
  for (let k of [0, 8]) ball(smile, cocoa, ...line[k], 0.018, 0.018, 0.018, 12);
  b.mouth = group(smile, 0, -0.051, -0.011);
  ball(b.mouth, cocoa, 0, 0, 0, 0.064, 0.077, 0.022);
  ball(b.mouth, '#ff7780', 0, -0.039, 0.017, 0.042, 0.028, 0.013);
  b.mouth.visible = false;
  if (b.white) {
    b.worry = group(h, 0, 0, 0, '求助');
    const frown = [
      [-0.087, 0.5],
      [0, 0.556],
      [0.087, 0.5],
    ].map(([x, y]) => [x, y, depth(x, y) + 0.014]);
    tube(b.worry, cocoa, frown, 0.02);
    for (const side of [-1, 1]) {
      const brow = [
        [0.31, 0.89],
        [0.385, 0.864],
        [0.46, 0.856],
      ].map(([x, y]) => [x * side, y, depth(x, y) + 0.012]);
      tube(b.worry, cocoa, brow, 0.018);
    }
    b.worry.visible = false;
  }
  b.hat = group(h, 0, 0, 0, '头饰');
  b.glasses = group(h, 0, 0, 0, '面部配件');
}
export function makeBear(index) {
  const b = { index, white: index === 0 };
  b.fur = felt(b.white ? '#fff9f2' : '#dea07c');
  b.dark = felt('#482319');
  b.root = group(null, 0, 0, 0, b.white ? '一二' : '布布');
  b.root.userData.actor = index;
  b.bounce = group(b.root);
  b.spine = group(b.bounce, 0, 0.49, 0, '腰');
  b.body = group(b.spine, 0, -0.49, 0);
  loft(b.body, b.fur, bodyProfile, 2.15, 56, 36);
  b.neck = group(b.body, 0, 1.4, 0, '颈部');
  b.head = group(b.neck, 0, -0.245, 0.03, '头');
  makeFace(b);
  b.tail = ball(b.body, b.fur, 0, 0.492, -0.539, 0.18, 0.18, 0.184);
  b.tail.name = '尾巴';
  b.arms = [];
  b.legs = [];
  for (let side of [-1, 1]) {
    const pivot = group(b.body, 0.566 * side, 1.004, 0.002, '肩膀');
    const paw = group(pivot);
    loft(
      paw,
      b.fur,
      [
        [-0.664, 0, 0],
        [-0.646, 0.08, 0.085],
        [-0.583, 0.145, 0.16],
        [-0.5, 0.177, 0.187],
        [-0.355, 0.171, 0.176],
        [-0.175, 0.163, 0.164],
        [0.012, 0.157, 0.162],
        [0.105, 0.108, 0.107],
        [0.145, 0, 0],
      ],
      2,
      28,
      24,
    );
    const sleeve = group(pivot, 0, 0, 0, '袖子');
    b.arms.push({ side, pivot, paw, sleeve });
    const hip = group(b.bounce, 0.309 * side, 0.438, 0, '髋');
    ball(hip, b.fur, 0, -0.139, 0, 0.222, 0.231, 0.226);
    const foot = group(hip, 0, -0.226, 0.073, '脚');
    ball(foot, b.white ? b.dark : b.fur, 0, 0, 0.036, 0.248, 0.211, 0.303, 34);
    const cuff = group(hip, 0, 0, 0, '裤脚');
    b.legs.push({ side, hip, cuff, foot });
  }
  b.clothes = group(b.body, 0, 0, 0, '衣服');
  b.extras = group(b.body, 0, 0, 0, '配件');
  b.effects = group(b.root, 0, 0, 0, '表情特效');
  b.hearts = [];
  for (let i = 0; i < 3; i++)
    b.hearts.push(heart(b.effects, matte(i === 1 ? '#ff828d' : '#ff405c', 0.38), 0, 0, 0, 0.1));
  b.effects.visible = false;
  b.bib = group(b.body, 0, 1.1, 0.54, '小领结');
  for (const s of [-1, 1])
    ball(b.bib, b.dark, s * 0.069, -0.019, 0, 0.067, 0.085, 0.05).rotation.z = s * 0.48;
  return b;
}
