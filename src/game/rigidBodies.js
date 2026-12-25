import * as C from 'cannon-es';
import { Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { Sculpture } from '../render/art.js';
import { finish, timber } from '../world/surfaces.js';
import { bridges, bridgeDeck, floor, half, N, step } from '../world/land.js';
import { gravity } from './playerBody.js';

const ballRadius = 0.35,
  crateHalf = 0.31;
function beachBall() {
  const geometry = new SphereGeometry(ballRadius, 96, 36).toNonIndexed();
  const colors = [],
    point = geometry.attributes.position;
  const palette = [0xe86149, 0xffedce, 0x2aadae, 0xffedce, 0xe9ac31, 0xffedce].map((n) => new Color(n));
  for (let i = 0; i < point.count; i += 3) {
    const x = point.getX(i) + point.getX(i + 1) + point.getX(i + 2),
      z = point.getZ(i) + point.getZ(i + 1) + point.getZ(i + 2);
    const a = (Math.atan2(x, z) + Math.PI) / Math.PI;
    const latitude = Math.abs(point.getY(i) + point.getY(i + 1) + point.getY(i + 2)) / (3 * ballRadius);
    const color = latitude > 0.967 ? palette[1] : palette[Math.floor(a * 3) % 6];
    // The valve, welded end caps and six pinched seams rotate with the ball.
    for (let j = i; j < i + 3; j++) {
      const u = point.getX(j),
        v = point.getY(j),
        w = point.getZ(j);
      const cap = Math.abs(v) / ballRadius;
      const weld = cap < 0.97 && Math.abs(Math.sin(3 * Math.atan2(u, w))) < 0.001;
      const seam = weld || Math.abs(cap - 0.966) < 0.001;
      const scale = seam ? 0.985 : 1;
      point.setXYZ(j, u * scale, v * scale, w * scale);
      const tint = seam ? 0.55 : cap > 0.999 ? 0.24 : cap > 0.995 ? 0.84 : 1;
      colors.push(color.r * tint, color.g * tint, color.b * tint);
    }
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const m = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }));
  m.castShadow = m.receiveShadow = true;
  m.name = '彩条皮球';
  return m;
}
function crate() {
  const s = new Sculpture();
  s.finish = finish.wood;
  s.part('box', 0x603221, 0, 0, 0, 0.506);
  for (const side of [-1, 1]) {
    s.finish = finish.wood;
    for (let i = -2; i <= 2; i++) {
      const wood = i % 2 ? 0xad6835 : 0xc47d46;
      s.part('box', wood, i * 0.093, 0, side * 0.262, 0.089, 0.462, 0.026);
      s.part('box', wood, side * 0.262, 0, i * 0.093, 0.026, 0.462, 0.089);
      s.part('box', wood, i * 0.093, side * 0.262, 0, 0.089, 0.026, 0.462);
    }
    for (const j of [-1, 1]) {
      s.part('box', 0xd89850, 0, side * 0.27, j * 0.27, 0.62, 0.08, 0.08);
      s.part('box', 0xca8344, side * 0.27, 0, j * 0.27, 0.08, 0.54, 0.08);
      s.part('box', 0xe0a968, side * 0.27, j * 0.27, 0, 0.08, 0.08, 0.48);
    }
    s.part('box', 0xedbc82, 0, 0, side * 0.29, 0.61, 0.085, 0.03, 0, 0, Math.PI / 4);
    s.part('box', 0xd89252, side * 0.29, 0, 0, 0.03, 0.085, 0.61, Math.PI / 4);
    s.finish = finish.metal;
    for (const a of [-0.264, 0.264])
      for (const b of [-0.254, 0.254]) {
        s.part('disc', 0x574e4c, a, b, 0.31 * side, 0.014, 0.004, 0.014, Math.PI / 2);
        s.part('disc', 0x574e4c, 0.31 * side, b, a, 0.014, 0.004, 0.014, 0, 0, Math.PI / 2);
        s.part('disc', 0x574e4c, a, 0.31 * side, b, 0.014, 0.004, 0.014);
      }
  }
  const m = s.mesh(true, timber);
  m.name = '松木箱';
  return m;
}

// The heightfield's local X,Y,Z are world Z,X,Y. This cyclic permutation
// preserves the rendered triangle diagonal. Sample decks as well as the soil.
function surface() {
  const heights = Array.from({ length: N + 1 }, (_, i) =>
    Float32Array.from({ length: N + 89 }, (_, j) => floor(j * step - half, i * step - half) + 4),
  );
  const shape = new C.Heightfield(heights, { elementSize: step });
  const body = new C.Body({
    shape,
    position: new C.Vec3(-half, -4, -half),
    collisionFilterMask: 1,
  });
  body.quaternion.set(-0.5, -0.5, -0.5, 0.5);
  return body;
}
function obstacle([x, z, radius, top, , , box]) {
  const height = Math.max(0.14, top - floor(x, z) + 0.85);
  const shape = box
    ? new C.Box(new C.Vec3(box.hx, height / 2, box.hz))
    : new C.Cylinder(radius, radius, height, 10);
  const body = new C.Body({ shape, position: new C.Vec3(x, top - height / 2, z), collisionFilterMask: 1 });
  if (box) body.quaternion.setFromEuler(0, box.yaw, 0);
  return body;
}

export function createRigidBodies(scene, blocks, onImpact) {
  const world = new C.World({ gravity: new C.Vec3(0, -gravity, 0), allowSleep: true });
  world.defaultContactMaterial.friction = 0.42;
  world.defaultContactMaterial.restitution = 0.16;
  const terrain = surface();
  terrain.material = world.defaultMaterial;
  world.addBody(terrain);
  const ball = new C.Material('rubber');
  world.addContactMaterial(
    new C.ContactMaterial(ball, world.defaultMaterial, { friction: 0.35, restitution: 0.53 }),
  );
  function character() {
    const actor = new C.Body({
      type: C.Body.KINEMATIC,
      material: world.defaultMaterial,
      collisionFilterGroup: 2,
      collisionFilterMask: 1,
    });
    actor.addShape(new C.Sphere(0.44), new C.Vec3(0, 0.46, 0));
    actor.addShape(new C.Sphere(0.61), new C.Vec3(0, 1.17, 0));
    return actor;
  }
  const actor = character(),
    partner = character();
  world.addBody(actor);
  // Loose toys and crates are initially at rest, even on sloping terrain.
  const items = [];
  function add(x, z, rolling) {
    const radius = rolling ? ballRadius : crateHalf;
    const mesh = rolling ? beachBall() : crate();
    const body = new C.Body({
      mass: rolling ? 0.37 : 6.2,
      material: rolling ? ball : world.defaultMaterial,
      shape: rolling ? new C.Sphere(radius) : new C.Box(new C.Vec3(radius, radius, radius)),
      position: new C.Vec3(x, floor(x, z) + radius + 0.008, z),
      linearDamping: rolling ? 0.38 : 0.16,
      angularDamping: rolling ? 0.68 : 0.25,
      sleepSpeedLimit: 0.12,
      sleepTimeLimit: 0.65,
    });
    if (onImpact)
      body.addEventListener('collide', ({ contact }) => {
        // Ignore resting contacts. Use the incoming normal velocity so grazing a wall
        // stays quiet, even at a sprint. The mixer rate-limits repeated impacts.
        const speed = Math.abs(contact.getImpactVelocityAlongNormal());
        if (speed < 0.86) return;
        const distance = Math.min(
          actor.position.distanceTo(body.position),
          partner.world ? partner.position.distanceTo(body.position) : Infinity,
        );
        if (distance > 14) return;
        const gain = Math.min(0.54, speed * 0.094) / (1 + 0.048 * distance ** 2);
        onImpact(rolling ? 'ball' : 'crate', gain);
      });
    world.addBody(body);
    body.sleep();
    mesh.position.copy(body.position);
    scene.add(mesh);
    items.push({ body, mesh, radius, rolling });
  }
  add(2.05, 30.3, true);
  add(16.8, 27.1, true);
  add(121, -46.4, true);
  add(-39.35, 30.2, false);
  add(66, -45.45, false);
  add(60, 31.2, false);

  // Activate only the fixed scenery around moving objects. Thousands of distant
  // trees would otherwise consume solver time even when every toy is asleep.
  const rails = [];
  for (const b of bridges) {
    for (const side of [-1, 1]) {
      const x = b.x + side * (b.w - 0.14);
      for (let i = -7; i <= 7; i++) {
        const z = b.z + i;
        rails.push([x, z, 0.55, bridgeDeck(b, z) + 1, null, null, { hx: 0.12, hz: 0.52, yaw: 0 }]);
      }
    }
  }
  const fixed = new Map();
  let refresh = 0;
  function syncObstacles() {
    const close = new Set();
    for (const { body } of items) {
      if (body.sleepState === C.Body.SLEEPING) continue;
      const { x, z } = body.position;
      for (const group of [blocks, rails]) {
        for (const block of group) {
          const span = block[2] + 3;
          if (Math.abs(x - block[0]) > span || Math.abs(z - block[1]) > span) continue;
          close.add(block);
          if (fixed.has(block)) continue;
          const solid = obstacle(block);
          solid.material = world.defaultMaterial;
          fixed.set(block, solid);
          world.addBody(solid);
        }
      }
    }
    for (const [block, solid] of fixed) {
      if (close.has(block)) continue;
      world.removeBody(solid);
      fixed.delete(block);
    }
  }
  // The kinematic body follows each character substep. Teleports must not turn
  // into impulses, so clear velocities after large discontinuities in position.
  function syncActor(dt, actor, p) {
    const delta = actor.velocity;
    delta.set(p.x - actor.position.x, p.y - actor.position.y, p.z - actor.position.z);
    if (delta.lengthSquared() > 0.25) {
      actor.position.set(p.x, p.y, p.z);
      delta.setZero();
    } else delta.scale(1 / dt, delta);
  }
  function withinReach(a, position) {
    return Math.abs(a.y - position.y) < 1.9 && Math.hypot(a.x - position.x, a.z - position.z) < 1.12;
  }
  function stepWorld(dt, p, q) {
    if (!dt) return;
    syncActor(dt, actor, p);
    if (q) {
      if (!partner.world) {
        partner.position.set(q.x, q.y, q.z);
        world.addBody(partner);
      }
      syncActor(dt, partner, q);
    } else if (partner.world) world.removeBody(partner);
    let active = false;
    for (const { body, radius, rolling } of items) {
      const { position, velocity } = body;
      if (body.sleepState === C.Body.SLEEPING) {
        if (!withinReach(p, position) && !(q && withinReach(q, position))) continue;
        body.wakeUp();
        refresh = 0;
      }
      active = true;
      // Approximate submerged volume and drag. A hollow ball floats higher
      // than a wooden crate, and spin decays rapidly once either enters water.
      const wet = Math.min(1, Math.max(0, (radius - position.y) / (radius * 2)));
      if (wet) {
        body.force.y += body.mass * wet * (gravity * (rolling ? 4.2 : 1.65) - velocity.y * 10);
        const attenuation = Math.exp(-3.4 * wet * dt);
        velocity.x *= attenuation;
        velocity.z *= attenuation;
        body.angularVelocity.scale(attenuation, body.angularVelocity);
      }
      const speed = velocity.length();
      if (speed > 11) velocity.scale(11 / speed, velocity);
    }
    if (!active) {
      if (q) partner.position.set(q.x, q.y, q.z);
      actor.position.set(p.x, p.y, p.z);
      return;
    }
    if ((refresh -= dt) <= 0) {
      syncObstacles();
      refresh = 0.14;
    }
    world.step(dt);
  }
  function syncMeshes() {
    for (const { body, mesh } of items) {
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
    }
  }
  return { world, items, step: stepWorld, syncMeshes };
}
