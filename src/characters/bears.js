import { bearColors } from './looks.js';
import { TAU } from '../shared/math.js';
import {
  group,
  contour,
  chinLayer,
  outlineMaterial,
  matte,
  felt,
  ball,
  tube,
  ring,
  loft,
  surface,
  forward,
  star,
  heart,
} from './geometry.js';

// Local y starts at the chin. The cheeks flare below the temples, while
// the back of the skull continues in a single arc towards the nape.
const faceProfile = [
  [0, 0, 0, 0.01],
  [0.012, 0.38, 0.38, 0.035],
  [0.046, 0.674, 0.644, 0.056],
  [0.107, 0.861, 0.799, 0.063],
  [0.214, 0.983, 0.888, 0.055],
  [0.35, 1.038, 0.934, 0.035],
  [0.457, 1.039, 0.947, 0.015],
  [0.565, 1.017, 0.958, -0.005],
  [0.746, 1.033, 0.975, -0.023],
  [0.934, 1.021, 0.965, -0.036],
  [1.12, 0.972, 0.915, -0.038],
  [1.29, 0.887, 0.839, -0.037],
  [1.444, 0.754, 0.723, -0.034],
  [1.574, 0.581, 0.568, -0.031],
  [1.672, 0.365, 0.36, -0.027],
  [1.719, 0.17, 0.169, -0.025],
  [1.732, 0, 0, -0.024],
];
const roundness = 2.23;
const depth = forward(faceProfile, roundness);
const bodyProfile = [
  [0.19, 0, 0],
  [0.205, 0.327, 0.321],
  [0.254, 0.524, 0.447],
  [0.389, 0.626, 0.521],
  [0.58, 0.656, 0.568],
  [0.765, 0.646, 0.557],
  [0.99, 0.592, 0.514],
  [1.17, 0.52, 0.452],
  [1.31, 0.373, 0.32],
  [1.43, 0, 0],
];
const ink = matte(bearColors.ink, 0.93);
// Facial details follow the head surface, even when seen almost in profile.
function patch(parent, material, cx, cy, rx, ry, lift, dome) {
  const center = depth(cx, cy);
  const shape = surface(
    parent,
    material,
    48,
    10,
    (u, r) => {
      const x = cx + rx * r * Math.cos(TAU * u),
        y = cy - ry * r * Math.sin(TAU * u);
      return [x - cx, y - cy, depth(x, y) - center + lift + dome * (1 - r * r)];
    },
    true,
  );
  shape.position.set(cx, cy, center);
  shape.castShadow = false;
  return shape;
}
function stroke(parent, path, radius) {
  const points = path.map(([x, y]) => [x, y, depth(x, y) + 0.011]);
  tube(parent, ink, points, radius, false, 32, 10).castShadow = false;
  for (const p of [points[0], points.at(-1)])
    ball(parent, ink, ...p, radius, radius, radius, 12).castShadow = false;
}
function makeEyes(b, side) {
  const x = side * 0.381,
    y = 0.621;
  const opened = patch(b.head, ink, x, y, 0.091, 0.093, 0.006, 0.015);
  opened.name = '豆豆眼';
  const closed = group(b.head, 0, 0, 0, '笑眼');
  const asleep = group(b.head, 0, 0, 0, '睡眼');
  for (const lid of [closed, asleep]) {
    const rise = lid === closed ? 0.047 : -0.018;
    stroke(
      lid,
      [-1, -0.54, 0, 0.54, 1].map((t) => [x + t * 0.085, y + rise * (1 - t * t)]),
      0.018,
    );
    lid.visible = false;
  }
  const squeeze = group(b.head, 0, 0, 0, '眯眼');
  stroke(
    squeeze,
    [
      [x + 0.056 * side, y + 0.062],
      [x - 0.052 * side, y],
      [x + 0.056 * side, y - 0.062],
    ],
    0.019,
  );
  squeeze.visible = false;
  b.eyes.push({ opened, closed, asleep, squeeze });
}
function makeMouth(b) {
  const h = b.head;
  b.pout = group(h, 0, 0, 0, '嘟嘴');
  patch(b.pout, ink, 0, 0.54, 0.063, 0.071, 0.006, 0.014);
  patch(b.pout, matte('#ff9490'), 0, 0.537, 0.035, 0.04, 0.022, 0.008);
  b.pout.visible = false;
  b.smile = group(h, 0, 0, 0, '小弯嘴');
  stroke(
    b.smile,
    [
      [-0.09, 0.584],
      [-0.087, 0.554],
      [-0.059, 0.541],
      [-0.026, 0.549],
      [0, 0.575],
      [0.026, 0.549],
      [0.059, 0.541],
      [0.087, 0.554],
      [0.09, 0.584],
    ],
    0.018,
  );
  // A rounded U with a curled upper lip. The tongue has its own inset edge.
  b.mouth = group(h, 0, 0, 0, '开心吐舌');
  for (const tongue of [false, true]) {
    const piece = surface(b.mouth, tongue ? matte(bearColors.tongue) : ink, 32, 14, (u, t) => {
      const q = u * 2 - 1,
        x = q * (tongue ? 0.068 : 0.096) * (0.92 + 0.08 * t),
        base = (tongue ? 0.429 : 0.399) + 0.083 * (1 - Math.sqrt(Math.max(0, 1 - q * q))),
        top = tongue ? 0.574 - 0.025 * q * q : 0.591 - 0.019 * Math.sin(Math.PI * q) ** 2,
        y = base + (top - base) * t;
      return [x, y, depth(x, y) + (tongue ? 0.014 : 0.007)];
    });
    piece.castShadow = false;
  }
  stroke(
    b.mouth,
    [
      [-0.105, 0.613],
      [-0.082, 0.585],
      [-0.043, 0.577],
      [0, 0.593],
      [0.043, 0.577],
      [0.082, 0.585],
      [0.105, 0.613],
    ],
    0.016,
  );
  b.mouth.visible = false;
}
function makeFace(b) {
  const h = b.head;
  const face = contour(loft(h, chinLayer(b.fur, 0.817, b.root.scale.x), faceProfile, roundness, 112, 64), 0.029);
  const chin = face.getObjectByName('轮廓');
  chin.material = chinLayer(chin.material, 0.774, b.root.scale.x);
  face.name = '脸颊与额头';
  b.eyes = [];
  b.ears = [];
  b.flush = group(h, 0, 0, 0, '害羞');
  b.flush.visible = false;
  for (const side of [-1, 1]) {
    const ear = group(h, 0.708 * side, 1.569, -0.036, '耳朵');
    ear.rotation.y = side * 0.22;
    const outer = ball(ear, b.white ? b.dark : b.fur, 0, 0, 0, 0.247, 0.243, 0.158, 40);
    if (!b.white) {
      contour(outer, 0.026);
      ball(ear, ink, 0, -0.008, 0.107, 0.16, 0.16, 0.069, 36);
    }
    b.ears.push(ear);
    const cheekX = side * 0.683,
      cheekY = 0.362;
    const blush = patch(
      h,
      felt(b.white ? bearColors.yierBlush : bearColors.bubuBlush, false, 0.64),
      cheekX,
      cheekY,
      0.19,
      0.188,
      0.005,
      0.003,
    );
    blush.name = '圆腮红';
    for (let k = -1; k <= 1; k++) {
      const center = cheekX + k * 0.068;
      const slash = [-1, 0, 1].map((u) => {
        const x = center + u * 0.019,
          y = cheekY + u * (k ? 0.047 : 0.063);
        return [x, y, depth(x, y) + 0.015];
      });
      tube(b.flush, '#ed7272', slash, 0.012, false, 6, 8).castShadow = false;
    }
    makeEyes(b, side);
  }
  makeMouth(b);
  if (b.white) {
    b.worry = group(h, 0, 0, 0, '求助');
    stroke(
      b.worry,
      [
        [-0.087, 0.508],
        [0, 0.564],
        [0.087, 0.508],
      ],
      0.019,
    );
    for (const side of [-1, 1]) {
      stroke(
        b.worry,
        [
          [0.29 * side, 0.870],
          [0.368 * side, 0.841],
          [0.443 * side, 0.833],
        ],
        0.018,
      );
    }
    b.worry.visible = false;
  }
  b.hat = group(h, 0, 0, 0, '头饰');
  b.glasses = group(h, 0, 0, 0, '面部配件');
}
export function makeBear(index, scale = 1) {
  const b = { index, white: index === 0 };
  b.fur = felt(b.white ? bearColors.yier : bearColors.bubu, false, 0.49);
  b.dark = felt(bearColors.dark, false, 0.4);
  b.root = group(null, 0, 0, 0, b.white ? '一二' : '布布');
  b.root.userData.actor = index;
  b.root.scale.setScalar(scale);
  b.bounce = group(b.root);
  b.spine = group(b.bounce, 0, 0.49, 0, '腰');
  b.body = group(b.spine, 0, -0.49, 0);
  const torso = contour(loft(b.body, b.fur, bodyProfile, 2.15, 64, 40), 0.026);
  b.torso = torso;
  // The head pivots on the spine, independent of the seated torso's nonuniform scale.
  b.neck = group(b.spine, 0, b.body.position.y + 1.344, 0, '颈部');
  b.head = group(b.neck, 0, -0.245, 0.03, '头');
  makeFace(b);
  // Clothing only changes the torso outline. Both bears keep the same chin.
  const sides = torso.getObjectByName('轮廓');
  const covered = sides.material;
  b.fitOutlines = (clothed) => {
    sides.material = clothed ? covered : outlineMaterial(0.026, 0.25, scale);
  };
  b.fitOutlines(false);
  b.tail = contour(ball(b.body, b.fur, 0, 0.575, -0.588, 0.181, 0.211, 0.18), 0.024);
  b.tail.name = '尾巴';
  b.arms = [];
  b.legs = [];
  for (let side of [-1, 1]) {
    const socket = group(b.body);
    const pivot = group(socket, 0.536 * side, 1.004, 0.002, '肩膀');
    const paw = group(pivot);
    contour(
      loft(
        paw,
        b.fur,
        [
          [-0.653, 0, 0],
          [-0.632, 0.078, 0.081],
          [-0.578, 0.14, 0.143],
          [-0.507, 0.17, 0.174],
          [-0.412, 0.174, 0.177],
          [-0.253, 0.162, 0.166],
          [-0.105, 0.158, 0.163],
          [0.018, 0.149, 0.15],
          [0.105, 0.098, 0.098],
          [0.145, 0, 0],
        ],
        2.06,
        32,
        26,
        ([x, y, z]) => [x, y, z + 0.044 * Math.max(0, -y / 0.65) ** 2],
      ),
      0.023,
    );
    const sleeve = group(pivot, 0, 0, 0, '袖子');
    b.arms.push({ side, socket, pivot, paw, sleeve, relaxed: 0 });
    const hip = group(b.bounce, 0.345 * side, 0.435, 0, '髋');
    const thigh = ball(hip, b.fur, 0, -0.123, 0, 0.192, 0.209, 0.225);
    const foot = group(hip, 0, -0.236, 0.039, '脚');
    // A broad, slightly flattened sole instead of a sphere balancing on one point.
    contour(
      loft(
        foot,
        b.white ? b.dark : b.fur,
        [
          [-0.198, 0, 0, 0.018],
          [-0.187, 0.128, 0.144, 0.021],
          [-0.121, 0.193, 0.223, 0.028],
          [-0.022, 0.214, 0.253, 0.031],
          [0.066, 0.204, 0.224, 0.016],
          [0.139, 0.159, 0.151, 0],
          [0.193, 0, 0, 0],
        ],
        2.05,
        36,
        22,
      ),
      0.019,
    );
    const cuff = group(hip, 0, 0, 0, '裤脚');
    b.legs.push({ side, hip, cuff, foot, thigh });
  }
  b.clothes = group(b.body, 0, 0, 0, '衣服');
  b.extras = group(b.body, 0, 0, 0, '配件');
  b.effects = group(b.root, 0, 0, 0, '表情特效');
  b.hearts = [];
  for (let i = 0; i < 3; i++)
    b.hearts.push(heart(b.effects, matte(i === 1 ? '#ff828d' : '#ff405c', 0.38), 0, 0, 0, 0.1));
  b.effects.visible = false;
  b.sparkles = group(b.root, 0, 0, 0, '拍掌星光');
  b.sparkles.visible = false;
  for (let i = 0; i < 3; i++) {
    const spark = star(b.sparkles, i === 1 ? '#ff9171' : '#ffc331', 0, 0, 0, 1, 0.48);
    spark.castShadow = false;
  }
  b.heart = contour(heart(b.body, felt('#ff5f72'), 0, 0.748, 0.776, 0.32), 0.012);
  b.heart.visible = false;
  b.bib = group(b.body, 0, 1.045, 0, '小领结');
  ring(b.bib, b.dark, 0, 0.578, 0.526, 0.049);
  for (const s of [-1, 1])
    ball(b.bib, b.dark, s * 0.078, -0.077, 0.555, 0.088, 0.102, 0.061).rotation.z = s * 0.54;
  return b;
}
