import * as T from 'three';
import { soil } from '../render/soil.js';
import { smooth } from '../shared/math.js';
import { sample, vertex } from './frontier.js';

export const span = 64;
// A coarse tile retains every two-metre vertex along all four sides. Stitch
// only the rim using triangle fans so changing detail never opens a crack.
function topology(step) {
  const points = [],
    indices = [],
    lookup = new Map();
  function id(x, z) {
    const key = x * 128 + z;
    if (!lookup.has(key)) {
      lookup.set(key, points.length);
      points.push([x, z]);
    }
    return lookup.get(key);
  }
  for (let z = 0; z < span; z += step)
    for (let x = 0; x < span; x += step) {
      const a = id(x, z),
        b = id(x + step, z),
        c = id(x, z + step),
        d = id(x + step, z + step);
      if (step === 2 || (x > 0 && z > 0 && x + step < span && z + step < span)) {
        indices.push(a, c, b, c, d, b);
        continue;
      }
      const center = id(x + step / 2, z + step / 2);
      const rim = [a];
      if (x === 0) for (let t = 2; t < step; t += 2) rim.push(id(x, z + t));
      rim.push(c);
      if (z + step === span) for (let t = 2; t < step; t += 2) rim.push(id(x + t, z + step));
      rim.push(d);
      if (x + step === span) for (let t = 2; t < step; t += 2) rim.push(id(x + step, z + step - t));
      rim.push(b);
      if (z === 0) for (let t = 2; t < step; t += 2) rim.push(id(x + step - t, z));
      for (let i = 0; i < rim.length; i++) indices.push(center, rim[i], rim[(i + 1) % rim.length]);
    }
  return { points, indices };
}
const fine = topology(2),
  horizon = topology(8);
const shades = [
  0x638139, 0xb3bc5b, 0x2d5737, 0x888947, 0xeba059, 0xfdd98b, 0xeee2b0, 0x92b2be, 0xe4eff2, 0x514858,
  0x537490, 0xb2b9a0, 0x779969, 0x626055, 0xc8a47b,
].map((v) => new T.Color(v));
const ink = new T.Color(),
  temp = new T.Color(),
  point = {},
  n = new T.Vector3();
function paint(s, x, z) {
  const p = s.shade,
    h = s.height;
  if (s.zone === 'cavern')
    return ink
      .copy(shades[9])
      .lerp(shades[10], p)
      .multiplyScalar(0.65 + p * 0.43);
  if (s.zone === 'sky') return ink.copy(shades[11]).lerp(shades[12], p);
  ink
    .copy(shades[0])
    .lerp(shades[1], p)
    .lerp(shades[2], s.forest * 0.68)
    .lerp(shades[3], s.marsh * 0.94);
  if (s.dry > 0) ink.lerp(temp.copy(shades[4]).lerp(shades[5], p), s.dry);
  if (s.ice > 0) ink.lerp(temp.copy(shades[7]).lerp(shades[8], p), s.ice);
  if (h < 5) ink.lerp(shades[6], smooth(5, 0.25, h) * (1 - 0.89 * s.marsh));
  if (s.biome === 'ocean') ink.lerp(shades[6], 0.86);
  // A pair of well-worn tracks continues from both bridges to the valley gates.
  if (Math.abs(x) < 4 && Math.abs(z) < 246) ink.lerp(shades[14], smooth(3, 1, Math.abs(x)) * 0.8);
  return ink.multiplyScalar(0.73 + 0.43 * p);
}
export function tileGeometry(i, j, high) {
  const { points, indices } = high ? fine : horizon;
  const pos = new T.BufferAttribute(new Float32Array(points.length * 3), 3);
  const rgb = new T.BufferAttribute(new Float32Array(points.length * 3), 3);
  let peak = -Infinity,
    valley = false;
  for (let k = 0; k < points.length; k++) {
    const [u, v] = points[k],
      x = i * span + u,
      z = j * span + v;
    const s = sample(x, z, point),
      c = paint(s, x, z);
    peak = Math.max(s.height, peak);
    if (s.zone === 'cavern') valley = true;
    pos.setXYZ(k, x, s.height, z);
    rgb.setXYZ(k, c.r, c.g, c.b);
  }
  if (peak < -0.8 && !valley) return null;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', pos).setAttribute('color', rgb).setIndex(indices);
  geo.computeVertexNormals();
  const normal = geo.attributes.normal;
  for (let k = 0; k < points.length; k++) {
    const [u, v] = points[k];
    if (u === 0 || u === span || v === 0 || v === span) {
      const x = i * span + u,
        z = j * span + v;
      n.set(vertex(x - 2, z) - vertex(x + 2, z), 4, vertex(x, z - 2) - vertex(x, z + 2)).normalize();
      normal.setXYZ(k, n.x, n.y, n.z);
    }
    if (normal.getY(k) < 0.87) {
      ink.fromBufferAttribute(rgb, k).lerp(shades[13], smooth(0.87, 0.46, normal.getY(k)) * 0.72);
      rgb.setXYZ(k, ink.r, ink.g, ink.b);
    }
  }
  return geo;
}

function strata(uniforms) {
  const material = soil(null, uniforms),
    base = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    base(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      // Eroded strata on steep faces, wind ripples on the lee side of dunes.
      float face=1.-smoothstep(.47,.82,soilUp);
      vec2 wall=vec2(p.x+p.y*.7,soilPos.y);
      float strata=texture2D(uNoise,wall*vec2(.013,.133)).r;
      float band=sin(soilPos.y*5.1+5.*strata+field.r*3.);
      diffuseColor.rgb*=1.+face*((strata-.5)*.65+.096*band);
      float sand=smoothstep(.055,.26,diffuseColor.r-diffuseColor.g);
      float waves=sin(22.*p.x+9.4*p.y+8.*grain.r+12.*field.r);
      float ripple=sand*(1.-smoothstep(.017,.15,fwidth(p.x)+fwidth(p.y)));
      diffuseColor.rgb*=1.+.089*ripple*waves;
      vec3 bump=vec3(grain.g-.5+waves*.11*ripple,0.,grain.b-.5);
      normal=normalize(normal+mat3(viewMatrix)*bump*.31);
      `,
    );
  };
  return material;
}

export function createTiles(scene, uniforms) {
  const active = new Map(),
    material = strata(uniforms);
  let lastI, lastJ, lastQuality;
  const root = new T.Group();
  root.name = '远野地形';
  scene.add(root);
  function update({ x, z }, low) {
    const a = Math.round(x / span),
      b = Math.round(z / span);
    if (a === lastI && b === lastJ && low === lastQuality) return;
    lastI = a;
    lastJ = b;
    lastQuality = low;
    const range = low ? 4 : 5;
    const wanted = new Set();
    for (let i = a - range; i < a + range; i++)
      for (let j = b - range; j < b + range; j++) {
        const r = (i + 0.5 - a) ** 2 + (j + 0.5 - b) ** 2;
        if (r > (range + 0.46) ** 2) continue;
        const high = r < (low ? 4 : 8);
        const key = (i * 256 + j) * 2 + Number(high);
        wanted.add(key);
        if (active.has(key)) continue;
        const geo = tileGeometry(i, j, high);
        const mesh = geo && new T.Mesh(geo, material);
        if (mesh) {
          mesh.receiveShadow = true;
          root.add(mesh);
        }
        active.set(key, mesh);
      }
    for (const [key, m] of active)
      if (!wanted.has(key)) {
        if (m) {
          root.remove(m);
          m.geometry.dispose();
        }
        active.delete(key);
      }
  }
  return update;
}
