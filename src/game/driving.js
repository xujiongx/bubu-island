import { cos, sin, ease, wrap } from '../shared/math.js';
import { floor, bridges } from '../world/land.js';
import { wetFeet, worldLimit } from '../world/frontier.js';
import { moveWithinWorld } from './collision.js';

const width = 1.34,
  length = 2.05;
const tires = [
  [1.16, 1.17],
  [-1.16, 1.17],
  [1.16, -1.17],
  [-1.16, -1.17],
];
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

// Test the footprint in both local frames. The long, thin parapets along the
// viaducts would otherwise leave much of the drivable deck inside their radii.
function overlaps(dx, dz, c, s, r, box) {
  const x = Math.abs(dx * c - dz * s),
    z = Math.abs(dx * s + dz * c);
  if (x > width + r || z > length + r) return false;
  if (!box) return Math.max(0, x - width) ** 2 + Math.max(0, z - length) ** 2 < r * r;
  const u = cos(box.yaw),
    v = sin(box.yaw),
    a = Math.abs(c * u + s * v),
    b = Math.abs(c * v - s * u);
  return (
    x < width + a * box.hx + b * box.hz &&
    z < length + b * box.hx + a * box.hz &&
    Math.abs(dx * u - dz * v) < box.hx + a * width + b * length &&
    Math.abs(dx * v + dz * u) < box.hz + b * width + a * length
  );
}
const rail = { hx: 0.04, hz: 0, yaw: 0 };
export function createDriving(blocks) {
  const car = {
    active: false,
    blocked: null,
    driver: 1,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    steer: 0,
    suspension: [0, 0, 0, 0],
  };
  const heights = [0, 0, 0, 0];
  let rider = null;
  function blocked(reason) {
    car.blocked = reason;
    return false;
  }
  function dry(x, z, y) {
    if (Math.abs(x) > worldLimit || Math.abs(z) > worldLimit) return blocked('edge');
    if (wetFeet(x, z, y)) return blocked('water');
    if (rider.rescued) return true;
    const d = (x - 127) ** 2 + (z + 48) ** 2;
    return (rider.onIsland ? d <= 24 ** 2 : d >= 24 ** 2) || blocked('edge');
  }
  function place(x, z, yaw, dt) {
    const c = cos(yaw),
      s = sin(yaw),
      center = floor(x, z);
    if (!dry(x, z, center)) return false;
    if (Math.abs(center - (car.active ? car.y : rider.y)) > 1.1) return blocked('slope');
    for (let i = 0; i < 4; i++) {
      const [u, v] = tires[i],
        tx = x + c * u + s * v,
        tz = z - s * u + c * v;
      const h = (heights[i] = floor(tx, tz));
      if (!dry(tx, tz, h)) return false;
      if (Math.abs(center - h) > 1.25) return blocked('slope');
    }
    const [a, b, d, e] = heights,
      y = (a + b + d + e) / 4;
    const slope = (a + b - d - e) / 4.68,
      bank = (a + d - b - e) / 4.64;
    if (slope * slope + bank * bank > 0.84 ** 2 || Math.abs(y - center) > 0.56) return blocked('slope');
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i],
        dx = block[0] - x,
        dz = block[1] - z,
        r = block[2];
      if (Math.abs(dx) > r + 2.5 || Math.abs(dz) > r + 2.5) continue;
      // Compare with the ground at the contact, so a pebble uphill is still a pebble.
      const contact =
        y + clamp(dx * c - dz * s, -width, width) * bank + clamp(dx * s + dz * c, -length, length) * slope;
      if (block[3] < contact + 0.56) continue;
      if (overlaps(dx, dz, c, s, r, block[6])) return blocked('obstacle');
    }
    for (const bridge of bridges) {
      if (Math.abs(z - bridge.z) > bridge.half + 2.5 || Math.abs(x - bridge.x) > bridge.w + 2.5) continue;
      rail.hz = bridge.half;
      for (const side of [-1, 1])
        if (overlaps(bridge.x - x + side * (bridge.w - 0.14), bridge.z - z, c, s, rail.hz + 0.1, rail))
          return blocked('obstacle');
    }
    const blend = (old, value) => (car.active ? ease(old, value, 22, dt) : value);
    car.blocked = null;
    car.x = x;
    car.z = z;
    car.yaw = yaw;
    car.y = y;
    car.pitch = blend(car.pitch, -Math.atan(slope));
    car.roll = blend(car.roll, Math.atan(bank));
    for (let i = 0; i < 4; i++) {
      const [u, v] = tires[i];
      car.suspension[i] = blend(car.suspension[i], clamp(heights[i] - y - u * bank - v * slope, -0.14, 0.14));
    }
    return true;
  }
  function start(p, driver = 1) {
    if (
      car.active ||
      p.swim ||
      p.airborne ||
      p.sailing ||
      p.climbing ||
      p.room ||
      p.realm ||
      wetFeet(p.x, p.z, p.y)
    )
      return false;
    rider = p;
    const yaw = wrap(p.yaw + Math.PI);
    for (const dist of [0, 1.5, 3])
      for (let i = 0; i < (dist ? 8 : 1); i++) {
        const angle = yaw + (i * Math.PI) / 4;
        const x = p.x + sin(angle) * dist,
          z = p.z + cos(angle) * dist;
        if (dist > 0) {
          const probe = { x: p.x, z: p.z, y: p.y, onIsland: p.onIsland, rescued: p.rescued };
          moveWithinWorld(probe, blocks, x, z);
          if (Math.hypot(probe.x - x, probe.z - z) > 0.01) continue;
        }
        if (place(x, z, yaw, 0)) {
          car.driver = driver === 2 ? 2 : 1;
          car.active = true;
          return true;
        }
      }
    car.blocked = null;
    rider = null;
    return false;
  }
  function advance(dt, steer, gas, brake) {
    const target = brake ? 0 : gas * (gas > 0 ? 35 : 10);
    const force = brake ? 46 : !gas ? 7 : target * car.speed < 0 ? 27 : 14;
    car.speed += clamp(target - car.speed, -force * dt, force * dt);
    car.steer = ease(car.steer, steer, 11, dt);
    const distance = car.speed * dt;
    if (!distance) {
      car.blocked = null;
      return;
    }
    const yaw = wrap(car.yaw - (car.steer * distance) / (3.4 + Math.abs(car.speed) * 0.48));
    if (!place(car.x + sin(yaw) * distance, car.z + cos(yaw) * distance, yaw, dt)) car.speed = 0;
  }
  function step(dt, steer = 0, gas = 0, brake = false) {
    if (!car.active || !(dt > 0) || !Number.isFinite(dt)) return;
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n; i++) advance(dt / n, clamp(steer, -1, 1), clamp(gas, -1, 1), brake);
  }
  function cancel() {
    car.blocked = null;
    car.speed = car.steer = 0;
    car.active = false;
    car.suspension.fill(0);
    rider = null;
  }
  function exit() {
    if (!car.active || Math.abs(car.speed) > 2) return null;
    const c = cos(car.yaw),
      s = sin(car.yaw);
    for (const [u, v] of [
      [2.15, 0],
      [-2.15, 0],
      [0, -2.85],
      [0, 0],
    ]) {
      const x = car.x + c * u + s * v,
        z = car.z - s * u + c * v,
        y = floor(x, z);
      if (!dry(x, z, y) || Math.abs(y - car.y) > 1.05) continue;
      const p = { x: car.x, z: car.z, y, onIsland: rider.onIsland, rescued: rider.rescued };
      const ground = moveWithinWorld(p, blocks, x, z);
      if (Math.hypot(p.x - x, p.z - z) > 0.01 || ground > y + 0.05) continue;
      cancel();
      return { x, y, z };
    }
    return null;
  }
  return { car, start, step, exit, cancel };
}
