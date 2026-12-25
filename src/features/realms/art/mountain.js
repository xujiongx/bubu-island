import * as T from 'three';
import { rabbit } from '../../../characters/wildlife.js';
import { sin, cos, PI, smooth, seed, wrap } from '../../../shared/math.js';
import { finish } from '../../../world/surfaces.js';
import { landscape, sides, dark, oak, brass, cream } from './landscape.js';
import { terrain, mountainGround, pitches } from './terrain.js';

export { mountainGround };
const red = 0xd74734,
  blue = 0x22698b,
  snow = 0xe8f5ff,
  iron = 0x3c4f67;

function trail({ art, model, blocks, sign, glass, ticks }) {
  model('三段登山绳', 0, 0, 0, (b) => {
    for (const s of sides)
      for (const [start, end] of pitches) {
        const x = s * 3.55,
          n = Math.ceil((start - end) / 3);
        for (let j = 0; j <= n; j++) {
          const z = start + ((end - start) * j) / n,
            y = mountainGround(x, z);
          b.finish = finish.metal;
          b.cyl(iron, x, y + 0.55, z, 0.086, 1.46);
          b.cyl(red, x, y + 1.17, z, 0.106, 0.32);
          b.cyl(cream, x, y + 1.23, z, 0.113, 0.073);
          b.orb(snow, x, y + 1.33, z, 0.121, 0.071, 0.121);
          if (j === n) continue;
          const pt = (k) => {
            const v = z + ((end - start) * k) / n;
            return [x, mountainGround(x, v) + 1 - 0.74 * k * (1 - k), v];
          };
          b.finish = finish.fabric;
          for (let k = 0; k < 4; k++) b.beam('disc', 0xec883c, pt(k / 4), pt((k + 1) / 4), 0.038);
        }
        blocks.push({ x, z: (start + end) / 2, w: 0.2, d: start - end + 0.2, h: 1.33 });
      }
  });
  for (const [i, [z]] of pitches.entries()) {
    const y = mountainGround(0, z);
    model('雪线标记', 4.8, y, z, (b) => {
      b.box(oak, 0, 0.8, 0, 0.19, 2.52, 0.19);
      b.box(dark, 0, 1.66, 0, 2.3, 0.77, 0.24);
      b.box(snow, 0, 2.07, 0, 2.37, 0.11, 0.31);
    });
    sign(['① 上山步道', '② 松林坡', '③ 白松峰'][i], 4.8, y + 1.66, z + 0.125, 2.18, 0.65, '#145c74');
    blocks.push({ x: 4.8, z, w: 2.3, d: 0.3, h: 2.1 });
  }
  const y = mountainGround(0, -43);
  model('白松峰观景台', 0, y, -43, (b) => {
    b.finish = finish.wood;
    for (let i = -5; i <= 5; i++) b.box(i % 2 ? 0x9a6445 : 0xb38358, 0, -0.05, i * 0.434, 7.3, 0.135, 0.427);
    for (let i = -3; i <= 3; i++) b.cyl(dark, i, 0.51, -2.25, 0.087, 1.12);
    for (const h of [0.36, 1.08]) b.box(oak, 0, h, -2.25, 6.7, 0.13, 0.15);
    b.box(snow, 0, 1.16, -2.25, 6.76, 0.049, 0.18);
    b.finish = finish.metal;
    b.cyl(iron, -2, 2.3, -1.5, 0.082, 4.6);
    b.orb(brass, -2, 4.69, -1.5, 0.15);
    b.box(dark, 1.82, 1.21, -2.06, 2.85, 0.91, 0.23);
    b.box(snow, 1.82, 1.68, -2.06, 2.98, 0.103, 0.34);
  });
  sign('白 松 峰', 1.82, y + 1.21, -43 - 1.93, 2.73, 0.81, '#145c74');
  blocks.push({ x: 0, z: -45.2, w: 6.7, d: 0.5, h: 1.68 }, { x: -2, z: -44.5, r: 0.11, h: 4.6 });
  const geo = new T.PlaneGeometry(2, 1, 24, 6).translate(1, 0, 0),
    { position } = geo.attributes;
  const flag = new T.Mesh(geo, new T.MeshLambertMaterial({ color: red, side: T.DoubleSide }));
  flag.position.set(-2, y + 3.97, -44.5);
  flag.castShadow = true;
  model(
    '峰顶信标',
    0,
    y,
    -43,
    (b) => {
      for (let j = 0; j < 7; j++) b.orb(cream, j - 3, 1.23, -2.25, 0.074);
      b.orb(cream, -2, 4.84, -1.5, 0.087);
    },
    0,
    glass,
  );
  flag.name = '山巅的红旗';
  art.add(flag);
  ticks.push((t) => {
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i);
      position.setZ(i, u * (0.116 * sin(4 * u - 5 * t) + 0.049 * cos(7 * u - 6 * t + position.getY(i))));
    }
    position.needsUpdate = true;
    geo.computeVertexNormals();
  });
}

function skiArea({ animals, model, sign, blocks, glass, ticks }) {
  model('白松雪场旗门', 7, 0, 3, (b) => {
    b.finish = finish.wood;
    for (const s of sides) {
      const c = s === 1 ? blue : red,
        x = s * 2.2;
      b.box(dark, x, 1.97, 0, 0.33, 4.06, 0.36);
      b.box(c, x, 1.44, 0, 0.37, 2.68, 0.4);
      for (const h of [0.26, 1.96, 2.42]) b.box(cream, x, h, 0, 0.4, 0.19, 0.43);
      b.box(oak, s * 1.79, 2.75, 0, 0.19, 1.42, 0.22, -s * 0.79);
      b.box(c, s * 2.6, 2.45, 0, 0.54, 1.74, 0.1);
      for (const y of [2.21, 2.49, 2.77])
        for (const a of sides) b.box(cream, s * 2.6 + a * 0.091, y, 0.06, 0.079, 0.26, 0.07, -a * 0.95);
      blocks.push({ x: x + 7, z: 3, w: 0.7, d: 0.44, h: 4.06 });
    }
    b.box(oak, 0, 3.61, 0, 5.84, 1.11, 0.51);
    b.box(snow, 0, 4.17, 0, 6.1, 0.19, 0.67);
    for (const s of sides)
      for (let i = -4; i <= 4; i++)
        for (let j = -2; j <= 2; j++)
          b.box((i + j) % 2 ? cream : iron, s * 2.24 + i * 0.1, 3.6 + j * 0.1, 0.277, 0.104, 0.104, 0.03);
  });
  sign('白 松 雪 场', 7, 3.61, 3.27, 3.33, 0.95, '#ba3826');
  model('雪板架', 11.78, 0, 3, (b) => {
    for (const h of [0.32, 1.26]) b.box(oak, 0, h, 0, 2.85, 0.17, 0.43);
    for (const x of [-1.25, 1.25]) b.box(dark, x, 0.71, 0, 0.15, 1.53, 0.43);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.327,
        c = [red, blue, brass][(i + 3) % 3];
      b.part('box', c, x, 1.04, 0.27, 0.216, 2.08, 0.076, 0.075);
      b.orb(c, x, 2.04, 0.35, 0.108, 0.178, 0.052);
      for (const y of [0.89, 1.25]) b.box(iron, x, y, 0.365, 0.18, 0.11, 0.13);
      for (const y of [1.69, 1.83]) b.box(cream, x, y, 0.4, 0.218, 0.059, 0.026);
    }
  });
  blocks.push({ x: 11.78, z: 3.09, w: 2.88, d: 0.77, h: 2.3 });
  model('雪场小屋', -10.8, 0, -1, (b) => {
    b.finish = finish.wood;
    b.box(oak, 0, 1.55, 0, 7, 3.1, 5.6);
    for (let i = 0; i < 18; i++)
      b.box(i % 2 ? 0xb87349 : 0x9c5537, 0, 0.133 + i * 0.18, 0, 7.08, 0.161, 5.68);
    for (let i = 0; i < 12; i++)
      b.box(i % 2 ? oak : 0x9c5537, 0, 3.25 + i * 0.18, 0, (12 - i) * 0.58, 0.17, 5.67);
    for (const s of sides) {
      const a = -s * 0.557;
      b.box(dark, s * 1.94, 4.27, 0, 4.77, 0.34, 6.64, a);
      b.box(snow, s * 1.94, 4.46, 0, 4.79, 0.28, 6.71, a);
      b.box(dark, s * 2.06, 1.69, 2.87, 1.67, 1.61, 0.26);
      b.box(dark, s * 2.06, 0.92, 3, 1.91, 0.13, 0.38);
      b.box(snow, s * 2.06, 1, 3.05, 1.85, 0.08, 0.34);
      b.box(cream, s * 2.06, 1.69, 3.042, 0.071, 1.47, 0.095);
      b.box(cream, s * 2.06, 1.69, 3.042, 1.55, 0.071, 0.095);
    }
    b.box(dark, 0, 1.34, 2.89, 1.74, 2.68, 0.27);
    b.box(blue, 0, 1.29, 3.04, 1.46, 2.58, 0.089);
    b.orb(brass, 0.46, 1.19, 3.136, 0.071);
    b.finish = finish.stone;
    b.box(0x886457, 2.21, 4.76, -0.9, 0.76, 2.14, 0.86);
    b.box(snow, 2.21, 5.86, -0.9, 0.91, 0.18, 1.01);
    b.box(dark, 0, 3.38, 2.91, 2.7, 0.81, 0.22);
  });
  sign('雪山驿站', -10.8, 3.38, 2.034, 2.53, 0.7, '#285659');
  model(
    '驿站灯火',
    -10.8,
    0,
    -1,
    (b) => {
      for (const s of sides) b.box(cream, s * 2.06, 1.69, 3.012, 1.45, 1.38, 0.04);
    },
    0,
    glass,
  );
  blocks.push({ x: -10.8, z: -1, w: 7.25, d: 6.15, h: 5.65 });
  model('雪兔木桩', -8.62, 0, 2.64, (b) => {
    b.cyl(oak, 0, 0.218, 0, 0.53, 0.53);
    b.cyl(snow, 0, 0.48, 0, 0.55, 0.078);
  });
  blocks.push({ x: -8.62, z: 2.64, r: 0.55, h: 1.32 });
  const bunny = rabbit(0);
  bunny.position.set(-8.62, 0.519, 2.64);
  animals.add(bunny);
  ticks.push((t, night, player) => {
    const dx = player.x - bunny.position.x,
      dz = player.z - bunny.position.z;
    const attention = smooth(5, 2, Math.hypot(dx, dz));
    bunny.rotation.y = 0.7 + attention * wrap(Math.atan2(dx, dz) - 0.7);
    bunny.userData.update(t, 0, attention, night * (1 - attention));
  });
}

function lift({ model, ticks, blocks }) {
  // A continuous loop in a vertical plane, with one cabin on each side of the
  // line. The return wheels are above head height even at the highest ledge.
  const height = (z) => 10 + (5 - z) * 0.49;
  model('白松索道', 0, 0, 0, (b) => {
    b.finish = finish.metal;
    for (const z of [5, -20, -45]) {
      const base = mountainGround(15, z) - 0.62,
        top = height(z);
      b.cyl(iron, 15, (base + top) / 2, z, 0.27, top - base);
      b.box(iron, 15, top, z, 4.1, 0.32, 0.45);
      for (const s of sides) b.beam('disc', iron, [15, top - 1.7, z], [15 + s * 1.53, top, z], 0.11);
      blocks.push({ x: 15, z, r: 0.3, h: top - base });
      if (z !== -20) b.cyl(iron, 15, top, z, 1.72, 0.28);
    }
    for (const s of sides) {
      const x = 15 + 1.72 * s;
      b.beam('disc', iron, [x, height(5), 5], [x, height(-45), -45], 0.074);
    }
  });
  for (let i = 0; i < 4; i++) {
    const c = i % 2 ? red : brass;
    const car = model('缆车', 0, 0, 0, (b) => {
      b.finish = finish.metal;
      b.cyl(iron, 0, -0.63, 0, 0.087, 1.26);
      b.box(iron, 0, -2.13, 0, 1.84, 1.75, 2.04);
      b.box(c, 0, -2.76, 0, 1.91, 0.66, 2.08);
      b.box(c, 0, -1.29, 0, 2, 0.21, 2.16);
      b.box(snow, 0, -1.184, 0, 1.9, 0.084, 2.1);
      b.finish = finish.glass;
      for (const s of sides) {
        b.box(0x87cce4, 0, -1.9, s * 1.03, 1.66, 0.9, 0.053);
        for (const p of sides) b.box(0x94c8e3, s * 0.92, -1.9, p * 0.49, 0.053, 0.9, 0.84);
      }
    });
    ticks.push((t) => {
      const turn = 1.72 * PI,
        distance = (t * 2.16 + ((100 + 2 * turn) * i) / 4) % (100 + 2 * turn);
      const u = distance % (50 + turn),
        s = distance >= 50 + turn ? -1 : 1;
      const a = Math.max(0, (u - 50) / 1.72);
      const z = -20 + s * (25 - Math.min(50, u) - 1.72 * sin(a));
      car.position.set(15 + s * 1.72 * cos(a), height(z), z);
      car.rotation.y = s > 0 ? a : a + PI;
      car.rotation.z = 0.036 * sin(t * 1.6 + i);
    });
  }
}

function hillside(v) {
  const rand = seed(7215);
  const crags = [];
  for (const s of sides) {
    for (let j = 0; j < 12; j++) {
      const z = -5 - 3.32 * j - rand() * 1.2,
        x = s * (6.9 + rand() * 2.38);
      if (j % 3 !== 1) v.plant('pine', x, z, 0.88 + rand() * 0.33);
      else crags.push([x, z]);
      if (s < 0) v.plant('pine', -(12 + rand() * 5), z, 1 + rand() * 0.5);
    }
    for (let j = 0; j < 51; j++)
      v.plant('pine', s * (19.9 + rand() * 3), 19 - rand() * 67, 0.73 + rand() * 0.81, false);
    for (let j = 0; j < 16; j++)
      v.plant('pine', s * (2 + rand() * 18), 17 + rand() * 2, 1 + rand() * 0.45, false);
    for (let j = 0; j < 4; j++) v.plant('pine', s * (9 + j * 2.68), 11 + rand() * 3, 0.9 + rand() * 0.31);
  }
  v.plant('pine', -6.17, 4.54, 1.12);
  v.model('积雪岩层', 0, 0, 0, (b) => {
    b.finish = finish.stone;
    for (const [x, z] of crags) {
      const y = mountainGround(x, z);
      for (let j = 0; j < 5; j++) {
        const dx = x + sin(j * 2.3) * 0.61,
          dz = z + cos(j * 2.3) * 0.72,
          h = rand() * 0.96 + 0.69;
        b.part('leaf', 0x5b6d82, dx, y, dz, 0.89, h * 1.5, 0.81, 0, j, 0.31);
        b.part('ball', snow, dx, y + h * 1.12, dz, 0.78, h * 0.42, 0.73, 0, j, 0.11);
      }
      v.blocks.push({ x, z, r: 1.4, h: 2.43 });
    }
  });
}

function snowfall({ art, ticks }) {
  const rand = seed(3857);
  const count = 1300,
    positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const geometry = new T.BufferGeometry().setAttribute('position', positions);
  const flakes = new T.Points(
    geometry,
    new T.PointsMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.76,
      size: 0.057,
      depthWrite: false,
    }),
  );
  flakes.name = '飞雪';
  flakes.frustumCulled = false;
  art.add(flakes);
  const particles = Array.from({ length: count }, () => [
    rand() * 34,
    rand() * 18,
    rand() * 34,
    rand() + 0.8,
  ]);
  ticks.push((t, night, p, lowPower) => {
    const n = lowPower ? 320 : count;
    geometry.setDrawRange(0, n);
    const y = mountainGround(p.x, p.z);
    for (let i = 0; i < n; i++) {
      const [x0, y0, z0, v] = particles[i];
      const x = x0 + t * 0.66 + sin(i + t * v),
        z = z0 + 0.24 * cos(i + 2 * t * v),
        h = y0 - t * v;
      positions.setXYZ(
        i,
        x + 34 * Math.round((p.x - x) / 34),
        h + 18 * Math.round((y + 3 - h) / 18),
        z + 34 * Math.round((p.z - z) / 34),
      );
    }
    positions.needsUpdate = true;
  });
}

export function createMountain() {
  const v = landscape(mountainGround, true);
  trail(v);
  skiArea(v);
  lift(v);
  hillside(v);
  snowfall(v);
  terrain(v, true);
  return v.done();
}
