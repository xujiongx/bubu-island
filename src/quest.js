import * as T from 'three';
import { mine, harbor, landing, friend, honeySpots, floor, sin, cos, PI, lerp, smooth } from './land.js';
import { createShip, createDock } from './ship.js';
import { createIslet } from './islet.js';
import { createOtter } from './otter.js';

export const honeyTotal = (s) => s.got.size + (s.mineHoney ?? 0);
export const ready = (s) => honeyTotal(s) >= honeySpots.length;
export const near = (s, p) => Math.hypot(s.x - p.x, s.z - p.z);
export function interaction(s) {
  if (s.sailing) return null;
  if (
    !s.onIsland &&
    !s.swim &&
    (near(s, mine.owner) < 3.7 ||
      (near(s, mine.mouth) < 4.8 && s.z > mine.mouth.z && Math.abs(s.x - mine.x) < 2.4))
  )
    return 'mine';
  if (s.onIsland && !s.rescued && ready(s) && near(s, friend) < 4.6) return 'rescue';
  const pier = s.onIsland ? landing : harbor;
  if (Math.abs(s.z - pier.z) > 1.65 || near(s, pier) > 2.65 || s.swim) return null;
  if (!ready(s)) return 'locked';
  return s.onIsland ? 'return' : 'depart';
}

function magicBubble(scene) {
  const group = new T.Group();
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 n,view;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);view=-mv.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 n,view;
      void main(){
        vec3 normal=normalize(n);
        float fresnel=1.-max(0.,dot(normal,normalize(view)));
        float rim=pow(fresnel,.88);
        vec3 color=mix(vec3(.27,.87,1.),vec3(1.,.43,.79),.5+.5*sin(6.*normal.y+3.*normal.x));
        color=mix(color,vec3(.98,1.,1.),smoothstep(.61,.96,rim));
        float gleam=smoothstep(.969,.989,dot(normal,normalize(vec3(-.46,.62,.66))))+
        smoothstep(.992,.998,dot(normal,normalize(vec3(-.71,.35,.69))));
        gl_FragColor=vec4(mix(color,vec3(1.),gleam),min(.94,.075+rim*.85+.8*gleam));
        #include <colorspace_fragment>
      }`,
  });
  const sphere = new T.Mesh(new T.SphereGeometry(1.21, 48, 32), material);
  group.add(sphere);
  const star = new T.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      r = i % 2 ? 0.28 : 1;
    star[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r * 1.43);
  }
  const geo = new T.ShapeGeometry(star);
  const glitter = Array.from({ length: 19 }, (_, i) => {
    const star = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ color: [0xfff9c9, 0xffcb38, 0xfbffff][i % 3], side: T.DoubleSide }),
    );
    group.add(star);
    return star;
  });
  const light = new T.PointLight(0xa9faff, 2.8, 5);
  group.add(light);
  scene.add(group);
  return (t, y, camera, age) => {
    group.visible = age < 1.4 && Math.abs(camera.position.x - friend.x) < 85;
    if (!group.visible) return;
    group.position.set(friend.x, y, friend.z);
    sphere.visible = age <= 0;
    light.intensity = age > 0 ? 6 * (1 - age / 1.4) : 1.7 + 0.4 * sin(t * 3);
    glitter.forEach((star, i) => {
      const a = i * 2.4 + t * 0.5,
        r = 1.45 + 0.24 * sin(i * 14 + t * 2) + age * 1.7;
      star.position.set(r * cos(a), sin(i * 98 + t * 1.8) * 0.99 + age * (3.6 - 2.6 * age), r * sin(a));
      star.quaternion.copy(camera.quaternion);
      star.scale.setScalar((0.066 + 0.041 * sin(t * 4 + i * 71) + age * 0.15) * (1 - age / 1.4));
    });
  };
}

// Remember the path the player actually took so the companion can round trees and cross bridges.
function follower(root, blocks) {
  let path = [],
    remaining = 0,
    sideX = 0,
    sideZ = 0;
  const pos = new T.Vector3();
  function reset(s) {
    const x = s.x + 1.28 * cos(s.yaw),
      z = s.z - 1.28 * sin(s.yaw);
    root.position.set(x, Math.max(-0.43, floor(x, z)), z);
    root.rotation.y = s.yaw;
    join();
  }
  function move(s, dt) {
    if (!path.length || near(pos, s) > 11) reset(s);
    const last = path[path.length - 1],
      d = near(s, last);
    if (d > 0.08) {
      path.push({ x: s.x, z: s.z });
      remaining += d;
    }
    let step = Math.min(10 * dt, Math.max(0, remaining - 1.26) * (1 - Math.exp(-9 * dt)));
    const speed = step / Math.max(dt, 0.001);
    while (step > 1e-5 && path.length > 1) {
      const p = path[1],
        len = near(p, pos),
        k = Math.min(1, step / Math.max(len, 0.00001));
      pos.x = lerp(pos.x, p.x, k);
      pos.z = lerp(pos.z, p.z, k);
      step -= len * k;
      remaining -= len * k;
      path[0] = { x: pos.x, z: pos.z };
      if (k >= 1) path.shift();
    }
    // Walk alongside Bubu on open paths. Tuck in behind on narrow paths.
    const dest = speed > 0.2 && path.length > 1 ? path[1] : s;
    if (speed > 0.05) {
      const a = Math.atan2(dest.x - pos.x, dest.z - pos.z),
        dx = -cos(a),
        dz = sin(a);
      let space = 1.26;
      const base = floor(pos.x, pos.z);
      for (const [x, z, r] of blocks) {
        const ux = x - pos.x,
          uz = z - pos.z;
        if (Math.abs(ux) > space + r + 0.46 || Math.abs(uz) > space + r + 0.46) continue;
        const f = ux * dx + uz * dz,
          h = (r + 0.43) ** 2 - (ux * dz - uz * dx) ** 2;
        if (h > 0 && f > 0) space = Math.min(space, Math.max(0, f - Math.sqrt(h)));
      }
      if (Math.abs(pos.z - harbor.z) < 1.7 && pos.x >= harbor.from && pos.x <= landing.from)
        space = Math.min(space, Math.max(0, 1.02 - Math.abs(pos.z - harbor.z)));
      if (Math.abs(floor(pos.x + dx * space, pos.z + dz * space) - base) > 0.54) space = 0;
      const k = 1 - Math.exp(-8 * dt);
      sideX = lerp(sideX, dx * space, k);
      sideZ = lerp(sideZ, dz * space, k);
    }
    root.position.set(pos.x + sideX, 0, pos.z + sideZ);
    const from = speed > 0.2 ? pos : root.position;
    const yaw = Math.atan2(dest.x - from.x, dest.z - from.z) - root.rotation.y;
    root.rotation.y += Math.atan2(sin(yaw), cos(yaw)) * (1 - Math.exp(-10 * dt));
    const h = floor(root.position.x, root.position.z);
    root.position.y = Math.max(-0.43, h);
    return [speed, h < -0.35];
  }
  function join() {
    pos.copy(root.position);
    path = [{ x: pos.x, z: pos.z }];
    remaining = sideX = sideZ = 0;
  }
  return { reset, move, join };
}

export function createQuest(game, s, save, notify, fx) {
  const { scene, blocks, camera, bear } = game;
  const islandTick = createIslet(scene, blocks);
  const ship = createShip();
  scene.add(ship);
  const docks = [harbor, landing].map((p) => {
    const dock = createDock(Math.abs(p.from - p.to));
    dock.position.set(p.from, 0, p.z);
    if (p.from > p.to) dock.rotation.y = PI;
    scene.add(dock);
    return dock;
  });
  const otter = createOtter(),
    bubble = magicBubble(scene),
    companion = follower(otter.root, blocks);
  scene.add(otter.root);
  const homeY = floor(friend.x, friend.z);
  const barrier = [friend.x, friend.z, 1.34, homeY + 3.4];
  if (!s.rescued) blocks.push(barrier);
  const foam = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xd5fffc, transparent: true, opacity: 0.8 }),
    48,
  );
  const bead = new T.Object3D();
  foam.frustumCulled = false;
  scene.add(foam);
  let start = 0,
    freed = -Infinity;
  function reset() {
    if (s.rescued) companion.reset(s);
    freed = -Infinity;
  }
  function petPose() {
    otter.root.rotation.y = Math.atan2(s.x - friend.x, s.z - friend.z) + 0.66;
  }
  function sight() {
    // If the player turns away from the pier, keep the tall sail out of the camera's path.
    const dx = camera.position.x - s.x,
      dz = camera.position.z - s.z;
    const f =
      ((ship.position.x - s.x) * dx + (ship.position.z - s.z) * dz) / Math.max(0.01, dx * dx + dz * dz);
    ship.visible =
      f <= 0 || f > 1.28 || Math.hypot(s.x + f * dx - ship.position.x, s.z + f * dz - ship.position.z) > 1.75;
  }
  function act(t) {
    const action = interaction(s);
    if (action === 'rescue') {
      s.rescued = true;
      s.target = null;
      s.tracking = false;
      freed = t;
      blocks.splice(blocks.indexOf(barrier), 1);
      petPose();
      companion.join();
      fx.spark(t, friend.x, homeY + 1.04, friend.z);
      save();
      notify('主线完成！一二宝加入了队伍', 'sprig', 4100);
    } else if (action === 'depart' || action === 'return') {
      start = t;
      s.sailing = true;
      s.target = null;
      s.tracking = false;
    }
    return action;
  }
  function update(t, dt, night, arrive, posing) {
    islandTick(t, night);
    docks.forEach((d) => d.userData.update(t, night));
    if (s.sailing && t - start >= 5.2) arrive();
    const dir = s.onIsland ? -1 : 1,
      progress = s.sailing ? smooth(0, 5.2, t - start) : 0;
    ship.position.set(93 + dir * (progress - 0.5) * 28, 0.04 + 0.051 * sin(t * 2.72), harbor.z);
    ship.rotation.y = (dir * PI) / 2;
    ship.userData.update(t, night);
    bear.aboard = s.sailing;
    foam.visible = s.sailing;
    if (s.sailing) {
      ship.visible = true;
      const { x, y, z } = ship.position;
      s.x = x - dir * 0.37;
      s.y = y + 0.62;
      s.z = z;
      s.speed = 0;
      s.swim = false;
      bear.root.rotation.y = dir === 1 ? 0.98 : -2.22;
      const a = (t - start) / 5.2;
      const angle = 0.52 + a * 0.47,
        distance = camera.aspect < 0.84 ? Math.max(14, 6.2 / camera.aspect) : 10.2;
      camera.position.set(x - dir * distance * sin(angle), 4.24 + 1.5 * a, z + dir * distance * cos(angle));
      camera.lookAt(x + dir * 0.55, 1.91, z);
      for (let i = 0; i < foam.count; i++) {
        const f = (t * 1.41 + i * 0.379) % 1;
        bead.position.set(
          x + dir * (1.35 - f * 6.4),
          0.016 + 0.03 * sin(t * 8 + i),
          z + (i % 2 ? 1 : -1) * (0.68 + f * 1.56 + 0.11 * sin(i * 5)),
        );
        bead.scale.set(0.48, 0.085, 0.23).multiplyScalar((1 - f) * Math.min(1, 6 * a, 6 * (1 - a)));
        bead.updateMatrix();
        foam.setMatrixAt(i, bead.matrix);
      }
      foam.instanceMatrix.needsUpdate = true;
    }
    const pet = otter.root,
      age = t - freed;
    const floatY = homeY + 0.62 + 0.115 * sin(t * 2.65);
    pet.visible = s.rescued || s.x > 46;
    let speed = 0,
      swim = false;
    if (!s.rescued) {
      pet.position.set(friend.x, floatY, friend.z);
      pet.rotation.y = Math.atan2(s.x - friend.x, s.z - friend.z);
    } else if (s.sailing) {
      pet.position.set(ship.position.x - dir * 1.78, ship.position.y + 0.62, ship.position.z);
      pet.rotation.y = dir === 1 ? 0.93 : -2.26;
    } else if (age < 1.3 || posing) {
      pet.position.y = lerp(floatY, homeY, smooth(0, 0.32, age));
    } else {
      [speed, swim] = companion.move(s, dt);
    }
    if (pet.visible) otter.update(t, dt, speed, swim, !s.rescued);
    bubble(t, floatY + 0.82, camera, s.rescued ? age : 0);
  }
  return { update, act, reset, sight, companion: otter.root.position };
}
