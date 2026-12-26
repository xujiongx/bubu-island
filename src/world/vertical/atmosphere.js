import * as T from 'three';
import { cos, sin, smooth } from '../../shared/math.js';
import { grain } from '../surfaces.js';
import { elevation, verticalHeight, width } from './profile.js';

export function vaultEdge(x, z) {
  return Math.min(
    z - 394 - 16 * cos(x * 0.061),
    1550 - z + 14 * sin(x * 0.08),
    width(z) * 0.62 - Math.abs(x) + 7 * cos(z * 0.068) + 3 * sin(z * 0.13),
  );
}

export function ceiling(x, z) {
  // Keep enough headroom for the longest camera arm on the cross ridges.
  const h = Math.max(elevation(z, true) + 54, verticalHeight(x, z, 16) + 42);
  return (
    h + 4.8 * sin(x * 0.03 + z * 0.07) + 3.7 * cos(0.17 * x - z * 0.037) + 1.63 * sin(0.47 * z + 0.21 * x)
  );
}

// Each edge of the vault curls upward to meet its upper surface, so that
// looking back at the entrances from a hillside reveals solid rock.
export function vault(root) {
  const n = 66,
    count = (n + 1) ** 2,
    step = 8;
  const g = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(count * 6), 3);
  g.setAttribute('position', position);
  const indices = new T.BufferAttribute(new Uint16Array(n * n * 12), 1);
  g.setIndex(indices);
  const tint = new T.Color(),
    highlight = new T.Color(0x748998);
  const colors = new T.BufferAttribute(new Float32Array(count * 6), 3);
  g.setAttribute('color', colors);
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const mesh = new T.Mesh(g, mat);
  mesh.name = '钟乳岩穹';
  mesh.frustumCulled = false;
  root.add(mesh);
  const mask = new Uint8Array(count);
  return function update(x, z) {
    mesh.visible = z > 130 && z < 1830 && Math.abs(x) < 660;
    if (!mesh.visible) return;
    let length = 0;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i,
          u = x + (i - n / 2) * step,
          v = z + (j - n / 2) * step;
        const edge = vaultEdge(u, v);
        mask[k] = edge <= 0 ? 0 : 1;
        const depth = smooth(0, 21, edge),
          h = ceiling(u, v);
        position.setXYZ(k, u, h + 9 * (1 - depth), v);
        position.setXYZ(k + count, u, h + 9 + 13 * depth, v);
        tint.set(0x46516c).lerp(highlight, 0.43 + 0.31 * cos(0.17 * h + 0.2 * u));
        colors.setXYZ(k, tint.r, tint.g, tint.b);
        colors.setXYZ(k + count, tint.r, tint.g, tint.b);
        if (!i || !j) continue;
        const a = k - n - 2,
          b = k - 1,
          c = k - n - 1;
        if (mask[a] || mask[b] || mask[c] || mask[k]) {
          indices.setXYZ(length, a, c, b);
          indices.setXYZ(length + 3, b, c, k);
          indices.setXYZ(length + 6, count + a, count + b, count + c);
          indices.setXYZ(length + 9, count + b, count + k, count + c);
          length += 12;
        }
      }
    }
    // Recalculate normals only over this neighbourhood, never stale triangles.
    indices.array.fill(0, length);
    g.setDrawRange(0, length);
    position.needsUpdate = colors.needsUpdate = indices.needsUpdate = true;
    g.computeVertexNormals();
  };
}

// Small lights have a soft halo. Larger translucent puffs pass below the sky
// terraces and drift in the breeze. One draw call also carries the cave motes.
export function haze(root) {
  const g = new T.BufferGeometry();
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, breeze: { value: 0 }, night: { value: 0 }, noiseMap: grain },
    vertexShader: `attribute vec4 light;
      varying vec4 tint;
      varying float puff;
      uniform float clock, breeze, night;
      void main() {
        vec3 p=position;
        puff=step(10.,light.w);
        float phase=p.x*.73+p.z*.91;
        float mote=1.-step(.6,light.w);
        p.y+=mote*(sin(phase+clock*.66)+.3*sin(clock*1.4));
        p.x+=mote*cos(phase+clock*.43)+puff*9.*sin(phase+breeze*.1);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(light.w*960./max(.35,-mv.z),2.,512.);
        float alpha=(1.-smoothstep(82.,227.,-mv.z))*(.72+.19*sin(phase+clock*1.2));
        tint=vec4(light.rgb*mix(vec3(1.),vec3(.21,.33,.55),night*puff),alpha);
      }`,
    fragmentShader: `varying vec4 tint;
      varying float puff;
      uniform sampler2D noiseMap;
      void main() {
        vec2 q=gl_PointCoord-.5;
        q.y*=1.+puff*.95;
        float r=length(q)*2.;
        float veil=1.-smoothstep(.04,1.,r);
        float a=.37*veil*veil;
        if(puff>.5){
          float n=texture2D(noiseMap,q*.18).b;
          a=(1.-smoothstep(.18,.99,r-.37*(n-.5)))*.71;
        }
        gl_FragColor=vec4(tint.rgb,tint.w*a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Points(g, mat);
  mesh.name = '云涛与萤光';
  mesh.frustumCulled = false;
  root.add(mesh);
  const tint = new T.Color();
  const positions = new T.BufferAttribute(new Float32Array(768 * 3), 3);
  const lights = new T.BufferAttribute(new Float32Array(768 * 4), 4);
  g.setAttribute('position', positions);
  g.setAttribute('light', lights);
  let count = 0;
  return {
    reset() {
      count = 0;
    },
    put(x, y, z, size, color) {
      if (count >= positions.count) return;
      tint.set(color);
      positions.setXYZ(count, x, y, z);
      lights.setXYZW(count++, tint.r, tint.g, tint.b, size);
    },
    flush() {
      positions.needsUpdate = lights.needsUpdate = true;
      g.setDrawRange(0, count);
    },
    animate(t, weather) {
      mat.uniforms.clock.value = t;
      mat.uniforms.breeze.value = weather.breeze ?? t;
      mat.uniforms.night.value = weather.night ?? 0;
    },
  };
}
