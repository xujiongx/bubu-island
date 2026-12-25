import * as T from 'three';
import { butterfly } from '../../../characters/wildlife.js';
import { PI, TAU, cos, sin, seed, smooth } from '../../../shared/math.js';
import { finish } from '../../../world/surfaces.js';
import { district } from './district.js';
import { landscape, dark, brass, oak, cream, sides, Model } from './landscape.js';
import { terrain, townGround } from './terrain.js';

export { townGround };
const enamel = 0x176862,
  steel = 0x305554,
  rose = 0xdf5d4c;

function fountain({ art, model, blocks, ticks }) {
  const z = -2;
  blocks.push({ x: 0, z, r: 2.25, h: 2.05 });
  model('风铃泉', 0, 0, z, (b) => {
    b.finish = finish.stone;
    b.cyl(0xb49168, 0, 0.093, 0, 2.24, 0.186);
    b.cyl(0xe3c9a3, 0, 0.26, 0, 2.08, 0.31);
    b.cyl(0x569fa6, 0, 0.474, 0, 2.024, 0.13);
    for (let i = 0; i < 30; i++) {
      const a = (i * TAU) / 30;
      b.part('box', i % 2 ? 0xffe4b7 : 0xf4d3a1, 2.06 * sin(a), 0.45, 2.06 * cos(a), 0.423, 0.36, 0.29, 0, a);
      b.part(
        'box',
        i % 2 ? 0x286a70 : 0x358889,
        2.09 * sin(a),
        0.27,
        2.09 * cos(a),
        0.433,
        0.137,
        0.22,
        0,
        a,
      );
    }
    b.cyl(0xf4d398, 0, 0.89, 0, 0.37, 0.88);
    b.finish = finish.metal;
    b.cyl(brass, 0, 0.61, 0, 0.51, 0.18);
    b.part('beam', enamel, 0, 1.34, 0, 0.732, 0.42, 0.732, PI);
    b.cyl(brass, 0, 1.54, 0, 0.818, 0.122);
    b.cyl(0x60b8ce, 0, 1.611, 0, 0.732, 0.057);
    b.orb(brass, 0, 1.741, 0, 0.191);
  });
  const water = new T.MeshPhongMaterial({
    color: 0x75e9f7,
    emissive: 0x165674,
    shininess: 75,
    specular: 0xffffff,
    transparent: true,
    opacity: 0.77,
  });
  const spray = new T.InstancedMesh(new T.SphereGeometry(0.048, 6, 4), water, 11 * 20);
  const ripple = new T.InstancedMesh(new T.TorusGeometry(0.21, 0.018, 4, 24).rotateX(-PI / 2), water, 11);
  const o = new T.Object3D();
  spray.frustumCulled = ripple.frustumCulled = false;
  art.add(spray, ripple);
  ticks.push((t, night, player, lowPower) => {
    const n = lowPower ? 10 : 20;
    spray.count = 11 * n;
    for (let i = 0; i < 11; i++) {
      const a = (i * TAU) / 11,
        dx = sin(a),
        dz = cos(a);
      for (let j = 0; j < n; j++) {
        const f = (t * 1.32 + j / n + i * 0.21) % 1,
          r = 0.18 + 1.38 * f;
        o.position.set(r * dx, 1.74 + 1.33 * f - 2.51 * f * f, z + r * dz);
        o.scale.set(0.84, 1 + 0.6 * f, 0.84);
        o.updateMatrix();
        spray.setMatrixAt(i * n + j, o.matrix);
      }
      o.position.set(1.56 * dx, 0.554, z + 1.56 * dz);
      o.scale.setScalar(0.56 + 0.68 * ((t * 2 + i * 0.14) % 1));
      o.updateMatrix();
      ripple.setMatrixAt(i, o.matrix);
    }
    spray.instanceMatrix.needsUpdate = ripple.instanceMatrix.needsUpdate = true;
  });
}

// Reuse one detailed mass of stems, folded green blades and cup-shaped flowers
// at many different scales. All the blooms share one instanced draw call.
function flowerbeds({ art, animals, model, plant, blocks, ticks }) {
  const rand = seed(9141),
    flowers = [];
  const colors = [0xff998e, 0xe74f41, 0xffb01c, 0xf2dcff, 0xffedaf];
  const add = (x, y, z, s) => flowers.push([x, y, z, s]);
  model('东花园 · 月季与雏菊', 0, 0, 0, (b) => {
    b.finish = finish.stone;
    for (const [x, z, w, d] of [
      [8.41, 5.7, 1.47, 4.8],
      [15.88, 5.7, 1.47, 4.8],
      [12, 1.56, 5.1, 1.33],
      [12, 9.45, 5.1, 1.33],
      [-11.1, 5.9, 5, 1.65],
      [-13.6, -11, 1.52, 5.32],
      [13.6, -11, 1.52, 5.32],
      [-7.34, -9.12, 3.31, 1.44],
      [7.34, -9.12, 3.31, 1.44],
    ]) {
      b.box(0xc39e76, x, 0.2, z, w, 0.4, d);
      b.box(cream, x, 0.432, z, w + 0.084, 0.117, d + 0.084);
      b.box(0x76473a, x, 0.486, z, w - 0.27, 0.056, d - 0.27);
      for (let i = 0.39; i < w - 0.13; i += 0.43)
        for (let j = 0.39; j < d - 0.13; j += 0.47)
          add(x - w / 2 + i, 0.503, z - d / 2 + j, 0.83 + 0.27 * rand());
      blocks.push({ x, z, w, d, h: 0.78 });
    }
    for (let j = 0; j < 6; j++) {
      const x = -11.44 + 1.51 * (j % 3),
        z = -0.18 + Math.floor(j / 3) * 1.64;
      b.part('beam', j % 2 ? 0xda7942 : enamel, x, 0.447, z, 0.418, 0.902, 0.418, PI);
      b.cyl(cream, x, 0.819, z, 0.454, 0.123);
      b.cyl(dark, x, 0.902, z, 0.394, 0.054);
      for (let k = 0; k < 5; k++) add(x + 0.184 * sin(k * 2.4), 0.903, z + 0.184 * cos(k * 2.4), 1.16);
      blocks.push({ x, z, r: 0.457, h: 1.32 });
    }
  });
  for (let i = -3; i <= 3; i++) add(-7 + i * 0.47, 1.11, -1.94, 0.91);
  // Follow short pollination routes between flowers in each planter. Wings
  // fold at night and unfurl when someone steps close to the bloom.
  for (let i = 0; i < 5; i++) {
    const insect = butterfly(i),
      start = 26 * i;
    const stops = [start + 2, start + 13, start + 23, start + 8].map((k) => flowers[k]);
    animals.add(insect);
    ticks.push((time, night, player, lowPower) => {
      const f = (time * 0.28 + i * 1.17) % 4;
      const a = stops[Math.floor(f)],
        b = stops[(Math.floor(f) + 1) % 4];
      const u = smooth(0.27, 0.99, f % 1);
      const x = a[0] * (1 - u) + b[0] * u,
        z = a[2] * (1 - u) + b[2] * u;
      const launch = smooth(2.7, 1.31, Math.hypot(player.x - x, player.z - z));
      insect.visible = !insect.userData.captured && !night && (!lowPower || i < 3);
      if (!insect.visible) return;
      const flight = Math.max(launch, sin(PI * u));
      insect.position.set(
        x + 0.23 * flight * cos(time * 4),
        1.09 + flight * (0.83 + 0.18 * sin(time * 8 + i)),
        z,
      );
      insect.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
      insect.userData.update(time + i, Math.min(1, flight * 2));
    });
  }
  const b = new Model();
  for (let k = 0; k < 3; k++) {
    const angle = k * 2.4,
      x = 0.16 * sin(angle),
      z = 0.16 * cos(angle),
      y = 0.39 + rand() * 0.24;
    b.beam('stem', 0x55982d, [0, 0, 0], [x, y, z], 0.016);
    for (let i = 0; i < 4; i++)
      b.part(
        'peb',
        i % 2 ? 0x5d952f : 0x87ac36,
        x * 0.57,
        0.21 + i * 0.032,
        z * 0.57,
        0.058,
        0.029,
        0.224,
        -0.49,
        2.4 * i + angle,
      );
    b.part('peb', 0xffa622, x, y, z, 0.058, 0.045, 0.058);
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6;
      b.part(
        'peb',
        colors[(k * 2 + (j % 2)) % 5],
        x + 0.074 * cos(a),
        y + 0.02,
        z + 0.074 * sin(a),
        0.076,
        0.026,
        0.059,
        0,
        -a,
        0.3,
      );
    }
  }
  const garden = new T.InstancedMesh(
    b.geo(),
    new T.MeshLambertMaterial({ vertexColors: true }),
    flowers.length,
  );
  const pose = new T.Object3D();
  flowers.forEach(([x, y, z, s], i) => {
    pose.position.set(x, y, z);
    pose.rotation.y = i * 2.4;
    pose.scale.setScalar(s);
    pose.updateMatrix();
    garden.setMatrixAt(i, pose.matrix);
  });
  garden.name = '月季花圃';
  garden.receiveShadow = true;
  art.add(garden);
  for (const s of sides) {
    for (let i = 0; i < 6; i++) plant('shrub', s * (14.7 + i * 0.96), -6.9, 0.78, false);
    blocks.push({ x: s * 17.09, z: -6.9, w: 5.77, d: 1, h: 0.96 });
  }
  const crowns = [
    [7.21, -4.35, 1.06],
    [16.66, 0.009, 1.13],
    [7.48, 11.72, 1.09],
    [-14.39, 2.04, 1.26],
    [-7.62, 7.68, 1.03],
  ];
  for (const [x, z, size] of crowns) plant('sakura', x, z, size);
  for (const s of sides)
    for (const [x, z, k] of [
      [5.2, -12.55, 0.97],
      [11, -11.74, 1.12],
      [18.67, -10.15, 1.31],
      [17.72, 10.41, 1.06],
      [13.31, 14.68, 1.21],
      [6.78, 15.03, 1.08],
    ])
      plant(k > 1.2 ? 'apple' : 'oak', x * s, z, k);
  const petals = new T.InstancedMesh(
    new T.CircleGeometry(0.087, 6).scale(0.63, 1, 1),
    new T.MeshLambertMaterial({ color: 0xffb4c3, side: T.DoubleSide }),
    110,
  );
  petals.frustumCulled = false;
  art.add(petals);
  ticks.push((t, night, p, lowPower) => {
    petals.count = lowPower ? 40 : 110;
    for (let i = 0; i < petals.count; i++) {
      const [x, z, s] = crowns[i % crowns.length],
        f = (t * 0.128 + i * 0.2586) % 1,
        a = i * 2.41;
      pose.position.set(
        x + 1.73 * sin(a) + 2.7 * f + 0.29 * cos(21 * f + a),
        4.23 * s * (1 - f),
        z + 2.18 * cos(a) + 0.24 * sin(18 * f + a),
      );
      pose.rotation.set(sin(27 * f), a + f * 13, cos(19 * f));
      pose.scale.setScalar(Math.min(1, 23 * f, 18 - 18 * f));
      pose.updateMatrix();
      petals.setMatrixAt(i, pose.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  });
}

function market(v) {
  for (const [x, z, accent, name] of [
    [-7, -2.41, rose, '铃兰花市'],
    [-12.5, -4.1, enamel, '苹果摊'],
  ]) {
    v.model(name, x, 0, z, (b) => {
      b.finish = finish.wood;
      b.box(oak, 0, 0.53, 0, 3.88, 1.06, 1.77);
      b.box(dark, 0, 1, 0, 4.02, 0.17, 1.82);
      for (let i = -6; i <= 6; i++)
        b.box(i % 2 ? oak : 0xbf7944, i * 0.292, 0.513, 0.906, 0.278, 0.877, 0.109);
      for (const s of sides) {
        b.box(dark, s * 1.83, 1.58, 0, 0.137, 3.16, 0.21);
        b.box(dark, s * 1.54, 2.63, 0, 0.105, 0.89, 0.18, -s * 0.81);
      }
      b.finish = finish.fabric;
      for (let i = -5; i <= 5; i++) {
        const c = i % 2 ? accent : cream;
        for (const s of sides) b.part('box', c, i * 0.381, 3.11, s * 0.497, 0.382, 0.067, 1.139, s * 0.43);
        b.box(c, i * 0.381, 2.81, 1.016, 0.382, 0.196, 0.093);
        b.part('disc', c, i * 0.381, 2.74, 1.024, 0.182, 0.09, 0.119, PI / 2);
      }
      b.box(dark, 0, 3.32, 0.64, 2.41, 0.741, 0.17);
      if (x < -10)
        for (let i = -5; i <= 5; i++)
          for (let j = -2; j <= 2; j++) {
            b.part('fruit', j % 2 === 0 ? 0xd34621 : 0x87b52f, i * 0.316, 1.229, j * 0.316, 0.151);
            b.part(
              'peb',
              0x9bb42c,
              i * 0.316 + 0.039,
              1.383,
              j * 0.316,
              0.113,
              0.026,
              0.05,
              0,
              0.3 * j,
              0.33,
            );
          }
    });
    v.sign(name, x, 3.32, z + 0.73, 2.33, 0.651, x < -10 ? '#16635e' : '#ae3f32');
    v.blocks.push({ x, z, w: 4.03, d: 1.89, h: 3.43 });
  }
}

function street(v) {
  const lamps = [
    [-4.31, -5.98],
    [4.31, -5.98],
    [5.55, 3.22],
    [-3.95, 4.02],
    [-4.8, 10.75],
    [4.8, 10.75],
  ];
  v.model('铜灯街', 0, 0, 0, (b) => {
    b.finish = finish.metal;
    for (const [x, z] of lamps) {
      b.cyl(steel, x, 1.51, z, 0.088, 3.02);
      b.cyl(steel, x, 0.24, z, 0.22, 0.45);
      for (const y of [0.11, 0.459, 2.81]) b.cyl(brass, x, y, z, y > 1 ? 0.156 : 0.24, 0.073);
      b.cyl(steel, x, 3.09, z, 0.321, 0.132);
      for (let j = 0; j < 4; j++) {
        const a = (j * PI) / 2 + PI / 4;
        b.cyl(steel, x + 0.29 * sin(a), 3.47, z + 0.29 * cos(a), 0.029, 0.677);
      }
      b.part('cap', steel, x, 3.946, z, 0.482, 0.37, 0.482);
      b.orb(brass, x, 4.167, z, 0.081);
      v.blocks.push({ x, z, r: 0.213, h: 4.23 });
    }
  });
  v.model(
    '暖灯',
    0,
    0,
    0,
    (b) => {
      for (const [x, z] of lamps) b.cyl(cream, x, 3.447, z, 0.264, 0.609);
    },
    0,
    v.glass,
  );
  // One additive pass gives all lamp pools a soft fall-off without adding
  // six dynamic point lights to every material in the scene.
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(6.2, 6.2).rotateX(-PI / 2),
    new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
      void main(){float r=max(0.,1.-dot(p,p));gl_FragColor=vec4(1.,.58,.19,.37*r*r*r);}`,
    }),
    lamps.length,
  );
  lamps.forEach(([x, z], i) => glow.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0.015, z)));
  glow.name = '灯下光晕';
  v.art.add(glow);
  v.ticks.push((t, night) => {
    glow.visible = !!night;
  });
  v.model('木椅', 0, 0, 0, (b) => {
    for (const s of sides)
      for (const [x, z] of [
        [s * 8.09, -11.24],
        [s * 9.16, 12.92],
        [s * 17.1, -5.17],
      ]) {
        b.finish = finish.wood;
        for (let i = -1; i <= 1; i++) {
          b.box(oak, x, 0.54, z + i * 0.227, 2.83, 0.113, 0.2);
          b.box(oak, x, 1.05 + i * 0.191, z - 0.331, 2.83, 0.162, 0.094);
        }
        b.finish = finish.metal;
        for (const a of sides) {
          b.box(steel, x + a * 1.13, 0.64, z - 0.322, 0.118, 1.28, 0.131);
          b.box(steel, x + a * 1.13, 0.26, z + 0.262, 0.118, 0.52, 0.13);
        }
        v.blocks.push({ x, z, w: 2.83, d: 0.714, h: 1.26 });
      }
  });
  const palette = [rose, brass, enamel, cream, 0xe98969];
  for (const [a, b] of [
    [0, 1],
    [0, 3],
    [1, 2],
    [2, 5],
    [3, 4],
  ]) {
    const [x, z] = lamps[a],
      [u, w] = lamps[b],
      n = 13;
    const point = (f) => [x + (u - x) * f, 3.98 - 2.49 * f * (1 - f), z + (w - z) * f];
    const line = v.model('庆典彩旗', 0, 0, 0, (g) => {
      g.finish = finish.fabric;
      for (let i = 0; i < n; i++) {
        const start = point(i / n),
          end = point((i + 1) / n);
        g.beam('disc', dark, start, end, 0.019);
        const [px, py, pz] = point((i + 0.5) / n);
        g.part(
          'cap',
          palette[(i + a) % 5],
          px,
          py - 0.19,
          pz,
          0.237,
          0.392,
          0.237,
          PI,
          Math.atan2(x - u, z - w),
          0,
        );
      }
    });
    line.castShadow = false;
  }
}

export function createTown() {
  const v = landscape(townGround);
  district(v);
  fountain(v);
  market(v);
  flowerbeds(v);
  street(v);
  terrain(v);
  return v.done();
}
