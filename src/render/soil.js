import * as T from 'three';
import { seed, TAU } from '../shared/math.js';

// A close-up layer stays sharp even when the camera is right down by the path.
function gravel() {
  const canvas = document.createElement('canvas'),
    width = 512;
  canvas.width = canvas.height = width;
  const ctx = canvas.getContext('2d'),
    rand = seed(7661);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, width, width);
  for (let i = 0; i < 8400; i++) {
    const x = rand() * width,
      y = rand() * width;
    const r = 0.55 + 5.2 * rand() ** 5,
      a = rand() * TAU;
    for (const side of [1, 0]) {
      ctx.fillStyle = side ? '#1b1b1b80' : i % 3 ? '#e9e9e998' : '#717171b8';
      ctx.beginPath();
      ctx.ellipse(x + side * r * 0.34, y + side * r * 0.36, r, r * 0.61, a, 0, TAU);
      ctx.fill();
    }
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

let grit;
export function soil(map, atmosphere) {
  const mat = new T.MeshLambertMaterial({ map, vertexColors: !map });
  grit ??= gravel();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosphere, { grit: { value: grit } });
    shader.vertexShader =
      'varying vec3 soilPos; varying float soilUp;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      soilPos=(modelMatrix*vec4(position,1.)).xyz;
      soilUp=normal.y;`,
      );
    shader.fragmentShader =
      `
      varying vec3 soilPos;
      varying float soilUp;
      uniform sampler2D uNoise,grit;
      uniform vec3 uHaze;
      uniform float uWet,uCloud,uBreeze,uSummer,uAutumn,uWinter,uFrost;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 p=soilPos.xz;
      vec4 grain=texture2D(uNoise,p*.167);
      vec4 field=texture2D(uNoise,p*.038);
      float stones=texture2D(grit,p*.21).r-.5;
      float path=smoothstep(-.04,.13,diffuseColor.r-diffuseColor.g);
      float textureMix=(grain.a-.5)*.43+(grain.r-.5)*.41+(field.r-.5)*.44;
      diffuseColor.rgb*=max(.32,1.+textureMix+stones*mix(.55,1.54,path));
      // Preserve sand, footpaths and baked contact shadows beneath the colour change.
      float sod=(1.-path)*smoothstep(.02,.42,soilPos.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.67,.96,1.11),sod*uSummer);
      vec3 straw=diffuseColor.g*mix(vec3(.91,.77,.23),vec3(1.46,.66,.18),field.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,straw,sod*(.83*uAutumn+.69*uWinter));
      diffuseColor.rgb*=1.-uWet*(.19+path*.21);
      float snowline=.55*field.r+.25*grain.r+.2*grain.a-.49*path;
      float bank=smoothstep(.1,.7,snowline+uFrost*.53)*smoothstep(.08,.84,soilPos.y);
      float cover=bank*uFrost*smoothstep(.43,.91,soilUp);
      float occlusion=smoothstep(.025,.27,diffuseColor.g+.16*path);
      vec3 snow=vec3(.68,.8,.92)*(.35+.65*occlusion+.39*textureMix+.24*stones);
      diffuseColor.rgb=mix(diffuseColor.rgb,snow,cover);
      // Large cloud shadows move considerably farther than the flickering canopy pattern.
      vec2 drift=vec2(1.,.35)*uBreeze;
      float cloud=texture2D(uNoise,p*.0067-drift*.011).r;
      float shade=smoothstep(.38,.63,cloud)*(.19+.17*uCloud)*(1.-uCloud*uCloud);
      float fleck=smoothstep(.46,.69,texture2D(uNoise,p*.14+sin(drift)*.018).r);
      diffuseColor.rgb*=1.-shade+(.5-fleck)*.13*(1.-uCloud);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float pool=smoothstep(.54,.68,field.r+.16*(grain.r-.5));
      float grazing=1.-max(0.,dot(normalize(vViewPosition),normal));
      float sheen=path*(.06+pool*.44)*uWet*grazing*grazing;
      outgoingLight=mix(outgoingLight,uHaze,sheen);
      #include <opaque_fragment>
    `,
        );
  };
  return mat;
}
