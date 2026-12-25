import { ground, road, buildings, trails, bridges } from '../../world/land.js';
import { harbor, landing, friend, boutique } from '../../world/locations.js';
import { seed, sin, cos, TAU } from '../../shared/math.js';

const mainland = { x: 0, z: 0, range: 108, resolution: 7 },
  island = { x: 127, z: landing.z, range: 24, resolution: 20 };
function disk(ctx, x, y, r, fill, stroke, w = 0.3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = w;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function poly(ctx, points, fill, stroke, width = 0.32) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
// A colour ramp keeps the surf and fine contours consistent on both charts.
const seaInk = '#31899a';
function palette(sand) {
  const stops = [
    [-3, 49, 137, 154],
    [-2.7, 54, 150, 163],
    [-1.45, 87, 181, 178],
    [-1.1, 140, 214, 197],
    [-1, 108, 200, 188],
    [-0.54, 155, 226, 204],
    [-0.34, 205, 242, 217],
    [-0.24, 139, 206, 193],
    [-0.07, 226, 250, 227],
    [0.03, 255, 249, 219],
    [0.13, 221, 188, 135],
    [sand - 0.07, 247, 224, 177],
    [sand, 206, 208, 145],
    [sand + 0.12, 172, 197, 118],
    [1.8, 176, 198, 118],
    [3.9, 143, 178, 105],
    [6, 112, 161, 100],
    [9, 94, 145, 100],
    [14, 77, 122, 93],
  ];
  const colors = new Uint8Array(17 * 128 * 3);
  let index = 1;
  for (let i = 0; i < colors.length; i += 3) {
    const h = i / 384 - 3;
    while (stops[index][0] < h) index++;
    const a = stops[index - 1],
      b = stops[index];
    const t = (h - a[0]) / (b[0] - a[0]);
    const contour = h > 2.4 && Math.abs(h - Math.round(h)) < 0.033 ? 11 : 0;
    for (let c = 0; c < 3; c++) colors[i + c] = a[c + 1] * (1 - t) + b[c + 1] * t - contour;
  }
  return colors;
}

function relief(ctx, view, rand) {
  const { x: cx, z: cz, range } = view;
  // Sample at the native terrain vertices, then interpolate on the same diagonal as ground().
  const frequency = view === island ? 3 : 2;
  const n = range * 2 * frequency,
    stride = n + 1;
  const heights = new Float32Array(stride * stride),
    ink = new Float32Array(heights.length);
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = cx - range + i / frequency,
        z = cz - range + j / frequency;
      heights[j * stride + i] = ground(x, z);
    }
  }
  // North-west light gives the slopes a soft, continuous wash underneath the symbols.
  for (let j = 2; j < n - 1; j++) {
    for (let i = 2; i < n - 1; i++) {
      const k = j * stride + i,
        h = heights[k];
      const slope = heights[k + 2] - heights[k - 2] + heights[k + 2 * stride] - heights[k - 2 * stride];
      const paper = 4.2 * cos(i * 0.29 - j * 0.12) + 3.5 * sin(i * 0.31 + j * 0.24) + rand() * 6 - 3;
      ink[k] = Math.max(-35, Math.min(32, slope * frequency * (h > 0.26 ? 14 : 3))) + paper;
    }
  }
  const size = ctx.canvas.width,
    image = ctx.createImageData(size, size),
    pixels = image.data;
  const tint = palette(view === island ? 0.68 : 0.53);
  for (let j = 0, offset = 0; j < size; j++) {
    const z = (j * n) / size,
      row = Math.floor(z) * stride,
      v = z % 1;
    for (let i = 0; i < size; i++, offset += 4) {
      const x = (i * n) / size,
        u = x % 1,
        k = row + Math.floor(x);
      const edge = 1 - u - v;
      const a = Math.max(0, edge),
        b = u + Math.min(0, edge),
        c = v + Math.min(0, edge),
        d = Math.max(0, -edge);
      const h = a * heights[k] + b * heights[k + 1] + c * heights[k + stride] + d * heights[k + stride + 1];
      const color = 3 * Math.min(tint.length / 3 - 1, Math.max(0, Math.floor((h + 3) * 128)));
      const shade =
        a * ink[k] + b * ink[k + 1] + c * ink[k + stride] + d * ink[k + stride + 1] + rand() * 12 - 6;
      pixels[offset] = tint[color] + shade;
      pixels[offset + 1] = tint[color + 1] + shade;
      pixels[offset + 2] = tint[color + 2] + shade * 0.71;
      pixels[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function ripples(ctx, x, z, size) {
  ctx.beginPath();
  ctx.moveTo(x - size, z);
  ctx.quadraticCurveTo(x - size / 2, z + size * 0.34, x, z);
  ctx.quadraticCurveTo(x + size / 2, z + size * 0.34, x + size, z);
  ctx.lineWidth = size * 0.14;
  ctx.strokeStyle = '#dcfff3a2';
  ctx.stroke();
}

function tree(ctx, x, z, height, crown) {
  const pine = height / crown > 4;
  const pink = Math.hypot(x - 39, z + 46) < 22;
  ctx.save();
  ctx.translate(x, z);
  const s = Math.max(0.72, Math.min(1.3, height / 6));
  ctx.scale(s, s);
  disk(ctx, 0.61, 0.47, 1.75, '#25473a3f');
  ctx.fillStyle = '#6e4c33';
  ctx.fillRect(-0.33, -1.4, 0.66, 2.61);
  if (pine) {
    poly(
      ctx,
      [
        [0, -4.4],
        [-1.52, -1.68],
        [-0.81, -1.75],
        [-1.9, 0.62],
        [1.9, 0.62],
        [0.81, -1.75],
        [1.52, -1.68],
      ],
      '#286155',
      '#224d45',
      0.24,
    );
    poly(
      ctx,
      [
        [0, -3.65],
        [-1.72, 0.37],
        [-0.09, -0.38],
        [1.32, 0.29],
      ],
      '#459061',
    );
    poly(
      ctx,
      [
        [0, -4.2],
        [-1.26, -1.7],
        [0.05, -2.16],
        [0.95, -1.85],
      ],
      '#8ab66e',
    );
  } else {
    const shade = pink ? '#ae6575' : '#346947',
      light = pink ? '#ffc8bf' : '#8bbc52';
    disk(ctx, 0, -0.87, 1.94, shade);
    disk(ctx, 0.5, -1.29, 1.53, pink ? '#e7909e' : '#548947');
    disk(ctx, -0.71, -1.08, 1.28, light);
    disk(ctx, -0.27, -2.14, 1.19, light);
    disk(ctx, -0.68, -2.31, 0.65, pink ? '#fff1dc' : '#b9d479');
  }
  ctx.restore();
}

function landmark(ctx, [type, x, z, , , variant]) {
  ctx.save();
  ctx.translate(x, z);
  const ink = '#704731';
  disk(ctx, 0.72, 0.62, 3, '#45452d42');
  if (type === 'light') {
    // Keep the lantern clear of the honey marker to its north-east.
    ctx.translate(-0.85, -0.45);
    poly(
      ctx,
      [
        [0, -5.3],
        [10, -8.3],
        [10, -4.3],
      ],
      '#fff2ae7a',
    );
    poly(
      ctx,
      [
        [-2.31, 2.6],
        [-1.31, -4.27],
        [1.31, -4.27],
        [2.31, 2.6],
      ],
      '#fff3d5',
      ink,
      0.43,
    );
    poly(
      ctx,
      [
        [-1.76, -1.92],
        [1.76, -1.92],
        [2.05, 0.16],
        [-2.05, 0.16],
      ],
      '#c8523c',
    );
    ctx.fillStyle = '#3c514e';
    ctx.fillRect(-0.61, 0.91, 1.22, 1.78);
    ctx.fillRect(-2.04, -4.37, 4.08, 0.77);
    disk(ctx, 0, -5.33, 1.26, '#ffcf50', '#414d45', 0.52);
    poly(
      ctx,
      [
        [-1.95, -6.32],
        [0, -8.04],
        [1.95, -6.32],
      ],
      '#da6243',
      ink,
      0.36,
    );
  } else {
    ctx.fillStyle = ink;
    ctx.fillRect(-2.58, -2.22, 5.16, 4.9);
    ctx.fillRect(1.36, -3.1, 0.93, 2.66);
    ctx.fillStyle = '#fff2cc';
    ctx.fillRect(-2.24, -1.14, 4.48, 3.3);
    poly(
      ctx,
      [
        [-3.18, -0.35],
        [0, -3.4],
        [3.18, -0.35],
      ],
      ['#c8613e', '#59728c', '#a64a37'][variant],
      ink,
      0.45,
    );
    ctx.fillStyle = ink;
    ctx.fillRect(-0.65, 0.44, 1.3, 2);
    for (const side of [-1, 1]) disk(ctx, 1.5 * side, 0.74, 0.42, '#54838b');
    if (type === 'mill') {
      ctx.translate(0, -1.58);
      ctx.rotate(0.63);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(TAU / 4);
        poly(
          ctx,
          [
            [0, 0],
            [1.21, 1.28],
            [1.42, 4.54],
            [-0.25, 4.54],
          ],
          '#fff7d6',
          ink,
          0.38,
        );
      }
      disk(ctx, 0, 0, 0.77, '#ffbd2d', ink);
    }
  }
  ctx.restore();
}

function meadows(ctx, rand) {
  // The flower field follows the same hillside and keeps the walking path clear.
  for (let i = 0; i < 160; i++) {
    const x = rand() * 24 + 10,
      z = rand() * 19 + 48;
    if (road(x, z) < 1.2 || ground(x, z) < 1) continue;
    disk(ctx, x, z, 0.79, '#578748');
    disk(ctx, x - 0.19, z - 0.42, 0.7, '#fed356');
    disk(ctx, x - 0.19, z - 0.42, 0.29, '#955227');
  }
  poly(
    ctx,
    [
      [-51, 32],
      [-47, 26],
      [-43, 32],
    ],
    '#e6a541',
    '#83542e',
    0.38,
  );
  poly(
    ctx,
    [
      [-49.32, 32],
      [-47, 27.3],
      [-45, 32],
    ],
    '#7a4932',
    '#fff4cf',
    0.28,
  );
}

function landscape(blocks, view) {
  const { x: cx, z: cz, range, resolution } = view;
  const base = document.createElement('canvas'),
    rand = seed(1024),
    size = range * 2 * resolution;
  base.width = base.height = size;
  const ctx = base.getContext('2d');
  relief(ctx, view, rand);
  ctx.setTransform(resolution, 0, 0, resolution, size / 2 - cx * resolution, size / 2 - cz * resolution);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (view === island) {
    islandDetails(ctx, blocks, rand);
    return base;
  }
  for (const [ink, margin] of [
    ['#76502b94', 0.52],
    ['#dfb879', 0.21],
    ['#f7db9e', -0.56],
  ]) {
    ctx.strokeStyle = ink;
    for (const { points, r } of trails) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x, p.z);
      ctx.lineWidth = r * 1.65 + margin;
      ctx.stroke();
    }
  }
  for (const { x, z, w, half } of bridges) {
    ctx.fillStyle = '#996039';
    ctx.fillRect(x - w - 0.26, z - half, w * 2 + 0.52, 2 * half);
    ctx.fillStyle = '#efb474';
    for (let j = -half; j < half; j += 1.25) ctx.fillRect(x - w + 0.16, z + j, w * 2 - 0.32, 0.98);
  }
  for (let i = 0; i < 1850; i++) {
    const x = rand() * 216 - 108,
      z = rand() * 216 - 108,
      h = ground(x, z);
    if (h < -0.32) {
      ripples(ctx, x, z, rand() * 1.52 + 0.46);
    } else if (road(x, z) > 0.38) {
      disk(ctx, x, z, 0.25 + rand() * 0.28, i % 2 ? '#77ad427d' : '#f4ef8288');
    }
  }
  meadows(ctx, rand);
  for (const [x, z, r, top, crown] of [...blocks].sort((a, b) => a[1] - b[1])) {
    const height = top - ground(x, z);
    if (crown) tree(ctx, x, z, height, crown);
    else if (Math.hypot(x + 46, z + 36) < 17 && height > 5 * r && height > 1.5) {
      disk(ctx, x + 0.33, z, 1.48, '#25473a3f');
      disk(ctx, x, z, 0.84, '#fff7ce');
      disk(ctx, x, z - 1.31, 1.58, '#cc5136', '#914735', 0.21);
      disk(ctx, x - 0.53, z - 1.66, 0.46, '#fff0d3');
      disk(ctx, x + 0.71, z - 1.02, 0.36, '#fff0d3');
    }
  }
  for (const house of buildings) landmark(ctx, house);
  return base;
}
function islandDetails(ctx, blocks, rand) {
  const { x: cx, z: cz, range } = island;
  const { x: shopX, z: shopZ } = boutique.building;
  for (let i = 0; i < 420; i++) {
    const x = cx + (rand() * 2 - 1) * range,
      z = cz + (rand() * 2 - 1) * range;
    const h = ground(x, z);
    if (h < -0.3) {
      ripples(ctx, x, z, rand() * 0.63 + 0.2);
    } else if (h > 0.68) {
      disk(ctx, x, z, 0.12 + rand() * 0.14, i % 3 ? '#6aaa4088' : '#fff0ada6');
    }
  }
  for (const [ink, margin] of [
    ['#bf9959', 0.19],
    ['#f5d99d', 0],
  ]) {
    ctx.beginPath();
    for (let x = landing.from - 1; x < friend.x; x += 0.16) ctx.lineTo(x, cz - 0.24 * sin((x - cx) * 0.94));
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.65 + margin;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(shopX, shopZ);
    ctx.bezierCurveTo(shopX, cz - 3, shopX - 0.83, cz - 3, shopX - 0.83, cz);
    ctx.lineWidth = 2.24 + margin;
    ctx.stroke();
    disk(ctx, friend.x, friend.z, 3.7 + margin / 2, ink);
  }
  for (let i = 0; i < 160; i++) {
    const x = landing.from + rand() * 13,
      z = cz + rand() * 2.6 - 1.3;
    disk(ctx, x, z, 0.035 + rand() * 0.065, i % 2 ? '#bb894d52' : '#fff7cfb8');
  }
  const star = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      r = i % 2 ? 1.17 : 2.69;
    star.push([friend.x + r * sin(a), friend.z - r * cos(a)]);
  }
  poly(ctx, star, '#efaf66', '#fff4be', 0.19);
  for (let j = 0; j < 44; j++) {
    const a = (j * TAU) / 44;
    disk(ctx, friend.x + 3.46 * sin(a), friend.z + 3.46 * cos(a), 0.14, j % 4 ? '#fffdf2' : '#ffb50c');
  }
  for (const [x, z, r, , crown] of blocks) {
    if (Math.hypot(x - cx, z - cz) > 17 || Math.abs(z - cz) < 2.6) continue;
    if (!crown) {
      if (Math.abs(x - shopX) < 3.4 && Math.abs(z - shopZ) < 3.35) continue;
      disk(ctx, x, z, r, '#b49373', '#977759', 0.11);
      disk(ctx, x - 0.13, z - 0.18, r * 0.78, '#d6bea0');
      continue;
    }
    disk(ctx, x + 0.4, z + 0.48, 1.78, '#608a415e');
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(x);
    for (let j = 0; j < 8; j++) {
      ctx.rotate(TAU / 8);
      ctx.fillStyle = ['#256854', '#488d51', '#358050'][j % 3];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-1.03, -1.38, 0.16, -2.45);
      ctx.quadraticCurveTo(0.064, -2.14, 0.38, -1.58);
      ctx.lineTo(0.12, -1.68);
      ctx.quadraticCurveTo(0.86, -1.34, 0, 0);
      ctx.fill();
      poly(
        ctx,
        [
          [0, 0],
          [0.12, -2.26],
          [-0.34, -1.27],
        ],
        '#a7cf688f',
      );
    }
    for (let i = 0; i < 3; i++)
      disk(ctx, 0.23 * cos((i * TAU) / 3), 0.23 * sin((i * TAU) / 3), 0.26, '#c79349', '#755337', 0.07);
    ctx.restore();
  }
  // The striped canopy stays legible on the small chart.
  ctx.save();
  ctx.translate(shopX, shopZ);
  ctx.fillStyle = '#704731';
  ctx.fillRect(-2.78, -1.37, 5.56, 3.65);
  ctx.fillStyle = '#fff5c9';
  ctx.fillRect(-2.65, -1.45, 5.3, 3.6);
  ctx.fillStyle = '#975842';
  ctx.fillRect(-0.53, 0.3, 1.06, 1.8);
  for (const side of [-1, 1]) disk(ctx, side * 1.6, 1.13, 0.45, '#7bc0bc', '#7f4933', 0.09);
  poly(
    ctx,
    [
      [-3, -0.3],
      [0, -2.75],
      [3, -0.3],
    ],
    '#e97a69',
    '#fff6d4',
    0.34,
  );
  disk(ctx, 0, -1.21, 0.4, '#fff6d4', '#995937', 0.09);
  for (let i = -3; i <= 3; i++) disk(ctx, i * 0.8, -0.07, 0.49, i % 2 ? '#4ba892' : '#fff8dc');
  ctx.restore();
}
// Draw the compass and measured bar only on the open chart, never in the moving minimap.
function legend(ctx, view) {
  const n = ctx.canvas.width,
    length = view === island ? 5 : 20;
  const bar = (length * n) / (2 * view.range);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(n * 0.085, n * 0.115);
  const paper = '#fff5d4',
    ink = '#20525c';
  ctx.lineJoin = 'round';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = paper;
  ctx.fillText('N', 0, -50);
  disk(ctx, 0, 0, 32, '#236876aa', paper, 2.4);
  for (let i = 0; i < 4; i++) {
    poly(
      ctx,
      [
        [-12, 0],
        [0, -44],
        [12, 0],
      ],
      i ? paper : '#e68656',
      ink,
      2,
    );
    poly(
      ctx,
      [
        [0, 0],
        [0, -40],
        [10, 0],
      ],
      '#203f4a55',
    );
    ctx.rotate(TAU / 4);
  }
  disk(ctx, 0, 0, 7, '#ffd17f', ink, 2);
  ctx.setTransform(1, 0, 0, 1, n * 0.056, n * 0.942);
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = paper;
  ctx.fillText(length + ' m', bar / 2, -14);
  ctx.fillRect(0, 0, bar, 11);
  ctx.fillStyle = ink;
  ctx.fillRect(bar / 2, 2, bar / 2 - 2, 7);
  ctx.restore();
}

function voyage(ctx) {
  const z = harbor.z;
  ctx.strokeStyle = '#effff9';
  ctx.setLineDash([1.54, 1.38]);
  ctx.lineWidth = 0.67;
  ctx.beginPath();
  ctx.moveTo(harbor.to, z);
  ctx.lineTo(landing.to, z);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const pier of [harbor, landing]) {
    const x = Math.min(pier.from, pier.to),
      w = Math.abs(pier.to - pier.from);
    ctx.fillStyle = '#955837';
    ctx.fillRect(x, z - 1.74, w, 3.48);
    const count = Math.round(w / 0.88);
    ctx.fillStyle = '#efb474';
    for (let i = 0; i < count; i++)
      ctx.fillRect(x + (w * i) / count + 0.07, z - 1.57, w / count - 0.14, 3.14);
    for (const j of [-1, 1]) disk(ctx, pier.to, z + j * 1.56, 0.29, '#ffeb95', '#724626', 0.11);
  }
  const x = harbor.to + 20;
  poly(
    ctx,
    [
      [x - 1.95, z - 2.24],
      [x + 2.44, z],
      [x - 1.95, z + 2.24],
    ],
    '#fffde8',
    '#369cab',
    0.36,
  );
}

export { mainland, island, seaInk, legend, disk, poly, landscape, voyage };
