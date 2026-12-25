import { floor, bridges, bridgeDeck } from '../world/land.js';
import { harbor, landing } from '../world/locations.js';

// Keep the prior position until all the rails have been resolved. The approach side matters.
export function moveWithinWorld(s, blocks, u, v) {
  // Each coast is swimmable. Only the ferry crosses the deep channel.
  const cx = s.onIsland ? 127 : 0,
    cz = s.onIsland ? -48 : 0,
    limit = s.onIsland ? 24 : 111;
  const edge = Math.hypot(u - cx, v - cz);
  if (edge > limit) {
    u = cx + ((u - cx) * limit) / edge;
    v = cz + ((v - cz) * limit) / edge;
  }
  const pier = s.onIsland ? landing : harbor;
  const prow = pier.to + (s.onIsland ? -3 : 3);
  if (Math.abs(u - prow) < 3.2 && Math.abs(v - pier.z) < 1.67) {
    if (Math.abs(s.x - prow) >= 3.2) u = prow + Math.sign(s.x - prow) * 3.2;
    else v = pier.z + Math.sign(s.z - pier.z) * 1.67;
  }
  if (
    Math.abs(u - pier.from) < Math.abs(pier.to - pier.from) - 3.8 &&
    (u - pier.from) * (pier.to - pier.from) > 0 &&
    Math.abs(Math.abs(v - pier.z) - 1.47) < 0.39 &&
    s.y < 1.34
  ) {
    v = pier.z + Math.sign(v - pier.z) * (Math.abs(s.z - pier.z) < 1.47 ? 1.08 : 1.86);
  }
  for (const [cx, cz, r, h] of blocks) {
    const dx = u - cx,
      dz = v - cz,
      radius = r + 0.347;
    if (Math.abs(dx) > radius || Math.abs(dz) > radius || s.y > h - 0.014) continue;
    const dist = Math.hypot(dx, dz);
    if (dist < radius && dist > 1e-6) {
      u = cx + (dx * radius) / dist;
      v = cz + (dz * radius) / dist;
    }
  }
  for (const b of bridges) {
    if (Math.abs(v - b.z) > b.half - 0.16 || Math.abs(u - b.x) > b.w + 0.59) continue;
    const edge = b.w - 0.14,
      rel = u - b.x,
      deck = bridgeDeck(b, v);
    if (s.y < deck + 1.02 && Math.abs(Math.abs(rel) - edge) < 0.418) {
      const inside = Math.abs(s.x - b.x) < edge;
      u = b.x + Math.sign(rel) * (edge + (inside ? -0.418 : 0.418));
    }
  }
  s.x = u;
  s.z = v;
  return floor(u, v);
}
