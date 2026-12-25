import * as T from 'three';
import { sin, cos, PI, smooth, sat } from '../../../shared/math.js';
import { grain } from '../../../world/surfaces.js';

export const townGround = () => 0;
export const pitches = [
  [-4, -15],
  [-21, -31],
  [-35, -40],
];

function progress([start, end], z) {
  return sat((z - start) / (end - start));
}

// Integer landings line up with the quarter-metre grid. Linear interpolation
// matches the climbing feet exactly across every triangle on the central trail.
export function mountainGround(x, z) {
  const d = -z;
  const rise = 8 * progress(pitches[0], z) + 9 * progress(pitches[1], z) + 5 * progress(pitches[2], z);
  const drift = smooth(4, 14, Math.abs(x)) * smooth(0, 7, d);
  return rise + drift * (0.6 * sin(x + z * 0.43) + 0.46 * cos(x * 0.91 - z * 0.39) + 0.08 * sin(2 * x + z));
}

// Along the outer horizon only, grow tall ridges with broken snow lines. The
// walkable surface stays identical to the function used by the controller.
function height(x, z, snow) {
  const border = Math.max(Math.abs(x) - (snow ? 19 : 23), z - (snow ? 17 : 19), -z - (snow ? 48 : 19));
  const base = snow ? mountainGround(x, z) : 0;
  const outside = smooth(1, 19, border);
  if (!outside) return base;
  const a = Math.atan2(x, z + (snow ? 17 : 0));
  const crest = sin(a * 9) + 0.7 * cos(a * 17) + 0.47 * sin(41 * a) + 0.18 * cos(123 * a);
  const detail = sin(0.39 * x + 0.74 * z) + 0.62 * cos(1.6 * x - 0.49 * z) + 0.18 * cos(3 * x + 4 * z);
  if (snow) {
    // Fall away into a valley after the viewing deck, leaving sky above the
    // distant summits. Add a second ridge where sunlight catches the ice.
    const brow = smooth(-30, -49, z);
    const bowl = base * (1 - outside) - 8 * outside;
    const foothills = (13 + 2.9 * crest + detail) * smooth(1, 16, border) * smooth(30, 17, border);
    const skyline = 26 + 6 * brow + 4.9 * crest + 1.6 * detail;
    const ridge = smooth(15, 39, border) * smooth(52, 39, border);
    return bowl + foothills + ridge * skyline;
  }
  return outside * (6.2 + 1.5 * crest + 0.43 * detail) * smooth(50, 22, border) - 8 * smooth(30, 47, border);
}

const frost = `
  vec4 pores=texture2D(grainTile,g.xz*.41);
  vec4 detail=texture2D(grainTile,g.xz*2.71);
  float strip=abs(g.x+.25*sin(.46*g.z));
  float path=(1.-smoothstep(2.2,2.45,strip+.21*pores.g))*(1.-smoothstep(-1.,1.,g.z));
  float grooves=smoothstep(.78,.92,cos(g.x*41.+.76*pores.b));
  float track=1.-smoothstep(.07,.13,abs(strip-1.89));
  float gleam=pow(max(0.,detail.g),15.);
  diffuseColor.rgb*=.93+.12*pores.b+.054*detail.r+.63*gleam;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.75,.86,1.)-.039*grooves-.094*track,path);
`;

const paving = `
  vec2 p=g.xz;
  vec4 pores=texture2D(grainTile,p*.72);
  vec4 relief=texture2D(grainTile,p*.23);
  float radius=length(p+vec2(0.,2.));
  vec2 uv=p*vec2(1.65,2.81)+.043*pores.rg;
  uv.x+=.5*mod(floor(uv.y),2.);
  vec2 cell=floor(uv);
  float warmth=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
  vec2 edge=abs(fract(uv)-.5);
  float grout=length(max(vec2(0.),edge-vec2(.40,.36)));
  float closeUp=1.-smoothstep(.12,.5,fwidth(uv.y));
  float seam=smoothstep(.07,.11,grout)*closeUp;
  float strip=abs(min(abs(p.x),abs(p.y+2.))-3.26);
  float band=1.-smoothstep(.22,.25,min(abs(radius-4.5),strip+max(0.,5.-radius)));
  float border=abs(length(p-vec2(0.,10.))-3.4);
  band=max(band,1.-smoothstep(.07,.1,border));
  vec3 stone=mix(vec3(.54,.412,.319),vec3(.741,.617,.51),warmth);
  vec3 verdigris=mix(vec3(.13,.286,.26),vec3(.31,.55,.51),warmth);
  float medal=step(radius,4.5)*(.22+.09*cos(8.*atan(p.x,p.y+2.)));
  vec3 tile=mix(stone,verdigris,max(medal,band));
  diffuseColor.rgb*=tile*(.86+.17*pores.g+.1*relief.b-.32*seam+.067*smoothstep(.04,.07,grout)*closeUp);
`;

export function terrain({ art, blocks }, snow = false) {
  // Keep near-ground resolution high and progressively thin out the horizon.
  const axis = (lo, hi) => {
    const grid = [];
    for (let i = -55; i < 0; i++) grid.push(lo + i);
    for (let i = lo; i < hi; i += 0.25) grid.push(i);
    for (let i = 0; i <= 55; i++) grid.push(hi + i);
    return grid;
  };
  const xs = axis(-24, 24),
    zs = axis(snow ? -49 : -20, 20);
  const g = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1).rotateX(-PI / 2);
  const { position } = g.attributes;
  const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  const tint = new T.Color(),
    rock = new T.Color(snow ? 0x678199 : 0x7cbc60);
  for (let i = 0; i < position.count; i++) {
    const x = xs[i % xs.length],
      z = zs[Math.floor(i / xs.length)];
    position.setXYZ(i, x, height(x, z, snow), z);
  }
  g.computeVertexNormals();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    const steep = 1 - g.attributes.normal.getY(i);
    const distant = smooth(19, 25, Math.max(Math.abs(x), z, -z - 29));
    const rough = 0.09 * sin(4 * x + z) + 0.086 * cos(2 * z - x);
    const shade = smooth(0.37, 0.59, steep + rough * distant);
    tint.set(snow ? 0xd6ebff : 0xffffff).lerp(rock, shade);
    if (snow) {
      const apron = smooth(3.6, 5, Math.abs(x));
      const weathering = 0.09 * apron * cos(0.8 * x + z * 0.53) + 0.035 * sin(0.86 * x + z * 0.7);
      tint.multiplyScalar(1 + weathering);
    }
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  // Give solid objects a soft contact shadow, including in moonlight.
  for (const b of blocks) {
    const rx = b.r ?? b.w / 2,
      rz = b.r ?? b.d / 2;
    const radius = snow ? 1.6 : 0.97;
    for (let j = 0; j < zs.length; j++) {
      const dz = Math.max(0, Math.abs(zs[j] - b.z) - rz * 0.81);
      if (dz > radius) continue;
      for (let i = 0; i < xs.length; i++) {
        const dx = Math.max(0, Math.abs(xs[i] - b.x) - rx * 0.81);
        if (dx > radius) continue;
        const k = i + xs.length * j,
          d = Math.hypot(dx, dz);
        const weight = 1 - 0.32 * smooth(radius, 0, d);
        color.setXYZ(k, weight * color.getX(k), weight * color.getY(k), weight * color.getZ(k));
      }
    }
  }
  g.setAttribute('color', color);
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => (snow ? 'snow' : 'cobbles');
  m.onBeforeCompile = (shader) => {
    shader.uniforms.grainTile = grain;
    shader.vertexShader =
      'varying vec3 g;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n g=position;');
    shader.fragmentShader =
      'varying vec3 g; uniform sampler2D grainTile;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' + (snow ? frost : paving),
      );
  };
  const surface = new T.Mesh(g, m);
  surface.name = snow ? '白松雪坡' : '风铃广场';
  surface.receiveShadow = true;
  art.add(surface);
}
