import { createDriving } from './driving.js';
import { createBuggy } from '../world/buggy.js';

export function createRide({ game, s, body, partner, quest, camera, notify, voice, save, stop }) {
  const engine = createDriving(game.blocks),
    { car } = engine;
  const art = createBuggy(game.scene);
  const actors = [game.bear, quest.yier];
  let brakeTime = 0;
  s.driving = false;
  function cancel() {
    if (!s.driving) return;
    engine.cancel();
    art.update(null);
    s.driving = false;
    for (const actor of actors) {
      actor.emote(0, 0);
      actor.root.rotation.set(0, car.yaw, 0);
    }
    stop();
  }
  function passengers() {
    return !!(s.rescued || s.p2);
  }
  function seat() {
    if (!passengers()) car.driver = 1;
    actors[0].emote(8, Infinity);
    if (passengers()) actors[1].emote(8, Infinity);
  }
  function swap() {
    if (!s.driving) return;
    if (!passengers()) return notify('救出一二或加入第二位玩家后可以换驾', 'pin');
    car.driver = 3 - car.driver;
    stop();
    seat();
    voice.sfx('latch', 0.4);
    notify((car.driver === 2 ? '一二' : '布布') + '接过了方向盘', 'pin');
  }
  function toggle(second = false) {
    if (s.driving) {
      const place = engine.exit();
      if (!place) {
        brakeTime = 0.8;
        return notify('请减速，找块平地再下车', 'pin');
      }
      cancel();
      Object.assign(s, place);
      body.reset(car.yaw);
      camera.place('walk', s.yaw);
      quest.reset();
      if (s.p2) partner.place();
      voice.sfx('latch', 0.5);
      save();
      return;
    }
    if (
      s.sailing ||
      s.room ||
      s.realm ||
      s.swim ||
      s.airborne ||
      s.climbing ||
      (s.p2 && (partner.q.airborne || partner.q.climbing || partner.q.swim)) ||
      !engine.start(s, second && s.p2 ? 2 : 1)
    ) {
      notify('请在野外开阔、平坦的陆地上叫车', 'pin');
      return;
    }
    stop();
    body.brake();
    partner.body.brake();
    Object.assign(s, { x: car.x, y: car.y, z: car.z, canClimb: false });
    if (s.p2) Object.assign(partner.q, { x: car.x, y: car.y, z: car.z, canClimb: false });
    s.driving = true;
    seat();
    camera.place('buggy', car.yaw + Math.PI);
    voice.sfx('latch', 0.52);
    notify('小笨汽车 · 前进或倒车，左右转向', 'pin');
  }
  function step(dt, x, z, pad2, brake) {
    const second = s.p2 && car.driver === 2;
    const { x: px, z: pz } = car;
    engine.step(dt, second ? pad2.x : x, second ? -pad2.y : -z, brakeTime > 0 || brake);
    brakeTime = Math.max(0, brakeTime - dt);
    s.odometer += Math.hypot(car.x - px, car.z - pz);
    const pose = { x: car.x, y: car.y, z: car.z, speed: Math.abs(car.speed) };
    Object.assign(s, pose);
    if (s.p2) Object.assign(partner.q, pose, { yaw: s.yaw });
  }
  function frame(t, dt, night) {
    art.update(car, dt, night, game.weather, s.quality);
    for (let i = 0; i < (passengers() ? 2 : 1); i++) {
      const actor = actors[i];
      actor.root.visible = true;
      actor.swim = false;
      const seat = art.seats[i + 1 === car.driver ? 0 : 1];
      actor.root.position.copy(seat).applyQuaternion(art.root.quaternion).add(art.root.position);
      actor.root.quaternion.copy(art.root.quaternion);
      if (i) actor.updatePlayer(t, dt, 0);
      else actor.update(t, dt, 0);
      actor.rig.head.getObjectByName('遮挡提示').visible = false;
    }
    art.grip(actors[car.driver - 1]);
  }
  return {
    car,
    step,
    toggle,
    swap,
    frame,
    seat,
    cancel,
    brake() {
      brakeTime = 0.42;
    },
    release() {
      brakeTime = 0;
    },
  };
}
