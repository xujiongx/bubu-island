import * as T from 'three';
import { seed, sin, cos, TAU } from '../shared/math.js';

// Each channel is a seamless height field. Mipmaps keep thin fibres and layers
// stable at grazing angles. The alpha channel is reserved for tree bark.
function grainTile() {
  const n = 256,
    pixels = new Uint8ClampedArray(n * n * 4),
    rand = seed(48297);
  for (let j = 0; j < n; j++) {
    const y = (TAU * j) / n;
    for (let i = 0; i < n; i++) {
      const x = (TAU * i) / n,
        k = 4 * (i + j * n);
      const dust = rand() - 0.5;
      const knot =
        Math.exp(-8 * (3.5 - cos(x) - 2.5 * cos(y - 0.72))) +
        0.61 * Math.exp(-10 * (4 + cos(x) - 3 * cos(y + 0.28)));
      const grain = 17 * y + 2.1 * sin(x + 3 * y) + 1.1 * sin(3 * x - 5 * y) + 17 * knot;
      const fleck = sin(7 * x + 11 * y) * cos(13 * x - 9 * y) + sin(3 * x + sin(5 * y)) * cos(4 * y + x);
      const vein = sin(2 * x + 5 * y + 2 * cos(3 * x - y) + 0.4 * fleck);
      const bark = 11 * y + 0.45 * fleck + 0.6 * sin(2 * x + 5 * y) + 0.6 * sin(x - 2 * y);
      pixels[k] =
        139 +
        19 * sin(grain) +
        8 * sin(grain * 3 + x) +
        19 * sin(5 * y + cos(x)) +
        32 * dust -
        72 * knot -
        31 * Math.pow(Math.abs(cos(grain * 0.5)), 18);
      pixels[k + 1] = 128 + 86 * dust + 20 * fleck - (rand() < 0.025 ? 70 : 0);
      pixels[k + 2] =
        128 + 30 * fleck + 49 * dust + 14 * vein + (vein > 0.96 ? 38 : 0) - (vein < -0.985 ? 40 : 0);
      pixels[k + 3] = 152 + 29 * sin(bark) + 18 * fleck - 107 * Math.pow(Math.abs(cos(bark)), 10) + 40 * dust;
    }
  }
  const tile = new T.DataTexture(new Uint8Array(pixels.buffer), n, n);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}

export const grain = { value: grainTile() };
export const dampness = { value: 0 };
export const finish = Object.freeze({
  auto: 0,
  wood: 1,
  stone: 2,
  metal: 3,
  fabric: 4,
  glass: 5,
  plaster: 6,
  tile: 7,
  plain: 8,
});

function surface(shader, exposed) {
  shader.uniforms.grainTile = grain;
  if (exposed) shader.uniforms.dampness = dampness;
  shader.vertexShader =
    'attribute vec4 surface; varying vec4 vPanel; varying vec3 localPos;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n localPos=position; vPanel=surface;',
    );
  shader.fragmentShader =
    'varying vec4 vPanel; varying vec3 localPos; uniform sampler2D grainTile;\n' +
    (exposed ? 'uniform float dampness;\n' : 'const float dampness=0.;\n') +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 face=abs(cross(dFdx(localPos),dFdy(localPos)));
      vec2 plane=face.y>max(face.x,face.z)?localPos.xz:(face.x>face.z?localPos.zy:localPos.xy);
      // Disabled vertex attributes default to (0,0,0,1). Unlabelled meshes and
      // hand-built triangles retain the original automatic surface selection.
      int kind=max(0,int(vPanel.w+.5)-1);
      bool board=abs(vPanel.z)>.0001;
      vec2 panel=board?vPanel.xy:plane;
      // Sample strata in object space. One layer can cross several rock faces.
      vec2 strata=vec2(dot(localPos.xz,vec2(.49,.31)),localPos.y+.17*localPos.x-.083*localPos.z);
      vec4 relief=texture2D(grainTile,kind==${finish.stone}?strata:panel*vec2(.59,1.16));
      vec4 pores=texture2D(grainTile,plane*1.67);
      float timber=kind==0?smoothstep(.035,.18,diffuseColor.r-diffuseColor.g)*(1.-smoothstep(.42,.7,diffuseColor.g)):
        float(kind==${finish.wood});
      bool stone=kind==${finish.stone};
      bool metal=kind==${finish.metal};
      bool glass=kind==${finish.glass};
      bool tile=kind==${finish.tile};
      float textureDepth=mix(.6*pores.g+.4*relief.g,relief.r,timber);
      float edge=board?1.-smoothstep(.001,.018,abs(vPanel.z)-abs(panel.y)):0.;
      float strength=.96+.41*timber;
      if(stone){
        textureDepth=.61*relief.b+.21*pores.b+.18*relief.r;
        float seam=smoothstep(.56,.82,relief.b);
        diffuseColor.rgb*=mix(vec3(.95,.93,.91),vec3(1.17,1.16,1.1),seam);
        strength=1.62;
      } else if(kind==${finish.fabric}){
        vec2 freq=vec2(308.,341.);
        vec2 thread=sin(freq*panel)*(1.-smoothstep(vec2(.5),vec2(3.),freq*fwidth(panel)));
        textureDepth=.5+(textureDepth-.5)*.6+dot(thread,vec2(.064));
      } else if(glass || metal || kind==${finish.plain}){
        strength=glass ? .035 : (metal ? .49 : 0.);
      } else if(tile){
        textureDepth=.76*textureDepth+.24*relief.b;
      } else if(vPanel.z<0. && timber>.5){
        textureDepth=mix(textureDepth,.5+.2*sin(240.*length(panel)+2.*relief.g),.68);
      }
      float textureHeight=(textureDepth-.5)*strength;
      diffuseColor.rgb*=max(.25,1.+textureHeight+.24*edge);
      diffuseColor.rgb*=1.-dampness*(.14+.17*timber);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      // A screen-space height gradient gives fine relief without per-mesh tangents.
      vec3 du=dFdx(-vViewPosition), dv=dFdy(-vViewPosition);
      vec3 reliefU=cross(dv,normal), reliefV=cross(normal,du);
      float det=dot(du,reliefU);
      vec3 slope=(dFdx(textureHeight)*reliefU+dFdy(textureHeight)*reliefV)*sign(det)/max(abs(det),1e-8);
      normal=normalize(normal-clamp(slope*(stone ? .0045 : .0025),vec3(-.32),vec3(.32)));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float gloss=(metal ? .74 : (glass ? .88 : (tile ? .14 : .022)))+.31*dampness;
      vec3 eyeDir=normalize(vViewPosition);
      float fresnel=pow(1.-clamp(dot(eyeDir,normal),0.,1.),4.);
      vec3 reflected=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      float sky=smoothstep(-.21,.29,reflected.y);
      vec3 tint=mix(vec3(.12,.17,.13),vec3(.57,.82,1.),sky);
      float sun=0.;
      #if NUM_DIR_LIGHTS > 0
        sun=pow(max(0.,dot(reflect(-eyeDir,normal),directionalLights[0].direction)),metal?34.:71.);
      #endif
      float lightness=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.333));
      outgoingLight+=gloss*lightness*(tint*(.33+1.17*fresnel)+2.4*sun);
      if(glass) {
        float streak=abs(dot(reflected.xy,vec2(.8,.48))-.12);
        float glint=1.-smoothstep(.007,.038,streak)+.58*(1.-smoothstep(.002,.016,abs(streak-.059)));
        outgoingLight+=gloss*lightness*tint*(1.65+1.65*glint);
      }
      #include <opaque_fragment>`,
      );
}

export function weatheredSurface(shader) {
  surface(shader, true);
}

export function drySurface(shader) {
  surface(shader, false);
}

export const timber = new T.MeshLambertMaterial({ vertexColors: true });
timber.onBeforeCompile = weatheredSurface;
