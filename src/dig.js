// Mine coordinates are relative to the winch. Each stage is a separate, hand-placed vein.
export const minerals = {
  nugget: { name: '金块', points: 100, radius: 23, grip: 0.16, speed: 1.38 },
  honey: { name: '蜜晶', points: 200, radius: 36, grip: 0.27, speed: 0.8 },
  gem: { name: '蓝宝石', points: 300, radius: 21, grip: 0.18, speed: 1.22 },
  stone: { name: '岩石', points: 20, radius: 30, grip: 0.5, speed: 0.52 },
};
export const floors = [
  { name: '琥珀浅层', target: 300, seconds: 45, layout: ['N.H.N', 'H.O.G', 'N..HN', '.GNO.'] },
  { name: '萤光岩洞', target: 500, seconds: 38, layout: ['O.N.H', '.HO.N', 'G.NO.', 'OH.GH'] },
  { name: '蔷薇矿脉', target: 700, seconds: 32, layout: ['NH.O.', 'GO.NH', '.NGO.', 'HON.G'] },
  { name: '星砂深井', target: 900, seconds: 27, layout: ['H.ON.', '.GN.O', 'NOH.G', 'G.OHN'] },
  { name: '蜂王宝库', target: 1100, seconds: 23, layout: ['NO.HO', 'H.G.N', 'GONOH', 'OH.GG'] },
];
const deposits = { N: 'nugget', H: 'honey', G: 'gem', O: 'stone' };
const offsets = [
  [-0.02, 0.03, 0, 0.04, -0.03],
  [0.04, -0.065, 0.03, -0.03, 0.04],
  [-0.03, 0.055, -0.04, 0.025, -0.04],
  [0.02, -0.01, 0.055, -0.04, 0.01],
];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export function field(width, height) {
  const aspect = width / height;
  const h = Math.max(720, 610 / aspect, 870 / Math.sqrt(aspect)),
    w = h * aspect;
  const deck = w < 780 ? 238 : 175;
  const depth = h - deck - Math.max(88, Math.min(160, h * 0.135));
  const span = Math.min(w * 0.416, depth * 1.32);
  return { w, h, deck, depth, span, scale: Math.min(1.11, w / 860, depth / 418) };
}
function limits(f, angle) {
  return Math.min((f.w * 0.5 - 17) / Math.abs(Math.sin(angle)), f.depth / Math.cos(angle));
}
export function createDig(index, f) {
  const level = floors[index];
  const items = [];
  level.layout.forEach((row, j) =>
    [...row].forEach((letter, i) => {
      if (letter === '.') return;
      const type = deposits[letter];
      items.push({
        type,
        ...minerals[type],
        u: (i - 2) * 0.45 + offsets[j][i],
        v: 0.2 + 0.225 * j + 0.036 * Math.sin(i * 13 + j * 41 + index * 37),
        tilt: Math.sin(i * 71 + j * 13) * 0.4,
      });
    }),
  );
  const d = {
    index,
    level,
    items,
    score: 0,
    phase: 'swing',
    angle: 0,
    direction: 1,
    seconds: level.seconds,
    started: false,
    load: null,
    burst: null,
    result: null,
    t: 0,
  };
  resizeDig(d, f);
  return d;
}
export function resizeDig(d, f) {
  const old = d.field;
  let extension = 0;
  if (old && d.phase !== 'swing') {
    extension = d.length / limits(old, d.angle);
    d.angle = Math.atan((Math.tan(d.angle) * (f.span / old.span)) / (f.depth / old.depth));
  }
  d.field = f;
  for (const item of d.items) {
    item.x = item.u * f.span;
    item.y = item.v * f.depth;
    item.r = item.radius * f.scale;
  }
  if (d.load) d.load.r = d.load.radius * f.scale;
  d.rest = 37 * f.scale;
  d.max = Math.min(1.39, Math.atan2(f.span, 0.14 * f.depth));
  d.angle = clamp(d.angle, -d.max, d.max);
  d.length = Math.max(d.rest, extension * limits(f, d.angle));
}
export function cast(d) {
  if (d.result) return;
  if (d.phase === 'swing') {
    d.started = true;
    d.phase = 'down';
  } else if (d.load?.type === 'stone') {
    d.load = null;
    d.phase = 'up';
  }
}
function move(d, dt) {
  const { field: f, level } = d;
  d.t += dt;
  if (d.started) d.seconds = Math.max(0, d.seconds - dt);
  if (d.seconds <= 0 && !d.load) {
    d.result = 'lost';
    return;
  }
  if (d.phase === 'swing') {
    d.angle += dt * d.direction * d.max * (0.85 + 0.076 * d.index);
    if (Math.abs(d.angle) >= d.max) {
      d.angle = Math.sign(d.angle) * d.max;
      d.direction *= -1;
    }
    return;
  }
  const rate = Math.max(f.span, f.depth);
  if (d.phase === 'down') {
    const end = limits(f, d.angle),
      next = Math.min(end, d.length + rate * 1.66 * dt);
    const sx = Math.sin(d.angle),
      sy = Math.cos(d.angle);
    // Test the entire travel segment and always take the closest hit, even at low frame rates.
    let hit = Infinity,
      slot = -1;
    d.items.forEach((o, i) => {
      const radius = o.r + 10 * f.scale;
      const cross = o.x * sy - o.y * sx,
        projection = o.x * sx + o.y * sy;
      if (Math.abs(cross) > radius) return;
      const half = Math.sqrt(radius * radius - cross * cross);
      const entry = projection - half;
      if (entry <= next && projection + half >= d.length && entry < hit) {
        hit = entry;
        slot = i;
      }
    });
    d.length = next;
    if (slot >= 0) {
      d.load = d.items.splice(slot, 1)[0];
      d.phase = 'haul';
      d.length = Math.max(d.rest, hit);
    } else if (next >= end) d.phase = 'up';
    return;
  }
  // Give the jaws time to close, even for a stone immediately below the winch.
  if (d.load && d.load.grip > 0) {
    d.load.grip -= dt;
    return;
  }
  d.length = Math.max(d.rest, d.length - rate * (d.load?.speed ?? 2.24) * dt);
  if (d.length > d.rest) return;
  if (d.load) {
    d.score += d.load.points;
    d.burst = { t: d.t, points: d.load.points };
    d.load = null;
    if (d.score >= level.target) d.result = 'won';
    else if (!d.items.length || d.seconds <= 0) d.result = 'lost';
  }
  d.phase = 'swing';
}
export function tickDig(d, dt) {
  // A catch already on the hook at the bell gets to finish its return trip.
  while (dt > 0 && !d.result) {
    const step = Math.min(dt, 1 / 60);
    move(d, step);
    dt -= step;
  }
}
