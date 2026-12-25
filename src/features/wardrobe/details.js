import * as T from 'three';
import { group, felt, ball, box, loft } from '../../characters/geometry.js';

const ivory = '#fff6db',
  lemon = '#ffcb48',
  choco = '#4a281e';
const shade = (color, k) => '#' + new T.Color(color).multiplyScalar(k).getHexString();
function bow(p, x, y, z, s, color) {
  const g = group(p, x, y, z);
  g.scale.setScalar(s);
  const m = felt(color, true);
  for (let side of [-1, 1]) {
    const loop = group(g, 0.112 * side, 0, 0);
    loop.rotation.z = -side * 1.44;
    loft(
      loop,
      m,
      [
        [-0.121, 0, 0],
        [-0.078, 0.067, 0.049],
        [0.066, 0.141, 0.083],
        [0.124, 0.131, 0.077],
        [0.15, 0.082, 0.051],
        [0.153, 0, 0],
      ],
      2.55,
      28,
      18,
    );
    ball(g, shade(color, 0.81), 0.092 * side, -0.106, -0.024, 0.057, 0.111, 0.029, 18).rotation.z =
      side * 0.48;
  }
  box(g, m, 0, 0, 0.04, 0.133, 0.167, 0.148, 0.054);
  return g;
}

export { bow, ivory, lemon, choco, shade };
