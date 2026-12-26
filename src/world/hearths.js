import * as T from 'three';
import { sin, cos, smooth } from '../shared/math.js';

// One batch for the village chimneys, the campfire smoke and its windborne sparks.
export function hearths(scene, chimneys, fire) {
  const points = [],
    kinds = [];
  function source(p, kind, count) {
    for (let i = 0; i < count; i++) {
      points.push(p.x, p.y, p.z);
      kinds.push(kind);
    }
  }
  for (const p of chimneys) source(p, 0, 16);
  source(fire, 1, 16);
  source(fire, 2, 22);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('kind', new T.Float32BufferAttribute(kinds, 1));
  const uniforms = {
    time: { value: 0 },
    wind: { value: 0 },
    night: { value: 0 },
    fire: { value: 0 },
    steam: { value: 0 },
    gust: { value: 0 },
    mist: { value: 0 },
    haze: { value: 0 },
    height: { value: 0 },
  };
  const smoke = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `
      uniform float time,wind,night,fire,haze,height,steam,gust,mist;
      attribute float kind;
      varying vec4 tint;
      void main(){
        float id=float(gl_VertexID), a=id*2.4+cos(id*41.);
        bool spark=kind>1.5;
        float age=fract(id*.618+time*(spark?.84+.2*sin(id*41.):.24)+position.x);
        float vapor=kind>.5&&!spark?steam:0.;
        float rise=age*(spark?1.9+gust*1.3:4.1-2.25*vapor)*(1.-wind*.25);
        float width=(spark?.26:.05)+.35*age+vapor*.12;
        vec3 p=position+vec3(width*cos(a+time),rise,width*sin(a+time));
        p.xz+=(wind+(spark?gust*.74:0.))*rise*age*vec2(1.26,.44);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float diameter=spark?.092+.046*gust:(.44+age*2.9+vapor*.38);
        gl_PointSize=clamp(diameter*height*.5*projectionMatrix[1][1]/max(.1,-mv.z),1.,192.);
        float alpha=smoothstep(0.,.18,age)*(1.-smoothstep(.35,1.,age));
        alpha*=exp(-mv.z*mv.z*haze*haze)*smoothstep(.2,2.,-mv.z);
        if(kind>0.5) alpha*=spark?fire:(.3+.7*fire+vapor*1.35);
        else alpha*=.68+.32*sin(time*.6+position.x);
        vec3 grey=mix(vec3(.87-.46*night),vec3(.91,.96,1.),vapor);
        if(kind>.5) grey=mix(grey,vec3(1.,.58,.21),mist*(1.-smoothstep(.18,.74,age)));
        tint=spark?vec4(1.,.57+.16*gust,.12,alpha):vec4(grey,alpha*.34);
      }`,
      fragmentShader: `
      varying vec4 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(tint.rgb,tint.a*pow(max(0.,1.-dot(p,p)),2.));
      }`,
    }),
  );
  smoke.name = '炊烟与营火余烬';
  smoke.frustumCulled = false;
  smoke.onBeforeRender = (renderer) => {
    uniforms.height.value = renderer.domElement.height;
  };
  scene.add(smoke);

  // The fire bed stays still. Each flame stretches from a fixed ember in the log pile.
  const flame = new T.InstancedMesh(
    new T.ConeGeometry(1, 1, 10, 8, true).translate(0, 0.5, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: `
        uniform float time;
        varying float h,edge;
        varying vec3 color;
        void main(){
          vec3 p=position;
          h=p.y;
          p.x+=h*.62*sin(h*8.-time*9.+float(gl_InstanceID));
          p.z+=h*.38*sin(h*11.-time*6.);
          vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
          vec3 n=normalMatrix*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z);
          edge=max(0.,dot(normalize(n),normalize(-mv.xyz)));
          color=instanceColor;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        varying vec3 color;
        varying float h,edge;
        uniform float fire;
        void main(){
          float glow=fire*(1.-smoothstep(.15,1.,h))*smoothstep(0.,.9,edge);
          gl_FragColor=vec4(mix(vec3(1.,.73,.21),color,smoothstep(0.,.64,h)),glow*.88);
        }`,
    }),
    13,
  );
  const ember = new T.Object3D();
  for (let i = 0; i < flame.count; i++) flame.setColorAt(i, new T.Color(i % 2 ? 0xffb221 : 0xff5014));
  flame.name = '营火';
  flame.position.copy(fire);
  flame.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 1.6);
  const warmth = new T.PointLight(0xff883b, 0, 6, 1.45);
  warmth.name = '营火暖光';
  warmth.position.copy(fire);
  warmth.position.y += 0.65;
  const clearGlow = warmth.color.clone(),
    fogGlow = new T.Color(0xffa34f);
  scene.add(flame, warmth);
  return (t, weather, player) => {
    const { wind, wet, rain, night, snow = 0, fog = 0, cloud = 0, summer = 0, autumn = 0 } = weather;
    // Fresh rain douses the bed immediately. Residual moisture slows the
    // recovery, but the white plume thins as the stones cool in the rain.
    const steam = smooth(0.12, 0.92, rain) * (0.71 + 0.29 * (1 - wet));
    const dry = 1 - smooth(0.05, 0.95, 0.64 * rain + 0.36 * wet);
    const breeze = autumn * smooth(0.28, 0.82, wind);
    const sunny = summer * (1 - night) * (1 - smooth(0.14, 0.6, cloud)) * (1 - wet);
    const heat =
      dry * (1 - smooth(0.47, 0.96, rain)) * (1 - 0.56 * snow) * (1 + 0.36 * breeze + 0.24 * sunny);
    const mist = night * smooth(0.52, 0.96, fog) * dry;
    uniforms.time.value = t;
    uniforms.wind.value = wind;
    uniforms.night.value = night;
    uniforms.fire.value = heat;
    uniforms.steam.value = steam;
    uniforms.gust.value = breeze;
    uniforms.mist.value = mist;
    uniforms.haze.value = scene.fog?.density ?? 0.016;
    const near = Math.hypot(player.x - fire.x, player.z - fire.z) < 52;
    warmth.color.copy(clearGlow).lerp(fogGlow, mist);
    warmth.distance = 6 + 3 * mist;
    warmth.intensity = near ? heat * (3.9 + 2.24 * mist + 0.56 * sin(t * 14) + 0.37 * cos(t * 17)) : 0;
    flame.visible = near && heat > 0.01;
    if (!flame.visible) return;
    for (let i = 0; i < flame.count; i++) {
      const a = i * 2.4,
        r = (i % 4) * 0.108;
      const pulse = sin(9 * t + a) * 0.14 + cos(17 * t - a) * 0.12 + breeze * 0.083 * sin(21 * t + a);
      const size = 0.21 + pulse * 0.13;
      ember.position.set(r * sin(a), -0.08, r * cos(a));
      ember.rotation.set(wind * 0.14, a, -wind * 0.39 - breeze * 0.25 + pulse * 0.75, 'ZXY');
      ember.scale.set(size, (1.11 - r * 1.57 + pulse) * heat, size);
      ember.updateMatrix();
      flame.setMatrixAt(i, ember.matrix);
    }
    flame.instanceMatrix.needsUpdate = true;
  };
}
