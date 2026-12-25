import * as T from 'three';
import { Sculpture, batches } from '../../../render/art.js';
import { sky } from '../../../render/sky.js';
import { seed, cos, PI, TAU } from '../../../shared/math.js';
import { finish, drySurface } from '../../../world/surfaces.js';
import { tree, shrub } from '../../../world/canopy.js';
import { plantWind } from '../../../world/wind.js';

export const sides = [-1, 1],
  oak = 0x985337,
  dark = 0x51322b,
  brass = 0xe6a348,
  cream = 0xffebb8;

export class Model extends Sculpture {
  finish = finish.auto;
  box(c, x, y, z, w, h, d, roll = 0) {
    this.part('box', c, x, y, z, w, h, d, 0, 0, roll);
  }
  orb(c, x, y, z, r, h = r, d = r) {
    this.part('orb', c, x, y, z, r, h, d);
  }
  cyl(c, x, y, z, r, h) {
    this.part('disc', c, x, y, z, r, h, r);
  }
  disc(c, x, y, z, r, h) {
    this.part('disc', c, x, y, z, r, h, r, PI / 2);
  }
}
// All realm-owned geometry is under one group. The portal, NPCs and travellers
// are added by the controller and retain their own resource lifetime.
export function landscape(ground, snow = false) {
  const scene = new T.Scene(),
    art = new T.Group(),
    blocks = [],
    ticks = [];
  // The island wildlife library caches its meshes across all maps. Keep
  // these actors outside the local disposal traversal.
  const animals = new T.Group();
  scene.add(art, animals);
  scene.name = snow ? '白松雪山' : '风铃镇';
  scene.fog = art.fog = new T.FogExp2(0xc6e6f5, snow ? 0.014 : 0.018);
  const hemi = new T.HemisphereLight(),
    sun = new T.DirectionalLight();
  art.add(hemi, sun, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 115 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00025;
  const skybox = new T.Group();
  skybox.fog = scene.fog;
  const air = sky(skybox);
  // The original sky spans both islands. Reduce its radius for the nearer far plane.
  for (const obj of skybox.children) obj.scale.setScalar(0.34);
  art.add(skybox);
  const towards = air.uniforms.uSun.value.set(-37, 49, 26).normalize();
  const surface = new T.MeshLambertMaterial({ vertexColors: true });
  surface.onBeforeCompile = drySurface;
  const glass = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xffac42 });
  const wind = plantWind(),
    forest = batches(art),
    species = new Map(),
    random = seed(3462);
  const weather = { rain: 0, wet: 0, fog: 0.02, cloud: snow ? 0.25 : 0.14, wind: snow ? 0.65 : 0.46 };
  function plant(kind, x, z, size, collide = true) {
    if (!species.has(kind)) {
      const g = kind === 'shrub' ? shrub() : tree(kind);
      // Frost collects on upper pine sprays. Keep woody UVs and the lower
      // needles dark, with dappled blue shade under the tips of each bough.
      if (snow) {
        const { position, uv, color } = g.attributes;
        for (let i = 0; i < uv.count; i++)
          if (uv.getY(i) > 0.05) {
            const t = uv.getY(i),
              h = position.getY(i);
            const k = 0.2 + 0.68 * t + 0.13 * cos(h * 9);
            color.setXYZ(i, 0.75 * k, 0.91 * k, k);
          }
      }
      species.set(kind, g);
    }
    forest.put(
      species.get(kind),
      x,
      ground(x, z),
      z,
      size,
      random() * TAU,
      75,
      collide,
      random() > 0.5 ? 0xffffff : 0xe1f4ed,
    );
    if (collide)
      blocks.push({
        x,
        z,
        r: (kind === 'pine' ? 0.94 : 0.41) * size,
        h: (kind === 'pine' ? 6.8 : 5.7) * size,
      });
  }
  function model(name, x, y, z, build, yaw = 0, material = surface) {
    const g = new Model();
    build(g);
    const mesh = g.mesh(material !== glass, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    art.add(mesh);
    return mesh;
  }
  function sign(text, x, y, z, w, h, bg, fg = '#fff4cb') {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.round((canvas.width * h) / w);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 3;
    ctx.strokeStyle = fg;
    ctx.strokeRect(8, 8, 496, canvas.height - 16);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      'bold ' + Math.round(Math.min(396 / text.length, canvas.height * 0.66)) + 'px system-ui,sans-serif';
    ctx.fillText(text, 256, canvas.height * 0.51);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const label = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x87765a }),
    );
    label.name = text;
    label.position.set(x, y, z);
    art.add(label);
  }
  function done() {
    const cull = forest.finish((m, g) => (g === species.get('pine') ? wind.conifer : wind.broadleaf)(m));
    const anchor = new T.Vector3();
    return {
      scene,
      blocks,
      frame(t, night, player, lowPower) {
        const { x, z } = player;
        anchor.set(x, ground(x, z), z);
        sun.position.copy(anchor).addScaledVector(towards, 58);
        sun.target.position.copy(anchor);
        sun.color.set(night ? 0x9bc8ff : 0xffedce);
        sun.intensity = night ? 0.93 : snow ? 2.02 : 2.42;
        hemi.color.set(night ? 0xadc2ff : 0xfffbec);
        hemi.groundColor.set(night ? 0x918eb4 : snow ? 0xb2ceff : 0xf2d5b9);
        hemi.intensity = night ? 1.13 : 1.44;
        scene.fog.color.set(night ? 0x394773 : snow ? 0xc6e6f5 : 0xffeed5);
        glass.emissiveIntensity = night ? 1.4 : 0.08;
        weather.breeze = t * 0.54;
        weather.night = Number(night);
        air.update({ position: anchor }, t, weather);
        wind.update(t, weather, anchor);
        cull(anchor, lowPower);
        for (const update of ticks) update(t, night, player, lowPower);
      },
      dispose() {
        const resources = new Set([air.uniforms.uNoise.value, surface, glass, sun.shadow]);
        art.traverse((o) => {
          if (o.isInstancedMesh) resources.add(o);
          if (o.geometry) resources.add(o.geometry);
          if (o.material) resources.add(o.material);
          if (o.material?.map) resources.add(o.material.map);
          if (o.customDepthMaterial) resources.add(o.customDepthMaterial);
        });
        for (const item of resources) item.dispose();
        scene.remove(art, animals);
      },
    };
  }
  return { art, animals, blocks, ticks, plant, model, sign, glass, done };
}
