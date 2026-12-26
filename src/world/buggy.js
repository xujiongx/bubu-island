import * as T from 'three';
import { assemble } from './buggyArt.js';
import { ease, sat, sin, TAU } from '../shared/math.js';

const down = new T.Vector3(0, -1, 0);

export function createBuggy(scene) {
  const root = new T.Group();
  root.name = '小笨汽车';
  root.visible = false;
  scene.add(root);
  // The chase camera looks down the local +Z axis. Its left seat is on +X.
  const rest = [1, -1].map((side) => new T.Vector3(side * 0.68, 1.1, -0.22));
  const seats = rest.map((v) => v.clone());
  const target = new T.Vector3();
  let art,
    previous = 0,
    spin = 0,
    lean = 0,
    dive = 0;

  // Bind each wrist to a point on the rotating rim after the driver has sat down.
  // Use the local socket frame so both bears can reach despite their different sizes.
  function grip(actor) {
    if (!root.visible) return;
    for (const { side, pivot, socket } of actor.rig.arms) {
      pivot.position.set(side * 0.43, 0.91, 0.25);
      art.wheel.localToWorld(target.set(side * 0.26, 0.024, 0));
      socket.worldToLocal(target).sub(pivot.position);
      pivot.scale.y = target.length() / 0.55;
      pivot.quaternion.setFromUnitVectors(down, target.normalize());
    }
  }

  function update(car, dt, night = 0, weather = {}, low = false) {
    if (!car?.active) {
      root.visible = false;
      return;
    }
    const { x, y, z, yaw, pitch = 0, roll = 0, speed = 0, steer = 0 } = car;
    art ??= assemble(root);
    const entering = !root.visible;
    if (entering) {
      lean = dive = spin = 0;
      previous = speed;
    }
    root.visible = true;
    root.position.set(x, y, z);
    root.rotation.set(pitch, yaw, roll, 'YXZ');
    const pace = sat(Math.abs(speed) / 21);
    spin = (spin + (speed * dt) / 0.5) % TAU;
    lean = ease(lean, -steer * pace * 0.055, 8, dt);
    if (dt > 0) dive = ease(dive, Math.tanh((previous - speed) / (dt * 12)) * 0.035, 9, dt);
    previous = speed;
    art.body.rotation.set(dive, 0, lean);
    art.body.position.y = 0.012 * pace * sin(spin * 2);
    for (const [i, seat] of seats.entries()) {
      seat.copy(rest[i]).applyQuaternion(art.body.quaternion).add(art.body.position);
    }
    art.wheel.rotation.z = steer * 0.38;
    art.tick(car, spin, dt, night, weather, low, entering);
  }

  return { root, seats, update, grip };
}
