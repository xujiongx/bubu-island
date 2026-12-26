import * as T from 'three';
import { cavernDepth } from '../world/vertical/profile.js';
import { TAU, cos, sin, seed, lerp } from '../shared/math.js';

// Tileable cloud density, two wave slopes, and fine grain share one mipmapped texture.
function atmosphereNoise() {
  const n = 512,
    data = new Uint8Array(n * n * 4),
    rand = seed(34877);
  const field = new Float32Array(n * n);
  for (let cells = 8, weight = 0.49; cells <= n; cells *= 2, weight *= 0.56) {
    const grid = Float32Array.from({ length: cells * cells }, () => rand() - 0.5);
    for (let y = 0; y < n; y++) {
      const v = (y * cells) / n,
        z = Math.floor(v),
        b = v - z,
        next = ((z + 1) % cells) * cells;
      for (let x = 0; x < n; x++) {
        const u = (x * cells) / n,
          j = Math.floor(u),
          a = u - j,
          k = (j + 1) % cells;
        const f = a * a * (3 - 2 * a);
        field[y * n + x] +=
          weight *
          lerp(
            lerp(grid[z * cells + j], grid[z * cells + k], f),
            lerp(grid[next + j], grid[next + k], f),
            b * b * (3 - 2 * b),
          );
      }
    }
  }
  const byte = (s) => Math.max(0, Math.min(255, 128 + s * 255));
  for (let i = 0; i < field.length; i++) {
    const x = i % n,
      row = i - x;
    data[i * 4] = byte(field[i]);
    data[i * 4 + 1] = byte(6 * (field[row + ((x + 1) % n)] - field[row + ((x + n - 1) % n)]));
    data[i * 4 + 2] = byte(
      6 * (field[(i + n) % field.length] - field[(i - n + field.length) % field.length]),
    );
    data[i * 4 + 3] = rand() * 256;
  }
  const tex = new T.DataTexture(data, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Successive ridges have different skylines and fade into the same haze as the sea.
function ridges(uniforms) {
  const vertices = [],
    indices = [],
    colors = [];
  const columns = 720,
    rows = 7;
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i <= columns; i++) {
      const a = (i * TAU) / columns,
        p = a + 3.74 * layer;
      const peak =
        0.061 +
        0.028 * layer +
        0.032 * sin(9 * p) +
        0.019 * cos(15 * p) +
        0.018 * sin(29 * p) +
        0.01 * sin(57 * p) +
        0.005 * cos(111 * p) +
        0.0025 * sin(257 * p);
      for (let j = 0; j <= rows; j++) {
        const f = j / rows,
          gully = sin(51 * p + 2 * f) + 0.34 * cos(156 * p - f);
        const r = 175 + layer * 55 + f * 21 + gully * 4;
        const k = vertices.length / 3;
        vertices.push(sin(a) * r, r * lerp(-0.023, peak, f), cos(a) * r);
        colors.push(0.42 + layer * 0.145 + 0.033 * gully, f, layer);
        if (i && j) indices.push(k, k - 1, k - rows - 2, k, k - rows - 2, k - rows - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mountains = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms,
      vertexColors: true,
      transparent: true,
      forceSinglePass: true,
      vertexShader: `varying vec3 ridge,land;
      void main(){ridge=color;land=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ridge,land;
      uniform vec3 uHaze;
      uniform sampler2D uNoise;
      uniform float uNight,uFog,uCloud;
      void main(){
        vec3 c=mix(vec3(.047,.18,.19),vec3(.055,.107,.17),ridge.z*.5);
        c*=mix(vec3(1.),vec3(.1,.14,.26),uNight);
        vec3 dir=normalize(land);
        vec2 uv=dir.xz+dir.y*vec2(.34,.16);
        float crags=texture2D(uNoise,uv*1.9).r-.5;
        float mist=texture2D(uNoise,uv*vec2(.62,.84)).r-.5;
        float haze=mix(.94,ridge.x+crags*.23,smoothstep(-.025,.088,dir.y+mist*.035));
        haze=mix(haze,1.,min(1.,uFog*1.9+.28*uCloud));
        gl_FragColor=vec4(mix(c,uHaze,haze),1.-smoothstep(.15,.43,uFog));
        #include <colorspace_fragment>
      }`,
    }),
  );
  mountains.renderOrder = -5;
  return mountains;
}

export function sky(scene) {
  const uniforms = {
    uNight: { value: 0 },
    uCloud: { value: 0 },
    uFog: { value: 0 },
    uRain: { value: 0 },
    uSnow: { value: 0 },
    uDust: { value: 0 },
    uFrost: { value: 0 },
    uSpring: { value: 0 },
    uSummer: { value: 0 },
    uAutumn: { value: 0 },
    uWinter: { value: 0 },
    uInterior: { value: 0 },
    uWind: { value: 0 },
    uWet: { value: 0 },
    uTime: { value: 0 },
    uBreeze: { value: 0 },
    uSun: { value: new T.Vector3(-43, 44, -23).normalize() },
    uNoise: { value: atmosphereNoise() },
    uHaze: { value: scene.fog.color },
  };
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec3 d;
      void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;
    uniform float uNight,uCloud,uRain,uFog,uBreeze,uSnow,uDust,uInterior;
    uniform float uSummer,uAutumn,uWinter;
    uniform vec3 uHaze,uSun;
    uniform sampler2D uNoise;
    void main(){
      vec3 v=normalize(d);
      float h=max(v.y,0.);
      float light=max(0.,dot(v,uSun));
      float veil=smoothstep(.24,1.,uCloud);
      vec3 blue=vec3(.056,.315,.73)+vec3(-.026,-.048,.075)*uSummer
        +vec3(.095,.052,-.09)*uAutumn+vec3(.145,.108,.046)*uWinter;
      vec3 zenith=mix(blue,vec3(.135,.183,.232),veil);
      vec3 c=mix(uHaze,mix(zenith,vec3(.004,.01,.052),uNight),1.-exp(-h*5.4));
      c+=vec3(1.,.78,.42)*(.28*pow(light,9.)+.71*pow(light,100.)+smoothstep(.9992,.9996,light))*(1.-uNight);
      float moon=distance(v,normalize(vec3(.122,.215,-1.)));
      c+=uNight*vec3(1.,.94,.69)*(1.-smoothstep(.029,.03,moon)+.36*exp(-19.*moon));
      // Project the sky onto a low cloud deck. A second layer shears in the wind.
      vec2 p=v.xz/(h+.074)*.105-vec2(1.,.35)*uBreeze*.011;
      float n=texture2D(uNoise,p).r;
      float fine=texture2D(uNoise,p*3.3+uBreeze*.009).r;
      n+=.32*(fine-.5);
      float cover=smoothstep(.615,.775,n+uCloud*.44);
      float shade=texture2D(uNoise,p+uSun.xz*.021).r;
      float relief=clamp(.64+(n-shade)*2.2-(n-.52)*.74,0.,1.);
      vec3 cloud=mix(vec3(.49,.64,.76),vec3(1.04,1.,.91),relief);
      cloud=mix(cloud,vec3(.16,.21,.27)+relief*.19,veil);
      cloud*=mix(vec3(1.),vec3(.07,.095,.18),uNight);
      c=mix(c,cloud,cover*smoothstep(.005,.105,h));
      c=mix(c,uHaze,clamp(uFog*(1.25-.94*h)+.13*uRain+.28*uSnow,0.,1.));
      // Low wind-blown bands cut the horizon in a sandstorm.
      float sand=smoothstep(.17,.95,n+.38*(1.-h));
      vec3 ochre=mix(uHaze,vec3(.76,.428,.159)*(1.-.84*uNight),.18+.43*h);
      c=mix(c,ochre,uDust*(.47+.44*sand));
      gl_FragColor=vec4(mix(c,uHaze,uInterior),1.);
      #include <colorspace_fragment>
    }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(360, 48, 24), mat);
  dome.renderOrder = 3;
  // The continuous world has real distant terrain. Only self-contained
  // portal landscapes use a scaled skybox with decorative mountain ridges.
  const mountains = scene.isGroup ? ridges(uniforms) : null;
  if (mountains) scene.add(mountains);
  const pts = [],
    rand = seed(580);
  for (let i = 0; i < 1350; i++) {
    const a = rand() * TAU,
      y = rand(),
      s = Math.sqrt(1 - y * y);
    pts.push(331 * sin(a) * s, 331 * y, 331 * cos(a) * s);
  }
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)),
    new T.PointsMaterial({ color: 0xfff6d3, fog: false, transparent: true, size: 1.08, depthWrite: false }),
  );
  scene.add(dome, stars);
  function update(camera, time, w) {
    dome.position.copy(camera.position);
    if (mountains) {
      mountains.position.copy(camera.position);
      mountains.visible = w.fog < 0.43;
    }
    stars.position.copy(camera.position);
    const interior = w.biome === 'cavern' ? cavernDepth(camera.position.x, camera.position.z) : 0;
    stars.material.opacity = w.night * (1 - w.cloud) * (1 - w.fog) * (1 - interior);
    stars.visible = stars.material.opacity > 0.04;
    uniforms.uInterior.value = interior;
    uniforms.uSpring.value = w.spring ?? 0;
    uniforms.uSummer.value = w.summer ?? 0;
    uniforms.uAutumn.value = w.autumn ?? 0;
    uniforms.uWinter.value = w.winter ?? 0;
    uniforms.uSnow.value = w.snow ?? 0;
    uniforms.uDust.value = w.dust ?? 0;
    uniforms.uFrost.value = w.frost ?? 0;
    uniforms.uNight.value = w.night;
    uniforms.uFog.value = w.fog;
    uniforms.uCloud.value = w.cloud;
    uniforms.uRain.value = w.rain;
    uniforms.uWind.value = w.wind;
    uniforms.uWet.value = w.wet;
    uniforms.uTime.value = time;
    uniforms.uBreeze.value = w.breeze;
  }
  return { uniforms, update };
}
