import * as T from 'three';
import { makeBear } from '../../characters/bears.js';
import { wardrobe } from '../../characters/wardrobe.js';
import { Sculpture } from '../../render/art.js';
import { seed, sin } from '../../shared/math.js';
import { centre, level, createPiste } from './piste.js';
import { length } from './race.js';

const sides = [-1, 1];
function equipment(index) {
  const b = makeBear(1 - index, 0.53);
  const color = index ? 0xff5457 : 0x148ac9;
  const skis = new Sculpture();
  for (const s of sides) {
    const x = 0.32 * s;
    skis.part('box', 0x273857, x, -0.097, 0.15, 0.285, 0.075, 3.63);
    skis.part('box', color, x, -0.045, 0.15, 0.29, 0.061, 3.61);
    skis.part('box', color, x, 0.036, 2.11, 0.29, 0.105, 0.39, -0.52);
    skis.part('box', 0xffe77c, x, -0.006, -1.3, 0.294, 0.023, 0.22);
    skis.part('box', 0xf9f9ef, x, -0.006, -1.08, 0.294, 0.023, 0.084);
    skis.part('box', 0x273857, x, 0.047, -0.247, 0.28, 0.139, 0.132);
    const stick = new Sculpture()
      .part('disc', 0x334663, 0, -1, 0, 0.036, 2.18, 0.036)
      .part('disc', color, 0, -1.96, 0, 0.126, 0.055, 0.126)
      .part('disc', 0xffae36, 0, 0.01, 0, 0.067, 0.39, 0.067)
      .mesh(false);
    b.root.add(stick);
    b.arms[s < 0 ? 0 : 1].stick = stick;
  }
  b.root.add(skis.mesh(false));
  const group = new T.Group();
  group.add(b.root);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  const falloff = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#34569ed9');
  falloff.addColorStop(1, '#34569e00');
  c.fillStyle = falloff;
  c.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.35, 2.74).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ transparent: true, map: new T.CanvasTexture(canvas), depthWrite: false }),
  );
  shadow.position.set(-0.13, 0.019, -0.02);
  group.add(shadow);
  return { group, b, shadow };
}

const up = new T.Vector3(0, 1, 0),
  pole = new T.Vector3();
function pose(item, t, x, d, yaw, r) {
  const { group, b, shadow } = item;
  const turn = (r?.vx ?? 0) * 0.047,
    hop = r?.height ?? 0,
    tuck = r?.tuck ?? 0,
    speed = r?.speed ?? 0;
  const stun = r?.stun ?? 0;
  group.position.set(centre(d) + x, level(d), -d);
  group.rotation.x = -Math.atan(level(d - 0.5) - level(d + 0.5));
  b.root.position.y = hop + 0.082;
  b.root.rotation.set(-0.032 * hop * (r?.vy ?? 0), yaw - turn + sin(stun * 24) * stun, 0, 'YXZ');
  shadow.material.opacity = 1 - hop * 0.4;
  const breath = 0.025 * sin(t * 3 + b.index);
  b.spine.rotation.set(0.055 + speed * 0.005 + 0.23 * tuck + breath + stun * 0.65, 0, 0.77 * turn);
  b.neck.rotation.set(-0.2 * tuck + breath, -turn * 0.4, turn * -0.22 + breath);
  b.ears.forEach((ear, i) => (ear.rotation.z = sin(t * 4 + i) * 0.082));
  const blink = (t + 0.5 + 1.32 * b.index) % 3.6 < 0.1;
  for (const eye of b.eyes) {
    eye.closed.visible = blink || !!r?.finish;
    eye.opened.visible = !eye.closed.visible;
  }
  b.smile.visible = !r?.finish;
  b.mouth.visible = !!r?.finish;
  for (const { pivot, side, stick } of b.arms) {
    pivot.rotation.set(
      tuck * 0.6 - 0.19 + 0.1 * sin(t * 4),
      0,
      side * (0.61 + 0.28 * hop + breath + (r?.finish ? 1 : 0)),
    );
    // Keep the grip attached through the shoulder, spine and root transforms.
    pivot.localToWorld(stick.position.set(0, -0.49, 0.04));
    b.root.worldToLocal(stick.position);
    pole.set(-side * 0.34, stick.position.y - 0.07, 1.78 + 0.16 * tuck).normalize();
    stick.quaternion.setFromUnitVectors(up, pole);
  }
}

function snowSpray(scene) {
  const random = seed(1337);
  const seeds = Array.from({ length: 94 }, () => [random(), random(), random()]);
  const pos = new T.BufferAttribute(new Float32Array(seeds.length * 3), 3);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', pos);
  const particles = new T.Points(
    geometry,
    new T.PointsMaterial({
      size: 0.054,
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  particles.frustumCulled = false;
  scene.add(particles);
  return (r, t) => {
    particles.visible = !!r && r.speed > 2 && !r.height;
    if (!particles.visible) return;
    const pressure = 0.3 + Math.abs(r.vx) * 0.064 + Math.max(0, -r.tuck) * 0.38;
    const u = centre(r.distance) + r.x;
    seeds.forEach(([start, height, spread], i) => {
      const age = (start + t * 3.4) % 1,
        z = 0.25 + age * (r.speed * 0.14 + 0.25);
      const x = (i % 2 ? 1 : -1) * (0.155 + spread * age * 0.84) - r.vx * 0.18 * age;
      pos.setXYZ(i, u + x, level(r.distance - z) + height * sin(age * Math.PI) * pressure, z - r.distance);
    });
    pos.needsUpdate = true;
  };
}

// One lazy renderer, one fixed course and two independently posed bear rigs.
// The scissor rectangle keeps each rider's camera and depth buffer separate.
export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(51, 1, 0.1, 240);
  const landscape = createPiste(scene),
    rigs = [equipment(0), equipment(1)],
    spray = snowSpray(scene);
  for (const rig of rigs) scene.add(rig.group);
  renderer.setScissorTest(true);
  let width, height, reduced;
  function resize(lowPower) {
    reduced = lowPower;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        lowPower ? 1 : 2,
        Math.sqrt((lowPower ? 950000 : 2200000) / (width * height)),
      ),
    );
    renderer.setSize(width, height, false);
  }
  function view(left, bottom, w, h, fov, dx = 0, dy = 0) {
    camera.aspect = w / h;
    camera.fov = fov;
    camera.setViewOffset(w, h, dx, dy, w, h);
    renderer.setViewport(left, bottom, w, h);
    renderer.setScissor(left, bottom, w, h);
    landscape(camera, reduced);
    renderer.render(scene, camera);
  }
  function render(race, t, preview, card) {
    if (!width || !height) return;
    const pair = race.riders.length === 2;
    if (preview) {
      const d = race.done ? length - 6 : 2;
      const portrait = height > width;
      const axis = portrait ? 0 : Math.min(width * 0.47, card.right + 12);
      const free = portrait ? card.top : height;
      const dist = Math.max(4.25, (4.04 * height) / free, (4.13 * height) / (width - axis));
      // Reframe with an off-axis projection. Lowering the lens to fit the
      // portrait card would put it beneath the snow on narrow screens.
      camera.position.set(centre(d), level(d) + 1.44 + Math.max(0, dist - 4) * 0.17, -d + dist);
      camera.lookAt(centre(d), level(d) + 0.82, -d);
      for (const [i, item] of rigs.entries()) {
        item.group.visible = pair || i === 0;
        pose(item, t, pair ? sides[i] * 0.78 : 0, d, -sides[i] * 0.21, null);
      }
      spray(null, t);
      view(0, 0, width, height, 48, -axis / 2, (height - free) / 2);
      return;
    }
    const stacked = pair && height > width;
    const w = pair && !stacked ? width / 2 : width,
      h = stacked ? height / 2 : height;
    for (const [i, r] of race.riders.entries()) {
      const d = r.distance;
      const narrow = Math.max(0, Math.min(1, (1.2 - w / h) * 1.4));
      const back = 6 + 1.2 * narrow;
      camera.position.set(
        centre(d - back) + r.x * 0.88,
        level(d - back) + 2.61 + 0.6 * narrow + 0.24 * r.height,
        -d + back,
      );
      camera.lookAt(centre(d + 8) + r.x * (0.55 + 0.22 * narrow), level(d + 8) + 1 + 0.24 * r.height, -d - 8);
      for (const [j, rig] of rigs.entries()) rig.group.visible = j === i;
      const yaw = Math.PI - Math.atan(centre(d + 0.5) - centre(d - 0.5));
      pose(rigs[i], t, r.x, d, r.finish ? 0 : yaw, r);
      spray(r, t);
      view(stacked ? 0 : i * w, stacked ? (1 - i) * h : 0, w, h, 50 + 13 * narrow + Math.min(1, r.boost) * 2);
    }
  }
  function dress(looks) {
    wardrobe(rigs[0].b, looks.bubu);
    wardrobe(rigs[1].b, looks.yier);
  }
  return { resize, render, dress };
}
