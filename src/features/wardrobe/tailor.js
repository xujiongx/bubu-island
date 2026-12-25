import * as T from 'three';
import { Sculpture } from '../../render/art.js';
import { boutique } from '../../world/locations.js';
import { smooth } from '../../shared/math.js';

const fur = 0xfff8ec,
  pink = 0xffa0a8,
  trim = 0xffdfc2,
  apron = 0xf46173,
  mint = 0x4fcba8,
  dark = 0x522d31;
const { sin, cos, hypot, abs } = Math;

export function createTailor(shop) {
  const { owner, building } = boutique;
  const bunny = new T.Group();
  bunny.name = '绒绒';
  bunny.position.set(owner.x - building.x, 0, owner.z - building.z);
  shop.add(bunny);
  const face = new Sculpture(),
    body = new Sculpture(),
    eyes = new Sculpture();
  face.part('orb', fur, 0, 0, 0, 0.546, 0.443, 0.46);
  for (const side of [-1, 1]) {
    face.part('orb', pink, 0.334 * side, -0.116, 0.334, 0.091, 0.053, 0.028, 0, side * 0.5);
    eyes.part('orb', dark, side * 0.193, -0.031, 0.433, 0.047, 0.061, 0.033);
    eyes.part('orb', 0xffffff, side * 0.193 - 0.01, -0.007, 0.461, 0.014);
    face.part('orb', fur, 0.066 * side, -0.118, 0.448, 0.081, 0.062, 0.043);
    body.part('orb', fur, 0.152 * side, 0.122, 0.047, 0.152, 0.126, 0.191);
    body.part('orb', mint, 0.092 * side, 0.74, 0.259, 0.103, 0.072, 0.052, 0, 0, side * 0.26);
    body.part('orb', trim, 0.126 * side, 0.598, 0.267, 0.031);
  }
  const mouth = new Sculpture();
  mouth.part('orb', dark, 0, 0, 0, 0.046, 0.038, 0.018);
  mouth.part('orb', pink, 0, -0.016, 0.017, 0.025, 0.013, 0.009);
  const lips = mouth.mesh(false);
  lips.position.set(0, -0.175, 0.451);
  lips.name = '绒绒口型';
  face.part('orb', 0xb95558, 0, -0.092, 0.49, 0.048, 0.032, 0.032);
  body.part('orb', apron, 0, 0.499, 0, 0.332, 0.387, 0.293);
  body.part('beam', apron, 0, 0.39, 0, 0.381, 0.261, 0.352);
  body.part('disc', trim, 0, 0.269, 0, 0.385, 0.042, 0.36);
  body.part('orb', fur, 0, 0.352, -0.312, 0.138);
  body.part('orb', 0xffc552, 0, 0.735, 0.307, 0.058);
  body.part('orb', pink, 0, 0.418, 0.311, 0.153, 0.106, 0.054);
  body.part('box', trim, 0, 0.475, 0.348, 0.282, 0.04, 0.039);
  const head = face.mesh(),
    gaze = eyes.mesh(false);
  head.position.y = 1.101;
  head.add(gaze, lips);
  bunny.add(head, body.mesh());
  const joints = [-1, 1].map((side) => {
    const ear = new Sculpture(),
      arm = new Sculpture();
    ear.part('orb', fur, 0, 0.229, 0, 0.14, 0.376, 0.12);
    ear.part('orb', pink, 0, 0.264, 0.069, 0.078, 0.269, 0.062);
    if (side === 1) {
      for (const sign of [-1, 1])
        ear.part('orb', mint, sign * 0.1, 0.074, 0.127, 0.118, 0.084, 0.063, 0, 0, sign * 0.22);
      ear.part('orb', 0xffc359, 0, 0.078, 0.17, 0.065);
    }
    const e = ear.mesh();
    e.position.set(side * 0.176, 0.31, -0.055);
    head.add(e);
    arm.part('orb', fur, 0, -0.152, 0, 0.1, 0.214, 0.107);
    arm.part('orb', trim, 0, -0.025, 0, 0.124, 0.13, 0.135);
    const a = arm.mesh();
    a.position.set(side * 0.26, 0.643, 0.012);
    bunny.add(a);
    return { a, e, side };
  });
  return (t, player) => {
    const dx = (player?.x ?? owner.x) - owner.x,
      dz = (player?.z ?? owner.z + 10) - owner.z;
    const near = smooth(6.8, 3.2, hypot(dx, dz));
    const wave = near * smooth(-0.72, 0.1, cos(1.92 * t));
    bunny.rotation.y = 0.31 * (1 - near) + near * Math.atan2(dx, Math.max(0.9, dz)) * 0.554;
    head.rotation.z = 0.054 * sin(t * 2.25) + wave * 0.061;
    head.rotation.x = -0.053 + wave * 0.054 * sin(t * 5.02);
    head.position.y = 1.101 + 0.011 * sin(t * 2.58);
    gaze.scale.y = 0.1 + smooth(0.007, 0.071, abs((t % 3.5) - 1.5)) * 0.9;
    for (const { a, e, side } of joints) {
      e.rotation.z = -side * (0.21 + 0.057 * sin(2.81 * t + side) + 0.11 * wave);
      a.rotation.x = -0.406;
      a.rotation.z =
        side * (0.48 + 0.076 * sin(2.58 * t) + (side < 0 ? wave * (1.54 + 0.36 * sin(t * 10)) : 0));
    }
  };
}
