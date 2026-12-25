import * as T from 'three';
import { sin, cos, smooth } from '../shared/math.js';
import { ground } from './land.js';
import { sprigTexture } from './canopy.js';

// Use identical displacement for the colour pass and the moving shadows. Weather
// travels across world space, while each stem bends around its own local base.
export function plantWind() {
  const air = { value: new T.Vector4() },
    feet = { value: new T.Vector3() },
    materials = [];
  function sway(shader) {
    shader.uniforms.air = air;
    shader.uniforms.feet = feet;
    shader.vertexShader =
      'uniform vec4 air; uniform vec3 feet;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec3 p = (instanceMatrix * vec4(position,1.)).xyz;
      float clock = air.x + air.y * 1.48;
      float gust = sin(clock*1.5 - dot(p.xz,vec2(.68,.24)));
      float rustle = sin(clock*3.6 + p.x*2.7 + p.z + p.y*2.);
      float h = max(0., position.y);
      #ifdef CANOPY
        // The woody base is also a handhold. Only bend the upper trunk and leaves.
        float flutter = uv.y < .04 ? 0. : uv.y;
        float flex = smoothstep(2.45,5.,h) + .25 * flutter;
      #else
        float flex = h*.91;
        float flutter = h;
        vec3 delta = p - feet;
        float bend = 1.-smoothstep(.12,.94,dot(delta.xz,delta.xz)+delta.y*delta.y*.51);
        p.xz += delta.xz * bend * h * .91;
        p.y -= h * bend * .39;
      #endif
      float sway = flex * (.18+.16*gust) + .042*flutter*rustle;
      p.xz += vec2(1.,.35)*air.z*sway;
      p.y += flutter*(.031*air.z*rustle - .084*air.w);
      // Inverse rotation and scale of the orthogonal instance axes.
      mat3 m = mat3(instanceMatrix);
      transformed = (p - instanceMatrix[3].xyz) * m / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));`,
      );
  }
  function plant(map = null) {
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map,
      alphaTest: map ? 0.32 : 0,
    });
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    if (map) mat.defines = depth.defines = { CANOPY: 1 };
    depth.onBeforeCompile = sway;
    mat.onBeforeCompile = (shader) => {
      sway(shader);
      if (map) {
        // Thin twigs can cover just one MSAA sample. Clamp extrapolated colour
        // at the pixel centre before gamma conversion and fog blending.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          '#include <alphatest_fragment>\n diffuseColor.rgb = max(vec3(0.), diffuseColor.rgb) / max(.001, diffuseColor.a);',
        );
      }
      // The normals follow the enclosing crown, on both sides of a sprig.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal *= faceDirection;',
      );
    };
    materials.push(mat);
    return (m) => {
      m.material = mat;
      m.customDepthMaterial = depth;
    };
  }
  return {
    broadleaf: plant(sprigTexture(false)),
    conifer: plant(sprigTexture(true)),
    herb: plant(),
    update(t, weather, player) {
      air.value.set(t, weather.breeze, weather.wind, weather.rain);
      feet.value.copy(player);
      for (const mat of materials) mat.color.setScalar(1 - 0.16 * weather.wet);
    },
  };
}

// Petals fall from the actual cherry crowns, then lie on the sloping terrain
// briefly before the next bloom. One draw call covers the entire hillside.
export function petalDrift(scene, trees) {
  const mesh = new T.InstancedMesh(
    new T.CircleGeometry(0.063, 6).scale(0.61, 1, 1),
    new T.MeshLambertMaterial({ color: 0xffd9db, side: T.DoubleSide }),
    trees.length * 11,
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const pose = new T.Object3D();
  return (camera, time, weather) => {
    mesh.visible = (camera.x - 39) ** 2 + (camera.z + 46) ** 2 < 48 ** 2;
    if (!mesh.visible) return;
    const clock = time + 0.58 * weather.breeze;
    for (let i = 0; i < mesh.count; i++) {
      const [x, y, z, s] = trees[i % trees.length],
        a = i * 2.399,
        t = (clock * (0.076 + 0.018 * cos(a)) + i * 0.618) % 1,
        drop = Math.min(1, t * 1.48),
        flutter = 1 - smooth(0.8, 1, drop),
        u = x + 2.15 * s * sin(a) + 3.72 * drop + 0.67 * sin(14 * drop + i),
        v = z + 2.15 * s * cos(a) + drop + 0.74 * cos(10 * drop + a),
        floor = ground(u, v) + 0.026;
      pose.position.set(u, floor + (y + 4.1 * s - floor) * (1 - drop), v);
      pose.rotation.set(-Math.PI / 2 + flutter * sin(21 * drop + a), flutter * cos(16 * drop), a);
      pose.scale.setScalar(smooth(0, 0.08, t) * (1 - smooth(0.86, 1, t)));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}
