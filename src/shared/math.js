export const sin = Math.sin,
  cos = Math.cos,
  PI = Math.PI,
  TAU = 2 * PI;
export const sat = (v) => Math.max(0, Math.min(1, v));
export function smooth(a, b, t) {
  const u = sat((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export const lerp = (a, b, t) => a + (b - a) * t;
export function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const ease = (v, target, rate, dt) => lerp(v, target, 1 - Math.exp(-rate * dt));
export const wrap = (a) => Math.atan2(sin(a), cos(a));
