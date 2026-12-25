import { lerp, TAU } from '../shared/math.js';

// One profile per species. Rendering and climbing share the curved centre line,
// twist and irregular bark of each ring, including the flare above the roots.
export const sides = 22;
export const firstBough = 3.12;
export function trunkRings(pine, rand) {
  const height = pine ? 6.8 : 4.9;
  return Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const radius = 0.33 - t * 0.285 + (i === 0 ? 0.12 : 0);
    return {
      x: 0.085 * Math.sin(t * 8),
      y: t * height - 0.16,
      twist: 0.19 * t,
      radii: Array.from({ length: sides }, () => radius * (0.9 + rand() * 0.16)),
    };
  });
}

// Intersect the two triangles of a bark panel at the requested height. The
// diagonal is shared with the index order emitted by canopy.js.
function radius(a, b, t, angle) {
  const step = TAU / sides;
  const index = Math.floor((angle - lerp(a.twist, b.twist, t)) / step);
  const j = ((index % sides) + sides) % sides,
    k = (j + 1) % sides;
  function point(row, column, delta) {
    const r = row.radii[column];
    const theta = index * step + delta + row.twist - angle;
    return { x: r * Math.sin(theta), z: r * Math.cos(theta) };
  }
  const slice = (p, q) => ({ x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t) });
  const lower = point(a, k, step),
    upper = point(b, j, 0);
  const diagonal = slice(lower, upper);
  if (Math.abs(diagonal.x) < 1e-8) return diagonal.z;
  const edge = diagonal.x > 0 ? slice(point(a, j, 0), upper) : slice(lower, point(b, k, step));
  return lerp(diagonal.z, edge.z, diagonal.x / (diagonal.x - edge.x));
}

// World-space cross section at a grip's height and azimuth. The outer
// collision cylinder deliberately remains wider for walking past the tree.
export function trunkAt(tree, height, angle) {
  const { rows, scale, yaw, base } = tree[7];
  const level = Math.max(
    0,
    Math.min(rows.length - 1, ((height - base) / scale - rows[0].y) / (rows[1].y - rows[0].y)),
  );
  const i = Math.min(rows.length - 2, Math.floor(level));
  const a = rows[i],
    b = rows[i + 1],
    t = level - i;
  const offset = lerp(a.x, b.x, t) * scale;
  return {
    x: tree[0] + offset * Math.cos(yaw),
    z: tree[1] - offset * Math.sin(yaw),
    radius: radius(a, b, t, angle - yaw) * scale,
  };
}
