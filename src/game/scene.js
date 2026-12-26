import * as T from 'three';
import { mainView } from '../render/sight.js';
import { glow } from '../world/hamlet.js';
import { sky } from '../render/sky.js';
import { weatherEffects } from '../render/weatherEffects.js';
import { createWeather } from '../world/weather.js';
import { createVertical, cavernDepth, isUnderground } from '../world/vertical.js';
import { createWaystations } from '../world/waystations.js';
import { createFauna } from '../world/fauna.js';
import { createWilderness } from '../world/wilderness.js';
import { createTiles } from '../world/tiles.js';
import { terrain } from '../world/terrain.js';
import { flora } from '../world/flora.js';
import { createIslet } from '../world/islet.js';
import { decor } from '../world/decor.js';
import { honey } from '../world/honey.js';
import { wildlife } from '../world/animals.js';
import { createMineExterior } from '../features/mining/mineArt.js';
import { createBear } from '../characters/bear.js';
import { floor, ground } from '../world/land.js';
import { cos, sin } from '../shared/math.js';

export function createScene(canvas, state) {
  const { state: weather, advance: advanceWeather } = createWeather(
    state.weather,
    state.season,
    'meadow',
    state.yearTime,
  );
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, innerWidth / innerHeight, 0.055, 450);
  camera.layers.enable(mainView);
  scene.fog = new T.FogExp2(0xfff9de, 0.0116);
  const sun = new T.DirectionalLight(0xfff1d0, 2.0);
  sun.castShadow = true;
  const hemi = new T.HemisphereLight(0xfff9ee, 0xd2e4f8, 1.7);
  scene.add(hemi, sun, sun.target);
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 121 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.028;
  sun.shadow.bias = -0.0003;
  sun.shadow.radius = 2;
  const blocks = [],
    shade = [];
  const atmosphere = sky(scene),
    decorTick = decor(scene, blocks, shade),
    jars = honey(scene, shade),
    island = createIslet(scene, blocks, atmosphere.uniforms),
    plants = flora(scene, blocks, shade, island.garden),
    mineTick = createMineExterior(scene, blocks, shade),
    critters = wildlife(scene, blocks, plants.flowers),
    sea = terrain(scene, shade, atmosphere.uniforms),
    tiles = createTiles(scene, atmosphere.uniforms),
    wilderness = createWilderness(scene, blocks),
    fauna = createFauna(scene, blocks),
    stations = createWaystations(scene, blocks),
    vertical = createVertical(scene, blocks);
  function prepareWorld(position, t = 0) {
    tiles(position, state.quality);
    wilderness.update(position, t, weather, state.quality);
    fauna(position, t, weather, state.quality);
    vertical(position, t, weather, state.quality);
    stations(position, t, weather, state.quality);
  }
  const bear = createBear(state.looks.bubu);
  scene.add(bear.root);
  const bugs = fireflies(scene);
  const effects = weatherEffects(scene, camera, blocks, atmosphere.uniforms);
  const pad = document.createElement('canvas');
  pad.width = pad.height = 64;
  const ctx = pad.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#41230fd0');
  g.addColorStop(0.48, '#49220396');
  g.addColorStop(1, '#502b1400');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const spot = new T.Mesh(
    new T.PlaneGeometry(1.59, 1.16).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(pad), transparent: true, depthWrite: false }),
  );
  const teammateSpot = spot.clone();
  teammateSpot.material = spot.material.clone();
  teammateSpot.scale.setScalar(0.91);
  scene.add(spot, teammateSpot);
  function resize(mult = 1) {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.65, Math.sqrt(3300000 / (innerWidth * innerHeight))) * mult,
    );
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.85 ? 59 : 49;
    camera.updateProjectionMatrix();
  }
  resize();
  const tint = new T.Color();
  function shadow(spot, { x, y, z }) {
    const h = Math.max(isUnderground(x, z) ? -Infinity : 0, floor(x, z));
    spot.position.set(x, h + 0.019, z);
    spot.material.opacity = Math.max(0.12, 0.87 - (y - h) * 0.56);
    spot.rotation.set(
      Math.atan((floor(x, z - 0.25) - floor(x, z + 0.25)) * 2),
      0,
      Math.atan((floor(x + 0.25, z) - floor(x - 0.25, z)) * 2),
    );
  }
  function render(t, night) {
    const { x, y, z } = bear.root.position;
    prepareWorld(bear.root.position, t);
    spot.visible = !state.driving && !bear.swim && !bear.aboard;
    if (spot.visible) shadow(spot, bear.root.position);
    teammateSpot.visible = !state.driving && !!state.other && !state.other.swim && !state.sailing;
    if (teammateSpot.visible) shadow(teammateSpot, state.other);
    const { cloud, fog, rain } = weather;
    const overcast = Math.min(1, cloud * 0.86 + fog * 0.26);
    glow.value = night;
    hemi.color.set(0xfff8eb).lerp(tint.set(0xd1e4fa), overcast).lerp(tint.set(0x9caaff), night);
    hemi.groundColor.set(0xc4d4df).lerp(tint.set(0xa69cce), night);
    hemi.intensity = 1.39 + overcast * 0.93 - rain * 0.51 - night * (0.24 + overcast * 0.74);
    sun.color.set(0xffedc7).lerp(tint.set(0xe9f7ff), overcast).lerp(tint.set(0x91caff), night);
    sun.intensity = (2.62 - 1.57 * night) * (1 - overcast * 0.9);
    const cave = cavernDepth(x, z);
    hemi.color.lerp(tint.set(0xb1d5ff), cave);
    hemi.groundColor.lerp(tint.set(0x9f85ce), cave);
    hemi.intensity = hemi.intensity * (1 - cave) + 0.86 * cave;
    sun.color.lerp(tint.set(0x83e8ff), cave);
    sun.intensity = sun.intensity * (1 - cave) + 1.1 * cave;
    scene.fog.color
      .set(0xc5e2ed)
      .lerp(tint.set(0x90a7bb), rain)
      .lerp(tint.set(0xe6ebdf), fog * fog)
      .lerp(tint.set(0xe5effa), weather.snow * 0.85)
      .lerp(tint.set(0xe4ba82), weather.dust)
      .lerp(tint.set(0x475988), night)
      .lerp(tint.set(0x192540), cave);
    scene.fog.density = (state.quality ? 0.0096 : 0.0078) + cave * 0.004 + fog * 0.027 + 0.002 * rain;
    bugs(t, night, rain, x, z);
    sun.position.copy(bear.root.position).addScaledVector(atmosphere.uniforms.uSun.value, 62);
    sun.target.position.set(x, y, z);
    atmosphere.update(camera, t, weather);
    effects(state.quality);
    decorTick(t, weather, bear.root.position);
    mineTick(t, night, bear.root.position);
    island.update(t, weather, bear.root.position);
    plants.update(camera.position, t, weather, bear.root.position, state.quality);
    critters(t, bear.root.position, weather);
    sea(bear.root.position, state.quality);
    for (const jar of jars) if (jar.m.visible) jar.update(t, camera.position);
    renderer.render(scene, camera);
  }
  return {
    renderer,
    camera,
    scene,
    bear,
    blocks,
    render,
    resize,
    jars,
    advanceWeather,
    weather,
    prepareWorld,
    wilderness,
  };
}
function fireflies(scene) {
  const positions = new T.BufferAttribute(new Float32Array(330 * 3), 3),
    g = new T.BufferGeometry().setAttribute('position', positions);
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { t: { value: 0 }, activity: { value: 0 } },
    vertexShader: `varying float light;uniform float t,activity;
      void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
        light=activity*(.56+.44*sin(t*2.4+float(gl_VertexID)*.8))*smoothstep(1.,6.,-v.z)*(1.-smoothstep(17.,31.,-v.z));
        gl_PointSize=clamp(230./max(.15,-v.z),6.,48.);}
    `,
    fragmentShader: `varying float light;
      void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.91,.36,(.44*pow(max(0.,1.-r),3.)+.86*(1.-smoothstep(.09,.19,r)))*light);}
    `,
  });
  const dots = new T.Points(g, m);
  dots.name = '萤火虫';
  dots.frustumCulled = false;
  scene.add(dots);
  return (t, night, rain, x, z) => {
    m.uniforms.activity.value = night * (1 - rain);
    dots.visible = m.uniforms.activity.value > 0.01;
    if (!dots.visible) return;
    for (let i = 0; i < positions.count; i++) {
      const u = sin(1.35 + i * 383) * 973 + 1.4 * cos(t * 0.51 + i),
        v = cos(7 + i * 193) * 191 + 1.2 * sin(t * 0.61 + i * 2);
      const px = u + Math.round((x - u) / 56) * 56,
        pz = v + Math.round((z - v) / 56) * 56;
      positions.setXYZ(
        i,
        px,
        Math.max(isUnderground(px, pz) ? -Infinity : 0, ground(px, pz)) +
          0.59 +
          0.46 * sin(t * 1.43 + i) +
          (i % 7) * 0.35,
        pz,
      );
    }
    positions.needsUpdate = true;
    m.uniforms.t.value = t;
  };
}
