import * as T from 'three';
import { PI, seed, sin, TAU } from '../shared/math.js';
import { outerGround } from './frontier.js';
import { weatheredSurface } from './surfaces.js';
import { carving } from './vertical/art.js';
import { ceiling, haze, vault, vaultEdge } from './vertical/atmosphere.js';
import { bridge, crossing, elevation, flights, stride, verticalSites, width } from './vertical/profile.js';

export {
  verticalHeight,
  verticalFloor,
  verticalZone,
  verticalSites,
  isUnderground,
  cavernDepth,
  verticalWaterMask,
} from './vertical/profile.js';

// Keep one reusable set of instance matrices per sculpture. Crossing cells
// replaces placements; no geometry, material or VAO is allocated per tile.
function library(root) {
  const light = new T.MeshBasicMaterial({ vertexColors: true });
  const surface = new T.MeshLambertMaterial({ vertexColors: true });
  const frost = { value: 0 },
    warmth = { value: 0 };
  surface.onBeforeCompile = (shader) => {
    weatheredSurface(shader);
    shader.uniforms.iceCoating = frost;
    shader.uniforms.leafGold = warmth;
    // The seams follow each slab but the mineral veins cut continuously
    // through the entire flight, even across consecutive instances.
    shader.vertexShader = shader.vertexShader.replace(
      'localPos=position;',
      'localPos=position+instanceMatrix[3].xyz;',
    );
    shader.fragmentShader =
      'uniform float iceCoating, leafGold;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n' +
          'float upFacing=smoothstep(.12,.85,inverseTransformDirection(normal,viewMatrix).y);' +
          'float foliage=float(kind==8)*smoothstep(.0,.08,diffuseColor.g-diffuseColor.r);' +
          'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb.grb*vec3(1.2,1.,.66),foliage*leafGold);' +
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.89,.98),upFacing*iceCoating*(metal?.22:.76));',
      );
  };
  const types = new Map();
  const transform = new T.Object3D();
  const wheels = [];
  function batch(name) {
    if (types.has(name)) return types.get(name);
    const template = carving(name);
    const capacity = name.endsWith('Step') ? 1200 : 512;
    const entries = [];
    for (const [channel, geometry] of Object.entries(template)) {
      if (!geometry) continue;
      const bright = channel === 'light';
      const mesh = new T.InstancedMesh(geometry, bright ? light : surface, capacity);
      mesh.name = name + (bright ? ' · 光' : '');
      mesh.count = 0;
      mesh.castShadow = !bright && !['isle', 'stalactite', 'daisies', 'fungi'].includes(name);
      mesh.receiveShadow = !bright;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.add(mesh);
      entries.push(mesh);
    }
    types.set(name, entries);
    return entries;
  }
  function put(name, x, y, z, size = 1, yaw = 0, height = size, roll = 0) {
    const entries = batch(name);
    transform.rotation.set(0, yaw, roll, name === 'orbit' ? 'ZXY' : 'YXZ');
    transform.position.set(x, y, z);
    transform.scale.set(size, height, size);
    transform.updateMatrix();
    for (const mesh of entries) {
      mesh.setMatrixAt(mesh.count++, transform.matrix);
    }
  }
  function reset() {
    wheels.length = 0;
    for (const entries of types.values()) for (const mesh of entries) mesh.count = 0;
  }
  function flush() {
    for (const entries of types.values())
      for (const mesh of entries) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
  }
  function spin(t, weather) {
    const wind = weather.breeze ?? t;
    frost.value = weather.frost ?? 0;
    warmth.value = weather.autumn ?? 0;
    const heart = types.get('heart');
    if (heart?.[0].visible) {
      for (const mesh of heart) mesh.count = 0;
      put('heart', 0, elevation(1475, true) + 10.1 + 0.31 * sin(t * 0.81), 1475, 1, t * 0.4);
      for (const mesh of heart) mesh.instanceMatrix.needsUpdate = true;
    }
    if (wheels.length) {
      const blades = types.get('blades');
      for (const mesh of blades) mesh.count = 0;
      for (const { x, y, z, yaw } of wheels) put('blades', x, y, z, 1, yaw, 1, -wind * 1.2 - t * 0.11);
      for (const mesh of blades) mesh.instanceMatrix.needsUpdate = true;
    }
    const orbit = types.get('orbit');
    if (orbit?.[0].visible) {
      for (const mesh of orbit) mesh.count = 0;
      const y = elevation(1475, false) + 10.4;
      put('orbit', 0, y, -1475, 1, t * 0.22, 1, PI / 3);
      put('orbit', 0, y, -1475, 0.78, -t * 0.31, 0.78, -PI / 3);
      for (const mesh of orbit) mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { put, reset, flush, spin, wheels };
}

export function createVertical(scene, blocks) {
  const root = new T.Group();
  root.name = '云阶与地脉';
  root.visible = false;
  scene.add(root);
  const owned = new Set();
  const models = library(root),
    mist = haze(root),
    roof = vault(root);
  const { put } = models;
  let cx, cz, economy;
  const close = (x, z, r) => (x - cx) ** 2 + (z - cz) ** 2 <= r * r;
  function clearSolids() {
    if (!owned.size) return;
    for (let i = blocks.length - 1; i >= 0; i--) if (owned.has(blocks[i])) blocks.splice(i, 1);
    owned.clear();
  }
  function solid(x, z, r, top, shape) {
    if (!close(x, z, 49 + r)) return;
    const block = [x, z, r, top];
    if (shape) block[6] = shape;
    owned.add(block);
    blocks.push(block);
  }
  function monuments(cave) {
    for (const site of verticalSites) {
      const { id } = site;
      if (site.z > 0 !== cave || !close(0, site.z, economy ? 155 : 237)) continue;
      const d = Math.abs(site.z),
        y = elevation(d, cave);
      put(cave ? 'caveCourt' : 'skyCourt', 0, y, site.z, 1, cave ? PI : 0);
      if (id === 'caveBridge') {
        const { start, end, halfWidth } = bridge;
        for (let z = start; z < end; z += 8) {
          put(id, 0, y, z + 4);
          for (const side of [-1, 1]) {
            const x = side * (halfWidth - 0.21);
            solid(x, z + 4, 4.01, y + 1.18, { hx: 0.2, hz: 4, yaw: 0 });
            solid(x, z, 0.26, y + 4);
            mist.put(x, y + 2.35, z + 4, 2.6, 0x64ffff);
          }
        }
        continue;
      }
      const z = (cave ? 1 : -1) * (d + (d === 260 ? 14 : 19));
      put(id, 0, y, z, 1, cave ? PI : 0);
      if (id === 'skyCrown') {
        put('orbit', 0, y + 10.4, z);
        mist.put(0, y + 10.4, z + 2, 8.8, 0xffdb7c);
      }
      if (id === 'caveHeart') {
        put('heart', 0, y + 10.1, z);
        mist.put(0, y + 10.1, z - 1.9, 9.8, 0x95faff);
      }
      for (const side of [-1, 1]) {
        if (id === 'skyFoot') solid(side * 5.8, z, 1.32, y + 8);
        if (id === 'caveMouth') {
          for (let i = 0; i < 5; i++) solid(side * (5.9 + i * 1.72), z + i * 0.76, 2.37, y + 12);
        }
        if (id === 'skyGarden') {
          solid(side * 5.6, z, 1.32, y + 9);
          for (let i = 0; i < 13; i++)
            solid(side * (6.6 + i * 1.18), z - 1.8 - 4.7 * sin((PI * i) / 14), 0.8, y + 19);
        }
        if (id === 'skyCrown') {
          solid(side * 7, z, 1.32, y + 11.7);
          for (let i = 1; i <= 5; i++)
            solid(side * (8 + i * 3.6), z - 5 * sin(i * 0.8), 1.32, y + 11 - i * 1.15);
        }
        if (id === 'caveHeart') {
          solid(side * 6.7, z, 1.32, y + 11);
          for (let i = 0; i < 13; i++) solid(side * (7.25 + i * 1.29), z + 3.36 + 2 * sin(i), 3.34, y + 21);
        }
      }
    }
  }
  function stairs(cave) {
    const sign = cave ? 1 : -1,
      range = economy ? 98 : 180;
    if (Math.abs(cx) > range) return;
    for (const [a, b] of flights) {
      if (Math.abs(cz) + range < a || Math.abs(cz) - range > b) continue;
      const first = Math.max(0, Math.floor((Math.abs(cz) - range - a) / stride));
      const last = Math.min((b - a) / stride, Math.ceil((Math.abs(cz) + range - a) / stride));
      for (let i = first; i < last; i++) {
        const d = a + (i + 0.5) * stride;
        const h = elevation(d - (sign * stride) / 2, cave) + 0.022;
        put(cave ? 'caveStep' : 'skyStep', 0, h, d * sign);
      }
    }
    for (const d of [392, 548, 696, 1072, 1232, 1352]) {
      if (!close(0, sign * d, range + 23)) continue;
      const h = elevation(d, cave),
        size = d === 548 || d === 1232 ? 1.18 : 1;
      put(cave ? 'caveArch' : 'skyArch', 0, h, sign * d, size, cave ? PI : 0);
      for (const side of [-1, 1]) {
        const x = 6.4 * size * side;
        solid(x, d * sign, size * (cave ? 2.18 : 1.32), h + 9 * size);
        if (cave) {
          solid(x, d * sign - size * 1.85, size * 1.09, h + 4.29 * size);
          mist.put(x - side, h + 4 * size, d * sign - 2, 2.9, 0x47d8ff);
        }
      }
    }
    for (let d = 280; d <= 1504; d += 16) {
      if (d === crossing.distance || Math.abs(Math.abs(cz) - d) > range || (cave && d >= 904 && d <= 952))
        continue;
      if ([274, 392, 548, 696, 915, 1072, 1232, 1352, 1475].some((v) => Math.abs(v - d) < 6)) continue;
      for (const x of [-4.56, 4.56]) {
        const y = elevation(d, cave),
          z = d * sign;
        put(cave ? 'caveLamp' : 'skyLamp', x, y, z);
        solid(x, z, 0.54, y + 2.61);
        mist.put(x, y + 1.87, z, 2.82, cave ? 0x62fff4 : 0xffc480);
      }
    }
  }
  function wings(cave) {
    const { start, end, island, distance, halfWidth } = crossing;
    const z = cave ? distance : -distance,
      y = elevation(distance, cave);
    const range = economy ? 149 : 213;
    if (Math.abs(cz - z) > range) return;
    for (const side of [-1, 1]) {
      if (close(side * island, z, range)) {
        const x = side * (island + 5);
        if (cave) {
          for (const offset of [-13, 13]) {
            put('umbrella', x, y, z + offset);
            solid(x, z + offset, 1.74, y + 13);
            mist.put(x, y + 8.7, z + offset, 9.8, 0xce7bff);
          }
        } else {
          const yaw = -side * PI * 0.5;
          put('turbine', x, y, z, 1, yaw);
          solid(x, z, 2.24, y + 14);
          put('blades', x - side * 2, y + 9.04, z, 1, yaw);
          models.wheels.push({ x: x - side * 2, y: y + 9.04, z, yaw });
        }
      }
      for (let u = start + 4; u < end; u += 8) {
        const x = side * u;
        if (!close(x, z, range)) continue;
        put(cave ? 'caveWalk' : 'skyWalk', x, y, z);
        for (const dz of [-1, 1]) {
          const edge = z + (halfWidth - 0.23) * dz;
          solid(x, edge, 4.01, y + 0.91, { hx: 4, hz: 0.12, yaw: 0 });
          solid(x, edge, 0.32, y + 1.76);
          mist.put(x, y + 1.12, edge, 2.22, cave ? 0x81efff : 0xffd37c);
        }
      }
    }
  }
  function landscape(cave) {
    // World-space cells determine each clump independently. Both the close
    // and economy views use the same boulders, trunks and collisions.
    const radius = economy ? 112 : 176,
      cell = 21;
    if (cave) {
      // Clusters of natural columns hold up the roof. Leave wide openings
      // between them, including the main trail and both cross-valley exits.
      function buttress(x, z, w) {
        if (!close(x, z, radius + 49)) return;
        const y = outerGround(x, z),
          h = ceiling(x, z);
        put('basaltColumn', x, y, z, w, z, h - y + 14);
        solid(x, z, 1.12 * w, h);
      }
      for (const side of [-1, 1]) {
        for (let d = 410; d < 1550; d += 47) {
          if (Math.abs(cz - d) > radius + 52) continue;
          buttress((width(d) * 0.62 - 16) * side, d, 7.5 + 3.5 * sin(d * 1.36));
        }
        for (const z of [417, 1526]) {
          if (Math.abs(cz - z) > radius + 55) continue;
          for (let u = 26; u < width(z) * 0.62; u += 45) buttress(u * side, z + 5 * sin(u), 9.41);
        }
      }
    } else {
      // Distant skerries silhouette the far side of each landing. They sit
      // above the traversable ridges, clear of the terrain and camera arm.
      for (const d of [362, 632, 856, 1030, 1214, 1410, 1580]) {
        for (const side of [-1, 1]) {
          const x = (42 + 12 * sin(d)) * side,
            z = -d + 17 * side;
          if (!close(x, z, radius + 24)) continue;
          const y = Math.max(elevation(-z, false) + (side > 0 ? 17 : 27), outerGround(x, z) + 33);
          put('isle', x, y, z, 1.14 + 0.38 * sin(z), d);
          mist.put(x, y - 5, z, 45, 0xe1f7ff);
        }
      }
    }
    for (let i = Math.floor((cx - radius) / cell); i <= (cx + radius) / cell; i++) {
      for (let j = Math.floor((cz - radius) / cell); j <= (cz + radius) / cell; j++) {
        const random = seed(Math.imul(i, 819803) ^ Math.imul(j, 211391));
        const x = cell * (i + random()),
          z = cell * (j + random()),
          d = Math.abs(z);
        if (d < 257 || d > 1660 || Math.abs(x) > width(d) * 0.91 || !close(x, z, radius)) continue;
        const r = random(),
          y = outerGround(x, z),
          yaw = TAU * random();
        const size = 0.7 + random();
        const path = Math.abs(d - crossing.distance) < 7 && Math.abs(x) <= crossing.island;
        const wing = Math.hypot(Math.abs(x) - crossing.island, d - crossing.distance) < 24;
        const reserved =
          path ||
          wing ||
          Math.abs(x) < 11.5 ||
          (Math.abs(x) < 29 && [274, 915, 1475].some((v) => Math.abs(d - v) < 12));
        if (cave) {
          if (vaultEdge(x, z) > 13) {
            const h = ceiling(x, z);
            if (r > 0.87 && !reserved) {
              const w = 1.8 + 2.2 * random();
              put('basaltColumn', x, y, z, w, yaw, h - y + 3.7);
              solid(x, z, 1.14 * w, h);
            } else {
              put('stalactite', x, h, z, 2.5 * size, yaw, Math.min((h - y) * 0.43, 9 + random() * 20));
            }
          }
          if (!reserved && r < 0.55) {
            const k = size * (r < 0.09 ? 2.17 : 1.21);
            put('geode', x, y, z, k, yaw);
            solid(x, z, k * 1.15, y + k * 2.93);
            mist.put(x, y + 2.23 * k, z, 2.66 * k, 0x4feaff);
          }
          mist.put(x, y + random() * 13, z, 0.29, 0xb6efff);
        } else {
          if (!reserved && r < 0.64) {
            put(close(x, z, 60) ? 'cypress' : 'distantPine', x, y, z, size, yaw);
            solid(x, z, size * 0.33, y + 7 * size);
          }
          if (d > 380 && d < 1520 && Math.abs(x) > 38) {
            if (r > 0.955) put('isle', x, y + 28 + 23 * size, z, size, yaw);
            if (r < 0.77 && !reserved) mist.put(x, y + 7 + 6 * sin(z * 0.02), z, 25 + 16 * size, 0xf1fcff);
          }
        }
      }
    }
    // Small vegetation receives an independent, tighter distance budget.
    const near = economy ? 24 : 36,
      grid = 6.5;
    for (let i = Math.floor((cx - near) / grid); i <= (cx + near) / grid; i++) {
      for (let j = Math.floor((cz - near) / grid); j <= (cz + near) / grid; j++) {
        const random = seed(Math.imul(i, 213103) ^ Math.imul(j, 313753));
        const x = (i + random()) * grid,
          z = (j + random()) * grid,
          d = Math.abs(z);
        if (d < 255 || d > 1700 || Math.abs(x) > width(d) * 0.94 || Math.abs(x) < 5 || !close(x, z, near))
          continue;
        if (Math.abs(d - crossing.distance) < 4.4 && Math.abs(x) < crossing.end) continue;
        const y = outerGround(x, z);
        if (Math.abs(outerGround(x + 0.72, z) - y) > 0.46 || Math.abs(outerGround(x, z + 0.72) - y) > 0.46)
          continue;
        put(cave ? 'fungi' : 'daisies', x, y, z, 0.51 + 1.03 * random(), TAU * random());
        if (cave && random() < 0.69) mist.put(x, y + 0.44, z, 1.7, 0x729cff);
      }
    }
  }
  return function update({ x, z }, t, weather, lowPower) {
    root.visible = Math.abs(z) > 80 && Math.abs(z) < 1910 && Math.abs(x) < 793;
    if (!root.visible) {
      clearSolids();
      cx = cz = undefined;
      return;
    }
    const u = Math.round(x / 24) * 24,
      v = Math.round(z / 24) * 24;
    if (u !== cx || v !== cz || economy !== lowPower) {
      cx = u;
      cz = v;
      economy = lowPower;
      clearSolids();
      models.reset();
      mist.reset();
      roof(cx, cz);
      monuments(z > 0);
      stairs(z > 0);
      wings(z > 0);
      landscape(z > 0);
      models.flush();
      mist.flush();
    }
    models.spin(t, weather);
    mist.animate(t, weather);
  };
}
