import { seed, TAU, wrap } from '../../shared/math.js';
import { pastimes } from './catalog.js';
import { challenge } from './endless.js';

const pick = (r, n) => Math.floor(r.random() * n);
function shuffled(r, values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(r, i + 1);
    [result[j], result[i]] = [result[i], result[j]];
  }
  return result;
}

export const swatches = [
  ['橙色', '#f48035', 0, 1],
  ['草绿', '#75b245', 1, 2],
  ['紫色', '#946fc0', 0, 2],
  ['粉色', '#f7a1ad', 0, 3],
  ['天蓝', '#87cbea', 2, 3],
  ['淡黄', '#ffe790', 1, 3],
];
export const paint = [
  ['红', '#e65347'],
  ['黄', '#ffcb28'],
  ['蓝', '#247ac7'],
  ['白', '#fffef1'],
];
export const buoyColors = ['#ff7165', '#ffbe35', '#34d7a1', '#73bfff'];
export const rotate = (mask) => ((mask << 1) & 15) | (mask >> 3);

// Mask bits face north, east, south and west. Keep one known route through
// the random elbows and straights, but accept any stream that reaches the bed.
const routes = [
  [0, 4, 8, 9, 5, 1, 2, 6, 10, 11],
  [0, 1, 2, 3, 7, 6, 5, 9, 10, 11],
  [0, 4, 5, 1, 2, 3, 7, 6, 10, 11],
  [0, 1, 5, 4, 8, 9, 10, 6, 2, 3, 7, 11],
  [0, 4, 8, 9, 10, 6, 5, 1, 2, 3, 7, 11],
];
const bits = { '-4': 1, 1: 2, 4: 4, '-1': 8 };
// Build a fresh winding route in endless mode. Keep the entrance and the
// outlet fixed so the same illustration works at every difficulty.
function pipeRoute(r) {
  const path = [0];
  const target = r.tier >= 9 ? 12 : r.tier >= 4 ? 10 : 8;
  function extend(i) {
    if (i === 11) return path.length >= target;
    for (const d of shuffled(r, [1, -1, 4, -4])) {
      const j = i + d;
      if (j < 0 || j >= 12 || Math.abs((j % 4) - (i % 4)) > 1 || path.includes(j)) continue;
      path.push(j);
      if (extend(j)) return true;
      path.pop();
    }
    return false;
  }
  extend(0);
  return path;
}
function pipes(r) {
  r.route = r.round ? pipeRoute(r) : routes[pick(r, routes.length)];
  r.pipes = Array.from({ length: 12 }, () => [3, 6, 9, 12, 10, 5][pick(r, 6)]);
  r.par = 0;
  r.route.forEach((i, k) => {
    const a = r.route[k - 1] ?? -1,
      b = r.route[k + 1] ?? 12;
    const correct = bits[a - i] | bits[b - i];
    let mask = correct;
    for (let turns = pick(r, 4); turns; turns--) mask = rotate(mask);
    if (!k) while (mask & 8) mask = rotate(mask);
    r.pipes[i] = mask;
    while (mask !== correct) {
      r.par++;
      mask = rotate(mask);
    }
  });
  if (r.round) r.maxMoves = r.par + 15 - r.tier;
  irrigate(r);
}
function irrigate(r) {
  const wet = (r.wet = []);
  if (!(r.pipes[0] & 8)) return;
  wet.push(0);
  for (const i of wet) {
    for (const d of [-4, 1, 4, -1]) {
      const j = i + d;
      if (Math.abs(d) === 1 && Math.floor(i / 4) !== Math.floor(j / 4)) continue;
      if (r.pipes[i] & bits[d] && r.pipes[j] & bits[-d] && !wet.includes(j)) wet.push(j);
    }
  }
  if (wet.includes(11) && r.pipes[11] & 2) {
    r.score = 1;
    finish(r, r.moves <= r.par + 2 ? 3 : r.moves <= r.par + 9 ? 2 : 1);
  }
}

// Build a connected board by walking it once. The retained route is only
// a construction witness. A different valid route is just as good.
function trail(r) {
  const n = r.round ? 13 + Math.ceil(r.tier / 2) : 13 + pick(r, 4);
  const path = [pick(r, 20)];
  function extend(i) {
    if (path.length === n) return true;
    for (const d of shuffled(r, [1, -1, 5, -5])) {
      const j = i + d;
      if (j < 0 || j >= 20 || !neighbor(i, j) || path.includes(j)) continue;
      path.push(j);
      if (extend(j)) return true;
      path.pop();
    }
    return false;
  }
  extend(path[0]);
  r.route = path;
  r.visited = [path[0]];
  r.index = path[0];
  r.goal = path.length - 1;
}
const neighbor = (a, b) =>
  Math.abs((a % 5) - (b % 5)) + Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) === 1;

function mark(r) {
  r.target = (r.angle + 1.25 + 3.7 * r.random()) % TAU;
  r.width = 0.52 - r.score * 0.037 - r.tier * 0.007;
  r.rate = (r.score % 2 ? -1 : 1) * (1.42 + 0.16 * r.score + 0.055 * r.tier);
}
function signal(r) {
  r.beat = 0.77 - r.tier * 0.018;
  r.pattern = Array.from({ length: r.score + 2 + Math.floor(r.tier / 4) }, () => pick(r, 4));
  r.heard = 0;
  r.pulse = -1;
  r.playback = 0;
}
export function litBuoy(r) {
  const beat = (r.playback - 0.32) / r.beat;
  return beat >= 0 && beat % 1 < 0.65 ? (r.pattern[Math.floor(beat)] ?? -1) : -1;
}
function cast(r) {
  r.stage = 'wait';
  r.delay = 1.4 + 1.9 * r.random();
  r.line = 0;
  r.tension = 0;
}
function crane(r) {
  const top = r.stack.at(-1);
  r.swing = 0;
  r.beam = top.x + (r.score % 2 ? -1 : 1) * Math.min(190, 357 - top.w / 2 - Math.abs(top.x - 360));
}
function oven(r, i) {
  r.heat[i] = -0.2 - r.random() * 1.4;
}
export function createRound(id, initialSeed = Math.random() * 4294967296, round = 0) {
  const p = pastimes[id];
  if (!p) throw new RangeError('Unknown room ' + id);
  const r = {
    id,
    random: seed(initialSeed),
    ...challenge(id, round),
    time: 0,
    score: 0,
    index: 0,
    moves: 0,
    errors: 0,
    finished: false,
    stars: 0,
    serial: 0,
  };
  switch (id) {
    case 'mill':
      Object.assign(r, { index: 2, x: 360, drops: [], next: 0, spawned: 0 });
      break;
    case 'bakery':
      r.heat = shuffled(r, [0.26, -1, 0.55, 0.05, -0.65, -0.2]);
      break;
    case 'clock':
      r.angle = 0;
      r.precise = 0;
      mark(r);
      break;
    case 'flowers':
      pipes(r);
      break;
    case 'art':
      r.mixed = [];
      r.palette = [0, 1, 2, 3];
      r.order = shuffled(r, [0, 1, 2, 3, 4, 5]);
      break;
    case 'light':
      signal(r);
      break;
    case 'fishing':
      cast(r);
      break;
    case 'cabin':
      r.stack = [{ x: 360, w: 272 - r.tier * 5 }];
      crane(r);
      break;
    case 'books':
      r.cards = shuffled(r, [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
      r.open = [];
      r.found = [];
      break;
    case 'tent':
      trail(r);
      break;
  }
  return r;
}
function note(r, text, ok = true, cue = 'honey') {
  r.note = text;
  r.ok = ok;
  r.noted = r.time;
  r.cue = ok ? cue : 'drop';
  r.serial++;
}
function fault(r, text) {
  r.errors++;
  note(r, text, false);
  if (r.errors >= r.maxErrors) finish(r, 0, '失误达到上限');
}
function finish(r, stars, reason) {
  r.reason = reason;
  r.stars = stars;
  r.finished = true;
}
function score(r, text, stars = r.errors === 0 ? 3 : r.errors <= 2 ? 2 : 1) {
  note(r, text);
  r.score++;
  if (r.score === r.goal) finish(r, stars);
}
function placeBeam(r) {
  const top = r.stack.at(-1);
  const offset = Math.abs(top.x - r.beam) < 10 - r.tier / 3 ? 0 : r.beam - top.x;
  const w = top.w - Math.abs(offset);
  if (w < 18) {
    fault(r, '木料滑落了');
    finish(r, 0, '木料滑落了');
    return;
  }
  if (offset)
    r.scrap = {
      x: r.beam + Math.sign(offset) * w * 0.5,
      w: Math.abs(offset),
      sign: Math.sign(offset),
      time: r.time,
    };
  r.stack.push({ x: top.x + offset * 0.5, w });
  score(r, offset ? '叠好一层' : '严丝合缝', w >= 200 ? 3 : w >= 100 ? 2 : 1);
  crane(r);
}
function reel(r) {
  if (r.stage === 'wait') {
    fault(r, '太早啦，等浮漂沉下');
    cast(r);
  } else if (r.stage === 'bite') {
    r.stage = 'reel';
    r.tension = 0.52;
    note(r, '上钩了，轻点收线', true, 'hook');
  } else {
    r.tension += 0.16;
    if (r.tension > 1) {
      fault(r, '鱼线绷断了');
      cast(r);
    } else {
      r.line++;
      if (r.line >= 6 + r.score) {
        score(r, '钓到了！');
        if (r.finished) r.stage = 'caught';
        else cast(r);
      } else note(r, '', true, 'switch');
    }
  }
}
function walk(r, i) {
  if (!neighbor(r.index, i) || !r.route.includes(i)) return;
  if (i === r.visited.at(-2)) {
    r.visited.pop();
    r.score--;
    r.index = i;
    r.errors++;
    note(r, '退回一步', true, 'switch');
    if (r.errors >= r.maxErrors) finish(r, 0, '回退次数已用完');
  } else if (r.visited.includes(i)) note(r, '星星只能经过一次', false);
  else if (i === r.route.at(-1) && r.visited.length !== r.goal) note(r, '先点亮全部星星', false);
  else {
    r.index = i;
    r.visited.push(i);
    score(r, '', r.errors === 0 ? 3 : r.errors <= 5 ? 2 : 1);
  }
}
function pair(r, i) {
  if (r.open.length === 2 || r.open.includes(i) || r.found.includes(i)) return;
  r.open.push(i);
  if (r.open.length === 1) note(r, '', true, 'open');
  else {
    r.moves++;
    if (r.cards[r.open[0]] === r.cards[i]) {
      r.found.push(...r.open);
      r.open = [];
      score(r, '配对成功', r.moves <= 10 ? 3 : r.moves <= 15 ? 2 : 1);
    } else {
      r.turnBack = r.time + 0.88 - r.tier * 0.025;
      note(r, '', false);
    }
  }
}
function mix(r, i) {
  if (!r.mixed.length) {
    r.mixed = [i];
    note(r, '', true, 'switch');
    return;
  }
  if (r.mixed[0] === i) {
    r.mixed = [];
    note(r, '已清理画笔', true, 'switch');
    return;
  }
  const k = r.order[r.score];
  const color = swatches.findIndex(
    ([, , a, b]) => Math.min(i, r.mixed[0]) === a && Math.max(i, r.mixed[0]) === b,
  );
  r.mixed = [];
  if (k !== color) return fault(r, '调出了' + swatches[color][0] + '，再试试');
  score(r, swatches[k][0] + '画好了');
  if (r.round && !r.finished && r.score % (3 - Math.floor(r.tier / 5)) === 0) {
    // Keep the palette stable until both colours have been picked.
    const first = r.palette[0];
    r.palette = shuffled(r, r.palette);
    if (r.palette[0] === first) r.palette.push(r.palette.shift());
    r.note = '颜料换位啦';
  }
}
const grids = {
  mill: [5, 1],
  bakery: [3, 2],
  flowers: [4, 3],
  art: [4, 1],
  light: [4, 1],
  books: [4, 3],
  tent: [5, 4],
};
export function move(r, dx, dy) {
  if (r.finished || !grids[r.id]) return;
  const [cols, rows] = grids[r.id];
  const x = (r.index % cols) + dx,
    y = Math.floor(r.index / cols) + dy;
  if (x < 0 || x >= cols || y < 0 || y >= rows) return;
  if (r.id === 'tent') walk(r, y * cols + x);
  else r.index = y * cols + x;
}
// A single action is shared by a tap, a keyboard selection or a controller press.
export function act(r, i = r.index) {
  if (r.finished || !Number.isInteger(i) || i < 0) return;
  const [w, h] = grids[r.id] ?? [1, 1];
  if (i >= w * h) return;
  if (r.id === 'tent') {
    walk(r, i === r.index ? r.visited.at(-2) : i);
    return;
  }
  r.index = i;
  switch (r.id) {
    case 'mill':
      break;
    case 'bakery': {
      const heat = r.heat[i];
      if (heat < 0) break;
      if (heat >= 1) score(r, '金黄酥脆', r.errors <= 1 ? 3 : r.errors <= 4 ? 2 : 1);
      else fault(r, '还没烤好');
      if (!r.finished) oven(r, i);
      break;
    }
    case 'clock': {
      const gap = Math.abs(wrap(r.angle - r.target));
      if (gap <= r.width) {
        const perfect = gap <= r.width * 0.48;
        if (perfect) r.precise++;
        score(r, perfect ? '正中星星' : '校准成功', r.precise >= 4 && !r.errors ? 3 : r.errors <= 2 ? 2 : 1);
        if (!r.finished) mark(r);
      } else {
        fault(r, '错过刻度');
        if (!r.round && r.errors >= 5) finish(r, 0, '校时失败');
      }
      break;
    }
    case 'flowers':
      r.pipes[i] = rotate(r.pipes[i]);
      r.moves++;
      note(r, '', true, 'switch');
      irrigate(r);
      break;
    case 'art':
      mix(r, r.palette[i]);
      break;
    case 'light':
      if (r.playback !== null) break;
      r.pulse = i;
      r.pulseTime = r.time;
      if (i !== r.pattern[r.heard]) {
        fault(r, '再看一次信号');
        r.heard = 0;
        r.playback = -0.7;
      } else if (++r.heard === r.pattern.length) {
        score(r, '信号正确');
        if (!r.finished) {
          signal(r);
          r.playback = -0.7;
        }
      } else note(r, '', true, 'chime');
      break;
    case 'fishing':
      reel(r);
      break;
    case 'cabin':
      placeBeam(r);
      break;
    case 'books':
      pair(r, i);
      break;
  }
  if (!r.finished && r.moves >= r.maxMoves) finish(r, 0, '次数已用完');
}

export const lane = (i) => 80 + 140 * i;
function harvest(r, dt) {
  r.x += Math.sign(lane(r.index) - r.x) * Math.min(980 * dt, Math.abs(lane(r.index) - r.x));
  while (r.time >= r.next) {
    const i = pick(r, 5);
    const interval = r.tier >= 7 ? 3 : 4;
    const stone = ++r.spawned % interval === 0;
    const duration = Math.max(1.22, 2.35 - r.time * 0.018 - 0.06 * r.tier);
    r.drops.push({ i, stone, born: r.next, duration });
    // Leave enough time to cross all four lanes using the controller's
    // 370 ms initial delay and 130 ms repeat interval.
    const cadence = 1.04 - r.time * 0.011 - r.tier * 0.025;
    r.next += r.round ? Math.max(0.8, cadence) : cadence;
  }
  while (r.drops.length && r.time >= r.drops[0].born + r.drops[0].duration) {
    const drop = r.drops.shift();
    if (Math.abs(r.x - lane(drop.i)) > 65) continue;
    if (drop.stone) {
      r.score = Math.max(0, r.score - 1);
      fault(r, '石头砸到麦篮啦');
    } else score(r, '麦穗 +1', r.time < 22 ? 3 : r.time < 27 ? 2 : 1);
    if (r.finished) break;
  }
}
function fishing(r, dt) {
  if (r.stage === 'reel') {
    r.tension -= dt * (0.22 + 0.035 * r.score + 0.08 * Math.sin(r.time * 4) + r.tier * 0.014);
    if (r.tension <= 0) {
      fault(r, '线松了，鱼儿游走了');
      cast(r);
    }
  } else if ((r.delay -= dt) <= 0) {
    if (r.stage === 'wait') {
      r.stage = 'bite';
      r.delay = 1.35 - 0.05 * r.tier;
      note(r, '快提竿！', true, 'splash');
    } else {
      fault(r, '错过了，等下一条');
      cast(r);
    }
  }
}
function tick(r, dt) {
  r.time += dt;
  switch (r.id) {
    case 'mill':
      harvest(r, dt);
      break;
    case 'bakery':
      r.heat.forEach((v, i) => {
        const next = v + dt * (0.19 + 0.018 * (i % 3) + 0.004 * r.score) * (1 + 0.041 * r.tier);
        r.heat[i] = next;
        if (next >= 1.53) {
          oven(r, i);
          fault(r, '面包烤焦啦');
        } else if (v < 1 && next >= 1) note(r, '面包出炉！', true, 'chime');
      });
      break;
    case 'clock':
      r.angle = (r.angle + dt * r.rate) % TAU;
      break;
    case 'books':
      if (r.open.length === 2 && r.time >= r.turnBack) r.open = [];
      break;
    case 'cabin': {
      const top = r.stack.at(-1);
      r.swing += dt * (1.61 + 0.15 * r.score + 0.075 * r.tier);
      // Remain centred on the last successful cut, even with a narrow beam.
      const amplitude = Math.min(190, 357 - top.w / 2 - Math.abs(top.x - 360));
      r.beam = top.x + (r.score % 2 ? -1 : 1) * Math.cos(r.swing) * amplitude;
      break;
    }
    case 'light':
      if (r.playback !== null) {
        const prev = litBuoy(r);
        r.playback += dt;
        const next = litBuoy(r);
        if (next >= 0 && next !== prev) note(r, '', true, 'chime');
        if (r.playback >= 0.32 + r.beat * r.pattern.length) {
          r.playback = null;
          note(r, '轮到你了', true, 'switch');
        }
      }
      break;
    case 'fishing':
      fishing(r, dt);
      break;
  }
  if (!r.finished && r.time >= r.seconds) finish(r, 0, '时间到');
}
export function advance(r, dt) {
  if (!Number.isFinite(dt)) return;
  while (dt > 0 && !r.finished) {
    const t = Math.min(dt, 1 / 60);
    tick(r, t);
    dt -= t;
  }
}
