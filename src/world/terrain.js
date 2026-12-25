import * as T from 'three';
import { half, N, step, ground, road } from './land.js';
import { seed, lerp, sat, smooth, sin, cos, TAU } from '../shared/math.js';

// Paint the landscape once in world coordinates. All the shading below is procedural.
export function terrain(scene, ambientShadows) {
  const size = 2048,
    canvas = document.createElement('canvas'),
    scale = size / (2 * half);
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'),
    img = ctx.createImageData(size, size),
    data = img.data;
  const rand = seed(986);
  for (let i = 0, v = 0; v < size; v++) {
    const z = v / scale - half;
    for (let u = 0; u < size; u++, i += 4) {
      const x = u / scale - half,
        h = ground(x, z);
      const noise = rand() - 0.5,
        rough =
          sin(0.84 * x + z * 0.94) * cos(1.33 * z - 0.61 * x) * 0.14 +
          sin(3.9 * x + 2 * z) * cos(3.1 * z - x) * 0.09;
      const p = sat(
        0.47 +
          0.22 * sin(0.23 * x + 0.16 * z) +
          0.23 * cos(0.32 * x - 0.53 * z) +
          rough +
          0.14 * cos(x * 1.43 + z * 0.5) +
          0.2 * noise,
      );
      const hill = smooth(3, 9, h),
        gold = smooth(39, 60, z) * smooth(1, 20, x) * smooth(50, 32, x);
      let r = lerp(111, 176, p) - hill * 32 + gold * 32,
        g = lerp(181, 210, p) - hill * 24,
        b = lerp(69, 86, p) + hill * 10;
      const beach = smooth(
        0.77,
        0.19,
        h + rough * 0.78 + noise * 0.075 - 0.86 * smooth(60, 82, x) - 0.53 * smooth(64, 85, z),
      );
      const path = smooth(0.32, -0.38, road(x, z) + rough * 0.52 + noise * 0.19) * smooth(0.2, 0.85, h);
      const d = Math.max(path, beach),
        grit = noise * 12 + rough * 19 + 4 * cos(x * 0.85 + z * 1.2);
      r = lerp(r, 237 + grit + beach * 10, d);
      g = lerp(g, 194 + grit + beach * 23, d);
      b = lerp(b, 124 + grit + beach * 40, d);
      const wet = smooth(0.12, -0.16, h);
      data[i] = lerp(r, 93, wet);
      data[i + 1] = lerp(g, 188, wet);
      data[i + 2] = lerp(b, 177, wet);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.scale(scale, scale);
  ctx.translate(half, half);
  const flecks = ['#fff4c4a1', '#bf81405e', '#ffecbca6', '#ce924d47'];
  for (let i = 0; i < 90000; i++) {
    let x = rand() * 188 - 94,
      z = rand() * 188 - 94;
    if (ground(x, z) < 0.1) continue;
    const path = road(x, z) < 0.04;
    ctx.fillStyle = path ? flecks[i % 4] : i % 2 ? '#537b231c' : '#ffff991e';
    ctx.beginPath();
    ctx.ellipse(x, z, 0.045 + rand() * 0.16, 0.03 + rand() * 0.068, rand() * 1.5 - 0.7, 0, TAU);
    ctx.fill();
  }
  for (const [x, z, r, k = 0.44, rz = r] of ambientShadows) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(r, rz);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, 'rgba(49,64,36,' + k + ')');
    grad.addColorStop(0.55, 'rgba(65,80,48,' + k * 0.54 + ')');
    grad.addColorStop(1, 'rgba(42,74,50,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  const mat = new T.MeshLambertMaterial({ map: tex });
  const surface = new T.PlaneGeometry(half * 2, half * 2, N, N).rotateX(-Math.PI / 2);
  const { position, uv } = surface.attributes;
  const depths = new Uint8Array((N + 1) ** 2);
  for (let i = 0; i < position.count; i++) {
    const y = ground(position.getX(i), position.getZ(i));
    position.setY(i, y);
    uv.setY(i, 1 - uv.getY(i));
    depths[i] = sat((y + 3) / 4) * 255;
  }
  surface.computeVertexNormals();
  for (let v = 0; v < N; v += 53)
    for (let u = 0; u < N; u += 53) {
      const geo = new T.BufferGeometry(),
        idx = [];
      for (let i = v; i < v + 53; i++)
        for (let j = u; j < u + 53; j++) {
          const a = i * (N + 1) + j,
            b = a + N + 1;
          if (depths[a] + depths[b] + depths[a + 1] + depths[b + 1] < 570) continue;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      if (!idx.length) continue;
      geo.setIndex(idx);
      for (const [key, value] of Object.entries(surface.attributes)) geo.setAttribute(key, value);
      geo.boundingSphere = new T.Sphere(
        new T.Vector3((u + 26.5) * step - half, 3, (v + 26.5) * step - half),
        21,
      );
      const patch = new T.Mesh(geo, mat);
      patch.receiveShadow = true;
      scene.add(patch);
    }
  // Extend the depth field eastwards for the shallows and foam around Star Shell Island.
  const width = N + 1 + 88;
  const ocean = new Uint8Array(width * (N + 1));
  for (let v = 0; v <= N; v++) {
    ocean.set(depths.subarray(v * (N + 1), (v + 1) * (N + 1)), v * width);
    for (let u = N + 1; u < width; u++)
      ocean[v * width + u] = sat((ground(u * step - half, v * step - half) + 3) / 4) * 255;
  }
  const map = new T.DataTexture(ocean, width, N + 1, T.RedFormat);
  map.needsUpdate = true;
  map.minFilter = map.magFilter = T.LinearFilter;
  const waterMat = new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { now: { value: 0 }, tide: { value: 1 } }]),
    fog: true,
    vertexShader: `
    varying vec2 pos;
    #include <fog_pars_vertex>
    void main(){
      pos=position.xz;
      vec4 mvPosition=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader: `
    varying vec2 pos;
    uniform sampler2D depths;
    uniform float now,tide;
    #include <fog_pars_fragment>
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.37,73.83)))*14857.96);}
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
    }
    void main(){
      float d=3.-texture2D(depths,(pos*2.+212.5)/vec2(513.,425.)).r*4.;
      vec2 p=pos*vec2(.94,3.2)+vec2(now*.36,now*.58);
      float w=noise(p+sin(p.yx*.78+now)*.25);
      float v=noise(vec2(p.x*.65,p.y*.39)-now*.7);
      vec3 c=mix(vec3(.27,.89,.78),vec3(.019,.51,.65),smoothstep(.0,2.45,d+.42*v));
      c+=vec3(.055,.075,.082)*v+vec3(.039,.044,.045)*smoothstep(.54,.6,w);
      float ripples=smoothstep(.884,.944,w+v*.055);
      c=mix(c,vec3(.91,1.,.99),.79*ripples);
      float wave=.046*sin(4.*pos.x-now*1.3+pos.y)+.03*sin(pos.y*9.+now);
      c=mix(c,vec3(.88,1.,.94),.9*(1.-smoothstep(.03,.08,d+wave)));
      c=mix(c,vec3(.77,.97,1.),.58*smoothstep(.12,.16,d+wave)*(1.-smoothstep(.17,.195,d+wave)));
      gl_FragColor=vec4(c*vec3(tide,tide,.4+.6*tide),1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
  });
  waterMat.uniforms.depths = { value: map };
  const sea = new T.Mesh(new T.PlaneGeometry(570, 570, 1, 1).rotateX(-Math.PI / 2), waterMat);
  scene.add(sea);
  return (t, light) => {
    waterMat.uniforms.now.value = t;
    waterMat.uniforms.tide.value = light;
  };
}
