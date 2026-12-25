import * as T from 'three';
import {
  ground,
  floor,
  cos,
  sin,
  PI,
  lerp,
  bridges,
  bridgeDeck,
  places,
  harbor,
  mine,
  landing,
  friend,
  smooth,
} from './land.js';
import { createQuest, ready, near } from './quest.js';
const clamp = T.MathUtils.clamp;
const ease = (v, target, rate, dt) => lerp(v, target, 1 - Math.exp(-rate * dt));
const wrap = (a) => Math.atan2(sin(a), cos(a));
function effects(scene) {
  const ringGeo = new T.RingGeometry(0.915, 1, 33).rotateX(-PI / 2);
  const rings = Array.from({ length: 4 }, () => {
    const m = new T.Mesh(
      ringGeo,
      new T.MeshBasicMaterial({ color: 0xecfffc, transparent: true, depthWrite: false }),
    );
    m.visible = false;
    scene.add(m);
    return m;
  });
  const puff = new T.IcosahedronGeometry(1, 0);
  const bits = Array.from({ length: 27 }, (_, i) => {
    const m = new T.Mesh(puff, new T.MeshBasicMaterial({ color: [0xffda32, 0xfff9d2, 0xff9b1e][i % 3] }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let then = -10,
    lastWave = 0,
    slot = 0,
    origin;
  return {
    spark(t, x, y, z) {
      then = t;
      origin = { x, y, z };
    },
    tick(t, s) {
      if (s.swim && t - lastWave > (s.speed > 0.4 ? 0.29 : 0.68)) {
        const m = rings[slot++ % 4];
        lastWave = t;
        m.position.set(s.x, 0.023, s.z);
        m.userData.t = t;
        m.visible = true;
      }
      for (const m of rings)
        if (m.visible) {
          const a = t - m.userData.t;
          m.scale.setScalar(0.45 + a * 1.03);
          m.material.opacity = 0.63 * (1 - a);
          m.visible = a < 1;
        }
      if (!origin) return;
      const d = t - then;
      bits.forEach((m, i) => {
        m.visible = d < 0.76;
        if (!m.visible) return;
        const a = i * 2.45,
          r = (0.32 + 1.92 * d) * (0.72 + 0.4 * sin(i * 65));
        m.position.set(
          origin.x + r * sin(a),
          origin.y + d * (3.3 + sin(i * 741) * 1.56) - 4.6 * d * d,
          origin.z + r * cos(a),
        );
        m.rotation.set(i, d * 6, d * 8);
        m.scale.set(0.069, 0.13, 0.069).multiplyScalar(1 - d / 0.77);
      });
      if (d > 0.76) origin = undefined;
    },
  };
}
export function play(game, state, notify, save) {
  const { camera, scene, bear, jars, blocks } = game,
    fx = effects(scene),
    s = state,
    quest = createQuest(game, s, save, notify, fx);
  const pre = new T.Vector3(),
    look = new T.Vector3(),
    arm = new T.Vector3();
  let yawGoal = 0,
    pitchGoal = 0.167,
    pitch = 0.167,
    distance = 8.42,
    zoom = 8.42,
    actual = 8.42,
    followY = 0,
    portrait = 0;
  let vx = 0,
    vz = 0,
    vy = 0,
    jumpBuffer = 0,
    inAir = false,
    heading = PI,
    lockRun = false;
  let energy = 1,
    restoreAfter = 0,
    t = 0;
  const keyboard = new Set(),
    axis = { x: 0, y: 0 };
  function stop() {
    keyboard.clear();
    axis.x = axis.y = 0;
    jumpBuffer = 0;
  }
  function jump() {
    jumpBuffer = 0.19;
  }
  function drag(x, y) {
    yawGoal -= x * 0.006;
    pitchGoal = clamp(pitchGoal - y * 0.0045, -0.06, 1.29);
  }
  function scale(d) {
    zoom = clamp(zoom * Math.exp(d), 3.55, 17.8);
  }
  function resetCamera() {
    yawGoal = heading - PI;
    pitchGoal = 0.167;
    zoom = 8.42;
  }
  function travel(index, arrival = false) {
    if (s.sailing) return;
    const isPier = index === 'harbor' || index === 'landing';
    if (isPier && (!ready(s) || s.onIsland !== (index === 'landing'))) return;
    const p =
      index === 'mine' ? mine : index === 'harbor' ? harbor : index === 'landing' ? landing : places[index];
    if (!p || (index === 'mine' && s.onIsland)) return;
    if (index === 'mine') s.tracking = false;
    if (!isPier && s.onIsland) {
      s.onIsland = false;
      save();
    }
    if (arrival) s.tracking = s.onIsland && !s.rescued;
    portrait = 0;
    s.x = arrival ? (s.onIsland ? 115.9 : 70.2) : p.x;
    s.z = p.z;
    s.y = floor(s.x, s.z);
    s.target = null;
    s.speed = 0;
    followY = s.y;
    s.yaw = yawGoal = arrival ? (s.onIsland ? -PI / 2 : PI / 2) : p.angle;
    const tower = index === 5 || index === 1;
    pitch = pitchGoal = tower ? -0.048 : index === 'mine' ? 0.12 : 0.167;
    zoom = actual = distance = tower ? 17.36 : 8.42;
    heading = s.yaw + (index === 0 ? 0.145 : PI);
    vx = vz = vy = 0;
    energy = 1;
    inAir = lockRun = s.swim = false;
    stop();
    bear.root.position.set(s.x, s.y, s.z);
    bear.root.rotation.y = heading;
    quest.reset();
  }
  function arrive() {
    s.sailing = false;
    s.onIsland = !s.onIsland;
    travel(s.onIsland ? 'landing' : 'harbor', true);
    save();
    notify(s.onIsland ? '抵达星贝岛' : '回到风铃岛', 'pin');
  }
  function interact() {
    const action = quest.act(t);
    if (action) {
      stop();
      vx = vz = 0;
    }
    if (s.sailing) {
      inAir = false;
      vy = 0;
    }
    if (action === 'rescue') {
      // Show both friends in profile until the player moves or turns the camera.
      const toward = Math.atan2(friend.x - s.x, friend.z - s.z);
      heading = toward - 0.66;
      s.yaw = yawGoal = toward - PI / 2;
      pitch = pitchGoal = 0.17;
      portrait = 1;
    }
    return action;
  }
  travel(s.onIsland ? 'landing' : 0, s.onIsland);
  function move(dt) {
    const key = (k) => (keyboard.has(k) ? 1 : 0);
    yawGoal += (key('KeyQ') - key('KeyE')) * dt * 1.91;
    s.yaw += wrap(yawGoal - s.yaw) * (1 - Math.exp(-19 * dt));
    pitch = ease(pitch, pitchGoal, 16, dt);
    distance = ease(distance, zoom, 12, dt);
    let x = axis.x + key('KeyD') + key('ArrowRight') - key('KeyA') - key('ArrowLeft'),
      z = axis.y + key('KeyS') + key('ArrowDown') - key('KeyW') - key('ArrowUp');
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    const active = len > 0.03,
      run =
        active &&
        !s.swim &&
        !lockRun &&
        (key('ShiftLeft') || key('ShiftRight') || Math.hypot(axis.x, axis.y) > 0.88);
    if (run) {
      energy = Math.max(0, energy - dt * 0.114);
      restoreAfter = t + 0.51;
      if (energy <= 0) lockRun = true;
    } else if (t > restoreAfter) {
      energy = Math.min(1, energy + dt * 0.237);
      if (energy >= 0.36) lockRun = false;
    }
    s.energy = energy;
    if (
      portrait === 1 &&
      (active ||
        inAir ||
        jumpBuffer > 0 ||
        Math.abs(yawGoal - s.yaw) > 0.003 ||
        Math.abs(pitchGoal - pitch) > 0.003 ||
        Math.abs(zoom - distance) > 0.01)
    )
      portrait = 0.99;
    const rate = s.swim ? 3.12 : run ? 7.6 : 4.05;
    const dx = cos(s.yaw) * x + sin(s.yaw) * z,
      dz = -sin(s.yaw) * x + cos(s.yaw) * z;
    const acc = inAir ? 6.2 : s.swim ? 8 : 18;
    vx = ease(vx, dx * rate, acc, dt);
    vz = ease(vz, dz * rate, acc, dt);
    if (!active && Math.hypot(vx, vz) < 0.02) vx = vz = 0;
    if (active) heading += wrap(Math.atan2(dx, dz) - heading) * (1 - Math.exp(-17 * dt));
    if (jumpBuffer > 0 && !inAir) {
      vy = s.swim ? 6.65 : 7.28;
      inAir = true;
      jumpBuffer = 0;
    }
    jumpBuffer -= dt;
    let u = s.x + vx * dt,
      v = s.z + vz * dt;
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
    const groundY = floor(u, v),
      hy = Math.max(-0.65, groundY);
    if (inAir) {
      vy -= 18.7 * dt;
      s.y += vy * dt;
      if (s.y <= hy) {
        s.y = hy;
        vy = 0;
        inAir = false;
      }
    } else s.y = hy;
    s.swim = groundY < -0.44 && !inAir;
    s.speed = Math.hypot(vx, vz);
    if (typeof s.target === 'string' && near(s, { harbor, landing, friend, mine }[s.target]) < 2.5)
      s.target = null;
    for (const [i, p] of places.entries()) {
      const d = (p.x - u) ** 2 + (p.z - v) ** 2;
      if (d < 49 && !s.seen.has(i)) {
        s.seen.add(i);
        save();
        notify('发现了' + p.name, 'pin');
      }
      if (i === s.target && d < 12) {
        s.target = null;
        notify('到达' + p.name, 'pin');
      }
    }
    for (let i = 0; i < jars.length; i++) {
      const j = jars[i];
      if (s.got.has(i) || (j.x - u) ** 2 + (j.z - v) ** 2 > 1.28 ** 2) continue;
      const alreadyReady = ready(s);
      s.got.add(i);
      j.m.visible = false;
      if (!alreadyReady && ready(s)) {
        s.target = null;
        s.tracking = true;
      }
      save();
      fx.spark(t, j.x, Math.max(0, s.y) + 1, j.z);
      energy = 1;
      if (!alreadyReady && ready(s)) notify('蜂蜜集齐！快去蜂蜜码头乘船', 'jar', 3900);
      else notify('蜂蜜 +1', 'jar');
    }
  }
  function follow(dt) {
    followY = ease(followY, Math.max(-0.27, s.y), inAir ? 6 : 12, dt);
    // Orbit around an elevated target, then pull in smoothly if a wall or the canopy intervenes.
    const lift = 0.84 + distance * 0.197 * Math.pow(cos(pitch), 2);
    look.set(s.x, followY + lift, s.z);
    arm.set(sin(s.yaw) * cos(pitch), sin(pitch), cos(s.yaw) * cos(pitch));
    pre.set(s.x, followY + 0.98, s.z);
    const bx = arm.x * distance,
      bz = arm.z * distance,
      by = arm.y * distance + lift - 0.98;
    let max = distance;
    for (const [x, z, r, h, crown, bottom] of blocks) {
      const dx = x - s.x,
        dz = z - s.z;
      if (r < 0.14 || h < pre.y || Math.abs(dx) > distance + 4 || Math.abs(dz) > distance + 4) continue;
      const f = clamp((dx * bx + dz * bz) / (bx * bx + bz * bz), 0, 1);
      if (f < 0.055 || pre.y + by * f > h + 0.35) continue;
      const radius = (crown && pre.y + by * f > bottom - 0.46 ? crown : r) + 0.48,
        off = (dx - bx * f) ** 2 + (dz - bz * f) ** 2;
      if (off < radius * radius)
        max = Math.min(
          max,
          Math.max(Math.min(distance, 4.6), distance * f - Math.sqrt(radius * radius - off)),
        );
    }
    for (let i = 1; i <= 10; i++) {
      const f = i / 10;
      if (ground(s.x + bx * f, s.z + bz * f) > pre.y + by * f - 0.37) {
        max = Math.min(max, Math.max(Math.min(distance, 4.6), distance * (f - 0.15)));
        break;
      }
    }
    actual = max < actual ? Math.max(max, ease(actual, max, 37, dt)) : ease(actual, max, 6.7, dt);
    look.y = followY + 0.84 + (lift - 0.84) * Math.min(1, actual / distance) * Math.min(1, actual / 6.45);
    camera.position.copy(look).addScaledVector(arm, actual);
    camera.position.y = Math.max(
      ground(camera.position.x, camera.position.z) + 0.47,
      0.52,
      camera.position.y,
    );
    if (s.rescued && camera.aspect < 0.86 && !portrait) {
      const dx = quest.companion.x - s.x,
        dz = quest.companion.z - s.z;
      const shift = clamp((cos(s.yaw) * dx - sin(s.yaw) * dz) * 0.3, -0.45, 0.45);
      look.x += cos(s.yaw) * shift;
      look.z -= sin(s.yaw) * shift;
    }
    if (s.onIsland && !s.rescued) {
      // Let the player see past Bubu's shoulder when walking straight toward the bubble.
      const d = near(s, friend),
        facing = ((s.x - friend.x) * sin(s.yaw) + (s.z - friend.z) * cos(s.yaw)) / d;
      const offset = smooth(7, 2, d) * smooth(0.63, 0.98, facing) * Math.min(5.4, actual * 0.68);
      camera.position.x += cos(s.yaw) * offset;
      camera.position.z -= sin(s.yaw) * offset;
      look.x += cos(s.yaw) * offset * 0.06;
      look.z -= sin(s.yaw) * offset * 0.06;
    }
    if (portrait > 0) {
      const center = pre.set((friend.x + s.x) / 2, followY + 1.13, (friend.z + s.z) / 2);
      look.lerp(center, portrait);
      const spacing = near(s, friend),
        length = Math.max(5.2, (spacing + 2.5) / Math.min(1.1, camera.aspect));
      camera.position.lerp(center.addScaledVector(arm, length), portrait);
      if (portrait < 1) portrait = Math.max(0, portrait - dt * 2.9);
    }
    quest.sight();
    camera.lookAt(look);
  }
  // Cut to a two-shot above the dialogue, without changing the player's orbit settings.
  function talkCamera() {
    const { x, z } = mine.owner,
      y = floor(x, z);
    const narrow = camera.aspect < 0.85;
    const front = Math.abs(s.x - x) < 1.1 && s.z > z;
    const side = front ? 2.8 : s.x > x ? -0.17 : 1.05;
    const focus = front ? 0 : s.x > x ? 0.98 : -0.46;
    camera.position.set(x + side, y + 2.1, z + (narrow ? 7.8 : 5.6));
    camera.lookAt(x + focus, y + (innerHeight < 660 ? -0.52 : 0.06), z + 0.34);
    bear.root.rotation.y = Math.atan2(x - s.x, z - s.z);
  }
  function frame(dt, night, talking = false) {
    const steps = Math.ceil(dt / 0.0167) || 1;
    for (let i = 0; i < steps; i++) {
      t += dt / steps;
      if (!s.sailing) move(dt / steps);
    }
    quest.update(t, dt, night, arrive, portrait === 1);
    bear.root.position.set(s.x, s.y, s.z);
    if (!s.sailing) bear.root.rotation.y = heading;
    bear.swim = s.swim;
    bear.update(t, dt, s.speed, inAir, vy, s.swim);
    fx.tick(t, s);
    if (talking) talkCamera();
    else if (!s.sailing) follow(dt);
    game.render(t, night);
  }
  return { frame, travel, interact, keyboard, axis, jump, drag, scale, resetCamera, stop };
}
