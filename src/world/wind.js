import * as T from 'three';
import { sin, cos, smooth } from '../shared/math.js';
import { ground } from './land.js';
import { sprigTexture } from './canopy.js';
import { grain } from './surfaces.js';

// Only the woody surfaces sample bark. Two projections avoid a visible seam
// around the climbable trunk and keep the existing cutout UVs for shadows.
function treeBark(shader) {
  shader.uniforms.grainTile = grain;
  shader.vertexShader =
    'varying vec3 stemPos; varying float sideWeight;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n stemPos=position; sideWeight=normal.x*normal.x;',
    );
  shader.fragmentShader =
    'varying vec3 stemPos; varying float sideWeight; uniform sampler2D grainTile;\n' +
    shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `#include <alphatest_fragment>
      if (vMapUv.y < .04 && diffuseColor.r < .37 && diffuseColor.g > .13*diffuseColor.r) {
        vec4 a=texture2D(grainTile,stemPos.yx*vec2(.395,1.23));
        vec4 b=texture2D(grainTile,stemPos.yz*vec2(.395,1.23));
        vec4 detail=mix(a,b,smoothstep(.08,.92,sideWeight));
        float moss=(1.-smoothstep(.04,.76,stemPos.y)) * smoothstep(.26,.67,.62*detail.b+.38*detail.g);
        diffuseColor.rgb*=clamp(.16+1.65*detail.a+.54*(detail.r-.5),.22,1.68);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.124,.206,.044)*(.6+detail.b),moss);
      }`,
    );
}

// Close-up veins and a spiral of florets use the same geometry and depth pass.
// Fade details once several veins would land in a single pixel.
function petals(shader) {
  shader.vertexShader =
    'attribute vec2 bloom; varying vec2 vBloom;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBloom=bloom;');
  shader.fragmentShader =
    'varying vec2 vBloom;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
    float nearFlower=1.-smoothstep(.05,.22,length(fwidth(vBloom)));
    if(vBloom.x < -2.) {
      float u=vBloom.x+4.;
      float rib=abs(vBloom.y);
      float vein=1.-smoothstep(0.,.065,abs(fract(u*7.-rib*.66)-.5));
      float mid=1.-smoothstep(.0,.072,rib);
      diffuseColor.rgb*=1.+nearFlower*(.21*vein+.42*mid);
      diffuseColor.rgb*=mix(vec3(.61,.72,.57),vec3(1.16,1.12,.89),u);
    } else if(vBloom.x>2.) {
      vec2 p=vBloom-vec2(4.,0.);
      float r=length(p);
      float a=atan(p.y,p.x+.00001);
      float florets=cos(13.*a+27.*r)*cos(8.*a-32.*r);
      diffuseColor.rgb*=1.+nearFlower*(.37*florets-.18*r);
    } else if(vBloom.y>.1) {
      float lines=cos(27.*vBloom.x/(.63+.4*vBloom.y)+.4*sin(6.*vBloom.y));
      float center=1.-smoothstep(0.,.067,abs(vBloom.x));
      float base=1.-smoothstep(.53,1.2,vBloom.y);
      diffuseColor.rgb*=1.+nearFlower*(.067*lines+.19*center+.038*cos(2.3*lines+21.*vBloom.y));
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.68,.31),base);
    }`,
    );
}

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
      transformed = (p - instanceMatrix[3].xyz) * m / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
      #if defined(CANOPY) && defined(USE_INSTANCING_COLOR)
        // The three apple tags select the same tint signs for colour and shadow.
        if(uv.x<.02 && uv.y<.04) {
          float cutoff = instanceColor.r<0. ? 0. : instanceColor.g<0. ? .012 : instanceColor.b<0. ? .016 : .02;
          if(uv.x>cutoff) transformed=vec3(0.);
        }
      #endif
`,
      );
  }
  function plant(map = null, flowers = false) {
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map,
      alphaTest: map ? 0.32 : 0,
    });
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    if (map) mat.defines = depth.defines = { CANOPY: 1 };
    if (flowers) mat.defines = { BLOOM: 1 };
    depth.onBeforeCompile = sway;
    mat.onBeforeCompile = (shader) => {
      sway(shader);
      if (flowers) petals(shader);
      if (map) {
        treeBark(shader);
        shader.vertexShader = shader.vertexShader.replace(
          '#include <color_vertex>',
          '#include <color_vertex>\n vColor.rgb=abs(vColor.rgb);',
        );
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
  const broadleaf = plant(sprigTexture(false));
  let cherry;
  return {
    broadleaf(mesh) {
      if (mesh.geometry.userData.cherry) {
        cherry ??= plant(sprigTexture(false, true));
        cherry(mesh);
      } else broadleaf(mesh);
    },
    conifer: plant(sprigTexture(true)),
    herb: plant(),
    flowers: plant(null, true),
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
