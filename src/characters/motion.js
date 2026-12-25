import { Vector3, Quaternion } from 'three';
import { PI, TAU, lerp as mix, sat as clamp } from '../shared/math.js';
import { fitWardrobe } from './wardrobe.js';
import { gripTrunk } from './grip.js';

export const names = ['待机', '挥手', '蹦跳', '跳舞', '比心', '转圈', '打盹', '贴贴', '坐好'];
const { sin, cos, pow, abs, max } = Math;
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
// Each wrist target defines a direction from the shoulder. Inward movements follow
// an arc around the shirt, so the hands stay in front of the body during a heart.
const down = new Vector3(0, -1, 0),
  dir = new Vector3(),
  rot = new Quaternion();
export function pose(b, id, time, phase, delta, yaw, paused, force = false, travel) {
  const s = b.index ? 1 : -1,
    breath = sin(time * 2.41 + b.index * 1.08),
    wave = phase * TAU;
  let nod = 0.016 + 0.016 * breath,
    tilt = -0.032 * s + 0.018 * breath,
    yturn = -s * 0.075,
    smile = false,
    blink = false;
  let squeeze = false,
    wink = -1;
  let hop = 0,
    roll = 0,
    tuck = 0,
    sway = 0,
    spin = 0,
    lean = 0,
    stretch = 1,
    rock = 0;
  const arms = [
      [-0.155, -0.94, 0.28],
      [0.155, -0.94, 0.28],
    ],
    feet = [0, 0];
  const outer = b.index,
    inner = 1 - outer;
  if (id === 0) {
    tilt = -s * 0.027 + 0.019 * breath;
    nod = -0.028 + breath * 0.016;
    arms[outer][0] = s * (0.176 + 0.029 * breath);
  }
  if (id === 1) {
    const k = sin(wave * 1.53),
      l = sin(wave * 0.764);
    tilt = 0.087 * s + 0.033 * l;
    roll = -0.018 * s;
    nod = -0.038 + 0.042 * l;
    arms[outer] = [s * (0.844 - 0.059 * k), 0.263 + 0.364 * k, 0.452 + 0.128 * l];
    hop = 0.028 * (1 + l);
    if (l > 0.82 && k < -0.24) wink = outer;
    smile = true;
  }
  if (id === 2) {
    // Ballistic flight between the anticipatory crouch and cushioned landing.
    const f = (phase * 0.844) % 1,
      p = clamp((f - 0.193) / 0.589),
      flight = 4 * p * (1 - p);
    const squash = f < 0.193 ? sin((PI * f) / 0.193) : f > 0.782 ? sin((PI * (f - 0.782)) / 0.218) : 0;
    hop = 0.616 * flight;
    stretch = 1 - 0.089 * squash + 0.021 * flight;
    tuck = 0.4 * squash;
    tilt = 0.08 * s * flight;
    nod = 0.105 * squash - 0.123 * flight;
    smile = flight > 0.04;
    squeeze = flight > 0.83 || squash > 0.7;
    for (const j of [0, 1]) {
      arms[j] = [
        (j ? 1 : -1) * (0.515 + 0.453 * flight),
        -0.826 + 1.174 * flight,
        j === inner ? 0.25 + 0.762 * flight : 0.214,
      ];
      feet[j] = flight * (j ? -0.26 : 0.33);
    }
  }
  if (id === 3) {
    let k = sin(wave * 0.78),
      l = cos(wave * 1.56);
    tilt = -0.146 * k;
    hop = 0.052 * (1 - l);
    roll = 0.067 * k;
    nod = 0.042 * l;
    rock = 0.258 * k;
    blink = l < -0.62;
    smile = true;
    for (const j of [0, 1]) {
      const sign = j ? 1 : -1;
      arms[j] = [sign * (0.78 - 0.24 * sign * k), -0.307 + 0.588 * k * sign, 0.535];
      feet[j] = -max(0, sign * k) * 0.704;
    }
  }
  if (id === 4) {
    const k = sin(wave * 0.923);
    tilt = 0.11 * s + 0.038 * k;
    nod = 0.028;
    smile = true;
    blink = k > 0.165;
    for (let i = 0; i < 2; i++) arms[i] = [(i ? 1 : -1) * (-0.298 + 0.04 * k), -0.33 + 0.051 * k, 0.82];
  }
  if (id === 5) {
    const cycle = (phase * 0.3333) % 1,
      k = smooth((cycle - 0.082) / 0.779);
    spin = -s * TAU * k;
    tilt = 0.075 * s;
    hop = 0.048 * (1 - cos(wave * 1.3333));
    nod = -0.039;
    smile = true;
    arms[0] = [-1, -0.105, 0.12];
    arms[1] = [1, -0.105, 0.12];
    rock = 0;
    feet[inner] = -0.433 * sin(PI * k);
  }
  if (id === 6) {
    const k = sin(wave * 0.3333);
    blink = true;
    nod = 0.171 + 0.064 * k;
    lean = 0.082;
    tilt = -0.161 * s;
    roll = -0.025 * s;
    stretch = 0.955 + 0.012 * k;
    arms[0] = [0.257, -0.49, 0.763];
    arms[1] = [-0.257, -0.49, 0.763];
  }
  // Shared timing for a gentle cheek nuzzle and hand hold. Keep both feet planted.
  let pair = 0;
  if (id === 7) {
    pair = 0.43 + 0.57 * smooth(0.5 - 0.5 * cos(wave * 0.429));
    tilt = 0.071 * s * pair;
    roll = 0.046 * s * pair;
    nod = 0.012 + 0.012 * breath;
    smile = true;
    blink = pair > 0.66;
    yturn = -s * 0.16;
    sway = -s * 0.004 * pair;
    arms[inner] = [-s * 0.635, -0.622 + 0.152 * pair, 0.397];
    arms[outer] = [s * (0.624 + 0.108 * pair), -0.736 + 0.22 * pair, 0.18];
  }
  if (id === 8) {
    // Rest both paws between the splayed feet, as in the seated turnarounds.
    nod = -0.038 + 0.016 * breath;
    tilt = 0.017 * breath;
    yturn = -s * 0.081;
    arms[0] = [0.115, -0.87, 0.515];
    arms[1] = [-0.115, -0.87, 0.515];
  }
  // Travel uses the same joints and interpolation as the dressing room.
  if (travel && !id) {
    const { stride, gait, run, landing } = travel;
    yturn = 0;
    if (travel.trapped) {
      tilt = 0.106 * sin(time * 3.2);
      nod = 0.055 * breath;
      arms[0] = [-0.8, 0.45 + 0.46 * sin(time * 7.7), 0.42];
      arms[1] = [0.22, -0.57, 0.76];
    } else if (travel.aboard) {
      roll = 0.047 * sin(time * 2.72);
      arms[outer] = [0.83 * s, 0.27 + 0.43 * sin(time * 6), 0.38];
      smile = true;
    } else if (travel.swimming) {
      hop = 0.068 * sin(time * 4.5);
      lean = 0.4;
      nod = -0.34;
      roll = 0.064 * sin(time * 7.4);
      for (let j = 0; j < 2; j++) {
        const side = j ? 1 : -1;
        arms[j] = [side * 0.89, -0.13 + 0.36 * side * cos(time * 7.4), 0.33 + 0.89 * side * sin(time * 7.4)];
        feet[j] = 0.98 + 0.43 * side * sin(time * 9);
      }
    } else if (travel.grip) {
      lean = -0.247;
      nod = -0.13;
      tilt = 0.025 * breath;
    } else if (travel.climbing) {
      // The hands and opposite knees trade the load. A stationary grip keeps
      // the stagger between the two paws without running the stride in place.
      const reach = sin(stride);
      lean = -0.12;
      nod = -0.13;
      rock = 0.08 * reach;
      for (let j = 0; j < 2; j++) {
        const side = j ? 1 : -1;
        arms[j] = [-0.26 * side, 0.26 + 0.68 * side * reach, 1];
        feet[j] = -0.86 + 0.47 * side * reach;
      }
    } else if (travel.airborne) {
      lean = -0.21 * Math.tanh(travel.verticalSpeed / 5);
      nod = -lean * 0.68;
      stretch = 1.034;
      squeeze = abs(travel.verticalSpeed) < 1.55;
      smile = true;
      arms[0] = [-1, 0.28, 0.32];
      arms[1] = [1, 0.28, 0.32];
      feet[0] = -0.31;
      feet[1] = 0.73;
    } else {
      const step = sin(stride) * gait;
      const pass = cos(stride) * gait;
      hop = (0.05 + 0.13 * run) * step * step;
      stretch = 1 - 0.14 * landing;
      squeeze = landing > 0.45;
      lean = 0.16 * gait * run;
      roll = -0.064 * pass;
      rock = -0.19 * step;
      nod = -0.64 * lean + 0.03 * breath + 0.2 * landing;
      tilt = tilt * (1 - gait) + 0.042 * pass;
      for (let j = 0; j < 2; j++) {
        const side = j ? 1 : -1;
        const swing = step * side;
        arms[j][2] = 0.28 + swing * (0.86 + 0.54 * run);
        feet[j] = swing * (0.68 + 0.5 * run);
      }
    }
    if (travel.holdingLight) arms[0] = [-0.43, -0.11 - 0.07 * sin(stride) * gait, 1];
  }
  const blend = force || !b.motion || paused || travel?.grip ? 1 : 1 - Math.exp(-delta * 13);
  const target = b.motion || (b.motion = {});
  for (const [key, val] of Object.entries({
    hop,
    roll,
    tuck,
    sway,
    lean,
    stretch,
    rock,
    nod,
    tilt,
    yturn,
    seated: id === 8 ? 1 : 0,
  }))
    target[key] = mix(target[key] ?? val, val, blend);
  if (id === 5) target.spin = spin;
  else {
    let a = (target.spin || 0) % TAU;
    if (a > PI) a -= TAU;
    if (a < -PI) a += TAU;
    target.spin = mix(a, 0, blend);
  }
  b.root.rotation.y = yaw + target.yturn + target.spin;
  b.spine.rotation.set(target.lean, target.rock, target.roll, 'YXZ');
  b.bounce.position.set(target.sway, target.hop, 0);
  b.bounce.scale.y = target.stretch;
  // Compress the torso around its base without distorting the face or headwear.
  const seat = target.seated;
  b.body.scale.set(1 + 0.104 * seat, 1 - 0.184 * seat, 1 + 0.17 * seat);
  b.body.position.y = -0.49 - 0.15 * seat;
  b.neck.scale.set(1, 1, 1).divide(b.body.scale);
  b.neck.position.y = 1.407 + 0.012 * breath;
  b.neck.rotation.set(target.nod, target.rock * -0.43, target.tilt, 'YXZ');
  const pt = (time + b.index * 1.39) % 4.241;
  const blinkAmount = smooth(1 - abs(pt - 4.03) / 0.114);
  const close = blink || blinkAmount > 0.83;
  for (const [j, e] of b.eyes.entries()) {
    e.opened.visible = !close && !squeeze && wink !== j;
    e.opened.scale.y = 1 - 0.9 * blinkAmount;
    e.closed.visible = (close || wink === j) && !squeeze && id !== 6;
    e.squeeze.visible = squeeze;
    e.asleep.visible = id === 6;
  }
  const trapped = !!travel?.trapped;
  if (b.worry) b.worry.visible = trapped;
  b.mouth.visible = smile && !trapped;
  b.smile.visible = !smile && !trapped;
  b.heart.visible = id === 4;
  b.heart.position.y = 0.758 + 0.024 * sin(wave * 0.923);
  b.heart.scale.setScalar(0.314 + 0.016 * cos(wave * 1.846));
  for (let j = 0; j < 2; j++) {
    const arm = b.arms[j];
    const raised = id === 1 && j === outer;
    const length = travel?.climbing ? 1.23 : id === 8 ? 1.3 : id === 0 || (id === 1 && !raised) ? 0.848 : 1;
    arm.pivot.scale.y = mix(arm.pivot.scale.y, length, blend);
    const flick = target.hop * 0.21 - target.tuck * 0.16 + 0.015 * breath;
    b.ears[j].rotation.z = arm.side * flick;
    b.ears[j].scale.y = 1 + flick * 0.58;
    dir.set(...arms[j]).normalize();
    rot.setFromUnitVectors(down, dir);
    arm.pivot.quaternion.slerp(rot, blend);
    // Bring the shoulders forward when the paws meet over the chest.
    arm.pivot.position.z = mix(
      arm.pivot.position.z,
      travel?.climbing
        ? 0.45
        : id === 8
          ? 0.275
          : id === 4
            ? 0.403
            : id === 6
              ? 0.33
              : raised
                ? 0.172
                : 0.153,
      blend,
    );
    arm.pivot.position.x = mix(
      arm.pivot.position.x,
      arm.side * (id === 8 ? 0.296 : id === 4 ? 0.455 : id === 6 ? 0.45 : raised ? 0.658 : 0.563),
      blend,
    );
    arm.pivot.position.y = 1.004 - 0.082 * seat;
    const leg = b.legs[j];
    leg.hip.position.x = leg.side * (0.309 + 0.307 * seat);
    leg.hip.rotation.x = mix(leg.hip.rotation.x, feet[j] - target.tuck, blend);
    leg.foot.rotation.set(-leg.hip.rotation.x * 0.49, 0, 0);
    leg.hip.rotation.z = leg.side * (0.041 + target.hop * 0.204 + 0.17 * seat);
    leg.hip.position.y = 0.435 + 0.065 * abs(leg.hip.rotation.x) - 0.103 * seat;
    leg.foot.position.set(leg.side * 0.066 * seat, -0.236 + 0.095 * seat, 0.039 + 0.219 * seat);
    leg.foot.scale.set(1 - 0.18 * seat, 1, 1 - 0.16 * seat);
    leg.thigh.scale.set(0.217 - 0.038 * seat, 0.209 - 0.036 * seat, 0.225 + 0.041 * seat);
    leg.cuff.scale.setScalar(1 - 0.26 * seat);
    leg.cuff.rotation.x = -1.25 * seat;
    leg.cuff.position.y = -0.057 * seat;
  }
  fitWardrobe(b);
  if (travel?.grip) gripTrunk(b, travel.grip);
  b.effects.visible = id === 4 || id === 7;
  if (id === 7) {
    b.effects.rotation.y = -target.yturn;
    b.hearts.forEach((o, j) => {
      const rise = (phase * 0.58 + j / 3) % 1;
      o.visible = b.index === 0;
      o.castShadow = false;
      o.position.set(1.134 + 0.185 * sin(j * 2 + rise * 3), 2.59 + rise * 0.81, 0.801);
      o.rotation.set(0.05, 0.25 * sin(rise * TAU), 0.275 * sin(j * 1.5));
      o.scale.setScalar((j === 0 ? 0.176 : 0.116) * Math.pow(sin(PI * rise), 0.61));
    });
  }
  if (id === 4) {
    b.effects.rotation.y = -target.yturn;
    for (let j = 0; j < 3; j++) {
      let f = (phase * 0.582 + j / 3) % 1,
        o = b.hearts[j];
      o.position.set(s * (0.888 + f * 0.156) + 0.148 * sin(f * 4 + j), 2.229 + f * 1.139, 0.813);
      o.visible = true;
      o.castShadow = false;
      o.rotation.set(0.064 * Math.cos(f * TAU), 0.292 * sin(f * TAU), -0.241 * s + 0.146 * sin(f * TAU));
      o.scale.setScalar(0.153 * pow(sin(f * PI), 0.613));
    }
  }
}
