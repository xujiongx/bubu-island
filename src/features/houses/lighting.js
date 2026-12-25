import * as T from 'three';
import { smooth } from '../../shared/math.js';
import { drySurface } from '../../world/surfaces.js';

// Bake stationary contact shadows and the window projection into two channels
// once per visit. Coordinates use the same local frame as the room colliders.
const size = 256,
  span = 12;
function floorMap(blocks, walls, canvas, tower) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) data[i] = 255;
  for (const [x, z, r, , , , { hx, hz, yaw }] of blocks) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const lo = (v) => Math.max(0, Math.floor(size * (0.5 + (v - r - 0.7) / span)));
    const hi = (v) => Math.min(size, Math.ceil(size * (0.5 + (v + r + 0.7) / span)));
    for (let j = lo(z); j < hi(z); j++)
      for (let i = lo(x); i < hi(x); i++) {
        const dx = ((i + 0.5) / size - 0.5) * span - x,
          dz = ((j + 0.5) / size - 0.5) * span - z;
        const u = Math.max(0, Math.abs(dx * c - dz * s) - hx + 0.08);
        const v = Math.max(0, Math.abs(dx * s + dz * c) - hz + 0.08);
        const shade = 1 - 0.68 * Math.exp(-6 * (u * u + v * v));
        data[(i + j * size) * 4] *= shade;
      }
  }
  for (const { kind, dx, dz, radius, width } of walls) {
    // Trace the light backwards to the pane, including the muntins and rim.
    const slope = dx * 1.34 + dz * 0.54;
    if (kind !== 'window' || slope <= 0.05) continue;
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const x = ((i + 0.5) / size - 0.5) * span,
          z = ((j + 0.5) / size - 0.5) * span;
        const height = (dx * x + dz * z + radius) / slope;
        const across = Math.abs((x - 1.34 * height) * dz - (z - 0.54 * height) * dx);
        const u = Math.abs(across - (tower || canvas ? 0 : width * 0.25));
        const v = Math.abs(height - (canvas ? 1.8 : 2.46));
        const edge = tower ? 0.76 - Math.hypot(u, v) : Math.min(0.89 - u, 0.9 - v);
        const light = smooth(-0.1, 0.1, edge) * (0.15 + 0.85 * smooth(0, 0.1, Math.min(u, v)));
        const k = (i + j * size) * 4 + 1;
        data[k] = Math.max(data[k], light * 255);
      }
  }
  const texture = new T.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function lightFloor(boards, blocks, walls, id, night) {
  const texture = floorMap(blocks, walls, id === 'tent', id === 'mill' || id === 'light');
  const daylight = { value: night ? 0 : 1 };
  const mat = (boards.material = new T.MeshLambertMaterial({ vertexColors: true }));
  mat.onBeforeCompile = (shader) => {
    drySurface(shader);
    shader.uniforms.floorIllumination = { value: texture };
    shader.uniforms.daylight = daylight;
    shader.fragmentShader =
      'uniform sampler2D floorIllumination; uniform float daylight;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec2 illum=texture2D(floorIllumination,localPos.xz / ${span}.0 + .5).rg;
      vec3 light=mix(vec3(.09,.14,.28),vec3(.84,.71,.41),daylight);
      outgoingLight=(outgoingLight+diffuseColor.rgb*light*illum.g)*illum.r;
      #include <opaque_fragment>`,
      );
  };
  return {
    frame(night) {
      daylight.value = night ? 0 : 1;
    },
    dispose() {
      texture.dispose();
      mat.dispose();
    },
  };
}
