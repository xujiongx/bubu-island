import * as T from 'three';
import { PI } from '../../shared/math.js';
import {
  group,
  mesh,
  matte,
  felt,
  ball,
  box,
  tube,
  ring,
  loft,
  heart,
  flower,
} from '../../characters/geometry.js';
import { bow, ivory, lemon, choco, shade } from './details.js';
import { themedHat, themedAccessory } from './trimmings.js';

export function hat(b, index, color) {
  if (index >= 6) return themedHat(b, index, color);
  const h = b.hat,
    m = felt(color, true);
  if (index === 1) {
    let g = bow(h, -0.592, 1.567, 0.445, 1.324, color);
    g.rotation.set(-0.241, -0.422, 0.334, 'YXZ');
  }
  if (index === 2) {
    const cap = group(h, -0.081, 1.573, 0.051);
    cap.rotation.set(0.175, -0.106, 0.146);
    loft(
      cap,
      m,
      [
        [-0.034, 0.502, 0.505],
        [0, 0.658, 0.639],
        [0.096, 0.719, 0.712],
        [0.203, 0.586, 0.596],
        [0.279, 0.35, 0.36],
        [0.299, 0, 0],
      ],
      2,
      60,
      26,
    );
    ring(cap, shade(color, 0.78), 0.006, 0.652, 0.639, 0.034);
    ball(cap, m, 0, 0.316, 0, 0.06, 0.069, 0.059);
    flower(cap, 0.366, 0.115, 0.614, 0.115, ivory, '#ff9c43').rotation.set(-0.28, 0.51, 0, 'YXZ');
  }
  if (index === 3) {
    const c = group(h, -0.08, 1.704, 0.051);
    c.rotation.z = 0.167;
    const gold = matte(color, 0.436, 0.159);
    loft(
      c,
      gold,
      [
        [-0.061, 0.255, 0.255],
        [0.025, 0.28, 0.28],
        [0.281, 0.321, 0.321],
        [0.245, 0.296, 0.296],
        [0.063, 0.222, 0.222],
        [-0.031, 0.22, 0.22],
      ],
      2,
      72,
      18,
      ([x, y, z], a, t) => [
        x,
        y - 0.154 * (1 - Math.cos(6 * a)) * 0.5 * Math.pow(Math.max(0, y / 0.28), 2),
        z,
      ],
    );
    ring(c, gold, 0.006, 0.266, 0.266, 0.031);
    for (let i = 0; i < 6; i++) {
      let a = (i * PI) / 3;
      ball(c, gold, 0.316 * Math.sin(a), 0.283, 0.316 * Math.cos(a), 0.039);
    }
    heart(c, '#f95a73', 0, 0.116, 0.31, 0.063);
  }
  if (index === 4) {
    const f = flower(h, 0.645, 1.539, 0.421, 0.252, color, lemon, 7);
    f.rotation.set(-0.24, 0.51, 0.12, 'YXZ');
  }
  if (index === 5) {
    tube(
      h,
      '#598242',
      [
        [0, 1.69, 0],
        [0.03, 1.82, 0.02],
        [0, 1.92, 0.013],
      ],
      0.026,
    );
    for (let s of [-1, 1])
      ball(h, m, s * 0.124, 1.94, 0.017, 0.168, 0.078, 0.066).rotation.z = s * 0.44;
  }
}
export function extra(b, index, color) {
  if (index >= 6) return themedAccessory(b, index, color);
  const p = b.extras,
    frame = matte(color, 0.416, 0.084);
  if (index === 1 || index === 2) {
    const g = b.glasses;
    for (let s of [-1, 1]) {
      const lens = group(g, s * 0.38, 0.634, 0.965);
      lens.rotation.y = s * 0.241;
      const rim = mesh(lens, new T.TorusGeometry(0.249, 0.022, 12, 50), frame);
      if (index === 2) {
        rim.scale.y = 0.797;
        ball(lens, matte('#291c21', 0.185, 0.05), 0, 0, 0, 0.247, 0.205, 0.031);
        tube(
          lens,
          '#adaba9',
          [
            [-0.129, 0.06, 0.032],
            [-0.1, 0.09, 0.031],
            [-0.05, 0.123, 0.024],
          ],
          0.011,
        );
      }
      tube(
        g,
        frame,
        [
          [s * 0.618, 0.634, 0.903],
          [s * 0.837, 0.626, 0.654],
          [s * 0.97, 0.6, 0.372],
          [s * 1.033, 0.568, 0.031],
          [s * 1.021, 0.431, -0.119],
        ],
        0.019,
      );
    }
    tube(
      g,
      frame,
      [
        [-0.142, 0.647, 1.024],
        [0, 0.695, 1.042],
        [0.142, 0.647, 1.024],
      ],
      0.018,
    );
  } else if (index === 3) {
    b.strap = tube(
      p,
      choco,
      [
        [-0.521, 1.296, 0],
        [-0.446, 1.123, 0.421],
        [-0.262, 0.991, 0.59],
        [0, 0.812, 0.675],
        [0.315, 0.599, 0.657],
        [0.502, 0.47, 0.48],
      ],
      0.043,
    );
    const bag = (b.bag = group(p, 0.356, 0.519, 0.654));
    bag.rotation.set(0.041, 0.413, -0.139);
    box(bag, frame, 0, 0, 0, 0.493, 0.366, 0.184, 0.072);
    box(bag, shade(color, 0.81), 0, 0.059, 0.08, 0.51, 0.202, 0.092, 0.044);
    flower(bag, 0, -0.012, 0.139, 0.083, ivory, lemon);
  } else if (index === 4) {
    ring(p, felt(color, true), 1.027, 0.602, 0.555, 0.117);
    box(p, felt(color, true), 0.213, 0.864, 0.616, 0.225, 0.422, 0.081, 0.04).rotation.z = 0.236;
    for (let i = 0; i < 4; i++)
      ball(p, ivory, 0.172 + i * 0.052, 0.647 + i * 0.013, 0.624, 0.023, 0.061, 0.022, 14);
  } else if (index === 5) bow(p, 0, 0.933, 0.622, 0.905, color);
}
