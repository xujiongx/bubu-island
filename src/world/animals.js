import { rabbit, butterfly, duck, gull } from '../characters/wildlife.js';
import { ground } from './land.js';
import { seed, sin, cos, PI, TAU } from '../shared/math.js';

export function wildlife(scene) {
  const list = [],
    rand = seed(93804);
  function add(animal, x, z, f, range = 43) {
    scene.add(animal);
    list.push({ animal, x, z, f, range });
  }
  for (let j = 0; j < 4; j++)
    add(
      duck(j > 0),
      13,
      17,
      (m, t) => {
        const a = t * 0.24 - j * 0.345;
        m.position.set(13 + 4.5 * cos(a), 0.006, 16.9 + 2.52 * sin(a));
        m.rotation.y = Math.atan2(-4.5 * sin(a), 2.52 * cos(a));
      },
      70,
    );
  for (const [x, z] of [
    [-2.46, 26.9],
    [3.72, 29.37],
    [-13, 4],
    [31, 51],
    [-43, -28],
    [36, -39],
    [-39, 31],
    [54, 32],
    [21, -47],
    [-16, -39],
    [1, -9],
  ]) {
    const offset = rand() * 6;
    add(rabbit(Math.floor(rand() * 3)), x, z, (m, t) => {
      const phase = t * 0.71 + offset,
        a = phase % TAU,
        b = a < 1 ? Math.sin(a * PI) : 0,
        x1 = x + b * 0.54,
        z1 = z - b * 0.27;
      m.position.set(x1, ground(x1, z1) + b * 0.32, z1);
      m.rotation.y = -x * 0.21 + sin(phase) * 0.54;
    });
  }
  for (let i = 0; i < 67; i++) {
    const [x, z] = [
      [-2.5, 29.6],
      [2.65, 27.5],
      [4, 30],
      [-4, 24],
      [-3, 22],
      [2, 18],
    ][i] || [rand() * 130 - 65, rand() * 126 - 63];
    if (ground(x, z) < 0.72) continue;
    add(
      butterfly(i % 3),
      x,
      z,
      (m, t) => {
        const a = t * 0.91 + i * 81,
          dx = 1.11 * cos(a),
          dz = 0.81 * sin(a);
        m.position.set(x + dx, ground(x + dx, z + dz) + 0.84 + sin(3.34 * a) * 0.3, z + dz);
        m.rotation.y = -a;
      },
      16,
    );
  }
  for (let j = 0; j < 10; j++)
    add(
      gull(),
      0,
      0,
      (m, t) => {
        const a = t * 0.093 + j * 0.195 + (j > 4 ? 2.82 : 0),
          r = 31 + (j % 3) * 4;
        m.position.set(3 + r * sin(a), 14 + sin(j * 587) * 2 + sin(a * 3), 8 - r * cos(a));
        m.rotation.y = PI / 2 - a;
        m.rotation.z = 0.16;
      },
      160,
    );
  return (t, player) => {
    for (const { animal: m, x, z, f, range } of list) {
      m.visible = (player.x - x) ** 2 + (player.z - z) ** 2 < range * range;
      if (m.visible) {
        m.userData.update?.(t);
        f(m, t);
      }
    }
  };
}
