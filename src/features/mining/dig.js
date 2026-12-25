import { minerals, floors } from './levels.js';
import { endlessFloor, movingLoot, placeLoot, advanceLoot, toolKit } from './endless.js';

const deposits = { N: 'nugget', H: 'honey', G: 'gem', O: 'stone', C: 'cart', F: 'firefly', B: 'chest' };
const offsets = [
  [-0.02, 0.03, 0, 0.04, -0.03],
  [0.04, -0.065, 0.03, -0.03, 0.04],
  [-0.03, 0.055, -0.04, 0.025, -0.04],
  [0.02, -0.01, 0.055, -0.04, 0.01],
];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export function field(width, height, endless = false) {
  const aspect = width / height;
  const h = Math.max(720, 610 / aspect, 870 / Math.sqrt(aspect)),
    w = h * aspect;
  const deck = clamp(140 + (h / height) * (width <= 420 ? 60 : 0), w < 780 ? 238 : 175, h * 0.42);
  // Keep the last row clear of both the action bar and its small-screen caption.
  const controls = (h / height) * (endless && width <= 730 ? 92 : 62);
  const depth = h - deck - Math.max(88, Math.min(160, h * 0.135), Math.min(controls, h * 0.3));
  const span = Math.min(w * 0.416, depth * 1.32);
  return { w, h, deck, depth, span, scale: Math.min(1.11, w / 860, depth / 418) };
}
function limits(f, { angle, origin }) {
  const side = f.w * 0.5 - 17 - Math.sign(angle) * origin;
  return Math.min(side / Math.abs(Math.sin(angle)), f.depth / Math.cos(angle));
}
function newHook(direction) {
  return { phase: 'swing', angle: 0, direction, load: null, burst: null, magnetic: false };
}
export function createDig(index, f, trip = null, paired = false) {
  const endless = trip !== null;
  const level = endless ? endlessFloor(index, trip) : floors[index];
  const items = [];
  level.layout.forEach((row, j) =>
    [...row].forEach((letter, i) => {
      if (letter === '.') return;
      const type = deposits[letter];
      items.push({
        type,
        ...(minerals[type] ?? movingLoot[type]),
        mobile: !!movingLoot[type],
        u: (i - 2) * 0.45 + offsets[j][i],
        v: 0.2 + 0.225 * j + (endless ? 0.012 : 0.036) * Math.sin(i * 13 + j * 41 + index * 37),
        tilt: Math.sin(i * 71 + j * 13) * 0.4,
      });
    }),
  );
  const d = {
    index,
    endless,
    level,
    items,
    score: 0,
    ...newHook(1),
    p2: paired ? newHook(-1) : null,
    contribution: [0, 0],
    seconds: level.seconds,
    started: false,
    result: null,
    t: 0,
  };
  if (endless) {
    d.motion = 0;
    d.suppliedUntil = 0;
    d.tools = { magnet: 1, frost: 1, winch: 1 };
    d.active = { magnet: false, frost: 0, winch: 0 };
  }
  resizeDig(d, f);
  return d;
}
function resizeHook(hook, old, f, origin) {
  let extension = 0;
  if (old && hook.phase !== 'swing') {
    extension = hook.length / limits(old, hook);
    hook.angle = Math.atan((Math.tan(hook.angle) * (f.span / old.span)) / (f.depth / old.depth));
  }
  if (hook.load) hook.load.r = hook.load.radius * f.scale;
  hook.origin = origin;
  hook.rest = 37 * f.scale;
  hook.max = Math.min(origin ? 1.46 : 1.39, Math.atan2(f.span + Math.abs(origin), 0.14 * f.depth));
  hook.angle = clamp(hook.angle, -hook.max, hook.max);
  hook.length = Math.max(hook.rest, extension * limits(f, hook));
}
export function resizeDig(d, f) {
  const offset = 0.39 * f.span;
  resizeHook(d, d.field, f, d.p2 ? -offset : 0);
  if (d.p2) resizeHook(d.p2, d.field, f, offset);
  d.field = f;
  for (const item of d.items) {
    item.r = item.radius * f.scale;
    if (item.mobile) placeLoot(item, d);
    else {
      item.x = item.u * f.span;
      item.y = item.v * f.depth;
    }
  }
}
export function cast(d, second = false) {
  const hook = second ? d.p2 : d;
  if (!hook || d.result || d.seconds <= 0) return;
  if (hook.phase === 'swing') {
    d.started = true;
    hook.phase = 'down';
  } else if (hook.load?.type === 'stone') {
    hook.load = null;
    hook.phase = 'up';
  }
}
// Sweep the hook against each target in its own moving frame. A fast cart can
// cross the rope between ticks. Comparing time of impact also resolves which
// of two overlapping targets the hook reached first.
function contact(item, origin, sx, sy, start, travel, reach) {
  const x = item.mobile ? item.prevX : item.x;
  const y = item.mobile ? item.prevY : item.y;
  const dx = origin + sx * start - x,
    dy = sy * start - y;
  const vx = sx * travel - (item.x - x),
    vy = sy * travel - (item.y - y);
  const gap = dx * dx + dy * dy - (item.r + reach) ** 2;
  if (gap <= 0) return 0;
  const approach = -(dx * vx + dy * vy);
  if (approach <= 0) return Infinity;
  const speed = vx * vx + vy * vy;
  const delta = approach * approach - gap * speed;
  if (delta < 0) return Infinity;
  const time = (approach - Math.sqrt(delta)) / speed;
  return time <= 1 ? time : Infinity;
}

function descend(d, hook, travel, skip) {
  const end = limits(d.field, hook);
  const next = Math.min(end, hook.length + travel);
  const sx = Math.sin(hook.angle),
    sy = Math.cos(hook.angle);
  const reach = (hook.magnetic ? 45 : 10) * d.field.scale;
  let hit = Infinity,
    item;
  for (const o of d.items) {
    if (o === skip || (hook.magnetic && o.type === 'stone')) continue;
    const entry = contact(o, hook.origin, sx, sy, hook.length, next - hook.length, reach);
    if (entry < hit) {
      hit = entry;
      item = o;
    }
  }
  return { hit, item, next, end };
}
function stepHook(d, hook, id, dt, rate, descent) {
  if (d.seconds <= 0 && !hook.load) return;
  if (hook.phase === 'swing') {
    hook.angle += dt * hook.direction * hook.max * (d.level.swingRate ?? 0.85 + 0.076 * d.index);
    if (Math.abs(hook.angle) >= hook.max) {
      hook.angle = Math.sign(hook.angle) * hook.max;
      hook.direction *= -1;
    }
    return;
  }
  if (descent) {
    const { hit, item, next, end } = descent;
    if (item) {
      hook.load = d.items.splice(d.items.indexOf(item), 1)[0];
      hook.phase = 'haul';
      hook.length += hit * (next - hook.length);
    } else {
      hook.length = next;
      if (next >= end) hook.phase = 'up';
    }
    if (hook.phase !== 'down') hook.magnetic = false;
    return;
  }
  // Give the jaws time to close, even for a stone immediately below the winch.
  const haul = d.active?.winch ? dt * 2 : dt;
  if (hook.load && hook.load.grip > 0) {
    hook.load.grip -= haul;
    return;
  }
  hook.length = Math.max(hook.rest, hook.length - rate * (hook.load?.speed ?? 2.24) * haul);
  if (hook.length > hook.rest) return;
  if (hook.load) {
    const { points, type } = hook.load;
    d.score += points;
    d.contribution[id] += points;
    hook.burst = { t: d.t, points, type };
    if (type === 'chest') {
      for (const key of Object.keys(toolKit)) d.tools[key]++;
      d.suppliedUntil = d.t + 2.5;
    }
    hook.load = null;
  }
  hook.phase = 'swing';
}
function move(d, dt) {
  d.t += dt;
  if (d.endless) advanceLoot(d, dt);
  else if (d.started) d.seconds = Math.max(0, d.seconds - dt);
  const rate = Math.max(d.field.span, d.field.depth);
  const travel = rate * 1.66 * dt;
  let first = d.phase === 'down' ? descend(d, d, travel) : null;
  let second = d.p2?.phase === 'down' ? descend(d, d.p2, travel) : null;
  // The hook that touches a deposit first claims it. The other hook can
  // continue through the remaining deposits in the same simulation step.
  if (first?.item && first.item === second?.item) {
    if (first.hit <= second.hit) second = descend(d, d.p2, travel, first.item);
    else first = descend(d, d, travel, second.item);
  }
  stepHook(d, d, 0, dt, rate, first);
  if (d.p2) stepHook(d, d.p2, 1, dt, rate, second);
  if (d.endless) d.active.magnet = !!(d.magnetic || d.p2?.magnetic);
  if (d.score >= d.level.target) {
    d.result = 'won';
    d.resultAt = d.t;
  } else if ((!d.items.length || d.seconds <= 0) && !d.load && !d.p2?.load) d.result = 'lost';
}
export function tickDig(d, dt) {
  // A catch already on the hook at the bell gets to finish its return trip.
  while (dt > 0 && !d.result) {
    const step = Math.min(dt, 1 / 60);
    move(d, step);
    dt -= step;
  }
}
