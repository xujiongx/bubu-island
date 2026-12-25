import * as T from 'three';
import { Sculpture } from '../../render/art.js';
import { sin, cos, TAU, wrap } from '../../shared/math.js';
import { townPins, mountainPins } from './routes.js';

// A single gate travels with the party between scenes. The light trails stay
// below eye level in the approach direction so they never hide the players.
export function createGate() {
  const root = new T.Group();
  root.name = '星贝传送阵';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const c = canvas.getContext('2d');
  c.translate(384, 384);
  const shade = c.createRadialGradient(0, 0, 12, 0, 0, 380);
  shade.addColorStop(0, '#0c96c57d');
  shade.addColorStop(0.74, '#17788ba8');
  shade.addColorStop(0.87, '#36e6f9af');
  shade.addColorStop(1, '#89fff200');
  c.fillStyle = shade;
  c.fillRect(-384, -384, 768, 768);
  c.strokeStyle = '#fffbcb';
  c.shadowColor = '#ffe69a';
  c.shadowBlur = 12;
  for (const radius of [74, 215, 238, 320, 336]) {
    c.beginPath();
    c.lineWidth = radius === 320 ? 8 : 4;
    c.arc(0, 0, radius, 0, TAU);
    c.stroke();
  }
  for (let i = 0; i < 12; i++) {
    c.rotate(TAU / 12);
    c.lineWidth = 5;
    c.fillStyle = i % 3 ? '#8cfcff' : '#ffe69b';
    c.beginPath();
    for (let j = 0; j < 8; j++) {
      const t = (j * TAU) / 8,
        l = j % 2 ? 8 : 28;
      c.lineTo(sin(t) * l, 278 + cos(t) * l);
    }
    c.fill();
    c.beginPath();
    c.moveTo(0, 72);
    c.lineTo(45, 138);
    c.lineTo(0, 213);
    c.lineTo(-45, 138);
    c.closePath();
    c.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const ring = new T.Mesh(
    new T.PlaneGeometry(4.85, 4.85).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  const stars = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xfff5a8 }),
    32,
  );
  const gem = new T.Object3D();
  stars.frustumCulled = false;
  const light = new T.PointLight(0x56fff1, 5, 4);
  light.position.y = 1;
  root.add(ring, stars, light);
  return {
    root,
    frame(t) {
      ring.rotation.y = t * 0.12;
      light.intensity = 5 + 2 * sin(t * 2.4);
      for (let i = 0; i < stars.count; i++) {
        const a = i * 2.4 + t * 0.36,
          f = (i * 0.373 + t * 0.43) % 1;
        gem.position.set(1.91 * sin(a), 0.04 + f * f * 1.78, 1.91 * cos(a));
        gem.scale.set(0.048, 0.13, 0.048).multiplyScalar(sin(f * Math.PI));
        gem.updateMatrix();
        stars.setMatrixAt(i, gem.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
    },
  };
}

function host(scene, p, alpine) {
  const root = new T.Group();
  root.name = alpine ? '向导小松' : '花商阿梨';
  root.position.set(p.x, 0, p.z);
  const orange = alpine ? 0x8e6651 : 0xc95e26,
    ink = 0x442c24,
    milk = 0xffedd0,
    scarf = alpine ? 0xc4352d : 0x21836d;
  const figure = new Sculpture();
  figure.part('orb', ink, 0, 0.56, 0, 0.395, 0.41, 0.32);
  figure.part('orb', orange, 0, 0.715, 0, 0.399, 0.36, 0.354);
  for (const s of [-1, 1]) {
    figure.part('orb', ink, 0.2 * s, 0.18, 0.035, 0.16, 0.185, 0.205);
    figure.part('orb', ink, 0.358 * s, 0.61, 0.09, 0.126, 0.292, 0.14, -0.42, 0, 0.18 * s);
  }
  figure.part('orb', scarf, 0, 0.922, 0, 0.47, 0.161, 0.432);
  figure.part('box', scarf, -0.18, 0.677, 0.345, 0.16, 0.42, 0.063, 0.09, 0, -0.24);
  figure.part('orb', 0xffc444, -0.12, 0.86, 0.419, 0.061);
  const body = figure.mesh();
  root.add(body);
  const face = new Sculpture();
  face.part('orb', orange, 0, 0, 0, 0.582, 0.481, 0.478);
  for (const s of [-1, 1]) {
    face.part('orb', milk, s * 0.42, 0.317, 0, 0.172, 0.207, 0.121, 0, 0, -0.32 * s);
    face.part('orb', ink, s * 0.42, 0.329, 0.051, 0.123, 0.143, 0.092, 0, 0, -0.32 * s);
    face.part('orb', milk, s * 0.306, -0.091, 0.302, 0.233, 0.173, 0.112, 0, 0.54 * s, 0.27 * s);
    face.part('orb', ink, s * 0.241, -0.017, 0.394, 0.137, 0.15, 0.066, 0, 0.48 * s, 0.35 * s);
    face.part('orb', milk, s * 0.175, 0.152, 0.422, 0.095, 0.051, 0.032, 0, 0.28 * s, -0.2 * s);
  }
  face.part('orb', milk, 0, -0.134, 0.421, 0.208, 0.134, 0.101);
  face.part('orb', 0x2c1e1e, 0, -0.076, 0.53, 0.069, 0.047, 0.041);
  if (alpine) {
    face.part('orb', 0x326588, 0, 0.398, 0.012, 0.46, 0.246, 0.388);
    face.part('orb', milk, 0, 0.655, 0.018, 0.11);
    face.part('hoop', 0x4c9ca7, 0, 0.322, 0, 0.468, 0.62, 0.409);
  } else
    for (let i = 0; i < 6; i++)
      face.part(
        'orb',
        i === 5 ? 0xffb02e : 0xffe8d9,
        0.389 + 0.074 * cos((i * TAU) / 5),
        0.235 + 0.074 * sin((i * TAU) / 5),
        0.32,
        0.066,
        0.066,
        0.046,
      );
  const head = face.mesh();
  body.add(head);
  const eyes = new Sculpture();
  for (const s of [-1, 1]) {
    eyes.part('orb', 0x211817, s * 0.218, 0, 0.453, 0.053, 0.064, 0.037);
    eyes.part('orb', 0xffffff, s * 0.216 - 0.014, 0.024, 0.484, 0.017);
  }
  const lids = eyes.mesh();
  head.add(lids);
  const lip = new Sculpture().part('orb', ink, 0, 0, 0, 0.047, 0.022, 0.014).mesh();
  lip.position.set(0, -0.18, 0.518);
  head.add(lip);
  const tail = new Sculpture();
  for (let i = 0; i < 8; i++)
    tail.part(
      'orb',
      i % 2 ? orange : ink,
      0.44 * sin(i * 0.25),
      0.095 * i,
      -0.26 - 0.076 * i,
      0.17,
      0.18,
      0.207,
    );
  const plume = tail.mesh();
  plume.position.y = 0.32;
  root.add(plume);
  scene.add(root);
  return (t, player, level) => {
    const facing = Math.atan2(player.x - p.x, player.z - p.z);
    root.rotation.y += wrap(facing - root.rotation.y) * 0.09;
    body.scale.y = 1 + 0.016 * sin(t * 3);
    head.position.y = 1.366 + 0.013 * sin(t * 3.2);
    head.rotation.z = 0.061 * sin(1.56 * t);
    plume.rotation.y = 0.47 * sin(t * 1.67);
    lids.scale.y = Math.max(0.07, Math.min(1, Math.abs(sin(t * 0.94)) * 17));
    lip.scale.y = 0.75 + level * 2;
  };
}

function windbell(scene, p) {
  const frame = new Sculpture();
  const wood = 0x754529;
  frame.part('disc', wood, 0, 1.14, 0, 0.072, 2.28, 0.072);
  frame.part('box', wood, 0, 2.27, 0, 1.27, 0.105, 0.14);
  frame.part('cap', 0x356963, 0, 2.46, 0, 0.45, 0.3, 0.45);
  frame.part('disc', 0xffc76a, 0, 0.18, 0, 0.119, 0.15, 0.119);
  const post = frame.mesh();
  post.position.set(p.x + (p.id === 'market' ? 1.04 : 0), 0, p.z);
  scene.add(post);
  const parts = new Sculpture();
  parts.part('stem', wood, 0, -0.15, 0, 0.015, 0.3, 0.015);
  parts.part('orb', 0xffb841, 0, -0.31, 0, 0.196, 0.175, 0.196);
  parts.part('beam', 0xdd8523, 0, -0.439, 0, 0.255, 0.165, 0.255);
  parts.part('hoop', 0xffdf7a, 0, -0.51, 0, 0.237, 0.22, 0.237);
  parts.part('orb', 0x633725, 0, -0.539, 0, 0.065);
  parts.part('box', 0xe64948, 0, -0.776, 0, 0.128, 0.36, 0.021);
  const bell = parts.mesh();
  bell.position.set(0.412, 2.216, 0);
  post.add(bell);
  const star = new T.Mesh(new T.OctahedronGeometry(0.125), new T.MeshBasicMaterial({ color: 0xffe679 }));
  post.add(star);
  return (t, state) => {
    const found = !!(state.bells & p.bell);
    star.position.y = 2.92 + 0.1 * sin(2.4 * t);
    star.scale.y = 1.52;
    star.rotation.y = t * 2;
    star.material.color.setHex(found ? 0x75ffcc : 0xffdd51);
    bell.rotation.x = sin(3.24 * t + p.x) * (found ? 0.49 : 0.149);
    bell.rotation.y = sin(t * 0.91) * 0.33;
  };
}
export function populate(scene, town) {
  const p = town ? townPins[1] : mountainPins[1];
  const update = host(scene, p, !town);
  const bells = town ? townPins.filter((pin) => pin.bell).map((place) => windbell(scene, place)) : [];
  const blocks = [{ ...p, r: 0.52, h: 2 }];
  if (town)
    for (const pin of townPins.filter((pin) => pin.bell))
      blocks.push({ ...pin, x: pin.x + (pin === p ? 1.04 : 0), r: 0.14, h: 2.5 });
  return {
    blocks,
    frame(t, s, visitor, level) {
      update(t, visitor, level);
      for (const tick of bells) tick(t, s);
    },
  };
}
