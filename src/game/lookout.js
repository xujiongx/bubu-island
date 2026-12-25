import { Sculpture } from '../render/art.js';
import { timber } from '../world/surfaces.js';
import { ground } from '../world/land.js';

// The open observation deck sits on a crib of logs beside the campsite. The
// ladder and deck use the same dimensions for their geometry and handholds.
export function createLookout(scene, blocks) {
  const x = -37.35,
    z = 26,
    width = 1.75,
    depth = 1.58,
    y = ground(x, z + depth + 0.72),
    h = 4.15;
  const beam = 0x82462c,
    cut = 0xe4b47b,
    oak = 0xab6a3d,
    teal = 0x35716e,
    cream = 0xffe5af;
  const o = new Sculpture();
  for (let i = 0; i < 19; i++) {
    const tint = [0x874e37, 0x955b3d, 0x8b573b][i % 3];
    const y = h - 0.3 - 0.28 * i;
    for (const j of [-1, 1]) {
      o.part('disc', tint, 0, y, j * (depth - 0.23), 0.155, width * 2, 0.155, 0, 0, Math.PI / 2);
      o.part('disc', tint, j * (width - 0.23), y, 0, 0.155, depth * 2, 0.155, Math.PI / 2);
    }
  }
  for (let i = -5; i <= 5; i++)
    o.part('box', i % 2 ? 0xc2834b : 0xd59356, 0.33 * i, h - 0.08, 0, 0.322, 0.16, 2 * depth + 0.08);
  for (const side of [-1, 1]) {
    const u = side * (width - 0.18);
    for (const j of [-1, 1]) {
      o.part('box', beam, u, h / 2 - 0.03, j * (depth - 0.15), 0.24, h + 1.9, 0.24);
      o.part('box', teal, u, h + 0.9, j * (depth - 0.15), 0.31, 0.16, 0.31);
      o.part('box', cream, u, h + 0.98, j * (depth - 0.15), 0.32, 0.06, 0.32);
    }
    for (const level of [0.38, 0.79]) {
      o.part('box', oak, u, h + level, 0, 0.12, 0.13, 2 * depth - 0.24);
      if (side === -1) o.part('box', oak, 0, h + level, -depth + 0.15, width * 2 - 0.26, 0.13, 0.12);
    }
    o.part('box', teal, side * 0.59, h / 2 + 0.14, depth, 0.115, h + 0.79, 0.13);
    o.part('box', cut, side * 0.59, h + 0.53, depth, 0.14, 0.07, 0.14);
    for (let i = 0; i < 12; i++) {
      const level = (i + 0.5) * (h / 12);
      if (side === -1) o.part('box', cut, 0, level, depth + 0.05, 1.18, 0.103, 0.15);
      o.part('disc', 0xf9cb72, side * 0.59, level, depth + 0.1, 0.04, 0.035, 0.04, Math.PI / 2);
    }
  }
  // Rail colliders stop at waist height so a deliberate jump clears them.
  const top = y + h;
  const box = (cx, cz, hx, hz, roof) => {
    const block = [cx, cz, Math.hypot(hx, hz), roof, null, null, { hx, hz, yaw: 0 }];
    blocks.push(block);
    return block;
  };
  const deck = box(x, z, width, depth, top);
  for (const side of [-1, 1]) box(x + side * (width - 0.18), z, 0.12, depth, top + 0.98);
  box(x, z - depth + 0.15, width, 0.12, top + 0.98);
  const mesh = o.mesh(true, timber);
  mesh.name = '松果营地瞭望台';
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return { x, z: z + depth, top, deck };
}
