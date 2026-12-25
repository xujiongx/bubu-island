import * as T from 'three';
import { Sculpture } from '../render/art.js';
import { finish, drySurface } from './surfaces.js';
import { floor } from './land.js';
import { honeySpots } from './locations.js';
import { sin } from '../shared/math.js';

export function honey(scene, shade) {
  const jar = new Sculpture();
  jar.finish = finish.tile;
  jar.part('orb', 0xffaa12, 0, -0.03, 0, 0.339, 0.327, 0.339);
  jar.part('disc', 0xd97a11, 0, -0.283, 0, 0.224, 0.065, 0.224);
  jar.part('disc', 0xffdf79, 0, 0.19, 0, 0.291, 0.083, 0.291);
  jar.finish = finish.fabric;
  jar.part('disc', 0xec5032, 0, 0.252, 0, 0.303, 0.066, 0.303);
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7;
    jar.part(
      'peb',
      i % 2 ? 0xec5032 : 0xffebc1,
      0.288 * sin(a),
      0.222,
      0.288 * Math.cos(a),
      0.081,
      0.055,
      0.034,
      0,
      a,
    );
  }
  jar.finish = finish.metal;
  jar.part('disc', 0xb76126, 0, 0.334, 0, 0.21, 0.104, 0.21);
  jar.part('disc', 0xffd986, 0, 0.372, 0, 0.216, 0.039, 0.216);
  jar.part('hoop', 0xeea936, 0, 0.33, 0, 0.209, 0.089, 0.209);
  jar.part('orb', 0xffce5e, 0, -0.032, 0.302, 0.218, 0.181, 0.042);
  jar.finish = finish.plain;
  jar.part('orb', 0xfff7cd, 0, -0.032, 0.308, 0.192, 0.163, 0.041);
  jar.part('orb', 0xfa8915, 0, -0.04, 0.349, 0.072, 0.074, 0.016);
  jar.part('cap', 0xfa8915, 0, 0.019, 0.347, 0.064, 0.105, 0.016);
  jar.part('peb', 0xfffce2, -0.023, -0.013, 0.365, 0.018, 0.025, 0.009);
  jar.part('fruit', 0xffeab1, -0.212, 0.096, 0.222, 0.032, 0.062, 0.021, -0.23, -0.6, -0.43);
  jar.part('fruit', 0xffeab1, -0.244, 0.021, 0.221, 0.02, 0.019, 0.014, 0, -0.6);
  const geo = jar.geo(),
    mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x421701 });
  mat.onBeforeCompile = drySurface;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fffad7');
  glow.addColorStop(0.3, '#ffde47ae');
  glow.addColorStop(1, '#ffcb2700');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const aura = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const stars = new Sculpture();
  for (const [x, y] of [
    [0.43, 0.31],
    [-0.45, -0.08],
    [-0.27, 0.5],
  ]) {
    stars.part('peb', 0xffffff, x, y, 0, 0.048, 0.137, 0.045);
    stars.part('peb', 0xffffff, x, y, 0, 0.114, 0.047, 0.045);
  }
  const shine = stars.mesh(false, new T.MeshBasicMaterial({ color: 0xfff899 }));
  return honeySpots.map(([x, z], i) => {
    const m = new T.Mesh(geo, mat),
      sprite = new T.Sprite(aura.clone()),
      star = shine.clone();
    sprite.scale.setScalar(1.56);
    m.add(sprite, star);
    const y = Math.max(0, floor(x, z));
    m.position.set(x, y + 0.9, z);
    scene.add(m);
    if (y > 0) shade.push([x, z, 0.55, 0.26]);
    return {
      m,
      x,
      z,
      update(t, camera) {
        // Fog should dim the additive glow along with the jar itself.
        sprite.material.opacity =
          0.71 * Math.exp(-camera.distanceToSquared(m.position) * scene.fog.density ** 2);
        m.position.y = y + 0.93 + 0.12 * sin(t * 2.6 + i);
        m.rotation.y = Math.atan2(camera.x - x, camera.z - z) + 0.31 * sin(t * 1.84 + i);
        star.scale.setScalar(0.86 + 0.19 * sin(t * 5 + i));
      },
    };
  });
}
