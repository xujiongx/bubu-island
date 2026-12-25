import * as T from 'three';
import { Sculpture, batches } from '../../render/art.js';
import { cos, sin, smooth, seed } from '../../shared/math.js';
import { length, course } from './race.js';

export const centre = (d) => 9 * sin(d / 49) + 3.8 * sin(d / 22);
export const level = (d) => -0.135 * d + 1.15 * sin(d / 23);
const bank = (x, d) =>
  smooth(8.8, 17, Math.abs(x)) * (0.9 + 0.5 * sin(d / 9 + x)) +
  smooth(11, 46, Math.abs(x)) * (10 + 5 * cos(x + d / 11) + 4 * sin(x / 9 - d / 17));
const paper = (w, h, draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
};

// Carve ridges in a succession of folded, snow-lit mountain layers. This
// panorama moves with the viewer, unlike the nearer banks and spruce trees.
function skyline() {
  const random = seed(130);
  const map = paper(3072, 1200, (c) => {
    const blue = c.createLinearGradient(0, 0, 0, 695);
    blue.addColorStop(0, '#1975ca');
    blue.addColorStop(0.51, '#6fbeee');
    blue.addColorStop(0.82, '#d1ecff');
    blue.addColorStop(1, '#ffedda');
    c.fillStyle = blue;
    c.fillRect(0, 0, 3072, 1200);
    for (let i = 0; i < 130; i++) {
      const x = random() * 3072,
        y = 325 + random() * 208;
      c.fillStyle = 'rgba(255,255,255,.12)';
      for (let j = 0; j < 9; j++) {
        c.beginPath();
        c.ellipse(
          x + random() * 118,
          y + random() * 12,
          16 + random() * 50,
          3 + random() * 10,
          -0.05,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
    const sun = c.createRadialGradient(1794, 464, 8, 1794, 464, 225);
    [
      [0, '#fffef0'],
      [0.11, '#fffee3'],
      [0.12, '#fffeddc9'],
      [0.25, '#fff9d38e'],
      [1, '#fff8ce00'],
    ].forEach(([s, color]) => sun.addColorStop(s, color));
    c.fillStyle = sun;
    c.fillRect(1550, 220, 490, 490);
    for (let k = 0; k < 3; k++) {
      const horizon = 638 + k * 51;
      const overlay = c.createLinearGradient(0, 425, 0, horizon + 75);
      overlay.addColorStop(0, '#d2e2ff00');
      overlay.addColorStop(1, k === 2 ? '#d8ecff' : '#ffeede');
      for (let j = -1; j < 16; j++) {
        const x = j * 206 + 126 * random(),
          y = horizon - (48 + 105 * random() + (k === 1 ? 68 : 0));
        const span = 140 + 125 * random();
        const waves = (t) => 4 * sin(0.45 * t) + 1.8 * cos(t) + 9 * sin(0.08 * t) + 18 * sin(0.031 * t);
        let ridge = x;
        for (let row = 0; row <= horizon + 40 - y; row++) {
          const w = (span * row) / (horizon - y);
          ridge += (random() - 0.44) * 4.1;
          const top = y + row;
          const a = x - w + waves(row) * smooth(0, 55, row),
            b = x + w - waves(row + 28) * smooth(0, 55, row);
          const slope = Math.max(a, Math.min(b, ridge));
          c.fillStyle = ['#acc8ec', '#79a3d1', '#668fbc'][k];
          c.fillRect(a, top, slope - a, 1.5);
          c.fillStyle = k === 2 ? '#a7cdec' : '#fffcf2';
          c.fillRect(slope, top, b - slope, 1.5);
          for (let i = 1; i < 7; i++) {
            const dx = ((i - 3.4) * w) / 4 + waves(i + row * 0.56) * 0.41;
            c.fillStyle = dx < 0 ? '#ecfaff70' : '#90b5d960';
            c.fillRect(slope + dx, top, Math.min(16, Math.abs(dx) * (0.08 + 0.2 * random())), 1.5);
          }
        }
      }
      c.fillStyle = overlay;
      c.fillRect(0, horizon - 260, 3072, 800);
    }
  });
  return new T.Mesh(new T.PlaneGeometry(570, 222.656), new T.MeshBasicMaterial({ map, fog: false }));
}

function snow(scene) {
  const random = seed(751);
  const map = paper(1024, 1024, (c) => {
    c.fillStyle = '#f6faff';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1024; i += 4) {
      c.fillStyle = 'rgba(88,130,190,.125)';
      c.fillRect(i, 0, 1.6, 1024);
    }
    for (let i = 0; i < 12000; i++) {
      c.fillStyle = random() < 0.5 ? '#6cb2e622' : '#ffffffbf';
      c.fillRect(random() * 1024, random() * 1024, random() * 3, 1 + random() * 12);
    }
    for (let i = 0; i < 12; i++) {
      const x = random() * 1024,
        y = random() * 880;
      for (const pair of [0, 18]) {
        c.beginPath();
        c.moveTo(x + pair, y);
        c.bezierCurveTo(x + pair + 40, y + 90, x + pair + 15, y + 150, x + pair + 32, y + 205);
        c.strokeStyle = '#60a3dc23';
        c.lineWidth = 3;
        c.stroke();
        c.strokeStyle = '#ffffff9a';
        c.lineWidth = 1;
        c.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  // Two smooth dye stripes on the groomed section, rising irregular drifts
  // beyond the fences. Duplicated vertices are avoided on every seam.
  const cols = [
    -58, -44, -36, -29, -24, -21, -18, -15, -13, -11, -10, -9, -8.6, -8.4, -8.27, -8.1, -7.8, -7, -6, -5, -4,
    -3, -2, -1,
  ];
  const xs = [...cols, 0, ...cols.toReversed().map((x) => -x)];
  const pos = [],
    colors = [],
    uv = [],
    indices = [];
  const color = new T.Color();
  for (let d = -20; d <= length + 120; d++) {
    for (const [i, x] of xs.entries()) {
      const y = bank(x, d),
        a = Math.abs(x);
      const index = pos.length / 3;
      pos.push(centre(d) + x, level(d) + y, -d);
      const shade =
        smooth(5, 13, a) * (0.04 + 0.12 * cos(d / 5 + x) + 0.23 * random()) +
        smooth(5, 10, a) * 0.14 * Math.max(0, sin(d * 1.32 + x * 0.52));
      color.set(a > 8.2 && a < 8.5 ? 0x62b4de : 0xffffff).multiplyScalar(1 - 0.58 * shade);
      colors.push(color.r - 0.36 * shade, color.g - 0.13 * shade, color.b + 0.05);
      uv.push(x / 20, d / 20);
      if (i && d > -20) {
        const prev = index - xs.length;
        indices.push(prev - 1, prev, index, prev - 1, index, index - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, map })));
}

// Sprays cant down under their own weight. Snow layers end short of each tip.
function fir(random) {
  const tree = new Sculpture().part('beam', 0x744839, 0, 2, 0, 0.18, 4, 0.18);
  for (let i = 0; i < 8; i++) {
    const n = 10 - i * 0.65,
      y = 1.4 + i * 0.45,
      reach = 1.27 - 0.12 * i;
    for (let j = 0; j < n; j++) {
      const a = (j * 6.28) / n + i * 2.6;
      const w = reach * (0.85 + random() * 0.36),
        h = y + random() * 0.15;
      const b = [sin(a) * w, h - w * 0.44, cos(a) * w];
      tree.beam('cap', i % 2 ? 0x1f615e : 0x26666b, [0, h, 0], b, w * 0.41, w * 0.25);
      tree.beam(
        'cap',
        random() > 0.4 ? 0xe2f2ff : 0xd2e3f2,
        [0, h + 0.23, 0],
        [b[0] * 0.92, b[1] + 0.085, b[2] * 0.92],
        w * 0.42,
        w * 0.22,
      );
    }
  }
  tree.part('cap', 0xf3f9ff, 0, 4.94, 0, 0.34, 0.87, 0.34);
  return tree.geo();
}

function woods(scene) {
  const random = seed(8122);
  const { put, finish } = batches(scene);
  const trees = [fir(random), fir(random)];
  const post = new Sculpture()
    .part('disc', 0x94401e, 0, 0.57, 0, 0.08, 1.32, 0.08)
    .part('disc', 0xff693e, 0, 1.06, 0, 0.105, 0.47, 0.105)
    .part('disc', 0xfffadb, 0, 1.17, 0, 0.11, 0.12, 0.11)
    .geo();
  const rock = new Sculpture()
    .part('ball', 0x536282, 0, 0.36, 0, 1.16, 0.91, 0.96, 0.1)
    .part('ball', 0xe6f1ff, 0, 1, 0, 0.97, 0.44, 0.77, 0.17)
    .part('peb', 0x707c93, 0.71, 0.23, 0.25, 0.57, 0.45, 0.58)
    .geo();
  for (const side of [-1, 1]) {
    for (let i = -3; i < length / 2 + 43; i++) {
      const d = i * 2,
        x = side * (10.7 + random() * 14);
      const scale = 0.41 + random() * 1.74;
      put(trees[i & 1], centre(d) + x, level(d) + bank(x, d) - 0.39, -d, scale, 6 * random(), 88, false);
      if (!(i % 3)) put(post, centre(d) + side * 8.93, level(d), -d, 1, 0, 68, false);
      if (!(i % 5))
        put(
          rock,
          centre(d) + side * 10.7,
          level(d) + 0.13,
          -d,
          0.4 + 1.35 * random(),
          random() * 5,
          55,
          false,
        );
    }
  }
  for (const m of course) {
    const { distance: d, x, radius } = m;
    const y = level(d),
      u = x + centre(d);
    if (m.type === 'rock') put(rock, u, y, -d, 1, 0, 88, false);
    else if (m.type === 'log') {
      const log = new Sculpture()
        .part('disc', 0x8d4a29, 0, 0.26, 0, 0.32, radius * 2 - 0.58, 0.32, 0, 0, Math.PI / 2)
        .part('box', 0xc07136, 0, 0.35, 0.27, 2 * radius - 0.61, 0.14, 0.1);
      for (const s of [-1, 1]) {
        log.part('disc', 0xf55f2e, s * 3.56, 0.26, 0, 0.335, 0.38, 0.335, 0, 0, Math.PI / 2);
        log.part('disc', 0xfff8ce, s * 3.25, 0.26, 0, 0.336, 0.21, 0.336, 0, 0, Math.PI / 2);
        for (const centreX of [-1.6, 0, 1.6])
          log.part('box', 0xffdf6a, centreX + s * 0.19, 0.35, 0.375, 0.46, 0.12, 0.04, 0, 0, -s * 0.52);
      }
      put(log.geo(), u, y, -d, 1, 0, 70, false);
    } else {
      const gate = new Sculpture(),
        color = m.index % 2 ? 0x107ccc : 0xea3d3b;
      for (const s of [-1, 1]) {
        const a = s * radius;
        for (const end of [a, a + s * 0.98]) {
          gate.part('disc', 0x263c65, end, 1.3, 0, 0.043, 2.64, 0.043);
          gate.part('disc', color, end, 1.52, 0, 0.069, 2.3, 0.069);
          gate.part('orb', 0xffc638, end, 2.71, 0, 0.104);
        }
        gate.part('box', color, a + s * 0.49, 2.01, 0, 0.99, 1.02, 0.04);
        for (const side of [-1, 1])
          gate.part(
            'box',
            0xfff8e3,
            a + s * 0.48,
            2.01 + side * 0.12,
            0.036,
            0.41,
            0.133,
            0.05,
            0,
            0,
            s * side * 0.66,
          );
        gate.part('disc', color, a, 0.2, 0, 0.183, 0.42, 0.183);
        gate.part('disc', 0xeaffff, a, 0.22, 0, 0.187, 0.125, 0.187);
      }
      gate.part('box', color, 0, 0.025, 0, radius * 2, 0.01, 0.18, -0.135);
      put(gate.geo(), u, y, -d, 1, 0, 100, false);
    }
  }
  return finish();
}

function arch(scene, d, label) {
  const arch = new Sculpture();
  for (const s of [-1, 1]) {
    arch.part('box', 0x653f36, 8 * s, 2.97, 0, 0.57, 6.24, 0.65);
    arch.part('box', 0xff643e, 8 * s, 0.78, 0, 0.86, 1.56, 0.85);
    arch.part('box', 0xffeebd, 8 * s, 1.16, 0, 0.9, 0.32, 0.9);
    arch.beam('box', 0x814d36, [8 * s, 3.8, 0], [6 * s, 5.67, 0], 0.28);
  }
  arch.part('box', 0x74412d, 0, 5.93, 0, 17.99, 0.55, 0.72);
  arch.part('box', 0xfffaff, 0, 6.27, 0, 18, 0.19, 0.76);
  const root = arch.mesh(false);
  root.position.set(centre(d), level(d), -d);
  const map = paper(1024, 128, (c) => {
    c.fillStyle = '#db3c34';
    c.fillRect(0, 0, 1024, 128);
    c.fillStyle = '#fff9e2';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = '900 81px sans-serif';
    c.fillText(label, 512, 69);
    for (const offset of [0, 800])
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(offset + i * 32, j * 32, 32, 32);
  });
  const banner = new T.Mesh(new T.PlaneGeometry(13.3, 1.66), new T.MeshBasicMaterial({ map }));
  banner.position.set(0, 5, 0.39);
  root.add(banner);
  scene.add(root);
}

export function createPiste(scene) {
  scene.background = new T.Color(0xabdfff);
  scene.fog = new T.FogExp2(0xc3e4fb, 0.014);
  const sky = skyline();
  scene.add(sky, new T.HemisphereLight(0xf6fbff, 0xe1e3ff, 1.62));
  const sun = new T.DirectionalLight(0xfff2d3, 2.12);
  sun.position.set(5, 9, 4);
  scene.add(sun);
  snow(scene);
  const cull = woods(scene);
  arch(scene, -2, '白 松 雪 山');
  arch(scene, length, '终   点');
  return (camera, lowPower) => {
    sky.position.copy(camera.position);
    sky.position.z -= 132;
    cull(camera.position, lowPower);
  };
}
