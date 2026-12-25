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
function landscape(blocks, view) {
  const { x: cx, z: cz, range, resolution } = view;
  const base = document.createElement('canvas'),
    rand = seed(1024),
    size = range * 2 * resolution;
  base.width = base.height = size;
  const ctx = base.getContext('2d');
  const img = ctx.createImageData(size, size),
    data = img.data;
  const colors = [
    [87, 191, 216],
    [105, 210, 223],
    [141, 228, 229],
    [220, 255, 243],
    [247, 224, 157],
    [173, 216, 99],
    [146, 203, 89],
    [115, 185, 90],
    [84, 166, 92],
  ];
  for (let i = 0, v = 0; v < size; v++)
    for (let u = 0; u < size; u++, i += 4) {
      const x = cx + u / resolution - range,
        z = cz + v / resolution - range,
        h = ground(x, z);
      const c =
        colors[
          h < -2.4
            ? 0
            : h < -0.93
              ? 1
              : h < -0.18
                ? 2
                : h < 0.06
                  ? 3
                  : h < (view === island ? 0.68 : 0.53)
                    ? 4
                    : h < 2
                      ? 5
                      : h < 4.6
                        ? 6
                        : h < 8
                          ? 7
                          : 8
        ];
      const q = cos(x * 0.65 + z * 0.4) * 4 + sin(x * 0.87 - z * 0.41) * 4 + rand() * 6;
      data[i] = c[0] + q;
      data[i + 1] = c[1] + q;
      data[i + 2] = c[2] + q;
      data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  ctx.setTransform(resolution, 0, 0, resolution, size / 2 - cx * resolution, size / 2 - cz * resolution);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (view === island) {
    islandDetails(ctx, blocks, rand);
    return base;
  }
  for (const { points, r } of trails) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.z);
    ctx.strokeStyle = '#cea465';
    ctx.lineWidth = r * 1.65 + 0.35;
    ctx.stroke();
    ctx.strokeStyle = '#ffe09f';
    ctx.lineWidth = r * 1.65;
    ctx.stroke();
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
      ctx.fillStyle = '#d2fff6a1';
      ctx.fillRect(x, z, rand() * 2 + 0.42, 0.29);
    } else if (road(x, z) > 0.38) {
      disk(ctx, x, z, 0.25 + rand() * 0.28, i % 2 ? '#77ad427d' : '#f4ef8288');
    }
  }
  for (const [x, z, , , crown] of [...blocks].sort((a, b) => a[1] - b[1]))
    if (crown) {
      const pink = Math.hypot(x - 39, z + 46) < 22;
      disk(ctx, x + 0.18, z + 0.25, 1.96, '#568e405e');
      if (crown < 1.9) {
        poly(
          ctx,
          [
            [x, z - 3.8],
            [x - 1.72, z + 0.75],
            [x + 1.72, z + 0.75],
          ],
          '#28835b',
          '#28734e',
        );
        poly(
          ctx,
          [
            [x, z - 3.9],
            [x - 1.35, z - 0.55],
            [x + 1.35, z - 0.55],
          ],
          '#5fbb55',
        );
      } else {
        disk(ctx, x, z - 0.42, 1.95, pink ? '#ec85ac' : '#56a83d', pink ? '#c4698e' : '#408e41', 0.38);
        disk(ctx, x - 0.35, z - 1.04, 1.38, pink ? '#ffb7c8' : '#85cd46');
      }
    }
  for (const [type, x, z] of buildings) {
    ctx.save();
    ctx.translate(x, z);
    ctx.fillStyle = '#85452b';
    ctx.fillRect(-2.58, -2.22, 5.16, 4.9);
    ctx.fillStyle = '#fff2cc';
    ctx.fillRect(-2.24, -1.14, 4.48, 3.3);
    poly(
      ctx,
      [
        [-3.1, -0.35],
        [0, -3.25],
        [3.1, -0.35],
      ],
      '#f16c3e',
      '#9b4625',
      0.49,
    );
    ctx.fillStyle = '#895038';
    ctx.fillRect(-0.77, 0.44, 1.54, 2);
    if (type === 'mill') {
      ctx.translate(0, -1.58);
      ctx.rotate(0.63);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#935937';
        ctx.fillRect(-0.71, 0, 1.42, 4.33);
        ctx.fillStyle = '#fff8d5';
        ctx.fillRect(-0.46, 0.5, 0.92, 3.6);
      }
      disk(ctx, 0, 0, 0.77, '#ffbd2d', '#845028');
    }
    ctx.restore();
  }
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
      ctx.fillStyle = '#d2fff6a1';
      ctx.fillRect(x, z, rand() * 0.96 + 0.2, 0.12);
    } else if (h > 0.68) {
      disk(ctx, x, z, 0.12 + rand() * 0.14, i % 3 ? '#6aaa4088' : '#fff0ada6');
    }
  }
  ctx.beginPath();
  for (let x = landing.from - 1; x < friend.x; x += 0.16) ctx.lineTo(x, cz - 0.24 * sin((x - cx) * 0.94));
  ctx.strokeStyle = '#f7e09d';
  ctx.lineWidth = 3.65;
  ctx.stroke();
  disk(ctx, friend.x, friend.z, 3.7, '#f7e09d');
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
      ctx.fillStyle = ['#28835b', '#56a83d', '#398c43'][j % 3];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-1.12, -1.38, 0, -2.24);
      ctx.quadraticCurveTo(1.02, -1.34, 0, 0);
      ctx.fill();
    }
    disk(ctx, 0, 0, 0.51, '#95cd47');
    ctx.restore();
  }
  // The striped canopy stays legible on the small chart.
  ctx.save();
  ctx.translate(shopX, shopZ);
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-0.83, cz - shopZ);
  ctx.lineWidth = 2.24;
  ctx.strokeStyle = '#f7e09d';
  ctx.stroke();
  ctx.fillStyle = '#fff5c9';
  ctx.fillRect(-2.65, -1.45, 5.3, 3.6);
  ctx.fillStyle = '#975842';
  ctx.fillRect(-0.53, 0.3, 1.06, 1.8);
  poly(
    ctx,
    [
      [-3, -0.3],
      [0, -2.75],
      [3, -0.3],
    ],
    '#ff8588',
    '#fff6d4',
    0.34,
  );
  for (let i = -3; i <= 3; i++) disk(ctx, i * 0.8, -0.07, 0.49, i % 2 ? '#4fceb1' : '#fff8dc');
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

export { mainland, island, disk, poly, landscape, voyage };
