// Parametric meshes shared by the characters, clothes and miniature set.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PI, TAU, sat as clamp } from '../shared/math.js';

const v = (...a) => new T.Vector3(...a);
const spow = (x, n) => Math.sign(x) * Math.pow(Math.abs(x), n);
export function group(parent, x = 0, y = 0, z = 0, name = '') {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.name = name;
  parent?.add(g);
  return g;
}
const cache = new Map();
export function matte(color, roughness = 0.75, metalness = 0) {
  if (color?.isMaterial) return color;
  const key = [color, roughness, metalness].join('-');
  if (!cache.has(key)) cache.set(key, new T.MeshStandardMaterial({ color, roughness, metalness }));
  return cache.get(key);
}
// The flat underside of the head meets the chest behind the front of a collar.
// Give the chin and its ink the same rounded depth boundary along each view ray.
// Keep the ink just behind the skin and leave nearer paws/props in front.
const jawProjection = `
  vec3 center = modelViewMatrix[3].xyz;
  // Compare the front and back in rig units, in the island camera or the orthographic mirror.
  float onPlane = isOrthographic ? mvPosition.x : mvPosition.x * center.z / mvPosition.z;
  float across = abs(onPlane - center.x) / rigScale;
  float nearJaw = center.z + rigScale * (chinDepth - 0.28 * across * across);
  // Fade the expanded back faces first, before the cheeks curve away.
  #ifdef FLIP_SIDED
    float weight = 1.0 - smoothstep(0.062, 0.126, position.y);
    // Keep the far half of the shell behind the face in a top-down view.
    float elevation = dot(normalize(modelViewMatrix[1].xyz), isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-center));
    float front = (mvPosition.z - center.z) / rigScale - 1.8 * elevation;
    weight *= 1.0 - smoothstep(0.09, 0.17, elevation) * (1.0 - smoothstep(-0.46, -0.16, front));
  #else
    float weight = 1.0 - smoothstep(0.123, 0.17, position.y);
  #endif
  weight *= 1.0 - smoothstep(0.76, 0.94, across);
  float zJaw = mix(mvPosition.z, max(mvPosition.z, nearJaw), weight);
  gl_Position = projectionMatrix * vec4(isOrthographic ? mvPosition.xy : mvPosition.xy * (zJaw / mvPosition.z), zJaw, 1.0);`;
export function chinLayer(base, depth, unit) {
  const key = 'chin/' + base.id + '/' + depth + '/' + unit;
  if (cache.has(key)) return cache.get(key);
  const layer = base.clone();
  layer.customProgramCacheKey = () => 'chin/' + base.customProgramCacheKey();
  layer.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    shader.uniforms.chinDepth = { value: depth };
    shader.uniforms.rigScale = { value: unit };
    const anchor = '#include <logdepthbuf_vertex>';
    shader.vertexShader =
      'uniform float chinDepth, rigScale;\n' + shader.vertexShader.replace(anchor, jawProjection + '\n' + anchor);
  };
  cache.set(key, layer);
  return layer;
}
// A fine grain, with a soft grazing highlight like brushed cotton.
export function felt(color, knit = false, softness = 0.13) {
  const key = (knit ? 'cloth' : 'velour') + color + '/' + softness;
  if (cache.has(key)) return cache.get(key);
  const m = new T.MeshStandardMaterial({ color, roughness: 0.93 });
  m.onBeforeCompile = (s) => {
    s.uniforms.softness = { value: softness };
    s.fragmentShader =
      'uniform float softness;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float grain=fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))-.5;
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight=mix(outgoingLight, diffuseColor.rgb, softness);
      outgoingLight=outgoingLight*(1.+grain*.048)+(.046+.085*diffuseColor.rgb)*rim*(1.13-softness);
      #include <opaque_fragment>`,
      );
  };
  cache.set(key, m);
  return m;
}
export function mesh(p, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const obj = new T.Mesh(geometry, matte(material));
  p.add(obj);
  obj.position.set(x, y, z);
  obj.castShadow = shadow;
  obj.receiveShadow = true;
  return obj;
}
// Extrude back faces in view space. Nonuniform scales on the paws and ears
// therefore don't change the line width. No extra geometry or shadow pass.
const outlines = new Map();
export function outlineMaterial(width, sideBias, unit) {
  const key = [width, sideBias, unit].join('/');
  if (!outlines.has(key)) {
    const m = new T.MeshBasicMaterial({ color: '#5b3027', side: T.BackSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.lineWidth = { value: width * unit };
      shader.uniforms.baseBias = { value: 0.032 * unit };
      shader.uniforms.sideBias = { value: sideBias * unit };
      shader.vertexShader =
        'uniform float lineWidth, sideBias, baseBias;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        vec3 n = normalMatrix * normal;
        mvPosition.xyz += n * (lineWidth / max(length(n), 0.00001));
        // Keep the belly contour in front of a relaxed paw.
        float waist = smoothstep(0.38, 0.53, position.y) * (1.0 - smoothstep(0.81, 0.98, position.y));
        float bias = baseBias + sideBias * waist;
        if (isOrthographic) mvPosition.z += bias;
        else mvPosition.xyz *= 1.0 - bias / max(-mvPosition.z, 0.1);
        gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    outlines.set(key, m);
  }
  return outlines.get(key);
}
export function contour(obj, width = 0.017) {
  // Limb stretches leave outline thickness unchanged. The two islands' actors
  // and full-size dressing room previews use different root scales.
  let rig = obj;
  while (rig.parent && rig.userData.actor === undefined) rig = rig.parent;
  const edge = new T.Mesh(obj.geometry, outlineMaterial(width, 0, rig.scale.x));
  edge.name = '轮廓';
  edge.raycast = () => {};
  obj.add(edge);
  return obj;
}
const geos = new Map();
export function ball(p, m, x, y, z, a, b = a, c = a, segments = 28) {
  const size = Math.max(a, b, c);
  if (size < 0.21) segments = Math.min(segments, size < 0.09 ? 12 : 20);
  if (!geos.has(segments)) {
    const g = new T.SphereGeometry(1, segments, Math.max(7, (segments * 0.64) | 0));
    g.userData.shared = true;
    geos.set(segments, g);
  }
  const o = mesh(p, geos.get(segments), m, x, y, z);
  o.scale.set(a, b, c);
  return o;
}
export function box(p, m, x, y, z, w, h, d, r = 0.05) {
  return mesh(p, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
}
export function tube(p, m, points, r = 0.015, closed = false, steps = 24, sides = 8) {
  const path = new T.CatmullRomCurve3(
    points.map((a) => v(...a)),
    closed,
    'catmullrom',
    0.5,
  );
  return mesh(p, new T.TubeGeometry(path, steps, r, sides, closed), m);
}
export function ring(p, m, y, rx, rz, r, x = 0, z = 0) {
  return tube(
    p,
    m,
    Array.from({ length: 24 }, (_, i) => [
      x + rx * Math.sin((i * TAU) / 24),
      y,
      z + rz * Math.cos((i * TAU) / 24),
    ]),
    r,
    true,
    52,
  );
}
// Continuous cubic interpolation of a cross section. Each row is height, width radius, depth radius, z offset.
function sample(rows, t) {
  t = clamp(t) * (rows.length - 1);
  const i = Math.min(rows.length - 2, Math.floor(t)),
    u = t - i;
  const a = rows[Math.max(0, i - 1)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(rows.length - 1, i + 2)];
  return b.map(
    (y, j) =>
      y +
      0.5 *
        u *
        (c[j] -
          a[j] +
          u * (2 * a[j] - 5 * y + 4 * c[j] - d[j] + u * (3 * y - a[j] - 3 * c[j] + d[j]))),
  );
}
export function surface(p, m, N, M, point, wrap = false) {
  const vertices = [],
    indices = [],
    uv = [];
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      vertices.push(...point(i / N, j / M));
      uv.push(i / N, j / M);
      if (j > 0 && i > 0) {
        const k = j * (N + 1) + i;
        indices.push(k - N - 2, k - N - 1, k, k - N - 2, k, k - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  if (wrap) {
    const norm = g.attributes.normal;
    for (let j = 0; j <= M; j++) {
      let a = j * (N + 1),
        b = a + N;
      const n = v().fromBufferAttribute(norm, a).add(v().fromBufferAttribute(norm, b)).normalize();
      for (let q of [a, b]) norm.setXYZ(q, n.x, n.y, n.z);
    }
  }
  return mesh(p, g, m);
}
export function loft(p, m, rows, n = 2, N = 48, M = 32, warp = null) {
  const profile = Array.from({ length: M + 1 }, (_, j) => sample(rows, j / M));
  return surface(
    p,
    m,
    N,
    M,
    (u, t) => {
      const a = (u - 0.5) * TAU,
        [y, w, d, z = 0] = profile[Math.round(t * M)];
      const pt = [
        spow(Math.sin(a), 2 / n) * Math.max(0.0001, w),
        y,
        z + spow(Math.cos(a), 2 / n) * Math.max(0.0001, d),
      ];
      return warp ? warp(pt, a, t) : pt;
    },
    true,
  );
}
export function forward(rows, n = 2) {
  return (x, y) => {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 13; i++) {
      const mid = (lo + hi) / 2;
      if (sample(rows, mid)[0] > y) hi = mid;
      else lo = mid;
    }
    const [, w, d, z = 0] = sample(rows, (lo + hi) / 2);
    return z + d * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / Math.max(0.0001, w), n)), 1 / n);
  };
}
export function star(p, m, x, y, z, r, inner = 0.56) {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = PI / 2 + (i * PI) / 5,
      k = (i % 2 ? inner : 1) * r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k);
  }
  s.closePath();
  return mesh(
    p,
    new T.ExtrudeGeometry(s, {
      depth: r * 0.14,
      bevelSize: r * 0.095,
      bevelThickness: r * 0.095,
      bevelSegments: 3,
    }),
    m,
    x,
    y,
    z,
  );
}
export function heart(p, m, x, y, z, r) {
  const s = new T.Shape();
  s.moveTo(0, -0.85);
  s.bezierCurveTo(-0.36, -0.54, -1.12, 0.05, -0.88, 0.55);
  s.bezierCurveTo(-0.71, 0.94, -0.24, 0.92, 0, 0.54);
  s.bezierCurveTo(0.27, 0.94, 0.72, 0.92, 0.88, 0.55);
  s.bezierCurveTo(1.12, 0.05, 0.36, -0.54, 0, -0.85);
  const o = mesh(
    p,
    new T.ExtrudeGeometry(s, {
      depth: 0.2,
      bevelSize: 0.09,
      bevelThickness: 0.09,
      bevelSegments: 3,
      curveSegments: 9,
    }),
    m,
    x,
    y,
    z,
  );
  o.scale.setScalar(r);
  return o;
}
export function flower(p, x, y, z, size, color = '#fffbeb', center = '#ffbd36', petals = 6) {
  const g = group(p, x, y, z);
  g.scale.setScalar(size);
  for (let i = 0; i < petals; i++) {
    let a = (i * TAU) / petals;
    ball(g, color, 0.56 * Math.sin(a), 0.56 * Math.cos(a), 0, 0.302, 0.46, 0.17, 16).rotation.z =
      -a;
  }
  ball(g, center, 0, 0, 0.125, 0.389, 0.389, 0.22, 20);
  return g;
}
// A single skirt has 45 petals and 9 flower centres. Batch repeated details
// in garment space, leaving sleeves, legs and other joints free to move.
export function batchDetails(parent) {
  const sets = new Map();
  parent.updateWorldMatrix(true, true);
  const local = parent.matrixWorld.clone().invert();
  parent.traverse((obj) => {
    if (!obj.geometry?.userData.shared || obj.children.length) return;
    const key = obj.geometry.id + '/' + obj.material.id;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(obj);
  });
  const matrix = new T.Matrix4();
  for (const objects of sets.values()) {
    if (objects.length < 3) continue;
    const first = objects[0];
    const batch = new T.InstancedMesh(first.geometry, first.material, objects.length);
    batch.castShadow = batch.receiveShadow = true;
    objects.forEach((obj, i) => {
      batch.setMatrixAt(i, matrix.multiplyMatrices(local, obj.matrixWorld));
      obj.removeFromParent();
    });
    parent.add(batch);
  }
}
export function clear(g) {
  g.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.shared && o.geometry !== o.parent?.geometry) o.geometry.dispose();
  });
  g.clear();
}
