import { Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { rabbit, butterfly, duck, gull } from '../characters/wildlife.js';
import { ground } from './land.js';
import { seed, sin, cos, PI, TAU, ease, sat, smooth, wrap } from '../shared/math.js';

const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
function turn(m, angle, dt, rate = 8) {
  const delta = wrap(angle - m.rotation.y);
  m.rotation.y += delta * (1 - Math.exp(-rate * dt));
  return delta;
}

export function graze(m, blocks, rand) {
  const p = m.position;
  const rocks = blocks.filter(([x, z, r]) => Math.hypot(x - p.x, z - p.z) < r + 7);
  const clear = (x, z) =>
    ground(x, z) > 0.42 && !rocks.some(([u, v, r]) => (u - x) ** 2 + (v - z) ** 2 < (r + 0.29) ** 2);
  const home = p.clone();
  // A tree or stone may occupy the original spawn point after the forest changes.
  for (let i = 1; i <= 48 && !clear(p.x, p.z); i++) {
    p.x = home.x + sin(2.4 * i) * 0.3 * Math.sqrt(i);
    p.z = home.z + cos(2.4 * i) * 0.3 * Math.sqrt(i);
  }
  p.y = ground(p.x, p.z);
  home.copy(p);
  const start = p.clone(),
    end = p.clone();
  let wait = 1 + rand() * 3,
    progress = 1,
    alert = 0,
    rest = 0,
    heading = rand() * TAU;
  m.rotation.y = heading;
  function jump(angle, flee) {
    for (let i = 0; i < 12; i++) {
      const a = angle + 0.53 * Math.ceil(i / 2) * (i % 2 ? 1 : -1),
        stride = (flee ? 1.45 : 0.76) * (1 - i * 0.04);
      end.set(p.x + sin(a) * stride, 0, p.z + cos(a) * stride);
      if (distance(end, home) > 4 || !clear(end.x, end.z)) continue;
      // Check the path as well as the landing, so a fleeing rabbit can't jump through a fence.
      if (
        rocks.some(([x, z, r]) => {
          const u = sat(((x - p.x) * sin(a) + (z - p.z) * cos(a)) / stride);
          return Math.hypot(x - p.x - u * stride * sin(a), z - p.z - u * stride * cos(a)) < r + 0.28;
        })
      )
        continue;
      start.copy(p);
      progress = 0;
      heading = a;
      m.userData.action = flee ? 'flee' : 'hop';
      return;
    }
  }
  return (t, dt, player, weather) => {
    const d = distance(p, player),
      hiding = weather.rain > 0.38 || weather.night > 0.5;
    if (progress >= 1) {
      wait -= dt;
      if (d < 3.8) {
        m.userData.action = 'alert';
        heading = Math.atan2(player.x - p.x, player.z - p.z);
        if (d < 2.35 && (alert > 0.45 || d < 1.3)) jump(heading + PI, true);
      } else if (hiding) {
        m.userData.action = 'rest';
        if (distance(p, home) > 0.95 && wait <= 0) jump(Math.atan2(home.x - p.x, home.z - p.z), false);
      } else {
        m.userData.action = 'graze';
        if (wait <= 0) jump(rand() * TAU, false);
      }
    }
    const fleeing = m.userData.action === 'flee';
    turn(m, heading, dt, fleeing ? 21 : 10);
    if (progress < 1) {
      progress = sat(progress + dt / (fleeing ? 0.42 : 0.57));
      p.lerpVectors(start, end, smooth(0.14, 1, progress));
      if (progress === 1) wait = 1.7 + rand() * 3;
    }
    const hop = 4 * progress * (1 - progress);
    p.y = ground(p.x, p.z) + hop * (fleeing ? 0.4 : 0.27);
    alert = ease(alert, +(m.userData.action === 'alert'), 9, dt);
    rest = ease(rest, +(m.userData.action === 'rest'), 5, dt);
    m.userData.update(t, hop, alert, rest);
  };
}

function pollinate(m, { patch, occupied, flower }, rand) {
  const p = m.position,
    start = p.clone(),
    end = p.clone();
  let perch = flower;
  occupied.add(perch);
  let wait = rand() * 1.6,
    flight = 1,
    length = 1,
    height = 0;
  function leave(scared, player) {
    let chosen,
      best = -Infinity;
    for (const flower of patch) {
      const [x, , z] = flower;
      if (occupied.has(flower) || Math.hypot(x - p.x, z - p.z) < 0.38) continue;
      const score = rand() + (scared ? Math.hypot(x - player.x, z - player.z) : 0);
      if (score > best) {
        best = score;
        chosen = flower;
      }
    }
    if (!chosen) {
      wait = 1.5;
      return;
    }
    occupied.delete(perch);
    perch = chosen;
    occupied.add(perch);
    start.copy(p);
    end.fromArray(chosen);
    end.y += 0.057;
    flight = 0;
    length = 0.76 + distance(start, end) / (scared ? 2.5 : 1.54);
    height = (scared ? 1.36 : 0.5) + rand() * 0.46;
    m.userData.action = scared ? 'scatter' : 'fly';
  }
  return (t, dt, player, weather) => {
    const resting = weather.rain > 0.24 || weather.night > 0.48;
    if (flight >= 1) {
      wait -= dt;
      const scared = distance(p, player) < 1.4;
      m.userData.action = resting ? 'roost' : 'nectar';
      if ((wait <= 0 && !resting) || (scared && wait < 1)) leave(scared, player);
    }
    if (flight < 1) {
      flight = sat(flight + (dt * (resting ? 1.5 : 1)) / length);
      const arc = sin(flight * PI),
        u = smooth(0, 1, flight);
      turn(m, Math.atan2(end.x - p.x, end.z - p.z), dt);
      p.lerpVectors(start, end, u);
      p.x += arc * (0.3 * cos(t * 3) + 0.53 * weather.wind);
      p.z += arc * 0.24 * sin(t * 3);
      p.y = Math.max(ground(p.x, p.z) + 0.12, p.y + arc * (height + 0.19 * sin(t * 6)));
      if (flight === 1) wait = 1 + rand() * 2.8;
    }
    m.userData.update(t, smooth(0, 0.22, sin(PI * flight)));
  };
}

const wake = new RingGeometry(0.94, 1, 32).rotateX(-PI / 2);
function paddle(m, flock, rand) {
  const p = m.position,
    target = p.clone(),
    index = flock.length;
  const ripple = new Mesh(
    wake,
    new MeshBasicMaterial({ color: 0xddffff, transparent: true, depthWrite: false }),
  );
  m.add(ripple);
  flock.push(m);
  let wait = rand(),
    speed = 0,
    rest = 0;
  return (t, dt, player, weather) => {
    // Each chick follows the nearest remaining bird ahead of it.
    let ahead = index - 1;
    while (ahead >= 0 && flock[ahead].userData.captured) ahead--;
    const leader = flock[ahead];
    const scared = distance(player, p) < 3.1;
    const sleep = !scared && weather.night > 0.55;
    wait -= dt;
    if (scared) {
      const a = Math.atan2(p.x - player.x, p.z - player.z);
      target.set(p.x + 4 * sin(a), 0, p.z + 4 * cos(a));
      wait = 0;
    } else if (leader) {
      target.copy(leader.position);
    } else if (wait <= 0 && distance(p, target) < 0.2) {
      const a = rand() * TAU;
      target.set(18 + 7.2 * sin(a), 0, 16.4 + 4.5 * cos(a));
      wait = 2 + rand() * 3;
    }
    // Maintain following distance in the brood. Avoid overtaking at tight turns.
    const gap = leader && !scared ? (ahead === 0 ? 0.93 : 0.71) - 0.09 * weather.rain : 0;
    const d = distance(p, target);
    const pace = scared ? 2.76 : leader ? 2.14 : sleep ? 0 : 1.04 + weather.wind * 0.25;
    speed = ease(speed, Math.min(pace, Math.max(0, d - gap) * 2.6), 6, dt);
    if (speed > 0.04) {
      turn(m, Math.atan2(target.x - p.x, target.z - p.z), dt, 5);
      p.x += dt * sin(m.rotation.y) * speed;
      p.z += dt * cos(m.rotation.y) * speed;
    }
    for (const other of flock) {
      if (other.userData.captured) continue;
      const r = distance(p, other.position);
      const overlap = (!index || other === flock[0] ? 0.85 : 0.61) - r;
      if (overlap > 0 && r > 0) {
        p.x += ((p.x - other.position.x) / r) * overlap * 7 * dt;
        p.z += ((p.z - other.position.z) / r) * overlap * 7 * dt;
      }
    }
    // Keep the whole family in deep water, even when chased all the way across the lake.
    const bound = Math.max(1, Math.hypot((p.x - 18) / 8.7, (p.z - 16.4) / 5.4));
    p.x = 18 + (p.x - 18) / bound;
    p.z = 16.4 + (p.z - 16.4) / bound;
    if (!leader && speed > 0.17 && d < 0.3) wait = 2 + rand() * 2.4;
    if (!leader && !scared && bound > 1) target.copy(p);
    const still = speed < 0.2;
    m.userData.action = scared ? 'flee' : still ? (sleep ? 'rest' : 'feed') : leader ? 'follow' : 'swim';
    rest = ease(rest, +(sleep && still), 4, dt);
    const dip = still && !sleep ? Math.max(0, cos(2.6 * t)) ** 6 : 0;
    m.userData.update(t, dip, speed / 2.76, rest);
    const age = (t * 1.04) % 1,
      size = (0.33 + age * 0.67) * (leader ? 0.63 : 1);
    ripple.scale.set(size, 1, size * 1.16);
    ripple.position.set(0, 0.012, -age * speed * 0.45);
    ripple.material.opacity = (1 - age) * (0.24 + 0.1 * speed) * (1 - weather.night * 0.7);
  };
}

// Alternate feeding dives, powered climbs and gliding over three open-water habitats.
function soar(m, [x, z, rx, rz], rand) {
  const p = m.position;
  m.rotation.order = 'YXZ';
  let phase = rand() * TAU,
    height = 9 + rand() * 5,
    next = 2 + rand() * 6,
    speed = 3,
    flap = 0,
    rest = 0,
    diving = false,
    startled = 0,
    radius = 1,
    reach = 1;
  return (t, dt, player, weather) => {
    const scared = distance(p, player) < 4.5 && p.y < 4 && startled <= 0;
    startled = scared ? 6 : startled - dt;
    const perch = startled <= 0 && (weather.night > 0.5 || weather.rain > 0.67);
    next -= dt;
    if (next <= 0 || scared) {
      diving = startled <= 0 && !diving && rand() < 0.4;
      reach = 0.59 + rand() * 0.41;
      height = diving ? 0.6 : 6 + rand() * 8;
      next = diving ? 3.8 : 4 + rand() * 7;
    }
    const goal = perch ? 0.085 : height - (diving ? 0 : weather.fog * 3);
    const climb = Math.max(-3.7, Math.min(3.7, (goal - p.y) * 1.55));
    p.y += dt * climb;
    rest = ease(rest, +(perch && p.y < 0.29), 5, dt);
    speed = ease(speed, perch ? Math.min(3, p.y * 2) : 3.1 + weather.wind * 1.1, 2, dt);
    radius = ease(radius, reach, speed * 0.21, dt);
    phase += (dt * speed) / (radius * Math.hypot(rx * cos(phase), rz * sin(phase)));
    const px = x + radius * rx * sin(phase),
      pz = z - radius * rz * cos(phase);
    const a = Math.atan2(px - p.x, pz - p.z);
    p.x = px;
    p.z = pz;
    const bank = turn(m, a, dt, 8);
    m.rotation.z = Math.min(0.55, Math.max(-0.55, -bank * 3)) * (1 - rest);
    m.rotation.x = -0.15 * climb;
    m.userData.action = perch
      ? p.y < 0.29
        ? 'rest'
        : 'land'
      : climb > 0.6
      ? 'climb'
      : diving
      ? 'dive'
      : 'glide';
    flap = ease(flap, climb > 0.6 ? 1 : Math.max(0, sin(t * 1.2)) ** 6 * 0.65, 6, dt);
    m.userData.update(t, flap * (1 - rest), rest);
  };
}

export function wildlife(scene, blocks = [], flowers = []) {
  const list = [],
    rand = seed(93804),
    flock = [];
  function add(m, x, y, z, range, behavior, habitat) {
    m.position.set(x, y, z);
    scene.add(m);
    const tick = behavior(m, habitat, seed(73041 + list.length * 7919));
    list.push({ m, x, z, tick, range, clock: rand() * 10 });
  }
  for (let i = 0; i < 4; i++) add(duck(i > 0), 16, 0.006, 19 - i * 1.08, 70, paddle, flock);
  for (const [x, z] of [
    [-2.46, 26.9],
    [3.72, 29.37],
    [-13, 4],
    [31, 51],
    [-43, -28],
    [36, -39],
    [-39, 31],
    [54, 32],
    [21, -47],
    [-16, -39],
    [1, -9],
  ])
    add(rabbit(Math.floor(rand() * 3)), x, ground(x, z), z, 43, graze, blocks);
  const meadow = [
    [-2.5, 29.6],
    [2.65, 27.5],
    [4, 30],
    [-4, 24],
    [-3, 22],
    [2, 18],
  ];
  const occupied = new Set();
  function butterflies(x, z, i) {
    const patch = flowers.filter(([u, , v]) => (x - u) ** 2 + (z - v) ** 2 < 16);
    if (patch.length < 2) return;
    const flower = patch.find((f) => !occupied.has(f));
    if (flower)
      add(butterfly(i % 3), flower[0], flower[1] + 0.057, flower[2], 18, pollinate, {
        patch,
        occupied,
        flower,
      });
  }
  for (let i = 0; i < 67 && flowers.length; i++) {
    const [x, z] = meadow[i] || [rand() * 150 - 75, rand() * 150 - 75];
    butterflies(x, z, i);
  }
  for (let j = 0; j < 10; j++) {
    const area = j < 4 ? [18, 7, 8, 4] : j < 7 ? [94, -59, 9, 6] : [104, 28, 6, 9];
    const [x, z, rx, rz] = area;
    add(gull(), x, 10 + rand() * 3, z, 115, soar, [x, z, rx - rand() * 2, rz - rand()]);
  }
  const hibiscus = flowers.filter(([x]) => x > 106);
  for (let i = 0; i < hibiscus.length; i += 10) butterflies(hibiscus[i][0], hibiscus[i][2], i);
  let last = 0;
  return (t, player, weather) => {
    const dt = Math.max(0, Math.min(0.1, t - last));
    last = t;
    for (const entry of list) {
      const { m, x, z, tick, range } = entry;
      m.visible = !m.userData.captured && (player.x - x) ** 2 + (player.z - z) ** 2 < range * range;
      if (!m.visible || (!dt && m.userData.action)) continue;
      entry.clock += dt;
      tick(entry.clock, dt, player, weather);
    }
  };
}
