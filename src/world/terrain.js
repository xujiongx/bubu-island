import * as T from 'three';
import { water } from './water.js';
import { soil } from '../render/soil.js';
import { half, N, step, ground, road } from './land.js';
import { seed, lerp, sat, smooth, sin, cos, TAU } from '../shared/math.js';

// Paint the landscape once in world coordinates. All the shading below is procedural.
export function terrain(scene, ambientShadows, atmosphere) {
  const size = 2048,
    canvas = document.createElement('canvas'),
    scale = size / (2 * half);
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'),
    img = ctx.createImageData(size, size),
    data = img.data;
  const rand = seed(986);
  for (let i = 0, v = 0; v < size; v++) {
    const z = v / scale - half;
    for (let u = 0; u < size; u++, i += 4) {
      const x = u / scale - half,
        h = ground(x, z);
      const noise = rand() - 0.5,
        rough =
          sin(0.84 * x + z * 0.94) * cos(1.33 * z - 0.61 * x) * 0.14 +
          sin(3.9 * x + 2 * z) * cos(3.1 * z - x) * 0.09;
      const p = sat(
        0.47 +
          0.22 * sin(0.23 * x + 0.16 * z) +
          0.23 * cos(0.32 * x - 0.53 * z) +
          rough +
          0.14 * cos(x * 1.43 + z * 0.5) +
          0.2 * noise,
      );
      const hill = smooth(3, 9, h),
        gold = smooth(39, 60, z) * smooth(1, 20, x) * smooth(50, 32, x);
      let r = lerp(88, 162, p) - hill * 25 + gold * 36,
        g = lerp(140, 190, p) - hill * 19,
        b = lerp(55, 89, p) + hill * 9;
      const beach = smooth(
        0.77,
        0.19,
        h + rough * 0.78 + noise * 0.075 - 0.86 * smooth(60, 82, x) - 0.53 * smooth(64, 85, z),
      );
      const path = smooth(0.32, -0.38, road(x, z) + rough * 0.52 + noise * 0.19) * smooth(0.2, 0.85, h);
      const d = Math.max(path, beach),
        grit = noise * 22 + rough * 32 + 4 * cos(x * 0.85 + z * 1.2);
      r = lerp(r, 206 + grit + beach * 30, d);
      g = lerp(g, 162 + grit + beach * 49, d);
      b = lerp(b, 109 + grit + beach * 56, d);
      const wet = smooth(0.12, -0.16, h);
      data[i] = lerp(r, 93, wet);
      data[i + 1] = lerp(g, 188, wet);
      data[i + 2] = lerp(b, 177, wet);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.scale(scale, scale);
  ctx.translate(half, half);
  const flecks = ['#fff4c4a1', '#bf81405e', '#ffecbca6', '#ce924d47'];
  for (let i = 0; i < 90000; i++) {
    let x = rand() * 188 - 94,
      z = rand() * 188 - 94;
    if (ground(x, z) < 0.1) continue;
    const path = road(x, z) < 0.04;
    ctx.fillStyle = path ? flecks[i % 4] : i % 2 ? '#537b231c' : '#ffff991e';
    ctx.beginPath();
    ctx.ellipse(x, z, 0.028 + rand() * 0.092, 0.018 + rand() * 0.047, rand() * 1.5 - 0.7, 0, TAU);
    ctx.fill();
  }
  for (const [x, z, r, k = 0.44, rz = r] of ambientShadows) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(r, rz);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, 'rgba(49,64,36,' + k + ')');
    grad.addColorStop(0.55, 'rgba(65,80,48,' + k * 0.54 + ')');
    grad.addColorStop(1, 'rgba(42,74,50,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  const mat = soil(tex, atmosphere);
  const surface = new T.PlaneGeometry(half * 2, half * 2, N, N).rotateX(-Math.PI / 2);
  const { position, uv } = surface.attributes;
  const depths = new Uint8Array((N + 1) ** 2);
  for (let i = 0; i < position.count; i++) {
    const y = ground(position.getX(i), position.getZ(i));
    position.setY(i, y);
    uv.setY(i, 1 - uv.getY(i));
    depths[i] = sat((y + 3) / 4) * 255;
  }
  surface.computeVertexNormals();
  for (let v = 0; v < N; v += 53)
    for (let u = 0; u < N; u += 53) {
      const geo = new T.BufferGeometry(),
        idx = [];
      for (let i = v; i < v + 53; i++)
        for (let j = u; j < u + 53; j++) {
          const a = i * (N + 1) + j,
            b = a + N + 1;
          if (depths[a] + depths[b] + depths[a + 1] + depths[b + 1] < 570) continue;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      if (!idx.length) continue;
      geo.setIndex(idx);
      for (const [key, value] of Object.entries(surface.attributes)) geo.setAttribute(key, value);
      geo.boundingSphere = new T.Sphere(
        new T.Vector3((u + 26.5) * step - half, 3, (v + 26.5) * step - half),
        21,
      );
      const patch = new T.Mesh(geo, mat);
      patch.receiveShadow = true;
      scene.add(patch);
    }
  // Extend the depth field eastwards for the shallows and foam around Star Shell Island.
  const width = N + 1 + 88;
  const ocean = new Uint8Array(width * (N + 1));
  for (let v = 0; v <= N; v++) {
    ocean.set(depths.subarray(v * (N + 1), (v + 1) * (N + 1)), v * width);
    for (let u = N + 1; u < width; u++)
      ocean[v * width + u] = sat((ground(u * step - half, v * step - half) + 3) / 4) * 255;
  }
  const map = new T.DataTexture(ocean, width, N + 1, T.RedFormat);
  map.needsUpdate = true;
  map.minFilter = map.magFilter = T.LinearFilter;
  return water(scene, map, atmosphere);
}
