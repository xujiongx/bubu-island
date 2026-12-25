import * as T from 'three';
import { Sculpture } from '../render/art.js';
import { sin, cos, seed, TAU } from '../shared/math.js';
import { firstBough, sides, trunkRings } from './trunk.js';

// Paint one cutout per leaf type. Small twigs and veins stay visible up close,
// but a distant bough only needs a few triangles, including in the shadow pass.
export function sprigTexture(pine) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d'),
    rand = seed(737);
  // Solid wood and fruit use the white texel at the bottom left.
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 480, 32, 32);
  ctx.translate(256, 507);
  ctx.lineCap = 'round';
  function twig(length, width) {
    ctx.strokeStyle = '#887562';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -length);
    ctx.stroke();
  }
  twig(439, 6);
  for (let i = 0; i < 15; i++) {
    const t = i / 15,
      length = (140 + 85 * rand()) * (1 - 0.69 * t ** 3);
    ctx.save();
    ctx.translate(0, -24 - 402 * t);
    ctx.rotate((i % 2 ? 1 : -1) * (0.88 + rand() * 0.52 - 0.5 * t));
    twig(length, 3.5);
    const n = Math.ceil(length / (pine ? 3 : 12));
    for (let j = 0; j <= n; j++) {
      ctx.save();
      ctx.translate(0, (-length * j) / n);
      ctx.rotate((j % 2 ? 1 : -1) * (0.34 + rand() * 0.92));
      const l = (pine ? 36 : 44) * (0.54 + 0.46 * rand()),
        w = l * (pine ? 0.076 : 0.34),
        gray = Math.round(105 + rand() * 125 + 22 * t);
      ctx.fillStyle = 'rgb(' + gray + ',' + gray + ',' + gray + ')';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(w * 1.8, -l * 0.4, 0, -l);
      ctx.quadraticCurveTo(-w * 1.9, -l * 0.6, 0, 0);
      ctx.fill();
      if (!pine) {
        ctx.fillStyle = '#46573242';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-w * 1.9, -l * 0.6, 0, -l);
        ctx.fill();
        ctx.strokeStyle = '#fffbca6b';
        ctx.lineWidth = 0.94;
        ctx.beginPath();
        for (const side of [-1, 1])
          for (let v = 2; v < 6; v++) {
            ctx.moveTo(0, (-l * v) / 9);
            ctx.lineTo(side * w * (v === 5 ? 0.62 : 0.76), (-l * (v + 1.3)) / 9);
          }
        ctx.stroke();
      }
      ctx.strokeStyle = '#fffac975';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -l * 0.88);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  // Keep RGB weighted by coverage while generating and filtering mip levels.
  // The colour shader restores it after rejecting empty texels.
  map.premultiplyAlpha = true;
  map.anisotropy = 2;
  return map;
}

// The branch axis starts at the stem. Each bough fans out in three dimensions,
// with brighter tips, and outward normals to avoid flat, dark backs to the leaves.
function sprigs(o) {
  const uv = [];
  function add([x, y, z], angle, rise, length, width, tint) {
    const tilt = 0.35 * sin(13.4 * angle + y),
      base = o.pos.length / 3,
      dx = sin(angle),
      dz = cos(angle),
      color = new T.Color(tint);
    for (const t of [0, 1]) {
      for (const side of [-1, 1]) {
        const u = side * width * (0.38 + 0.12 * t),
          px = x + length * dx * t + u * dz,
          pz = z + length * dz * t - u * dx;
        o.pos.push(px, y + rise * t + u * tilt, pz);
        const n = new T.Vector3(px, 1.45 + t, pz).normalize();
        o.norm.push(n.x, n.y, n.z);
        const f = 0.7 + t * 0.65;
        o.col.push(color.r * f, color.g * f, color.b * f);
        uv.push(side < 0 ? 0 : 1, 0.069 + t * 0.931);
      }
    }
    o.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  return {
    add,
    geo() {
      const g = o.geo(),
        coords = new Float32Array(g.attributes.position.count * 2).fill(0.03);
      coords.set(uv, coords.length - uv.length);
      return g.setAttribute('uv', new T.BufferAttribute(coords, 2));
    },
  };
}

function trunk(o, rows) {
  for (const [i, row] of rows.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = (j * TAU) / sides + row.twist,
        r = row.radii[j],
        c = new T.Color([0x67412a, 0x80573e, 0x987253, 0x85593e][j % 4]);
      o.pos.push(r * sin(a) + row.x, row.y, r * cos(a));
      o.norm.push(sin(a), 0.05, cos(a));
      o.col.push(c.r, c.g, c.b);
      if (i) {
        const p = i * sides + j,
          q = i * sides + ((j + 1) % sides);
        o.idx.push(p - sides, q - sides, p, p, q - sides, q);
      }
    }
  }
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6;
    o.beam('beam', 0x714b32, [0, 0.56, 0], [0.69 * sin(a), -0.11, 0.69 * cos(a)], 0.17);
  }
}

export function tree(style) {
  const o = new Sculpture(),
    pine = style === 'pine',
    rand = seed({ oak: 5215, sakura: 7456, apple: 8012, pine: 1922 }[style]),
    tips = [];
  const rows = trunkRings(pine, rand);
  trunk(o, rows);
  const colors = {
    oak: [0x46774b, 0x68a044, 0x95b944, 0xb2c859],
    apple: [0x416c35, 0x609335, 0x94b63d, 0xb6c955],
    pine: [0x245d50, 0x33795c, 0x55965b, 0x78aa5d],
    sakura: [0xd07d8d, 0xffa7b1, 0xffbdcb, 0xffe2e2],
  }[style];
  const count = pine ? 54 : 17;
  for (let i = 0; i < count; i++) {
    const t = i / count,
      a = i * 2.4 + rand() * 0.39,
      y = pine ? 1.51 + 4.97 * t : firstBough + 0.32 + 1.7 * t,
      r = (pine ? 1.22 * (1 - t) : 1.52 * (1 - 0.79 * t ** 3)) * (0.82 + rand() * 0.36),
      end = [r * sin(a), y, r * cos(a)];
    if (!pine) {
      const fork = [0.48 * end[0], y - 0.14 - 0.4 * t, 0.48 * end[2]];
      o.beam('beam', 0x71523a, [0, firstBough + 0.86 * t, 0], fork, 0.13 - t * 0.065);
      o.beam('beam', 0x654631, fork, end, 0.085 - 0.047 * t);
      if (style === 'apple' && i < 12) {
        const x = end[0] * 1.32,
          z = end[2] * 1.32;
        o.beam('stem', 0x654631, end, [x, y - 0.36, z], 0.018);
        o.part('fruit', i % 2 ? 0xe44121 : 0xd43a20, x, y - 0.46, z, 0.155, 0.157, 0.155);
        o.part(
          'peb',
          0x83b438,
          x + 0.069 * cos(a),
          y - 0.271,
          z - 0.069 * sin(a),
          0.123,
          0.028,
          0.062,
          0,
          a,
          0.32,
        );
      }
    }
    tips.push({ a, t, end });
  }
  const leaves = sprigs(o);
  for (const { a, t, end } of tips) {
    const pick = () => colors[Math.min(3, Math.floor(t * 2.9 + rand() * 1.38))];
    if (pine) {
      const len = (2.16 - 1.73 * t) * (0.88 + 0.2 * rand());
      for (const side of [-1, 0, 1]) {
        leaves.add(
          [0, end[1], 0],
          a + side * 0.41,
          -len * 0.46 + rand() * 0.72 + 0.31 * t,
          len,
          len * 0.91,
          pick(),
        );
      }
    } else {
      for (let j = 0; j < 11; j++) {
        const b = a + j * 2.4,
          rise = rand() * 1.8 - 0.68 + t * 0.44;
        leaves.add(end, b, rise, 0.88 + rand() * 0.64, 1.43 + rand() * 0.68, pick());
      }
    }
  }
  const geometry = leaves.geo();
  geometry.userData.trunk = rows;
  return geometry;
}

export function shrub() {
  const o = new Sculpture(),
    leaves = sprigs(o),
    rand = seed(2523);
  for (let j = 0; j < 37; j++) {
    const t = j / 37,
      a = j * 2.4;
    leaves.add(
      [0, 0.11, 0],
      a,
      0.22 + t * 0.84 + rand() * 0.21,
      1.2 - 0.75 * t,
      1.12 - t * 0.41,
      [0x549143, 0x77a43c, 0x95ba49][Math.floor(t * 3)],
    );
  }
  return leaves.geo();
}
