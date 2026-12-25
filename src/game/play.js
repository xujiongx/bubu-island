import { createEffects } from '../render/effects.js';
import { floor } from '../world/land.js';
import { places, harbor, mine, landing, friend, boutique } from '../world/locations.js';
import { sin, cos, PI, ease, wrap } from '../shared/math.js';
import { createQuest } from '../features/rescue/quest.js';
import { collectHoney, interaction, ready, near } from './progress.js';
import { createCameraController } from './camera.js';
import { moveWithinWorld } from './collision.js';

export function play(game, state, notify, save, voice) {
  const { scene, bear, jars, blocks } = game;
  const s = state;
  const fx = createEffects(scene);
  const quest = createQuest(game, s, save, notify, fx);
  const camera = createCameraController(game, s, quest);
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
    camera.stop();
    keyboard.clear();
    axis.x = axis.y = 0;
    jumpBuffer = 0;
  }
  function jump() {
    jumpBuffer = 0.19;
  }
  function canPose() {
    return !s.swim && !inAir && !s.sailing;
  }
  function perform(id, partnerId = id) {
    if (!canPose()) return;
    vx = vz = s.speed = 0;
    heading = s.yaw;
    bear.emote(id, 3);
    if (s.rescued) quest.perform(partnerId, t, 3);
    voice.gesture(id, 'bubu', s.rescued ? partnerId : 0);
  }
  function travel(index, arrival = false) {
    if (s.sailing) return;
    const isPier = index === 'harbor' || index === 'landing';
    if (isPier && (!ready(s) || s.onIsland !== (index === 'landing'))) return;
    if (index === 'boutique' && (!s.onIsland || !ready(s))) return;
    const p = { mine, harbor, landing, boutique }[index] ?? places[index];
    if (!p || (index === 'mine' && s.onIsland)) return;
    if (index === 'mine' || index === 'boutique') s.tracking = false;
    if (!isPier && index !== 'boutique' && s.onIsland) {
      s.onIsland = false;
      save();
    }
    if (arrival) s.tracking = s.onIsland && !s.rescued;
    s.x = arrival ? (s.onIsland ? 115.9 : 70.2) : p.x;
    s.z = p.z;
    s.y = floor(s.x, s.z);
    s.target = null;
    s.speed = 0;
    camera.place(index, arrival ? (s.onIsland ? -PI / 2 : PI / 2) : p.angle);
    heading = s.yaw + (index === 0 ? 0.145 : PI);
    vx = vz = vy = 0;
    energy = 1;
    inAir = lockRun = s.swim = false;
    stop();
    bear.root.position.set(s.x, s.y, s.z);
    bear.root.rotation.y = heading;
    bear.emote(0, 0);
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
      vx = vz = s.speed = 0;
    }
    if (s.sailing) {
      voice.sail(s.rescued);
      inAir = false;
      vy = 0;
    }
    if (action === 'rescue') {
      voice.reunion();
      // Show both friends in profile until the player moves or turns the camera.
      const toward = Math.atan2(friend.x - s.x, friend.z - s.z);
      heading = toward - 0.66;
      camera.pose(toward);
    }
    return action;
  }
  travel(s.onIsland ? 'landing' : 0, s.onIsland);
  function move(dt) {
    const key = (k) => (keyboard.has(k) ? 1 : 0);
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
    camera.steer(dt, key('KeyQ') - key('KeyE'), active || inAir || jumpBuffer > 0);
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
      voice.jump();
      jumpBuffer = 0;
    }
    jumpBuffer -= dt;
    const groundY = moveWithinWorld(s, blocks, s.x + vx * dt, s.z + vz * dt);
    const hy = Math.max(-0.65, groundY);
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
    discover();
  }
  function discover() {
    const { x: u, z: v } = s;
    if (s.target === 'boutique') {
      // The pin is in front of the door. Keep guiding until the owner can answer.
      if (interaction(s) === 'boutique') s.target = null;
    } else if (typeof s.target === 'string' && near(s, { harbor, landing, friend, mine }[s.target]) < 2.5) {
      s.target = null;
    }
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
      const unlocked = collectHoney(s, i);
      voice.honey(unlocked);
      j.m.visible = false;
      save();
      fx.spark(t, j.x, Math.max(0, s.y) + 1, j.z);
      energy = 1;
      if (unlocked) notify('蜂蜜集齐！快去蜂蜜码头乘船', 'jar', 3900);
      else notify('蜂蜜 +1', 'jar');
    }
  }
  function frame(dt, night, talking = false) {
    const steps = Math.ceil(dt / 0.0167) || 1;
    for (let i = 0; i < steps; i++) {
      t += dt / steps;
      if (!s.sailing) move(dt / steps);
    }
    game.advanceWeather(dt, s.weather, night);
    quest.update(t, dt, night, arrive, camera.posing);
    bear.root.position.set(s.x, s.y, s.z);
    if (!s.sailing) bear.root.rotation.y = heading;
    bear.swim = s.swim;
    bear.update(t, dt, s.speed, inAir, vy, s.swim);
    fx.tick(t, s);
    if (talking) camera.talkCamera(talking);
    else if (!s.sailing) camera.follow(dt, inAir);
    game.render(t, night);
  }
  return {
    frame,
    canPose,
    perform,
    dress(looks) {
      s.looks = looks;
      bear.dress(looks.bubu);
      quest.yier.dress(looks.yier);
      perform(5, 4);
      fx.spark(t, s.x, s.y + 1.1, s.z);
    },
    travel,
    interact,
    keyboard,
    axis,
    jump,
    drag: camera.drag,
    scale: camera.scale,
    resetCamera: () => camera.reset(heading),
    stop,
  };
}
