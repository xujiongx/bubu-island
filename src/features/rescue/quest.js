import * as T from 'three';
import { harbor, landing, friend } from '../../world/locations.js';
import { floor } from '../../world/land.js';
import { sin, cos, PI, lerp, smooth } from '../../shared/math.js';
import { moveWithinWorld } from '../../game/collision.js';
import { interaction, near } from '../../game/progress.js';
import { createShip, createDock } from './ship.js';
import { createYier } from '../../characters/yier.js';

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
  // Keep the follower's actual footprint clear of the player and scenery.
  // The lateral offset is only a preference: try nearby angles at a dead end.
  const feet = {};
  function settle(s, x, z) {
    const p = root.position;
    const angle = Math.atan2(x - s.x, z - s.z);
    let height;
    for (let i = 0; i < 17; i++) {
      feet.x = p.x;
      feet.y = p.y;
      feet.z = p.z;
      feet.onIsland = s.onIsland;
      if (i || (Math.abs(s.y - p.y) < 1.65 && Math.hypot(x - s.x, z - s.z) < 1.23)) {
        const a = angle + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (PI / 8);
        x = s.x + sin(a) * 1.29;
        z = s.z + cos(a) * 1.29;
      }
      height = moveWithinWorld(feet, blocks, x, z, 0.58);
      if (Math.abs(s.y - height) > 1.65 || near(feet, s) >= 1.19) break;
    }
    p.set(feet.x, Math.max(-0.43, height), feet.z);
    return height;
  }
  function reset(s) {
    root.position.set(s.x, s.y, s.z);
    settle(s, s.x + 1.28 * cos(s.yaw), s.z - 1.28 * sin(s.yaw));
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
    const h = settle(s, pos.x + sideX, pos.z + sideZ);
    const from = speed > 0.2 ? pos : root.position;
    const yaw = Math.atan2(dest.x - from.x, dest.z - from.z) - root.rotation.y;
    root.rotation.y += Math.atan2(sin(yaw), cos(yaw)) * (1 - Math.exp(-10 * dt));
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
  const ship = createShip();
  scene.add(ship);
  const docks = [harbor, landing].map((p) => {
    const dock = createDock(Math.abs(p.from - p.to));
    dock.position.set(p.from, 0, p.z);
    if (p.from > p.to) dock.rotation.y = PI;
    scene.add(dock);
    return dock;
  });
  const yier = createYier(s.looks.yier),
    bubble = magicBubble(scene),
    companion = follower(yier.root, blocks);
  scene.add(yier.root);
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
  let captive;
  let start = 0,
    freed = -Infinity,
    poseUntil = 0;
  function perform(id, t, duration) {
    if (floor(yier.root.position.x, yier.root.position.z) < -0.35) return;
    poseUntil = t + duration;
    yier.emote(id, duration);
  }
  function reset() {
    poseUntil = 0;
    yier.emote(0, 0);
    if (s.rescued || s.p2) companion.reset(s);
    freed = -Infinity;
  }
  function reunionPose() {
    yier.root.rotation.y = Math.atan2(s.x - friend.x, s.z - friend.z) + 0.66;
  }
  function act(t, actor = s) {
    const action = interaction(s, actor);
    if (action === 'rescue') {
      s.rescued = true;
      s.target = null;
      s.tracking = false;
      freed = t;
      blocks.splice(blocks.indexOf(barrier), 1);
      if (!s.p2) reunionPose();
      companion.join();
      fx.spark(t, friend.x, homeY + 1.04, friend.z);
      save();
      notify('一二宝加入队伍！星星拱门的传送阵已开启', 'sprig', 4100);
      yier.emote(4, 2.8);
      bear.emote(1, 2.8);
    } else if (action === 'depart' || action === 'return') {
      start = t;
      s.sailing = true;
      s.target = null;
      s.tracking = false;
    }
    return action;
  }
  function update(t, dt, night, arrive, posing) {
    docks.forEach((d) => d.userData.update(t, night));
    if (s.sailing && t - start >= 5.2) arrive();
    const dir = s.onIsland ? -1 : 1,
      progress = s.sailing ? smooth(0, 5.2, t - start) : 0;
    const swell = 0.028 + game.weather.wind * 0.074;
    ship.position.set(93 + dir * (progress - 0.5) * 28, 0.04 + swell * sin(t * 2.72), harbor.z);
    ship.rotation.z = swell * 0.24 * sin(t * 1.76);
    ship.rotation.y = (dir * PI) / 2;
    ship.userData.update(t, game.weather);
    bear.aboard = s.sailing;
    foam.visible = s.sailing;
    if (s.sailing) {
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
    const pet = yier.root,
      age = t - freed;
    const floatY = homeY + 0.62 + 0.115 * sin(t * 2.65);
    // Before rescue P2 controls a double. The captive stays in the bubble
    // until the normal honey and rescue checks pass.
    const showCaptive = !!s.p2 && !s.rescued && (s.onIsland || s.sailing);
    if (showCaptive && !captive) {
      captive = createYier(s.looks.yier);
      captive.root.name = '泡泡里的一二';
      scene.add(captive.root);
    }
    if (captive) captive.root.visible = showCaptive;
    if (showCaptive) {
      captive.root.position.set(friend.x, floatY, friend.z);
      captive.root.rotation.y = Math.atan2(s.x - friend.x, s.z - friend.z);
      captive.update(t, dt, 0, false, true);
    }
    pet.visible = s.rescued || !!s.p2 || s.x > 46;
    yier.aboard = s.sailing;
    bubble(t, floatY + 0.82, camera, s.rescued ? age : 0);
    if (s.p2 && !s.sailing) return;
    let speed = 0,
      swim = false;
    if (s.speed > 0.08 || s.sailing || s.swim) poseUntil = 0;
    if (!s.rescued && !s.p2) {
      pet.position.set(friend.x, floatY, friend.z);
      pet.rotation.y = Math.atan2(s.x - friend.x, s.z - friend.z);
    } else if (s.sailing) {
      pet.position.set(ship.position.x - dir * 1.78, ship.position.y + 0.62, ship.position.z);
      pet.rotation.y = dir === 1 ? 0.93 : -2.26;
    } else if (t < poseUntil) {
      pet.rotation.y = s.yaw;
      pet.position.y = floor(pet.position.x, pet.position.z);
    } else if (age < 1.3 || posing) {
      pet.position.y = lerp(floatY, homeY, smooth(0, 0.32, age));
    } else {
      [speed, swim] = companion.move(s, dt);
    }
    if (pet.visible) yier.update(t, dt, speed, swim, !s.rescued && !s.p2);
  }
  function resumeFollowing() {
    poseUntil = 0;
    freed = -Infinity;
    companion.join();
  }
  function dress(look) {
    yier.dress(look);
    captive?.dress(look);
  }
  return { update, act, reset, perform, resumeFollowing, dress, yier, companion: yier.root.position };
}
