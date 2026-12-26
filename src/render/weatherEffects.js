import * as T from 'three';
import { mainView } from './sight.js';
import { floor } from '../world/land.js';
import { seed } from '../shared/math.js';

// A drop and its impact ring use one instance and the same landing point. Wrapping
// the field in world coordinates keeps rain from following the player or camera.
function shower(scene, uniforms) {
  const count = 3200,
    size = 38,
    rand = seed(1913);
  const seeds = new Float32Array(count * 2);
  const hits = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand() * size;
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1],
      3,
    ),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  geo.setAttribute('hit', hits);
  const rain = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
      attribute vec3 hit;
      uniform float uTime,uWind,uRain,uNight;
      varying vec3 coord;
      varying float opacity;
      void main(){
        float id=float(gl_InstanceID);
        float r=fract(id*.56984);
        float age=fract(uTime*(.87+.33*r)+id*.618034);
        float h=(1.-age)*13.;
        vec3 p=hit;
        coord=position;
        if(position.z<.5){
          p+=vec3(-uWind*.21,1.,-uWind*.074)*(h+position.y*(.22+.21*r));
          opacity=(.18+.3*r)*(1.-smoothstep(10.,13.,h));
        }else{
          p.xz+=position.xy*(.025+age*(hit.y<.04?.76:.28));
          opacity=(1.-smoothstep(.015,.29,age))*.58;
        }
        vec4 mv=viewMatrix*vec4(p,1.);
        if(position.z<.5) mv.x+=position.x*(.004-.00051*mv.z);
        float dist=distance(cameraPosition,hit);
        opacity*=uRain*(1.-.34*uNight)*smoothstep(.9,4.,-mv.z)*(1.-smoothstep(14.,19.,dist));
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `
      varying vec3 coord;
      varying float opacity;
      void main(){
        float shape=coord.z<.5 ? (1.-abs(coord.x))*(1.-coord.y*.86)
          : 1.-smoothstep(.06,.21,abs(length(coord.xy)-.79));
        gl_FragColor=vec4(.83,.92,1.,opacity*shape);
      }`,
    }),
  );
  rain.name = '岛上雨滴';
  rain.frustumCulled = false;
  rain.layers.set(mainView);
  scene.add(rain);
  let oldX, oldZ;
  return (camera, lowPower) => {
    const amount = uniforms.uRain.value;
    rain.visible = amount > 0.005;
    if (!rain.visible) return;
    geo.instanceCount = Math.ceil(count * (lowPower ? 0.42 : 1) * Math.sqrt(amount));
    const x = Math.round(camera.position.x),
      z = Math.round(camera.position.z);
    if (oldX === x && oldZ === z) return;
    oldX = x;
    oldZ = z;
    for (let i = 0; i < count; i++) {
      const u = seeds[i * 2],
        v = seeds[i * 2 + 1];
      const px = u + Math.round((x - u) / size) * size;
      const pz = v + Math.round((z - v) / size) * size;
      // Only drops wrapping across the edge need to query the terrain again.
      if (hits.getX(i) !== Math.fround(px) || hits.getZ(i) !== Math.fround(pz))
        hits.setXYZ(i, px, Math.max(0, floor(px, pz)) + 0.018, pz);
    }
    hits.needsUpdate = true;
  };
}

// Snow and sand drift through a volume anchored in world space. Only the
// camera-relative wrapping changes when crossing a tile or ascending stairs.
function flurry(scene, uniforms, sand) {
  const count = sand ? 1450 : 2200;
  const rand = seed(sand ? 3331 : 9053);
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  const seeds = Float32Array.from({ length: count * 4 }, () => rand());
  geo.setAttribute('origin', new T.InstancedBufferAttribute(seeds, 4));
  const field = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      defines: sand ? { SAND: 1 } : {},
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec4 origin;
        uniform float uTime,uBreeze,uSnow,uDust;
        varying vec2 local;
        varying float opacity,grain;
        void main(){
          grain=origin.w;
          float phase=uTime*(.86+grain)+origin.x*51.3;
          vec3 span=vec3(36.,19.,36.);
          vec3 p=span*origin.xyz;
          #ifdef SAND
            p.xz+=vec2(1.,.35)*uBreeze*(6.+grain*6.);
            p.y+=.47*sin(phase)+.21*cos(phase*3.);
          #else
            p.xz+=vec2(1.,.35)*uBreeze*(1.+grain*1.32)+vec2(sin(phase),cos(phase*1.3))*.34;
            p.y-=uTime*(.84+grain*1.11);
          #endif
          vec3 delta=mod(p-cameraPosition,span)-.5*span;
          vec4 mv=viewMatrix*vec4(cameraPosition+delta,1.);
          local=position.xy;
          opacity=smoothstep(.6,2.6,-mv.z)*(1.-smoothstep(11.,17.,length(delta)));
          opacity*=1.-smoothstep(7.,9.35,abs(delta.y));
          #ifdef SAND
            float plume=step(.93,grain);
            vec2 dir=(viewMatrix*vec4(1.,0.,.35,0.)).xy;
            vec2 v=dir/max(.001,length(dir));
            vec2 radius=mix(vec2(.115,.016),vec2(2.4,.58),plume)*(.48+grain);
            mv.xy+=mat2(v,vec2(-v.y,v.x))*(local*radius);
            opacity*=uDust*mix(.57,.071,plume);
          #else
            mv.xy+=local*(.018+.032*grain);
            opacity*=uSnow*(.61+.34*sin(phase*2.8)*sin(phase*2.8));
          #endif
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        uniform float uNight;
        varying vec2 local;
        varying float opacity,grain;
        void main(){
          float r=length(local);
          #ifdef SAND
            vec3 c=mix(vec3(.93,.57,.24),vec3(1.,.88,.62),grain);
            float shape=1.-smoothstep(.0,1.,r);
          #else
            vec3 c=mix(vec3(.86,.94,1.),vec3(1.),grain);
            float spoke=cos(6.*atan(local.y,local.x+.0001));
            float shape=1.-smoothstep(.18,.92+.13*spoke,r);
          #endif
          gl_FragColor=vec4(c*mix(vec3(1.),vec3(.63,.74,.93),uNight),opacity*shape);
        }`,
    }),
  );
  field.name = sand ? '风沙' : '飘雪';
  field.layers.set(mainView);
  field.frustumCulled = false;
  scene.add(field);
  return (amount, lowPower) => {
    field.visible = amount > 0.005;
    geo.instanceCount = Math.ceil(count * (lowPower ? 0.36 : 1) * Math.sqrt(amount));
  };
}

// Place soft shafts at the edges of individual crowns. Their axes track the
// shadow camera's sun, with depth testing against the actual foliage and terrain.
function shafts(scene, blocks, uniforms) {
  const rand = seed(77421),
    anchors = [],
    sun = uniforms.uSun.value;
  for (const [x, z, , top, crown, bottom] of blocks) {
    if (!crown) continue;
    const offset = (rand() > 0.5 ? 1 : -1) * crown * 1.26;
    const y = bottom + (top - bottom) * 0.53;
    const px = x - offset * sun.z,
      pz = z + offset * sun.x;
    const length = (Math.max(2, y - floor(x, z)) * 1.23) / sun.y;
    anchors.push(px, y, pz, length);
    if (rand() < 0.54) anchors.push(px + 0.77, y, pz - 0.35, length * 1.11);
  }
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 1));
  geo.setAttribute('source', new T.InstancedBufferAttribute(new Float32Array(anchors), 4));
  geo.instanceCount = anchors.length / 4;
  const rays = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec4 source;
      uniform float uCloud,uFog,uTime,uBreeze;
      uniform vec3 uSun;
      varying vec3 beam;
      void main(){
        vec3 sight=cameraPosition-source.xyz;
        vec3 side=cross(uSun,sight);
        float k=.5-position.y, id=float(gl_InstanceID);
        float width=.27+.87*fract(id*.414);
        vec3 p=source.xyz-k*source.w*uSun;
        p+=side/max(.01,length(side))*position.x*width*(1.+k*.63);
        float power=.195+.04*sin(uTime*.89+id)+.039*sin(uBreeze*3.3+id*5.3);
        power*=pow(1.-uCloud,1.65)*(1.+.84*uFog);
        power*=smoothstep(2.,6.,length(sight))*(1.-smoothstep(14.,32.,length(sight)));
        power*=smoothstep(.3,2.,length(side));
        beam=vec3(position.x,k,power);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec3 beam;
      void main(){
        float core=1.-smoothstep(0.,1.,abs(beam.x));
        float streak=.56+.44*(1.-smoothstep(.0,.19,abs(beam.x+.19)));
        float fade=smoothstep(0.,.22,beam.y)*(1.-smoothstep(.4,1.,beam.y));
        gl_FragColor=vec4(1.,.9,.6,core*streak*fade*beam.z);
      }`,
    }),
  );
  rays.name = '林间光束';
  rays.frustumCulled = false;
  rays.layers.set(mainView);
  scene.add(rays);
  // Sparse motes passing through the same sunlit gaps make the air movement visible.
  const motes = [];
  for (let i = 0; i < anchors.length; i += 4) {
    for (let j = 0; j < 6; j++) {
      const d = anchors[i + 3] * (0.28 + rand() * 0.48);
      motes.push(anchors[i] - d * sun.x, anchors[i + 1] - d * sun.y, anchors[i + 2] - d * sun.z);
    }
  }
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(motes, 3)),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float uTime,uBreeze,uCloud;
        varying float alpha;
        void main(){
          float phase=fract(float(gl_VertexID)*.618+uBreeze*.57);
          float sway=uTime*1.27+float(gl_VertexID);
          vec3 p=position+vec3((phase-.5)*2.1,.23*sin(sway),.31*cos(sway)+(phase-.5)*.74);
          vec4 mv=viewMatrix*vec4(p,1.);
          alpha=(1.-uCloud)*sin(phase*3.14159)*smoothstep(1.,4.,-mv.z)*(1.-smoothstep(9.,17.,-mv.z));
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(27./max(1.,-mv.z),1.,5.);
        }`,
      fragmentShader: `varying float alpha;
        void main(){gl_FragColor=vec4(1.,.89,.59,alpha*(1.-smoothstep(.04,.49,length(gl_PointCoord-.5))));}`,
    }),
  );
  dust.layers.set(mainView);
  rays.add(dust);
  return rays;
}

export function weatherEffects(scene, camera, blocks, uniforms) {
  const rain = shower(scene, uniforms);
  const snow = flurry(scene, uniforms, false);
  const dust = flurry(scene, uniforms, true);
  const beams = shafts(scene, blocks, uniforms);
  return (lowPower) => {
    rain(camera, lowPower);
    snow(uniforms.uSnow.value, lowPower);
    dust(uniforms.uDust.value, lowPower);
    beams.visible =
      !lowPower &&
      !uniforms.uNight.value &&
      !uniforms.uInterior.value &&
      uniforms.uCloud.value < 0.9 &&
      uniforms.uDust.value < 0.1;
  };
}
