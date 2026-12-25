import { TAU, sat } from '../shared/math.js';
import { addOcclusionBadge } from '../render/sight.js';
import { makeBear } from './bears.js';
import { group } from './geometry.js';
import { defaultLooks } from './looks.js';
import { articulate } from './speech.js';
import { pose } from './motion.js';
import { wardrobe } from './wardrobe.js';

export function createBear(choices = defaultLooks.bubu) {
  return createWorldBear(1, choices);
}

// Movement owns this outer transform. Turning, jumping and posing on the rig
// must never move the player, the follow camera or the companion's path.
export function createWorldBear(index, choices) {
  const rig = makeBear(index, index ? 0.59 : 0.535);
  const badge = addOcclusionBadge(rig);
  const root = group(null, 0, 0, 0, index ? '布布' : '一二宝');
  root.userData.actor = index;
  root.add(rig.root);
  const actor = { root, rig, aboard: false, update, emote, dress };
  const travel = { stride: 0, landing: 0 };
  let action = 0,
    phase = 0,
    remaining = 0;

  function dress(look) {
    wardrobe(rig, look);
  }
  function emote(id, duration = 2) {
    action = id;
    phase = 0;
    remaining = duration;
  }
  function update(
    t,
    dt,
    speed = 0,
    airborne = false,
    verticalSpeed = 0,
    swimming = false,
    trapped = false,
    climbing = false,
    night = false,
    grip = null,
  ) {
    const walking = speed > 0.08 && !(airborne || swimming || trapped || climbing || actor.aboard);
    if (walking || airborne || swimming || trapped || climbing || actor.aboard || remaining <= 0) action = 0;
    if (travel.airborne && !airborne && !swimming) travel.landing = 1;
    travel.landing *= Math.exp(-dt * 10);
    travel.airborne = airborne;
    travel.verticalSpeed = verticalSpeed;
    travel.swimming = swimming;
    travel.trapped = trapped;
    badge.visible = !trapped;
    travel.aboard = actor.aboard;
    travel.climbing = climbing;
    travel.grip = climbing && grip;
    travel.holdingLight = actor.holdingLight = Boolean(
      night && !action && !swimming && !climbing && !actor.aboard,
    );
    travel.gait = walking || climbing ? sat(speed / 2) : 0;
    travel.run = sat(speed / 7.5);
    travel.stride = (travel.stride + dt * (7.5 + 10.4 * travel.run) * travel.gait) % TAU;
    pose(rig, action, t, phase, dt, 0, false, false, travel);
    articulate(rig, actor.speech);
    phase += dt;
    remaining -= dt;
  }
  dress(choices);
  update(0, 0);
  return actor;
}
