import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { verticalWaterMask, isUnderground } from './vertical/profile.js';
import { outerGround, vertex } from './frontier.js';
import { smooth, sat } from '../shared/math.js';
import { shore, half, step } from './land.js';

const vertexShader = `
  uniform mat4 textureMatrix;
  varying vec4 mirror;
  varying vec2 pos;
  #include <fog_pars_vertex>
  void main(){
    pos=(modelMatrix*vec4(position,1.)).xz;
    mirror=textureMatrix*vec4(position,1.);
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = `
  varying vec2 pos;
  varying vec4 mirror;
  uniform sampler2D depths,tDiffuse,uNoise,shallows;
  uniform vec2 centre;
  uniform vec3 uSun,uHaze;
  uniform vec2 extent;
  uniform float uTime,uWind,uNight,uCloud,uBreeze,reflected;
  uniform float uFrost,uSummer,uRain,uWet,uSnow;
  #include <fog_pars_fragment>

  // Distance to the two nearest crystal nuclei. Their bisectors make jagged
  // channels of moving water, with one stable tint per fragment of ice.
  vec2 crystals(vec2 p){
    vec2 cell=floor(p), local=fract(p);
    float nearest=8., second=8., shade=0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 offset=vec2(float(x),float(y));
      vec3 seed=fract(mod((cell+offset).xyx,127.)*vec3(.1031,.1030,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      vec2 jitter=fract((seed.xx+seed.yz)*seed.zy);
      vec2 delta=offset+.14+.72*jitter-local;
      float r=dot(delta,delta);
      second=min(second,max(nearest,r));
      if(r<nearest){nearest=r;shade=jitter.y;}
    }
    return vec2(sqrt(second)-sqrt(nearest),shade);
  }
  void main(){
    ${verticalWaterMask}
    vec2 shoreUV=(pos-centre)/258.+.5;
    vec2 homeUV=(pos+COAST_OFFSET)/extent;
    float home=texture2D(depths,homeUV).r;
    if(max(abs(homeUV.x-.5),abs(homeUV.y-.5))>.5) home=0.;
    float dist=max(abs(shoreUV.x-.5),abs(shoreUV.y-.5));
    float outer=texture2D(shallows,shoreUV).r*(1.-smoothstep(.4,.5,dist));
    float d=3.-max(outer,home)*4.;
    // Keep the bank fixed in world space, independent of the moving depth tile.
    // Only broken chips reach past wading depth. The open sea stays liquid.
    float cold=uFrost*(1.-uSummer)*(1.-uRain*(.6+.4*uWet));
    float ice=0., rim=0., tint=0.;
    vec3 eyeVector=cameraPosition-vec3(pos.x,0.,pos.y);
    float nearBank=1.-smoothstep(28.,65.,length(eyeVector));
    if(cold>.001 && d<.72 && nearBank>0.){
      float coverage=cold*nearBank*(1.-smoothstep(.48,.72,d));
      vec4 grain=texture2D(uNoise,pos*.119);
      float edge=d+.31*(grain.r-.5)+.055*(grain.g-.5)-.17*cold;
      float line=1.-smoothstep(.012,.059,abs(edge));
      float shelf=1.-smoothstep(-.105,.09,edge);
      vec2 shard=crystals(pos*vec2(2.4,3.2)+.23*(grain.bg-.5));
      float gap=.09+.22*(1.-cold)+.13*max(edge,0.);
      float face=smoothstep(gap,gap+.06,shard.x);
      float fragments=1.-smoothstep(.03,.18,edge-.32*shard.y*cold);
      ice=coverage*mix(face*fragments,.42+.58*face,shelf);
      rim=coverage*(.52*line+face*fragments*(1.-smoothstep(gap+.06,gap+.145,shard.x)));
      tint=clamp(.38*shard.y+.35*grain.r+.27*grain.a+.18*uSnow,0.,1.);
    }
    float motion=1.-.87*ice;
    vec3 eye=normalize(eyeVector);
    vec2 drift=vec2(1.,.35)*uBreeze;
    vec4 swells=texture2D(uNoise,pos*vec2(.019,.056)-drift*.017);
    vec4 ripples=texture2D(uNoise,pos.yx*vec2(.15,.06)+uTime*vec2(.013,.009));
    vec2 slope=(swells.gb-.5)*.46+(ripples.bg-.5)*.32;
    slope*=(.46+uWind*.95)*motion;
    vec3 normal=normalize(vec3(slope.x,1.,slope.y));
    float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
    float depth=smoothstep(-.1,2.8,d+mix(.5,swells.r,motion)*.49);
    vec3 water=mix(vec3(.149,.592,.453),vec3(.012,.208,.264),depth);
    float light=(1.-.43*uCloud);
    water*=mix(vec3(1.),vec3(.09,.19,.34),uNight)*light;
    // Dappled caustics on the sandy bed, fading into deeper water.
    float caustic=1.-smoothstep(.015,.085,abs(ripples.r+swells.r-.96));
    water+=water*motion*(caustic*.34*(1.-depth)+(swells.r-.5)*.29);
    vec3 reflectedColor=uHaze*.88;
    if(reflected>.001){
      vec2 uv=mirror.xy/mirror.w+slope*vec2(.082,.22);
      vec2 edge=smoothstep(vec2(0.),vec2(.055),min(uv,1.-uv));
      reflectedColor=mix(reflectedColor,texture2D(tDiffuse,uv).rgb,edge.x*edge.y*reflected);
    }
    vec3 c=mix(water,reflectedColor,.09+(.26+.42*reflected)*fresnel);
    vec3 halfway=normalize(eye+uSun);
    float glint=pow(max(dot(halfway,normal),0.),290.);
    float shimmer=smoothstep(.78,.96,ripples.r+swells.r*.18)*smoothstep(.28,.68,fresnel);
    c+=vec3(1.,.94,.77)*motion*(glint*1.46+shimmer*.46)*(1.-uCloud)*(1.-.87*uNight);
    float wave=.048*sin(pos.x*1.6-uTime*1.4+pos.y*2.1)+.09*(swells.r-.5);
    float foam=1.-smoothstep(.01,.14,d+wave+.087*(ripples.r-.53));
    foam+=.5*(1.-smoothstep(.0,.041,abs(d+wave-.193)))*ripples.r;
    c=mix(c,vec3(.82,.98,.94)*light*(1.-uNight*.78),foam*.85*motion);
    vec3 skyLight=mix(vec3(1.),vec3(.11,.22,.39),uNight)*light;
    vec3 glaze=mix(vec3(.235,.525,.74),vec3(.785,.935,.995),tint);
    c=mix(c,glaze*skyLight,ice*.88);
    c=mix(c,vec3(.91,1.,1.)*skyLight,min(.8,rim));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function water(scene, depths, atmosphere) {
  const sea = new Reflector(new T.PlaneGeometry(860, 860), {
    textureWidth: 448,
    textureHeight: 256,
    multisample: 0,
    shader: {
      uniforms: { textureMatrix: { value: null }, tDiffuse: { value: null }, color: { value: null } },
      vertexShader,
      fragmentShader,
    },
  });
  sea.rotation.x = -Math.PI / 2;
  const pixels = new Uint8Array(129 * 129);
  const shallows = new T.DataTexture(pixels, 129, 129, T.RedFormat);
  shallows.magFilter = shallows.minFilter = T.LinearFilter;
  const centre = new T.Vector2(Infinity, Infinity);
  const material = sea.material;
  material.fog = true;
  material.defines = { COAST_OFFSET: (half + step * 0.5).toFixed(2) };
  Object.assign(material.uniforms, T.UniformsUtils.clone(T.UniformsLib.fog), atmosphere, {
    depths: { value: depths },
    shallows: { value: shallows },
    centre: { value: centre },
    extent: { value: new T.Vector2(depths.image.width * step, depths.image.height * step) },
    reflected: { value: 0 },
  });
  // Only refresh a small planar reflection near water. Between captures, the saved
  // matrix projects the last reflection onto the same world points as the camera moves.
  const capture = sea.onBeforeRender;
  let last = -1;
  const origin = new T.Vector3(),
    rotation = new T.Quaternion();
  sea.onBeforeRender = (renderer, world, camera) => {
    if (!material.uniforms.reflected.value) return;
    if (!renderer.extensions.has('EXT_color_buffer_float')) {
      material.uniforms.reflected.value = 0;
      return;
    }
    const now = atmosphere.uTime.value;
    if (
      now > last &&
      now - last < 0.1 &&
      origin.distanceToSquared(camera.position) < 0.36 &&
      rotation.angleTo(camera.quaternion) < 0.098
    )
      return;
    origin.copy(camera.position);
    rotation.copy(camera.quaternion);
    last = now;
    capture.call(sea, renderer, world, camera);
  };
  scene.add(sea);
  return (player, lowPower) => {
    const { x, z } = player;
    const u = Math.round(x / 48) * 48,
      v = Math.round(z / 48) * 48;
    if (u !== centre.x || v !== centre.y) {
      centre.set(u, v);
      sea.position.set(u, 0, v);
      last = -1;
      for (let j = 0, k = 0; j < 129; j++)
        for (let i = 0; i < 129; i++)
          pixels[k++] = sat((3 + vertex(u + (i - 64) * 2, v + (j - 64) * 2)) * 0.25) * 255;
      shallows.needsUpdate = true;
    }
    const inland =
      Math.hypot(x, z) > 108 && Math.hypot(x - 127, z + 48) > 22
        ? outerGround(x, z) * 4
        : x > 106
        ? 15 - Math.hypot(x - 127, z + 48)
        : shore(x, z);
    material.uniforms.reflected.value = lowPower || isUnderground(x, z) ? 0 : smooth(17, 8, inland);
  };
}
