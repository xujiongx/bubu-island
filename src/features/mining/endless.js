import { seed } from '../../shared/math.js';

// Rewards use the displayed floor number. Endless mining is tracked separately
// from the original five levels but contributes to the same honey reserve.
export function endlessReward(floor) {
  return 1 + Math.min(4, Math.floor((floor - 1) / 3));
}

const seams = ['紫晶裂隙', '翠水长廊', '绯霞洞窟', '流星断层', '金砂回廊'];
export const movingLoot = {
  firefly: { name: '星萤晶', points: 350, radius: 25, grip: 0.16, speed: 1.42 },
  cart: { name: '运金车', points: 250, radius: 31, grip: 0.22, speed: 0.96 },
  chest: { name: '补给箱', points: 100, radius: 26, grip: 0.18, speed: 1.14 },
};

export const toolKit = {
  magnet: { name: '磁石', key: 'Digit1', pad: 'LB', effect: '一钩强吸，穿过岩石' },
  frost: { name: '冰晶', key: 'Digit2', pad: 'Y', effect: '停表并定住目标 5 秒', duration: 5 },
  winch: { name: '绞盘', key: 'Digit3', pad: 'RB', effect: '收钩提速一倍，持续 8 秒', duration: 8 },
};

// A new trip shuffles the deposits. Retrying a floor reuses its seed, so a
// missed moving catch follows the same path even after a screen rotation.
export function endlessFloor(index, trip) {
  const random = seed(trip + Math.imul(index + 1, 314159));
  const depth = index / (index + 10);
  const layout = Array.from({ length: 4 }, () => Array(5));
  // Reserve the middle of the first row for supplies. The cart travels across
  // three slots, and the flying crystal has two clear slots in its own row.
  layout[0][2] = 'B';
  const track = 1 + Math.floor(random() * 3);
  layout[track].splice(1, 3, '.', 'C', '.');
  const flight = 1 + ((track + Math.floor(random() * 2)) % 3);
  const left = random() < 0.5;
  layout[flight].splice(left ? 0 : 3, 2, 'F', '.');
  // The fixed deposits alone are worth 2,000 points on every floor.
  const rocks = Math.min(5, 2 + Math.floor(index / 3));
  const tiles = [...'GGGGHHHNN', ...'O'.repeat(rocks), ...'.'.repeat(5 - rocks)];
  for (const row of layout) {
    for (let i = 0; i < row.length; i++) {
      if (!row[i]) row[i] = tiles.splice(Math.floor(random() * tiles.length), 1)[0];
    }
  }
  return {
    name: seams[index % seams.length],
    layout: layout.map((row) => row.join('')),
    reward: endlessReward(index + 1),
    // Smooth limits keep very deep floors playable. Motion still gets faster
    // between the discrete increases in quota and reductions in time.
    target: 500 + 50 * Math.floor(27 * depth),
    seconds: 35 - Math.floor(17 * depth),
    swingRate: 0.9 + 0.75 * depth,
    travelRate: 0.96 + 1.52 * depth,
    startPhase: random() * Math.PI * 2,
  };
}

export function placeLoot(item, d) {
  const { level, field } = d;
  const a = d.motion * level.travelRate + level.startPhase;
  if (item.type === 'cart') {
    item.x = 0.51 * Math.sin(a) * field.span;
    item.y = item.v * field.depth;
    item.tilt = 0;
    item.spin = (item.x / item.r) * 4;
  } else if (item.type === 'firefly') {
    item.x = (Math.sign(item.u) * 0.64 + 0.27 * Math.cos(a * 1.36)) * field.span;
    item.y = (item.v + 0.046 * Math.sin(a * 2.72)) * field.depth;
    item.tilt = Math.sin(a * 1.36) * 0.31;
  } else {
    item.x = 0.043 * Math.sin(a * 1.15) * field.span;
    item.y = (item.v + 0.03 * Math.cos(a * 1.5)) * field.depth;
    item.tilt = 0.082 * Math.sin(a * 1.15);
  }
  item.flap = d.motion;
}

export function useTool(d, key) {
  if (!d.endless || d.result || !d.tools[key] || d.active[key] || d.seconds <= 0) return false;
  if (key === 'magnet') {
    if (!d.p2 && d.phase !== 'swing' && d.phase !== 'down') return false;
    d.magnetic = true;
    if (d.p2) d.p2.magnetic = true;
  }
  d.tools[key]--;
  d.active[key] = toolKit[key].duration ?? true;
  return true;
}

export function advanceLoot(d, dt) {
  const { active } = d;
  // Duration starts with the first cast. The winch can run while time is frozen.
  const unfrozen = Math.max(0, dt - active.frost);
  if (d.started) {
    active.frost = Math.max(0, active.frost - dt);
    active.winch = Math.max(0, active.winch - dt);
    d.seconds = Math.max(0, d.seconds - unfrozen);
  }
  d.motion += unfrozen;
  for (const item of d.items) {
    if (!item.mobile) continue;
    item.prevX = item.x;
    item.prevY = item.y;
    placeLoot(item, d);
  }
}
