import { Vector3, Quaternion } from 'three';
import { PI, TAU, lerp as mix, sat as clamp } from '../shared/math.js';

export const names = ['待机', '挥手', '蹦跳', '跳舞', '比心', '转圈', '打盹', '贴贴'];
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
    yturn = -s * 0.088,
    smile = false,
    blink = false;
  let hop = 0,
    roll = 0,
    tuck = 0,
    sway = 0,
    spin = 0,
    lean = 0,
    stretch = 1,
    rock = 0;
  const arms = [
      [-0.469, -0.864, 0.28],
      [0.469, -0.864, 0.28],
    ],
    feet = [0, 0];
  const outer = b.index,
    inner = 1 - outer;
  if (id === 0) {
    tilt = -s * 0.049 + 0.025 * breath;
    nod = 0.008 + breath * 0.019;
    arms[outer][0] = s * (0.472 + 0.045 * breath);
  }
  if (id === 1) {
    const k = sin(wave * 1.53),
      l = sin(wave * 0.764);
    tilt = 0.087 * s + 0.033 * l;
    roll = -0.018 * s;
    nod = -0.038 + 0.042 * l;
    arms[outer] = [s * (0.844 - 0.059 * k), 0.263 + 0.364 * k, 0.452 + 0.128 * l];
    hop = 0.028 * (1 + l);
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
    for (let i = 0; i < 2; i++) arms[i] = [(i ? 1 : -1) * (-0.448 + 0.04 * k), -0.17 + 0.051 * k, 0.745];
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
    tilt = 0.084 * s * pair;
    roll = 0.058 * s * pair;
    nod = 0.012 + 0.012 * breath;
    smile = true;
    blink = pair > 0.66;
    yturn = -s * 0.16;
    sway = -s * 0.009 * pair;
    arms[inner] = [-s * 0.575, -0.622 + 0.111 * pair, 0.427];
    arms[outer] = [s * (0.624 + 0.108 * pair), -0.736 + 0.22 * pair, 0.18];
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
    } else if (travel.airborne) {
      lean = -0.21 * Math.tanh(travel.verticalSpeed / 5);
      nod = -lean * 0.68;
      stretch = 1.034;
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
  }
  if (b.worry) {
    b.worry.visible = !!travel?.trapped;
    b.smile.visible = !b.worry.visible;
  }
  const blend = force || !b.motion || paused ? 1 : 1 - Math.exp(-delta * 13);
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
  b.neck.position.y = 1.407 + 0.012 * breath;
  b.neck.rotation.set(target.nod, target.rock * -0.43, target.tilt, 'YXZ');
  const pt = (time + b.index * 1.39) % 4.241;
  const close = blink || (pt > 3.963 && pt < 4.119);
  for (let e of b.eyes) {
    e.opened.visible = !close;
    e.closed.visible = close;
  }
  b.mouth.visible = smile;
  for (let j = 0; j < 2; j++) {
    const arm = b.arms[j];
    dir.set(...arms[j]).normalize();
    rot.setFromUnitVectors(down, dir);
    arm.pivot.quaternion.slerp(rot, blend);
    // Bring the shoulders forward when the paws meet over the chest.
    arm.pivot.position.z = mix(
      arm.pivot.position.z,
      id === 4 ? 0.35 : id === 6 ? 0.33 : id === 1 && j === outer ? 0.178 : 0.057,
      blend,
    );
    arm.pivot.position.x = mix(
      arm.pivot.position.x,
      arm.side * (id === 4 ? 0.39 : id === 6 ? 0.45 : id === 1 && j === outer ? 0.692 : 0.584),
      blend,
    );
    const leg = b.legs[j];
    leg.hip.rotation.x = mix(leg.hip.rotation.x, feet[j] - target.tuck, blend);
    leg.foot.rotation.x = -leg.hip.rotation.x * 0.49;
    leg.hip.rotation.z = leg.side * (0.041 + target.hop * 0.204);
    leg.hip.position.y = 0.438 + 0.065 * abs(leg.hip.rotation.x);
  }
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
