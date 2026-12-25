import { createEffects } from '../render/effects.js';
import { floor } from '../world/land.js';
import { places, harbor, mine, landing, friend, boutique } from '../world/locations.js';
import { PI } from '../shared/math.js';
import { createQuest } from '../features/rescue/quest.js';
import { collectHoney, interaction, ready, near } from './progress.js';
import { createCameraController } from './camera.js';
import { createRigidBodies } from './rigidBodies.js';
import { createPlayerBody } from './playerBody.js';
import { createFlashlight } from './flashlight.js';
import { createLookout } from './lookout.js';
import { createRooms } from '../features/houses/rooms.js';
import { doorAt } from '../features/houses/doors.js';

export function play(game, state, notify, save, voice) {
  const { scene, bear, jars, blocks } = game;
  const s = state;
  const fx = createEffects(scene);
  const quest = createQuest(game, s, save, notify, fx);
  const camera = createCameraController(game, s, quest);
  const flashlight = createFlashlight(scene, bear);
  const rooms = createRooms(game, s, quest.yier);
  const ladder = createLookout(scene, blocks);
  const physics = createRigidBodies(scene, blocks, voice.sfx);
  const body = createPlayerBody(s, blocks, ladder, () => voice.jump());
  let t = 0,
    indoorTime = 0;
  const keyboard = new Set(),
    axis = { x: 0, y: 0 };
  function stop() {
    camera.stop();
    keyboard.clear();
    axis.x = axis.y = 0;
    body.cancelJump();
    if (s.room) rooms.stop();
  }
  function jump() {
    if (!s.room) body.jump();
    else if (rooms.jump()) voice.jump();
  }
  function canPose() {
    return s.room ? rooms.canPose() : !s.swim && !s.airborne && !s.sailing && !s.climbing;
  }
  function perform(id, partnerId = id) {
    if (!canPose()) return;
    if (s.room) rooms.perform(id, partnerId);
    else {
      body.brake();
      body.heading = s.yaw;
      bear.emote(id, 3);
      if (s.rescued) quest.perform(partnerId, t, 3);
    }
    voice.gesture(id, 'bubu', s.rescued ? partnerId : 0);
  }
  function travel(index, arrival = false) {
    if (s.sailing) return;
    const isPier = index === 'harbor' || index === 'landing';
    if (isPier && (!ready(s) || s.onIsland !== (index === 'landing'))) return;
    if (index === 'boutique' && (!s.onIsland || !ready(s))) return;
    const p = { mine, harbor, landing, boutique }[index] ?? places[index];
    if (!p || (index === 'mine' && s.onIsland)) return;
    if (s.room) rooms.leave();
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
    body.reset(s.yaw + (index === 0 ? 0.145 : PI));
    stop();
    bear.root.position.set(s.x, s.y, s.z);
    bear.root.rotation.y = body.heading;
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
    const requested = interaction(s);
    if (requested === 'enter' || requested === 'leave') {
      stop();
      body.brake();
      if (requested === 'enter') {
        flashlight(0, t);
        rooms.enter(doorAt(s));
      } else rooms.leave();
      voice.sfx('door');
      return requested;
    }
    const action = quest.act(t);
    if (action) {
      stop();
      body.brake();
    }
    if (s.sailing) {
      voice.sail(s.rescued);
      body.reset(body.heading);
    }
    if (action === 'rescue') {
      voice.reunion();
      // Show both friends in profile until the player moves or turns the camera.
      const toward = Math.atan2(friend.x - s.x, friend.z - s.z);
      body.heading = toward - 0.66;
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
    const sprint = key('ShiftLeft') || key('ShiftRight') || Math.hypot(axis.x, axis.y) > 0.88;
    camera.steer(dt, key('KeyQ') - key('KeyE'), len > 0.03 || s.airborne || body.jumping);
    body.step(dt, x, z, sprint);
    discover();
  }
  function discover() {
    const { x: u, z: v } = s;
    if (typeof s.target === 'string' && s.target.startsWith('door:')) {
      if ('door:' + doorAt(s)?.id === s.target) s.target = null;
    } else if (s.target === 'boutique') {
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
      s.energy = 1;
      if (unlocked) notify('蜂蜜集齐！快去蜂蜜码头乘船', 'jar', 3900);
      else notify('蜂蜜 +1', 'jar');
    }
  }
  function frame(dt, night, talking = false, dialogueOpen = false) {
    if (s.room) {
      indoorTime += dt;
      if (game.weather.night !== night || (s.weather !== 'auto' && game.weather.current !== s.weather))
        game.advanceWeather(0, s.weather, night);
      rooms.frame(indoorTime, dt, keyboard, axis);
      return;
    }
    if (dialogueOpen) body.brake();
    const steps = Math.ceil(dt * 120) || 1;
    for (let i = 0; i < steps; i++) {
      t += dt / steps;
      if (dt && !s.sailing) {
        if (!dialogueOpen) move(dt / steps);
        // A letter opened mid-jump locks input, but gravity still brings the bear down.
        else if (s.airborne || s.swim) body.step(dt / steps, 0, 0, false);
      }
      physics.step(dt / steps, s);
    }
    physics.syncMeshes();
    game.advanceWeather(dt, s.weather, night);
    quest.update(t, dt, night, arrive, camera.posing);
    bear.root.position.set(s.x, s.y, s.z);
    if (!s.sailing) bear.root.rotation.y = body.heading;
    bear.swim = s.swim;
    bear.update(t, dt, s.speed, s.airborne, body.verticalSpeed, s.swim, false, s.climbing, night);
    fx.tick(t, s);
    if (talking) camera.talkCamera(talking);
    else if (!s.sailing) camera.follow(dt, s.airborne);
    flashlight(night, t, dt);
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
    drag: (x, y, touch) => (s.room ? rooms : camera).drag(x, y, touch),
    scale: (d) => (s.room ? rooms : camera).scale(d),
    resetCamera: () => (s.room ? rooms.resetCamera() : camera.reset(body.heading)),
    stop,
  };
}
