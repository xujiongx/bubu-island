import { lerp, seed, smooth } from '../../shared/math.js';
import { outlying, sample, worldLimit, worldSites } from '../../world/frontier.js';
import { ground } from '../../world/land.js';
import { bridge, crossing, flights, halfStep, width } from '../../world/vertical/profile.js';
import { disk, poly } from './cartography.js';

export const worldView = { x: 0, z: 0, range: worldLimit };

const interval = 20;
const paper = '#fff5cf';
const ink = '#20525c';

// Sample the overview at 32 m and refine down to the same two-metre grid
// and triangle diagonals as the walkable surface. Overscan for shared normals.
function relief(ctx, cx, cz, range, n, spacing) {
  const step = (range * 2) / n;
  const stride = n + 3,
    count = stride * stride;
  const height = new Float32Array(count);
  const red = new Uint8ClampedArray(count),
    green = new Uint8ClampedArray(count),
    blue = new Uint8ClampedArray(count);
  const tunnel = new Uint8Array(count);
  const s = {};
  for (let j = 0; j < stride; j++) {
    for (let i = 0; i < stride; i++) {
      const x = cx - range + (i - 1) * step,
        z = cz - range + (j - 1) * step;
      const k = j * stride + i;
      sample(x, z, s);
      const h = outlying(x, z) ? s.height : ground(x, z);
      height[k] = h;
      const high = smooth(22, 83, h);
      let r = 186 - 65 * high - 78 * s.forest,
        g = 196 - 29 * high - 40 * s.forest,
        b = 109 - 12 * high - 5 * s.forest;
      r = lerp(lerp(lerp(r, 137, s.marsh), 235, s.dry), 207, s.ice);
      g = lerp(lerp(lerp(g, 174, s.marsh), 178, s.dry), 226, s.ice);
      b = lerp(lerp(lerp(b, 124, s.marsh), 101, s.dry), 224, s.ice);
      if (s.zone) {
        const d = Math.abs(z),
          radius = width(d);
        const edge = smooth(radius, radius * 0.57, Math.abs(x)) * smooth(1780, 1470, d) * smooth(230, 290, d);
        const depth = smooth(22, -180, h);
        const underground = s.zone === 'cavern';
        tunnel[k] = Number(underground);
        r = lerp(r, underground ? 116 - 21 * depth : 150 + 37 * high, edge);
        g = lerp(g, underground ? 144 - 49 * depth : 204 + 18 * high, edge);
        b = lerp(b, underground ? 159 - 17 * depth : 203 + 24 * high, edge);
      }
      const beach = s.zone ? 0 : smooth(4.7, 0.28, h) * (1 - 0.91 * s.marsh);
      const stain = (s.shade - 0.5) * 29;
      red[k] = lerp(r, 244, beach) + stain;
      green[k] = lerp(g, 217, beach) + stain;
      blue[k] = lerp(b, 159, beach) + stain;
    }
  }
  for (let j = 1; j <= n + 1; j++) {
    for (let i = 1; i <= n + 1; i++) {
      const k = j * stride + i;
      const slope = (height[k + 1] - height[k - 1] + height[k + stride] - height[k - stride]) / step;
      const light = Math.max(-41, Math.min(32, slope * 47));
      red[k] += light;
      green[k] += light;
      blue[k] += light * 0.71;
    }
  }
  const size = ctx.canvas.width,
    pixels = size / n;
  const image = ctx.createImageData(size, size),
    data = image.data;
  const grain = seed(1685);
  // Interpolate a triangle from its right angle. Trace the surf and isolines
  // after interpolation so neither becomes a chunky band on a steep slope.
  for (let j = 0, offset = 0; j < size; j++) {
    const row = (Math.floor(j / pixels) + 1) * stride + 1,
      v = (j % pixels) / pixels;
    for (let i = 0; i < size; i++, offset += 4) {
      const u = (i % pixels) / pixels,
        k = row + Math.floor(i / pixels);
      const lower = u + v > 1;
      const a = lower ? k + stride + 1 : k,
        b = k + 1,
        c = k + stride;
      const p = Math.abs(1 - u - v),
        q = lower ? 1 - v : u,
        t = lower ? 1 - u : v;
      const h = height[a] * p + height[b] * q + height[c] * t;
      let fleck = grain() * 12 - 6;
      if (h < 0 && !tunnel[a]) {
        const shallow = smooth(-7.5, 0, h);
        const foam = 65 * smooth(-0.46, 0, h) + 22 * smooth(0.35, 0, Math.abs(h + 1.29));
        data[offset] = 44 + 87 * shallow + foam + fleck;
        data[offset + 1] = 128 + 80 * shallow + foam + fleck;
        data[offset + 2] = 150 + 39 * shallow + foam + fleck;
      } else {
        const line = Math.round(h / spacing);
        const slope = Math.max(Math.abs(height[b] - height[a]), Math.abs(height[c] - height[a]));
        const width = Math.min(spacing * 0.38, slope / pixels);
        // A level campsite at exactly the contour elevation must retain its fill.
        if (width > 0.04) fleck -= (line % 5 ? 19 : 35) * smooth(width, 0, Math.abs(line * spacing - h));
        data[offset] = red[a] * p + red[b] * q + red[c] * t + fleck;
        data[offset + 1] = green[a] * p + green[b] * q + green[c] * t + fleck;
        data[offset + 2] = blue[a] * p + blue[b] * q + blue[c] * t + fleck * 0.78;
      }
      data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function waves(ctx, x, z, r) {
  ctx.strokeStyle = '#c4f6e1a0';
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.moveTo(x - r, z);
  ctx.quadraticCurveTo(x - r * 0.44, z + r * 0.46, x, z);
  ctx.quadraticCurveTo(x + r * 0.44, z + r * 0.46, x + r, z);
  ctx.stroke();
}

function fir(ctx, x, z, r, snowy) {
  disk(ctx, x + 0.19 * r, z + 0.16 * r, r * 0.77, '#25473a44');
  poly(
    ctx,
    [
      [x - r, z],
      [x - 0.4 * r, z - r],
      [x - 0.72 * r, z - r],
      [x, z - 2.42 * r],
      [x + 0.72 * r, z - r],
      [x + 0.4 * r, z - r],
      [x + r, z],
    ],
    '#245952',
  );
  poly(
    ctx,
    [
      [x - 0.76 * r, z - 0.13 * r],
      [x, z - 2.1 * r],
      [x + 0.2 * r, z - 0.47 * r],
    ],
    snowy ? '#d9eee7' : '#6fa060',
  );
}

function peak(ctx, x, z, r) {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(r, r);
  poly(
    ctx,
    [
      [-1.21, 0],
      [-0.65, -0.58],
      [0, -1.51],
      [0.68, -0.52],
      [1.15, 0],
    ],
    '#8ca5ab',
    '#52717d',
    0.08,
  );
  poly(
    ctx,
    [
      [-1.01, -0.05],
      [-0.01, -1.36],
      [-0.25, -0.56],
      [-0.19, -0.47],
    ],
    '#d4e4db',
  );
  poly(
    ctx,
    [
      [-0.69, -0.62],
      [0, -1.47],
      [0.63, -0.59],
      [0.19, -0.8],
      [0.06, -0.52],
      [-0.23, -0.83],
    ],
    '#fffdf3',
  );
  ctx.restore();
}

function sketch(ctx) {
  const rand = seed(87602),
    s = {};
  for (let j = 0; j < 60; j++) {
    for (let i = 0; i < 60; i++) {
      const x = ((i + rand()) / 30 - 1) * worldLimit;
      const z = ((j + rand()) / 30 - 1) * worldLimit;
      if (worldSites.some((site) => (x - site.x) ** 2 + (z - site.z) ** 2 < 154 ** 2)) continue;
      sample(x, z, s);
      if (s.height < -0.6 && !s.zone) {
        if (rand() < 0.32) waves(ctx, x, z, 18 + 39 * rand());
      } else if (s.biome === 'forest' && rand() < 0.68) {
        fir(ctx, x, z, 35 + rand() * 19, false);
        if (rand() < 0.55) fir(ctx, x + 53, z + 12, 31, false);
      } else if (s.biome === 'alpine' && s.height > 137 && rand() < 0.17) {
        peak(ctx, x, z, 61 + 34 * rand());
      } else if (s.biome === 'swamp' && rand() < 0.43) {
        for (const side of [-1, 0, 1]) {
          ctx.strokeStyle = '#4c7964';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(x + side * 12, z);
          ctx.lineTo(x + side * 27, z - 41 + 14 * Math.abs(side));
          ctx.stroke();
        }
        waves(ctx, x, z, 38);
      } else if (s.biome === 'desert' && rand() < 0.28) {
        ctx.beginPath();
        ctx.moveTo(x - 81, z);
        ctx.quadraticCurveTo(x - 22, z - 13, x, z - 51);
        ctx.quadraticCurveTo(x + 25, z - 11, x + 74, z);
        ctx.quadraticCurveTo(x + 12, z - 8, x - 81, z);
        ctx.fillStyle = '#f8dda6';
        ctx.fill();
        poly(
          ctx,
          [
            [x, z - 51],
            [x + 38, z - 15],
            [x + 9, z - 7],
          ],
          '#be7d4a',
        );
      } else if (s.biome === 'cavern' && Math.abs(x) > 95 && rand() < 0.27) {
        poly(
          ctx,
          [
            [x - 26, z - 4],
            [x - 22, z - 63],
            [x + 4, z - 89],
            [x + 24, z - 52],
            [x + 19, z],
          ],
          '#89dfd1',
          '#445678',
          7,
        );
        poly(
          ctx,
          [
            [x - 20, z - 61],
            [x + 4, z - 89],
            [x - 2, z - 11],
          ],
          '#dcf2eb',
        );
      }
    }
  }
}

// The compass and bar are in world units: the two segments each span 500 m.
function key(ctx) {
  ctx.save();
  ctx.translate(-3400, -3210);
  ctx.font = 'bold 266px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = paper;
  ctx.fillText('N', 0, -382);
  disk(ctx, 0, 0, 256, '#19556966', paper, 15);
  disk(ctx, 0, 0, 209, '#286a7800', '#ffe6ab99', 6);
  for (let i = 0; i < 8; i++) {
    const length = i % 2 ? 187 : 337;
    const w = i % 2 ? 55 : 91;
    poly(
      ctx,
      [
        [-w, -w],
        [0, -length],
        [w, -w],
        [0, 0],
      ],
      i === 0 ? '#ea805a' : paper,
      ink,
      11,
    );
    poly(
      ctx,
      [
        [0, 0],
        [0, -length],
        [w, -w],
      ],
      '#163c4d52',
    );
    ctx.rotate(Math.PI / 4);
  }
  disk(ctx, 0, 0, 60, '#ffc46c', ink, 12);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = '#144854';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.font = 'bold 223px system-ui, sans-serif';
  ctx.fillStyle = paper;
  ctx.textAlign = 'center';
  ctx.fillText('1 公里', -3140, 3490);
  ctx.fillRect(-3640, 3590, 1000, 86);
  ctx.fillStyle = ink;
  ctx.fillRect(-3140, 3603, 486, 60);
  ctx.textAlign = 'right';
  ctx.fillStyle = paper;
  ctx.fillText('等高距 ' + interval + ' 米', 3670, 3680);
  ctx.restore();
}

function stairways(ctx, x, z, localRange) {
  if (Math.abs(x) > localRange + crossing.end) return;
  ctx.fillStyle = '#e8bf83';
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(1, sign);
    ctx.fillRect(-1.8, 146, 3.6, 100);
    const deck = sign < 0 ? '#fff8d5' : '#a1c2c1';
    const edge = sign < 0 ? '#b7884e' : '#515479';
    if (Math.abs(sign * z - crossing.distance) <= localRange + crossing.halfWidth) {
      const { island, distance, halfWidth, start, end } = crossing;
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = edge;
        ctx.fillRect(start, distance - halfWidth, end - start, 2 * halfWidth);
        ctx.fillStyle = deck;
        ctx.fillRect(start, distance - halfWidth + 0.4, end - start, 2 * halfWidth - 0.8);
        disk(ctx, island, distance, 11, deck, edge, 0.68);
        ctx.restore();
      }
    }
    for (const [start, end] of flights) {
      if (sign * z < start - localRange || sign * z > end + localRange) continue;
      ctx.fillStyle = deck;
      ctx.fillRect(-halfStep, start, 2 * halfStep, end - start);
      ctx.fillStyle = edge;
      for (let d = start; d < end; d += 2) ctx.fillRect(-halfStep, d, 2 * halfStep, 0.35);
    }
    ctx.restore();
  }
  ctx.fillStyle = '#dab688';
  ctx.fillRect(-bridge.halfWidth, bridge.start, bridge.halfWidth * 2, bridge.end - bridge.start);
}

// Outlying props are streamed in and out independently of the paper relief.
// Project their current collision footprints instead of inventing map-only trees.
function nearby(ctx, blocks, x, z, range) {
  const s = {};
  for (const block of blocks) {
    const [u, v, radius, top, crown, base, box] = block;
    if (Math.abs(x - u) > range || Math.abs(z - v) > range || !outlying(u, v)) continue;
    if (crown) {
      if ((top - base) / crown > 3) fir(ctx, u, v, crown, top > 120);
      else {
        const r = crown * 0.77;
        disk(ctx, u + 0.44, v + 0.34, r, '#264f3f55');
        disk(ctx, u, v, r, '#3c744d', '#235f4c', 0.3);
        disk(ctx, u - 0.18 * r, v - 0.28 * r, r * 0.69, '#85ad58');
        disk(ctx, u - 0.38 * r, v - 0.53 * r, r * 0.31, '#c0d574');
      }
    } else if (box) {
      ctx.save();
      ctx.translate(u, v);
      ctx.rotate(-box.yaw);
      ctx.fillStyle = '#835e45';
      ctx.fillRect(-box.hx, -box.hz, 2 * box.hx, 2 * box.hz);
      ctx.restore();
    } else if (radius >= 0.16) {
      sample(u, v, s);
      if (radius < 0.6 && top > s.height + 1.25 && (s.biome === 'desert' || s.biome === 'ocean')) {
        disk(ctx, u, v, radius * 2.45, '#347356');
        disk(ctx, u - 0.61 * radius, v - 0.83 * radius, radius * 1.45, '#87bf69');
      } else {
        disk(ctx, u, v, radius, '#76695e');
        disk(ctx, u - 0.16 * radius, v - 0.23 * radius, radius * 0.68, '#dccaa4');
      }
    }
  }
}

// A 256 px tile at the next power-of-two level covers half the distance.
// Only allocate tiles intersecting the viewport. Keep a small reuse margin for
// a drag followed by a pan back. The base chart stays available at all times.
const cacheSize = 36;
export function visibleTiles(view) {
  const level = Math.min(64, 2 ** Math.floor(Math.log2(view.scale)));
  const span = worldLimit / (2 * level);
  const tiles = [];
  if (level < 2) return tiles;
  for (let j = Math.floor((view.z - view.range) / span); j < (view.z + view.range) / span; j++) {
    for (let i = Math.floor((view.x - view.range) / span); i < (view.x + view.range) / span; i++) {
      const x = (i + 0.5) * span,
        z = (j + 0.5) * span;
      tiles.push({
        x,
        z,
        span,
        level,
        id: [level, i, j].join('/'),
        distance: (x - view.x) ** 2 + (z - view.z) ** 2,
      });
    }
  }
  return tiles.sort((a, b) => a.distance - b.distance);
}

function createDetail() {
  const cache = new Map();
  let queue = [],
    scheduled = false;
  function build(view) {
    scheduled = false;
    if (!queue.length || view.scale < 2) return;
    const deadline = performance.now() + 6;
    while (queue.length) {
      const { id, x, z, span, level } = queue.shift();
      let base;
      if (cache.size === cacheSize) {
        const oldest = cache.keys().next().value;
        base = cache.get(oldest);
        cache.delete(oldest);
      } else {
        base = document.createElement('canvas');
        base.width = base.height = 256;
      }
      relief(base.getContext('2d'), x, z, span / 2, Math.min(64, span / 2), level >= 16 ? 2 : interval);
      cache.set(id, base);
      if (performance.now() >= deadline) break;
    }
    view.redraw();
  }
  return (ctx, view) => {
    // New gestures replace the pending list. Snap shared edges to whole canvas
    // pixels so neighbouring images don't expose a line of the old relief.
    queue = [];
    if (!view || view.scale < 2) return;
    const size = ctx.canvas.width;
    const px = (offset) => Math.round(size * (0.5 + offset / (2 * view.range)));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const tile of visibleTiles(view)) {
      const { id, span, x, z } = tile;
      const base = cache.get(id);
      if (!base) {
        queue.push(tile);
        continue;
      }
      cache.delete(id);
      cache.set(id, base);
      const a = px(x - view.x - span / 2),
        b = px(z - view.z - span / 2);
      ctx.drawImage(base, a, b, px(x - view.x + span / 2) - a, px(z - view.z + span / 2) - b);
    }
    ctx.restore();
    if (queue.length && !scheduled) {
      scheduled = true;
      requestAnimationFrame(() => build(view));
    }
  };
}

export function createExpeditionChart(blocks = []) {
  const detail = createDetail();
  let atlas, local, cx, cz, extent;
  return (ctx, small, { x, z }, view) => {
    if (small) {
      const range = view?.range ?? 55;
      const radius = range <= 56 ? 80 : 144;
      if (extent !== radius || Math.max(Math.abs(x - cx), Math.abs(z - cz)) > radius - range - 1) {
        if (extent !== radius) {
          extent = radius;
          local ??= document.createElement('canvas');
          local.width = local.height = extent * (extent === 80 ? 6 : 4);
        }
        cx = Math.round(x / 2) * 2;
        cz = Math.round(z / 2) * 2;
        relief(local.getContext('2d'), cx, cz, extent, extent, 2);
      }
      ctx.drawImage(local, cx - extent, cz - extent, extent * 2, extent * 2);
      ctx.save();
      ctx.lineJoin = ctx.lineCap = 'round';
      stairways(ctx, x, z, range);
      ctx.strokeStyle = '#f6e4ae';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(-worldLimit, -worldLimit, worldLimit * 2, worldLimit * 2);
      ctx.setLineDash([]);
      nearby(ctx, blocks, x, z, range + 5);
      ctx.restore();
    } else {
      if (!atlas) {
        atlas = document.createElement('canvas');
        atlas.width = atlas.height = 1024;
        const art = atlas.getContext('2d');
        relief(art, 0, 0, worldLimit, 256, interval);
        const scale = atlas.width / (2 * worldLimit);
        art.setTransform(scale, 0, 0, scale, atlas.width / 2, atlas.height / 2);
        art.lineJoin = art.lineCap = 'round';
        sketch(art);
      }
      ctx.drawImage(atlas, -worldLimit, -worldLimit, worldLimit * 2, worldLimit * 2);
      detail(ctx, view);
      ctx.save();
      ctx.lineJoin = ctx.lineCap = 'round';
      if (!view || view.scale === 1) key(ctx);
      if (view?.scale >= 4) {
        stairways(ctx, view.x, view.z, view.range);
        drawCauseways(ctx);
        if (view.scale >= 16) nearby(ctx, blocks, view.x, view.z, view.range + 5);
      }
      ctx.restore();
    }
  };
}

export function drawCauseways(ctx) {
  ctx.save();
  for (const [start, end] of [
    [-146, -90],
    [84, 146],
  ]) {
    ctx.fillStyle = '#714732';
    ctx.fillRect(-2.36, start, 4.72, end - start);
    for (let z = start; z < end; z++) {
      ctx.fillStyle = z % 2 ? '#edc889' : '#dba666';
      ctx.fillRect(-2.05, z, 4.1, 0.84);
      if (z % 5 === 0) {
        ctx.fillStyle = '#724732';
        for (const x of [-2.5, 1.85]) ctx.fillRect(x, z, 0.65, 0.65);
      }
    }
  }
  ctx.restore();
}
