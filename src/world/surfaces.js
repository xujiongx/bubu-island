import * as T from 'three';
import { seed, sin, cos, TAU } from '../shared/math.js';
import { keepInView } from '../render/sight.js';

// Red stores timber grain, green stores the irregular finish of plaster, sand and canvas.
// Repeat all wave components at the tile edges. Mipmaps keep fine grain quiet at a distance.
function grainTile() {
  const n = 256,
    pixels = new Uint8ClampedArray(n * n * 2),
    rand = seed(48297);
  for (let j = 0; j < n; j++) {
    const y = (TAU * j) / n;
    for (let i = 0; i < n; i++) {
      const x = (TAU * i) / n,
        k = 2 * (i + j * n);
      const dust = rand() - 0.5;
      const knot = Math.exp(-6 * (2 - cos(x) - cos(y) + 0.7 * (1 - cos(y))));
      const grain = 21 * y + 1.8 * sin(x + 4 * y) + 0.6 * sin(3 * x - 7 * y) + 13 * knot;
      pixels[k] = 140 + 16 * sin(grain) + 9 * sin(grain * 3 + x) + 12 * sin(y * 5) + 33 * dust - 62 * knot;
      pixels[k + 1] =
        128 +
        75 * dust +
        11 * sin(x * 5 + y * 7) * sin(y * 9 - 6 * x) +
        17 * sin(x * 2 + sin(y * 3)) * cos(y * 2 + x) -
        (rand() < 0.025 ? 70 : 0);
    }
  }
  const tile = new T.DataTexture(new Uint8Array(pixels.buffer), n, n, T.RGFormat);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.needsUpdate = true;
  return tile;
}

const grain = { value: grainTile() };
export const dampness = { value: 0 };
export function weatheredSurface(shader) {
  keepInView(shader);
  shader.uniforms.grainTile = grain;
  shader.uniforms.dampness = dampness;
  shader.vertexShader =
    'varying vec3 localPos;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n localPos=position;');
  shader.fragmentShader =
    'varying vec3 localPos; uniform sampler2D grainTile; uniform float dampness;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      // Use the geometric face normal so broad faces retain continuous grain across triangles.
      vec3 face=abs(cross(dFdx(localPos),dFdy(localPos)));
      vec2 panel=face.y>max(face.x,face.z)?localPos.xz:
        (face.x>face.z?localPos.zy:localPos.xy);
      vec2 detail=texture2D(grainTile,panel*vec2(.49,.79)).rg;
      float wood=smoothstep(.08,.24,diffuseColor.r-diffuseColor.g)*(1.-smoothstep(.42,.7,diffuseColor.g));
      float grain=mix(detail.g,detail.r,wood);
      diffuseColor.rgb*=1.+(grain-.5)*.94;
      diffuseColor.rgb*=1.-dampness*(.13+.19*wood);`,
    );
}

export const timber = new T.MeshLambertMaterial({ vertexColors: true });
timber.onBeforeCompile = weatheredSurface;
