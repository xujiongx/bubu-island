import * as T from 'three';
import { Sculpture } from '../render/art.js';
import { sin, cos, seed, TAU } from '../shared/math.js';
import { firstBough, sides, trunkRings } from './trunk.js';

// Paint one cutout per leaf type. Small twigs and veins stay visible up close,
// but a distant bough only needs a few triangles, including in the shadow pass.
export function sprigTexture(pine, cherry = false) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d'),
    rand = seed(737);
  // Solid wood and fruit use the white texel at the bottom left.
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 480, 32, 32);
  ctx.translate(256, 477);
  ctx.lineCap = 'round';
  function twig(length, width) {
    ctx.strokeStyle = cherry ? '#533c35' : '#887562';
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
    const n = Math.ceil(length / (pine ? 3 : cherry ? 18 : 12));
    for (let j = 0; j <= n; j++) {
      ctx.save();
      ctx.translate(0, (-length * j) / n);
      ctx.rotate((j % 2 ? 1 : -1) * (0.34 + rand() * 0.92));
      if (cherry) {
        // Small clusters of five notched petals, with anthers and dark centres.
        twig(18, 2);
        ctx.translate(0, -18);
        ctx.scale(0.68 + rand() * 0.48, 0.39 + rand() * 0.69);
        const blush = Math.floor(132 + 123 * rand());
        for (let p = 0; p < 5; p++) {
          ctx.rotate(TAU / 5);
          ctx.fillStyle = 'rgb(255,' + blush + ',' + (blush + 12) + ')';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-12, -9, -10, -24, -2, -20);
          ctx.lineTo(0, -17);
          ctx.bezierCurveTo(7, -28, 15, -12, 0, 0);
          ctx.fill();
          ctx.fillStyle = '#c15462';
          ctx.fillRect(-1, -7, 2, 7);
          ctx.fillStyle = '#ffe884';
          ctx.fillRect(-1.5, -9, 3, 3);
        }
        ctx.restore();
        continue;
      }
      const l = (pine ? 36 : 44) * (0.54 + 0.46 * rand()),
        w = l * (pine ? 0.076 : 0.34),
        gray = Math.round(116 + rand() * 112 + 22 * t);
      const blade = ctx.createLinearGradient(-w, 0, w * 0.72, -l);
      blade.addColorStop(0, 'rgb(' + gray * 0.54 + ',' + gray * 0.68 + ',' + gray * 0.57 + ')');
      blade.addColorStop(0.46, 'rgb(' + gray + ',' + gray + ',' + gray + ')');
      blade.addColorStop(1, 'rgb(' + (gray + 39) + ',' + (gray + 23) + ',' + gray * 0.79 + ')');
      ctx.fillStyle = blade;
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
  map.anisotropy = 4;
  return map;
}

// The branch axis starts at the stem. Each bough fans out in three dimensions,
// with brighter tips, and outward normals to avoid flat, dark backs to the leaves.
export function sprigs(o, detailed) {
  const uv = [];
  function add([x, y, z], angle, rise, length, width, tint) {
    const tilt = 0.52 * sin(13.4 * angle + y),
      base = o.pos.length / 3,
      dx = sin(angle),
      dz = cos(angle),
      color = new T.Color(tint);
    // The central twig arches out above its leaves. Vary the twist along
    // the shoot to reveal both flanks even from directly below.
    for (const t of detailed ? [0, 1, 0.46] : [0, 1]) {
      for (const side of t === 0.46 ? [0] : [-1, 1]) {
        const u = side * width * (0.38 + 0.12 * t),
          fold = side ? 0 : width * (0.12 + 0.05 * cos(angle * 8 + y)),
          px = x + length * dx * t + u * dz - fold * tilt * dz,
          pz = z + length * dz * t - u * dx + fold * tilt * dx;
        o.pos.push(px, y + rise * t + u * tilt * (0.5 + t) + fold, pz);
        const n = new T.Vector3(
          px + side * 0.45 * dz,
          1.18 + t + fold * 2.4,
          pz - side * 0.45 * dx,
        ).normalize();
        o.norm.push(n.x, n.y, n.z);
        const f = 0.6 + t * 0.78 + fold * 0.76;
        o.col.push(color.r * f, color.g * f, color.b * f);
        uv.push(0.5 + 0.5 * side, 0.069 + t * 0.931);
      }
    }
    if (detailed)
      for (const [a, b] of [
        [0, 2],
        [2, 3],
        [3, 1],
        [1, 0],
      ])
        o.idx.push(base + a, base + b, base + 4);
    else o.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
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

// Hand-picked and falling fruit share the same silhouette as the crown.
function appleBody(o, x, y, z, a, detailed, color) {
  const offset = o.pos.length;
  o.part(detailed ? 'orb' : 'fruit', color, x, y, z, 0.155, 0.157, 0.155);
  for (let k = offset; k < o.pos.length; k += 3) {
    const h = (o.pos[k + 1] - y) / 0.157;
    const round =
      (1 + 0.17 * h + 0.12 * h * h) * (1 + 0.033 * cos(Math.atan2(o.pos[k] - x, o.pos[k + 2] - z) * 5));
    o.pos[k] = x + (o.pos[k] - x) * round;
    o.pos[k + 2] = z + (o.pos[k + 2] - z) * round;
    o.pos[k + 1] -= 0.033 * Math.pow(h, 11);
    o.col[k] *= 1 + 0.42 * h;
    o.col[k + 1] += 0.19 * Math.max(0, h);
  }
  o.part('peb', 0x83b438, x + 0.069 * cos(a), y + 0.189, z - 0.069 * sin(a), 0.123, 0.028, 0.062, 0, a, 0.32);
}
export function looseApple() {
  const o = new Sculpture();
  o.beam('stem', 0x654631, [0, 0.1, 0], [-0.03, 0.25, 0], 0.017);
  appleBody(o, 0, 0, 0, 0, true, 0xee4a22);
  return o.geo();
}

// Each tint channel keeps its original magnitude. Its sign hides one fruit
// group for this tree only, even as the stand switches between shared LODs.
export function setAppleStock(mesh, index, remaining) {
  const tint = mesh.instanceColor;
  tint.setXYZ(
    index,
    Math.abs(tint.getX(index)) * (remaining >= 1 ? 1 : -1),
    Math.abs(tint.getY(index)) * (remaining >= 2 ? 1 : -1),
    Math.abs(tint.getZ(index)) * (remaining >= 3 ? 1 : -1),
  );
  tint.needsUpdate = true;
}

export function tree(style, detailed = true) {
  const o = new Sculpture(),
    pine = style === 'pine',
    rand = seed({ oak: 5215, sakura: 7456, apple: 8012, pine: 1922 }[style]),
    fruit = [],
    tips = [];
  const rows = trunkRings(pine, rand);
  trunk(o, rows);
  const colors = {
    oak: [0x386240, 0x629044, 0x91b64c, 0xb8cc71],
    apple: [0x335735, 0x588837, 0x8eb749, 0xb3c856],
    pine: [0x255042, 0x2e6b4c, 0x488357, 0x73a568],
    sakura: [0xc6889a, 0xf4c5d4, 0xffdae3, 0xffeff0],
  }[style];
  const count = pine ? 54 : 17;
  for (let i = 0; i < count; i++) {
    const t = i / count,
      a = i * 2.4 + rand() * 0.39,
      y = pine ? 1.51 + 4.97 * t : firstBough + 0.19 + 2.04 * t + 0.28 * sin(i * 3.51),
      r = (pine ? 1.22 * (1 - t) : 1.52 * (1 - 0.79 * t ** 3)) * (0.82 + rand() * 0.36),
      end = [r * sin(a), y, r * cos(a)];
    if (pine) {
      if (detailed && i % 3 === 0)
        o.beam('stem', 0x593a23, [0, y, 0], [end[0], y - 0.32 * (1 - t), end[2]], 0.052 * (1 - 0.77 * t));
    } else {
      const fork = [0.48 * end[0], y - 0.14 - 0.4 * t, 0.48 * end[2]];
      o.beam('beam', 0x71523a, [0, firstBough + 0.86 * t, 0], fork, 0.13 - t * 0.065);
      o.beam('beam', 0x654631, fork, end, 0.085 - 0.047 * t);
      if (style === 'apple' && i < 12) {
        const x = end[0] * 1.32,
          z = end[2] * 1.32;
        const start = o.pos.length / 3;
        o.beam('stem', 0x654631, end, [x, y - 0.36, z], 0.018);
        appleBody(o, x, y - 0.46, z, a, detailed, i % 2 ? 0xee4a22 : 0xd83b23);
        fruit.push({ point: [x, y - 0.46, z], angle: Math.atan2(x, z), start, end: o.pos.length / 3 });
      }
    }
    tips.push({ a, t, end });
  }
  const leaves = sprigs(o, detailed);
  for (const { a, t, end } of tips) {
    const pick = () => colors[Math.min(3, Math.floor(t * 2.9 + rand() * 1.38))];
    if (pine) {
      const len = (2.16 - 1.73 * t) * (0.88 + 0.2 * rand());
      for (const side of [-1, 0, 1]) {
        leaves.add(
          [0, end[1], 0],
          a + side * 0.41,
          -len * 0.53 + rand() * 0.77 + 0.54 * t,
          len,
          len * 0.91,
          pick(),
        );
      }
    } else {
      for (let j = 0; j < 11; j++) {
        const b = a + j * 2.4,
          rise = rand() * 1.87 - 0.88 + t * 0.59;
        leaves.add(end, b, rise, 0.88 + rand() * 0.64, 1.43 + rand() * 0.68, pick());
      }
    }
  }
  const geometry = leaves.geo();
  if (fruit.length) {
    // Spread each group around the crown so it is visible from either side.
    fruit.sort((a, b) => a.angle - b.angle);
    geometry.userData.fruit = fruit.map(({ point }) => point);
    // Three points in the white swatch tag whole apples, including their
    // stems and leaves. Anchor i belongs to group i % 3 in both LODs.
    for (const [i, { start, end }] of fruit.entries()) {
      const tag = 0.01 + (i % 3) * 0.004;
      for (let j = start; j < end; j++) geometry.attributes.uv.setX(j, tag);
    }
  }
  geometry.userData.trunk = rows;
  geometry.userData.guide = style;
  geometry.userData.cherry = style === 'sakura';
  return geometry;
}

export function shrub(detailed = true) {
  const o = new Sculpture(),
    leaves = sprigs(o, detailed),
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
  const geometry = leaves.geo();
  geometry.userData.guide = 'shrub';
  return geometry;
}
