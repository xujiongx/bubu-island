import { cos, sin, seed, TAU, wrap } from '../../shared/math.js';
import { floor } from '../../world/land.js';
import { wetFeet } from '../../world/frontier.js';
import { strikeEffect, exposure } from '../../world/reactions.js';
import { resolveSolids } from '../../game/collision.js';

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const stats = {
  moss: [68, 2.5, 13],
  sand: [84, 2.7, 16],
  bog: [72, 3.1, 14],
  frost: [96, 2.6, 18],
  crystal: [80, 3.3, 15],
};
function groundAt(x, z, blocks) {
  const y = floor(x, z),
    pos = { x, y, z };
  if (wetFeet(x, z, y)) return null;
  resolveSolids(pos, blocks, 0.64);
  if (Math.hypot(pos.x - x, pos.z - z) > 0.04) return null;
  return pos;
}
export function createEncounter(zone, blocks, round = 0) {
  const [maxHp, pace, power] = stats[zone.id];
  const rng = seed(zone.x * 313 + zone.z + Math.imul(round, 0x9e3779b9)),
    monsters = [];
  for (let i = 0; i < 3; i++) {
    for (let n = 0; n < 48; n++) {
      const angle = (TAU * (i + rng() * 0.8)) / 3,
        r = 5 + rng() * 6;
      const pos = groundAt(zone.x + sin(angle) * r, zone.z + cos(angle) * r, blocks);
      if (!pos || monsters.some((m) => distance(m, pos) < 3)) continue;
      monsters.push({
        ...pos,
        home: pos,
        id: zone.id,
        phase: 'idle',
        time: 0,
        yaw: angle + Math.PI,
        maxHp,
        hp: maxHp,
        speed: 0,
        pace,
        power,
        hit: 0,
        burn: 0,
        freeze: 0,
      });
      break;
    }
  }
  return { monsters, drops: [], until: 0, round };
}
function damage(model, m, amount) {
  m.hp = Math.max(0, m.hp - amount);
  if (!m.hp) {
    m.phase = 'dead';
    m.time = 0.48;
    m.speed = m.freeze = m.burn = 0;
    model.drops.push({ id: m.id, x: m.x, y: m.y, z: m.z });
  }
}
function strike({ game, model, sound, notify }, m, weapon) {
  const reaction = strikeEffect(game.weather, weapon, m);
  // Capture the element on impact before replacing the old status.
  const shards = weapon === 'sword' ? m.freeze > 0 : m.burn > 0;
  if (!reaction.freeze && !reaction.burn) {
    m.burst = { x: m.x, y: m.y, z: m.z, shards, age: 0, wind: game.weather?.wind ?? 0 };
  }
  m.hit = 0.28;
  m.freeze = reaction.freeze;
  m.burn = reaction.burn;
  if (m.freeze > 0) {
    m.phase = 'recover';
    m.time = 0.38;
  }
  const amount = Math.round((weapon === 'sword' ? 36 : 28) * reaction.damage);
  damage(model, m, amount);
  sound(reaction.burn ? 'burn' : reaction.freeze ? 'freeze' : 'hit');
  const message = reaction.label + ' · −' + amount;
  // An immediate pickup can replace the toast in the same simulation step.
  if (shards) model.combo = { message, remaining: 1.2 };
  notify(message, 'pin', 750);
}
function seek(model, p, range) {
  let best = null;
  for (const m of model.monsters) {
    const d = distance(p, m);
    if (m.hp > 0 && d <= range) {
      best = m;
      range = d;
    }
  }
  return best;
}
export function useWeapon(ctx, p) {
  const { model, sound } = ctx,
    bow = p.weapon === 'bow';
  p.cooldown = bow ? 0.82 : 0.5;
  p.swing = 0.32;
  const target = seek(model, p, bow ? 24 : 3.3);
  if (target) p.yaw = Math.atan2(target.x - p.x, target.z - p.z);
  sound(bow ? 'arrow' : 'slash');
  if (bow) {
    const slope = target ? (target.y - p.y - 0.18) / Math.max(distance(p, target), 1) : 0;
    model.projectiles.push({ x: p.x, z: p.z, y: p.y + 1, yaw: p.yaw, slope, time: 1.05 });
  } else {
    for (const m of model.monsters) {
      if (!m.hp || distance(p, m) > 3.3 || Math.abs(p.y - m.y) > 1.75) continue;
      if (Math.abs(wrap(Math.atan2(m.x - p.x, m.z - p.z) - p.yaw)) < 1.28) strike(ctx, m, 'sword');
    }
  }
}
function arrows(ctx, dt) {
  const { projectiles, monsters } = ctx.model;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const a = projectiles[i],
      step = dt * 25;
    a.time -= dt;
    a.x += sin(a.yaw) * step;
    a.z += cos(a.yaw) * step;
    a.y += a.slope * step;
    // An arrow below a solid's top is stopped by the same trunk or rock that blocks a bear.
    const probe = { x: a.x, y: a.y, z: a.z };
    resolveSolids(probe, ctx.game.blocks, 0.12);
    if (a.y < floor(a.x, a.z) || probe.x !== a.x || probe.z !== a.z) {
      ctx.notify('冰箭被挡住了，换个角度试试', 'pin', 950);
      projectiles.splice(i, 1);
      continue;
    }
    const target = monsters.find(
      (m) => m.hp > 0 && distance(a, m) < 0.94 && Math.abs(a.y - m.y - 0.8) < 0.95,
    );
    if (target) strike(ctx, target, 'bow');
    if (target || a.time <= 0) projectiles.splice(i, 1);
  }
}
function move(m, speed, dt, ctx) {
  const { game, model } = ctx;
  const offsets = m.phase === 'strike' ? [0] : [0, 0.83, -0.83];
  for (const turn of offsets) {
    const heading = m.yaw + turn;
    const pos = groundAt(m.x + sin(heading) * speed * dt, m.z + cos(heading) * speed * dt, game.blocks);
    if (!pos || Math.abs(pos.y - m.y) > 0.53 || distance(pos, model.zone) > model.zone.radius + 2) continue;
    if (model.monsters.some((other) => other !== m && other.hp && distance(pos, other) < 1.2)) continue;
    Object.assign(m, pos);
    m.speed = speed;
    return;
  }
}
function advanceMonster(m, dt, ctx) {
  const { model, sound } = ctx;
  m.speed = 0;
  m.hit = Math.max(0, m.hit - dt);
  if (m.burst && (m.burst.age += dt) >= 0.64) m.burst = null;
  if (!m.hp) {
    m.time = Math.max(0, m.time - dt);
    return;
  }
  if (m.burn > 0) {
    const sky = exposure(ctx.game.weather);
    if (sky.wet || sky.cold) {
      m.burn = 0;
      m.burst = { x: m.x, y: m.y, z: m.z, shards: false, age: 0, wind: ctx.game.weather.wind ?? 0 };
    }
    damage(model, m, 5 * Math.min(dt, m.burn));
    m.burn = Math.max(0, m.burn - dt);
    if (!m.hp) return;
  }
  if (m.freeze > 0) {
    m.freeze = Math.max(0, m.freeze - dt * (exposure(ctx.game.weather).hot ? 3 : 1));
    return;
  }
  m.time = Math.max(0, m.time - dt);
  if (m.phase === 'windup') {
    if (!m.time) {
      m.phase = 'strike';
      m.time = 0.24;
    }
    return;
  }
  if (m.phase === 'strike') {
    move(m, 8.4, dt, ctx);
    for (const p of model.players) {
      if (p.hit > 0 || distance(m, p) > 1.6 || Math.abs(m.y - p.y) > 1.3) continue;
      p.hp = Math.max(0, p.hp - m.power);
      p.hit = 0.86;
      p.healDelay = 6;
      sound('hit');
    }
    if (!m.time) {
      m.phase = 'recover';
      m.time = 1.24;
    }
    return;
  }
  if (m.phase === 'recover' && m.time > 0) return;
  let target = m.home,
    range = Infinity;
  for (const p of model.players) {
    if (distance(p, model.zone) > model.zone.radius) continue;
    const d = distance(p, m);
    if (d < range) {
      target = p;
      range = d;
    }
  }
  m.yaw = Math.atan2(target.x - m.x, target.z - m.z);
  if (range < 3.0) {
    m.phase = 'windup';
    m.time = 0.78;
    return;
  }
  m.phase = target === m.home ? 'idle' : 'chase';
  if (distance(m, target) > 0.1) move(m, m.pace, dt, ctx);
}
export function advanceEncounter(ctx, dt) {
  const { model, award } = ctx;
  for (const p of model.players) {
    for (const key of ['swing', 'cooldown', 'swapDelay', 'hit', 'healDelay'])
      p[key] = p[key] > dt + 1e-8 ? p[key] - dt : 0;
    if (!p.healDelay && (!model.zone || model.cleared || distance(p, model.zone) > model.zone.radius))
      p.hp = Math.min(p.maxHp, p.hp + dt * 12);
  }
  if (!model.zone) return;
  if (model.combo && (model.combo.remaining -= dt) <= 1e-8) model.combo = null;
  arrows(ctx, dt);
  for (const m of model.monsters) advanceMonster(m, dt, ctx);
  for (let i = model.drops.length - 1; i >= 0; i--) {
    const d = model.drops[i];
    if (d.retry > 0) {
      d.retry -= dt;
      continue;
    }
    if (model.players.some((p) => distance(p, d) <= 2.5 && Math.abs(p.y - d.y) < 2)) {
      if (award(d.id, 1) !== false) model.drops.splice(i, 1);
      else d.retry = 2;
    }
  }
}
