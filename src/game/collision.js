import { floor, bridges, bridgeDeck } from '../world/land.js';
import { worldLimit } from '../world/frontier.js';
import { harbor, landing } from '../world/locations.js';

// The head is wider than the bear's feet. Low rocks meet the legs, full-height
// obstacles meet the upper body. Horizontal distances are in world metres.
export const playerRadius = 0.63;
const clamp = (a, lo, hi) => Math.max(lo, Math.min(a, hi));

// Return the signed separation and the outward normal. Rotate the query point
// into a building's frame so the front wall, corners and sides share one shape.
const normal = { x: 0, z: 0 };
function separation(x, z, r, box) {
  if (!box) {
    const d = Math.hypot(x, z);
    normal.x = d ? x / d : 0;
    normal.z = d ? z / d : 1;
    return d - r;
  }
  const { hx, hz, yaw } = box,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    u = x * c - z * s,
    v = z * c + x * s;
  let nx = u - clamp(u, -hx, hx),
    nz = v - clamp(v, -hz, hz),
    d = Math.hypot(nx, nz);
  if (d > 0) {
    nx /= d;
    nz /= d;
  } else if (Math.abs(u) - hx > Math.abs(v) - hz) {
    nx = Math.sign(u) || 1;
    d = Math.abs(u) - hx;
  } else {
    nz = Math.sign(v) || 1;
    d = Math.abs(v) - hz;
  }
  normal.x = nx * c + nz * s;
  normal.z = nz * c - nx * s;
  return d;
}

// Re-project contacts at corners. A foot already above a solid can land on it
// instead of passing through its lid or being pushed sideways on the next step.
export function resolveSolids(p, blocks, radius = playerRadius, ignore = null) {
  let support = -Infinity;
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    support = -Infinity;
    for (const block of blocks) {
      if (block === ignore) continue;
      const x = p.x - block[0],
        z = p.z - block[1],
        r = block[2];
      if (Math.abs(x) > r + radius || Math.abs(z) > r + radius) continue;
      const above = block[3] - p.y;
      const distance = separation(x, z, r, block[6]);
      if (above <= 0.012) {
        if (distance < radius * 0.28) support = Math.max(support, block[3]);
        continue;
      }
      const margin = (above < 0.8 ? radius * 0.68 : radius) - distance;
      if (margin <= 1e-7) continue;
      p.x += normal.x * margin;
      p.z += normal.z * margin;
      moved = true;
    }
    if (!moved) break;
  }
  return support;
}

function rails(s, radius) {
  const pier = s.onIsland ? landing : harbor;
  const prow = pier.to + (s.onIsland ? -3 : 3);
  const dx = s.x - prow,
    dz = s.z - pier.z;
  if (Math.abs(dx) < 3.2 && Math.abs(dz) < 1.67) {
    if (3.2 - Math.abs(dx) < 1.67 - Math.abs(dz)) s.x = prow + (Math.sign(dx) || 1) * 3.2;
    else s.z = pier.z + (Math.sign(dz) || 1) * 1.67;
  }
  const rail = radius * 0.85 + 0.09;
  if (
    Math.abs(s.x - pier.from) < Math.abs(pier.to - pier.from) - 3.8 &&
    (s.x - pier.from) * (pier.to - pier.from) > 0 &&
    Math.abs(Math.abs(dz) - 1.47) < rail &&
    s.y < 1.54
  ) {
    s.z = pier.z + Math.sign(dz) * (1.47 + (Math.abs(dz) < 1.47 ? -rail : rail));
  }
  for (const b of bridges) {
    if (Math.abs(s.z - b.z) > b.half || Math.abs(s.x - b.x) > b.w + radius) continue;
    const edge = b.w - 0.14,
      rel = s.x - b.x,
      deck = bridgeDeck(b, s.z);
    if (s.y < deck + 1.1 && Math.abs(Math.abs(rel) - edge) < rail) {
      s.x = b.x + Math.sign(rel) * (edge + (Math.abs(rel) < edge ? -rail : rail));
    }
  }
}

export function moveWithinWorld(s, blocks, u, v, radius = playerRadius) {
  u = clamp(u, -worldLimit, worldLimit);
  v = clamp(v, -worldLimit, worldLimit);
  // Keep only the pre-rescue story boundary. The rest of the sea is open.
  const edge = Math.hypot(u - 127, v + 48);
  if (!s.rescued && (s.onIsland ? edge > 24 : edge < 24)) {
    const angle = Math.atan2(v + 48, u - 127);
    u = 127 + Math.cos(angle) * 24;
    v = -48 + Math.sin(angle) * 24;
  }
  // The controller normally advances by < 7 cm. Subdivide longer companion
  // corrections too, so neither a thin wall nor a bridge rail can be skipped.
  const n = Math.max(1, Math.ceil(Math.hypot(u - s.x, v - s.z) / 0.16)),
    dx = (u - s.x) / n,
    dz = (v - s.z) / n;
  let support;
  for (let i = 0; i < n; i++) {
    s.x += dx;
    s.z += dz;
    rails(s, radius);
    support = resolveSolids(s, blocks, radius);
  }
  // A solid at the edge can still push a foot outside the saveable area.
  s.x = clamp(s.x, -worldLimit, worldLimit);
  s.z = clamp(s.z, -worldLimit, worldLimit);
  return Math.max(floor(s.x, s.z), support);
}
