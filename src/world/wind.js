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
    season = { value: new T.Vector4() },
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
  function plant(map = null, kind = '') {
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map,
      alphaTest: map ? 0.32 : 0,
    });
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    if (map) mat.defines = depth.defines = { CANOPY: 1 };
    if (kind) mat.defines = { ...mat.defines, [kind]: 1 };
    depth.onBeforeCompile = sway;
    mat.onBeforeCompile = (shader) => {
      sway(shader);
      if (kind === 'BLOOM') petals(shader);
      // The hue varies by tree and height, not by mesh, keeping both LODs
      // in sync. Preserve the signed apple tags, blossoms and woody base.
      shader.uniforms.season = season;
      shader.vertexShader =
        'uniform vec4 season;\n' +
        shader.vertexShader.replace(
          '#include <color_vertex>',
          `#include <color_vertex>
        #ifdef CANOPY
          vColor.rgb=abs(vColor.rgb);
          if(uv.y>.04){
            float lightness=clamp(.11+vColor.g+.14*uv.y,.05,1.);
            #ifndef PINE
              float tint=.5+.5*sin(dot(instanceMatrix[3].xz,vec2(4.6,.28))+.73*position.y);
              vec3 autumn=mix(vec3(.96,.16,.042),vec3(1.39,.91,.11),tint);
              #ifdef CHERRY
                vColor.rgb=mix(vColor.rgb,vec3(.52,.91,.28)*lightness,season.x);
              #else
                vColor.rgb*=mix(vec3(1.),vec3(.62,.91,1.08),season.x);
              #endif
              vColor.rgb=mix(vColor.rgb,autumn*lightness,season.y);
              vColor.rgb=mix(vColor.rgb,vec3(.26,.41,.52)*lightness,season.z);
            #endif
            float snow=smoothstep(.32,1.1,normal.y*.72+uv.y*.71);
            vColor.rgb=mix(vColor.rgb,vec3(.79,.91,1.)*(.48+.68*lightness),season.w*snow);
          }
        #elif defined(BLOOM)
          float rim=smoothstep(.04,.24,position.y)*(.24+.41*max(0.,normal.y));
          vColor.rgb=mix(vColor.rgb,vec3(.61,.72,.84),season.w*rim);
        #else
          float green=smoothstep(.0,.05,vColor.g-vColor.r);
          vColor.rgb*=mix(vec3(1.),vec3(.62,.94,1.1),green*season.x);
          vColor.rgb=mix(vColor.rgb,vec3(1.23,.73,.16)*vColor.g,green*season.y);
          vColor.rgb=mix(vColor.rgb,vec3(.69,.79,.9)*(.27+vColor.g),green*season.w);
        #endif`,
        );
      if (map) {
        treeBark(shader);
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
        cherry ??= plant(sprigTexture(false, true), 'CHERRY');
        cherry(mesh);
      } else broadleaf(mesh);
    },
    conifer: plant(sprigTexture(true), 'PINE'),
    herb: plant(),
    flowers: plant(null, 'BLOOM'),
    update(t, weather, player) {
      air.value.set(t, weather.breeze, weather.wind, weather.rain + 0.37 * (weather.snow ?? 0));
      season.value.set(weather.summer ?? 0, weather.autumn ?? 0, weather.winter ?? 0, weather.frost ?? 0);
      feet.value.copy(player);
      for (const mat of materials) mat.color.setScalar(1 - 0.16 * weather.wet);
    },
  };
}

// A curled blade with a raised midrib. The colour runs from russet at the
// stem to translucent gold along the serrated edges.
function fallenLeaf() {
  const positions = [],
    colors = [],
    triangles = [];
  const widths = [0.035, 0.43, 0.37, 0.58, 0.36, 0.4, 0];
  for (const [i, width] of widths.entries()) {
    for (const side of [-1, 0, 1]) {
      const k = positions.length / 3;
      positions.push(width * side, i / 3 - 1, (i - 2) ** 2 * 0.012 + (side ? 0 : 0.125));
      colors.push(0.8 + 0.03 * i, 0.11 + 0.06 * i + (side ? 0 : 0.2), 0.028);
      if (i && side !== -1) triangles.push(k - 4, k - 3, k, k - 4, k, k - 1);
    }
  }
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  leaf.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  leaf.setIndex(triangles);
  leaf.computeVertexNormals();
  return leaf.scale(0.118, 0.118, 0.118);
}

// Each piece falls from an actual crown and rests briefly on the slope.
export function petalDrift(scene, trees, autumn = false) {
  const pieces = autumn ? 7 : 11;
  const mesh = new T.InstancedMesh(
    autumn ? fallenLeaf() : new T.CircleGeometry(0.063, 6).scale(0.61, 1, 1),
    new T.MeshLambertMaterial({
      color: autumn ? 0xffffff : 0xffd9db,
      side: T.DoubleSide,
      vertexColors: autumn,
    }),
    trees.length * pieces,
  );
  mesh.name = autumn ? '秋叶' : '落樱';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const pose = new T.Object3D();
  return (camera, time, weather, lowPower) => {
    const bloom = autumn ? weather.autumn : weather.spring;
    mesh.visible = bloom > 0.01;
    if (!mesh.visible) return;
    const clock = time + 0.58 * weather.breeze;
    let count = 0;
    for (const [index, tree] of trees.entries()) {
      const [x, y, z, s] = tree;
      if ((camera.x - x) ** 2 + (camera.z - z) ** 2 > (lowPower ? 19 : 36) ** 2) continue;
      for (let j = 0; j < (lowPower ? 4 : pieces); j++) {
        const i = index * pieces + j,
          a = i * 2.399,
          t = (clock * (0.076 + 0.018 * cos(a)) + i * 0.618) % 1,
          drop = Math.min(1, t * 1.48),
          flutter = 1 - smooth(0.8, 1, drop),
          u = x + 2.15 * s * sin(a) + 3.72 * drop + 0.67 * sin(14 * drop + i),
          v = z + 2.15 * s * cos(a) + drop + 0.74 * cos(10 * drop + a),
          floor = Math.max(0, ground(u, v)) + 0.026;
        pose.position.set(u, floor + (y + 4.1 * s - floor) * (1 - drop), v);
        pose.rotation.set(-Math.PI / 2 + flutter * sin(21 * drop + a), flutter * cos(16 * drop), a);
        pose.scale.setScalar(bloom * smooth(0, 0.08, t) * (1 - smooth(0.86, 1, t)));
        pose.updateMatrix();
        mesh.setMatrixAt(count++, pose.matrix);
      }
    }
    mesh.visible = count > 0;
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  };
}
