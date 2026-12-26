import { createRide } from './ride.js';
import { createEffects } from '../render/effects.js';
import { biomeAt, sitesById, worldSites, outlying, wetFeet } from '../world/frontier.js';
import { cavernDepth } from '../world/vertical/profile.js';
import { floor } from '../world/land.js';
import { places, harbor, mine, landing, friend, boutique } from '../world/locations.js';
import { PI } from '../shared/math.js';
import { createQuest } from '../features/rescue/quest.js';
import { collectHoney, interaction, ready, near } from './progress.js';
import { createCameraController } from './camera.js';
import { createRigidBodies } from './rigidBodies.js';
import { createPlayerBody } from './playerBody.js';
import { createPartner, walkPair } from './coop.js';
import { createFlashlight } from './flashlight.js';
import { createLookout } from './lookout.js';
import { createRooms } from '../features/houses/rooms.js';
import { doorAt } from '../features/houses/doors.js';
import { createExploration } from '../features/realms/explore.js';
import { isRealm, destinations } from '../features/realms/routes.js';

export function play(game, state, notify, save, voice) {
  const { scene, bear, jars, blocks } = game;
  const s = state;
  const fx = createEffects(scene);
  const quest = createQuest(game, s, save, notify, fx);
  game.yier = quest.yier;
  const camera = createCameraController(game, s, quest);
  const flashlight = createFlashlight(scene, bear);
  const rooms = createRooms(game, s, quest.yier);
  const ladder = createLookout(scene, blocks);
  const physics = createRigidBodies(scene, blocks, voice.sfx);
  const body = createPlayerBody(s, blocks, ladder, () => voice.jump());
  const partner = createPartner(s, blocks, ladder, quest, voice);
  const realms = createExploration(game, s, quest, partner, voice, flashlight, save, notify);
  const ride = createRide({ game, s, body, quest, partner, camera, notify, voice, save, stop });
  const outside = () => (s.realm ? realms.camera : camera);
  const pad1 = { x: 0, y: 0, sprint: false },
    pad2 = { ...pad1 };
  let poseIndex = 0,
    joinedInside = false;
  function setP2(enabled) {
    if (enabled === !!s.p2) return true;
    if (enabled && s.sailing) return false;
    s.p2 = enabled;
    stop();
    if (s.driving) {
      if (enabled) {
        partner.body.reset(ride.car.yaw);
        Object.assign(partner.q, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, onIsland: s.onIsland });
      }
      ride.seat();
      return true;
    }
    if (s.realm) return true;
    if (enabled) {
      if (!s.rescued) quest.reset();
      joinedInside = !!s.room;
      if (s.room) rooms.setP2(true);
      else partner.place();
      quest.yier.emote(0, 0);
    } else {
      if (s.room) rooms.setP2(false);
      if (s.rescued && !s.room) quest.resumeFollowing();
    }
    return true;
  }
  function jumpP2() {
    if (!s.p2 || s.sailing) return;
    if (s.driving) return ride.brake();
    if (s.realm) realms.jump(true);
    else if (!s.room) partner.body.jump();
    else if (rooms.jump(true)) voice.jump('yier');
  }
  function poseP2() {
    if (!s.p2 || s.sailing) return;
    if (s.driving) return ride.swap();
    const id = [1, 4, 5, 8][poseIndex % 4];
    if (s.realm) {
      if (!realms.pose(id, true)) return;
    } else if (s.room) {
      if (!rooms.poseP2(id)) return;
    } else {
      const q = partner.q;
      if (q.swim || q.airborne || q.climbing) return;
      partner.body.brake();
      partner.body.heading = s.yaw;
      quest.yier.emote(id, 3);
    }
    poseIndex++;
    voice.gesture(id, 'yier');
  }
  let t = 0,
    indoorTime = 0;
  const keyboard = new Set(),
    axis = { x: 0, y: 0 };
  function stop() {
    ride.release();
    camera.stop();
    realms.stop();
    keyboard.clear();
    axis.x = axis.y = 0;
    pad1.x = pad1.y = pad2.x = pad2.y = 0;
    pad1.sprint = pad2.sprint = false;
    partner.body.cancelJump();
    body.cancelJump();
    if (s.room) rooms.stop();
  }
  function jump() {
    if (s.driving) return ride.brake();
    if (s.realm) realms.jump(false);
    else if (!s.room) body.jump();
    else if (rooms.jump()) voice.jump();
  }
  function canPose() {
    if (s.driving) return false;
    return s.room ? rooms.canPose() : !s.swim && !s.airborne && !s.sailing && !s.climbing;
  }
  function perform(id, partnerId = id) {
    if (!canPose()) return;
    if (s.realm) {
      realms.pose(id);
      if (!s.p2) realms.pose(partnerId, true);
    } else if (s.room) rooms.perform(id, partnerId);
    else {
      body.brake();
      body.heading = s.yaw;
      bear.emote(id, 3);
      if (s.rescued && !s.p2) quest.perform(partnerId, t, 3);
    }
    voice.gesture(id, 'bubu', s.rescued && !s.p2 ? partnerId : 0);
  }
  let sinceSave = 0;
  function travel(index, arrival = false, resumePoint = null) {
    if (s.sailing) return;
    if (isRealm(index)) {
      if (!s.rescued || !s.onIsland || !ready(s) || s.room) return;
      stop();
      ride.cancel();
      realms.enter(index);
      save();
      return;
    }
    if (index === 'friend' && (!s.rescued || !ready(s))) return;
    const isPier = index === 'harbor' || index === 'landing';
    if (isPier && (!ready(s) || s.onIsland !== (index === 'landing'))) return;
    if (index === 'boutique' && (!s.onIsland || !ready(s))) return;
    const wasAway = outlying(s.x, s.z);
    const site = sitesById.get(index);
    const p =
      resumePoint ??
      site ??
      { mine, harbor, landing, boutique, friend: destinations.friend }[index] ??
      places[index];
    if (!p || (index === 'mine' && s.onIsland)) return;
    ride.cancel();
    game.combat?.reset();
    if (s.room) rooms.leave();
    if (s.realm) {
      realms.leave();
      save();
    }
    if (index === 'friend') {
      s.tracking = false;
      if (!s.onIsland) {
        s.onIsland = true;
        save();
      }
    }
    if (site || wasAway || resumePoint || index === 'mine' || index === 'boutique') s.tracking = false;
    if (!isPier && index !== 'friend' && index !== 'boutique' && s.onIsland) {
      s.onIsland = false;
      save();
    }
    if (arrival) s.tracking = s.onIsland && !s.rescued;
    s.x = arrival ? (s.onIsland ? 115.9 : 70.2) : p.x;
    s.z = p.z;
    s.y = floor(s.x, s.z);
    s.target = null;
    s.speed = 0;
    game.prepareWorld(s, t);
    camera.place(index, arrival ? (s.onIsland ? -PI / 2 : PI / 2) : p.angle);
    body.reset(s.yaw + (index === 0 ? 0.145 : PI));
    if (wetFeet(s.x, s.z, s.y)) {
      s.swim = true;
      s.y = Math.max(-0.58, s.y);
    }
    stop();
    bear.root.position.set(s.x, s.y, s.z);
    bear.root.rotation.y = body.heading;
    bear.emote(0, 0);
    quest.reset();
    if (s.p2) partner.place();
    if (site) s.surveyed.add(index);
    if (!resumePoint && !arrival && (site || wasAway)) save();
  }
  function arrive() {
    s.sailing = false;
    s.onIsland = !s.onIsland;
    travel(s.onIsland ? 'landing' : 'harbor', true);
    save();
    notify(s.onIsland ? '抵达星贝岛' : '回到风铃岛', 'pin');
  }
  function interact(second = false) {
    if (s.driving) return;
    const actor = second && s.p2 ? partner.q : s;
    const requested = interaction(s, actor);
    if (s.realm || requested === 'gate') return requested;
    if (requested === 'enter' || requested === 'leave') {
      stop();
      body.brake();
      if (requested === 'enter') {
        flashlight(0, t);
        partner.body.brake();
        rooms.enter(doorAt(actor));
      } else {
        rooms.leave();
        if (s.p2 && joinedInside) partner.place();
        joinedInside = false;
        if (s.rescued && !s.p2) quest.resumeFollowing();
      }
      voice.sfx('door');
      return requested;
    }
    const action = quest.act(t, actor);
    if (action) {
      stop();
      body.brake();
    }
    if (s.sailing) {
      voice.sail(s.rescued || s.p2);
      body.reset(body.heading);
    }
    if (action === 'rescue') {
      voice.reunion();
      if (s.p2) return action;
      // Show both friends in profile until the player moves or turns the camera.
      const toward = Math.atan2(friend.x - s.x, friend.z - s.z);
      body.heading = toward - 0.66;
      camera.pose(toward);
    }
    return action;
  }
  const resume = s.realm;
  s.realm = null;
  const start = s.expedition;
  travel(start ? 'resume' : s.onIsland ? 'landing' : 0, s.onIsland, start && { ...start, angle: start.yaw });
  s.expedition = null;
  if (resume) realms.enter(resume);
  function move(dt) {
    const key = (k) => (keyboard.has(k) ? 1 : 0);
    let x = axis.x + pad1.x + key('KeyD') + key('ArrowRight') - key('KeyA') - key('ArrowLeft'),
      z = axis.y + pad1.y + key('KeyS') + key('ArrowDown') - key('KeyW') - key('ArrowUp');
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    const sprint = pad1.sprint || key('ShiftLeft') || key('ShiftRight') || Math.hypot(axis.x, axis.y) > 0.88;
    if (s.driving) ride.step(dt, x, z, pad2, key('Space') || key('Brake') || key('PadBrake'));
    camera.steer(
      dt,
      key('KeyQ') - key('KeyE'),
      len > 0.03 || s.airborne || body.jumping,
      s.driving ? ride.car : null,
    );
    if (!s.driving && s.p2) {
      walkPair(s, partner.q, blocks, dt, () => {
        body.step(dt, x, z, sprint);
        partner.step(dt, pad2);
      });
    } else if (!s.driving) body.step(dt, x, z, sprint);
    if (s.rescued) {
      const onIslet = Math.hypot(s.x - 127, s.z + 48) < 24;
      if (onIslet !== s.onIsland) {
        s.onIsland = onIslet;
        save();
      }
    }
    discover(s);
    if (s.p2 && !s.driving) discover(partner.q);
  }
  function discover(actor) {
    const { x: u, z: v } = actor;
    if (outlying(u, v)) {
      for (const p of worldSites) {
        if ((p.x - u) ** 2 + (p.z - v) ** 2 > 100) continue;
        const fresh = !s.surveyed.has(p.id);
        if (fresh) {
          s.surveyed.add(p.id);
          save();
        }
        if (fresh || s.target === p.id) notify((fresh ? '发现了' : '到达') + p.name, 'pin');
        if (s.target === p.id) s.target = null;
      }
      return;
    }
    if (typeof s.target === 'string' && s.target.startsWith('door:')) {
      if ('door:' + doorAt(actor)?.id === s.target) s.target = null;
    } else if (s.target === 'boutique') {
      // The pin is in front of the door. Keep guiding until the owner can answer.
      if (interaction(s, actor) === 'boutique') s.target = null;
    } else if (typeof s.target === 'string') {
      const point = { harbor, landing, friend, mine }[s.target];
      if (point && near(actor, point) < 2.5) s.target = null;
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
      voice.honey(unlocked, actor === s ? 'bubu' : 'yier');
      j.m.visible = false;
      save();
      fx.spark(t, j.x, Math.max(0, actor.y) + 1, j.z);
      actor.energy = 1;
      if (unlocked) notify('蜂蜜集齐！快去蜂蜜码头乘船', 'jar', 3900);
      else notify('蜂蜜 +1', 'jar');
    }
  }
  function frame(dt, night, talking = false, dialogueOpen = false) {
    bear.speech = voice.speaking('bubu');
    quest.yier.speech = voice.speaking('yier');
    if (s.realm) {
      game.advanceWeather(0, s.weather, night, s.season, s.realm === 'mountain' ? 'alpine' : 'meadow');
      realms.frame(dt, night, keyboard, axis, pad1, pad2, talking, dialogueOpen);
      return;
    }
    if (s.room) {
      indoorTime += dt;
      game.advanceWeather(0, s.weather, night, s.season, biomeAt(s.x, s.z));
      rooms.frame(indoorTime, dt, keyboard, axis, pad1, pad2, dialogueOpen);
      return;
    }
    if (dialogueOpen) {
      body.brake();
      partner.body.brake();
    }
    const steps = Math.ceil(dt * 120) || 1;
    for (let i = 0; i < steps; i++) {
      t += dt / steps;
      if (dt && !s.sailing) {
        if (!dialogueOpen) move(dt / steps);
        // A letter opened mid-jump locks input, but gravity still brings the bear down.
        else {
          if (s.airborne || s.swim) body.step(dt / steps, 0, 0, false);
          if (s.p2 && (partner.q.airborne || partner.q.swim)) partner.step(dt / steps, pad2);
        }
      }
      physics.step(dt / steps, s, s.p2 && !s.sailing ? partner.q : null);
    }
    physics.syncMeshes();
    game.advanceWeather(
      dt,
      s.weather,
      night,
      s.season,
      s.sailing ? 'ocean' : biomeAt(s.x, s.z),
      cavernDepth(s.x, s.z),
    );
    game.weather.surfaceHeight = floor(s.x, s.z);
    s.yearTime = game.weather.yearTime;
    sinceSave += dt;
    if (sinceSave >= 15 && !s.sailing) {
      save(true);
      sinceSave = 0;
    }
    const light = Math.max(night, cavernDepth(s.x, s.z));
    quest.update(t, dt, night, arrive, camera.posing, dialogueOpen);
    if (s.driving) ride.frame(t, dt, light);
    else {
      if (s.p2 && !s.sailing) partner.render(t, dt);
      bear.root.position.set(s.x, s.y, s.z);
      if (!s.sailing) bear.root.rotation.y = body.heading;
      bear.swim = s.swim;
      bear.update(t, dt, s.speed, s.airborne, body.verticalSpeed, s.swim, false, s.climbing, light, s.grip);
    }
    fx.tick(t, s);
    if (talking) camera.talkCamera(talking);
    else if (!s.sailing) camera.follow(dt, s.airborne);
    game.errands?.frame(dialogueOpen ? 0 : dt);
    game.combat?.frame(dialogueOpen ? 0 : dt);
    flashlight(s.driving || game.combat?.active ? 0 : light, t, dt);
    realms.island(t);
    game.render(t, night);
  }
  return {
    frame,
    ride,
    get scenery() {
      return realms.scenery;
    },
    canPose,
    perform,
    dress(looks) {
      s.looks = looks;
      bear.dress(looks.bubu);
      quest.dress(looks.yier);
      perform(5, 4);
      fx.spark(t, s.x, s.y + 1.1, s.z);
    },
    travel,
    interact,
    keyboard,
    pad1,
    pad2,
    setP2,
    jumpP2,
    poseP2,
    get partner() {
      if (!s.p2 || s.sailing) return null;
      return s.room ? rooms.partner : partner.q;
    },
    axis,
    jump,
    drag: (x, y, touch) => (s.room ? rooms : outside()).drag(x, y, touch),
    scale: (d) => (s.room ? rooms : outside()).scale(d),
    resetCamera: () =>
      s.room
        ? rooms.resetCamera()
        : outside().reset(s.driving ? ride.car.yaw : s.realm ? bear.root.rotation.y : body.heading),
    stop,
  };
}
