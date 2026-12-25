import {
  ground,
  road,
  buildings,
  trails,
  bridges,
  seed,
  honeySpots,
  places,
  cos,
  sin,
  TAU,
  region,
} from './land.js';
const $ = (id) => document.getElementById(id);
const extent = 108,
  dim = 216;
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
function landscape(blocks) {
  const base = document.createElement('canvas'),
    rand = seed(1024),
    size = dim * 7;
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
      const x = u / 7 - extent,
        z = v / 7 - extent,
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
                  : h < 0.53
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
  ctx.setTransform(7, 0, 0, 7, size / 2, size / 2);
  ctx.lineJoin = ctx.lineCap = 'round';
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
export function maps(blocks, state, travel, close) {
  const base = landscape(blocks),
    mini = $('mini').getContext('2d'),
    chart = $('chart').getContext('2d');
  let selected = 0;
  // Place labels in open space around the central crossings. Their pins stay at the exact world coordinates.
  const labels = [
    [45, 71],
    [44, 43],
    [25, 67],
    [28, 29],
    [69, 29],
    [81, 67],
    [61, 83],
    [68, 53],
  ];
  const pins = places.map((p, i) => {
    const el = document.createElement('button');
    el.className = 'pin';
    const [a, b] = labels[i];
    el.style.left = a + '%';
    el.style.top = b + '%';
    el.innerHTML = '<b>' + p.name + '</b>';
    el.onclick = () => select(i);
    $('pins').append(el);
    return el;
  });
  function paint(ctx, small) {
    const { x, z, yaw, got, target } = state;
    const size = ctx.canvas.width,
      range = small ? 28 : extent,
      scale = size / (2 * range);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#57bfd8';
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      size / 2 - (small ? x * scale : 0),
      size / 2 - (small ? z * scale : 0),
    );
    ctx.drawImage(base, -extent, -extent, dim, dim);
    if (target !== null) {
      const p = places[target];
      ctx.strokeStyle = '#c75424';
      ctx.setLineDash([1.3, 1.6]);
      ctx.lineWidth = 0.74;
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(p.x, p.z);
      ctx.stroke();
      ctx.setLineDash([]);
      disk(ctx, p.x, p.z, 2.7, '#f57132', '#fff6db', 0.76);
    }
    honeySpots.forEach(([u, v], i) => {
      if (!got.has(i)) {
        const r = small ? 1.38 : 1.7;
        disk(ctx, u, v, r + 0.27, '#fff5bd', '#a66623', 0.36);
        disk(ctx, u, v, r - 0.16, '#ffb012');
        disk(ctx, u - 0.35, v - 0.4, r * 0.33, '#fff5bf');
      }
    });
    if (!small) {
      places.forEach((p, i) => {
        const [a, b] = labels[i];
        ctx.strokeStyle = '#fff6de';
        ctx.lineWidth = 1.09;
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(((a - 50) * dim) / 100, ((b - 50) * dim) / 100);
        ctx.stroke();
        disk(ctx, p.x, p.z, 2.33, state.seen.has(i) ? '#348668' : '#f96835', '#fff6de', 0.82);
      });
    }
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-yaw);
    ctx.lineJoin = 'round';
    if (small) {
      const fade = ctx.createLinearGradient(0, -1, 0, -17);
      fade.addColorStop(0, '#ffffeecc');
      fade.addColorStop(1, '#ffffee00');
      poly(
        ctx,
        [
          [0, 0],
          [-11, -17],
          [11, -17],
        ],
        fade,
      );
    }
    const k = small ? 1 : 1.33;
    ctx.scale(k, k);
    ctx.shadowColor = '#57341198';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    poly(
      ctx,
      [
        [0, -4.62],
        [3.19, 3.21],
        [0, 1.58],
        [-3.19, 3.21],
      ],
      '#fa542e',
      '#fffdf2',
      1.04,
    );
    ctx.restore();
  }
  function select(i) {
    selected = i;
    const p = places[i],
      known = state.seen.has(i);
    $('selected').textContent = p.name;
    $('description').textContent = p.text;
    $('walk').textContent = state.target === i ? '取消指引' : '指引方向';
    $('travel').disabled = !known;
    $('travel').textContent = known ? '传送到这里' : '发现后可传送';
    for (let j = 0; j < places.length; j++) {
      pins[j].classList.toggle('visited', state.seen.has(j));
      pins[j].classList.toggle('chosen', j === i);
      pins[j].setAttribute('aria-pressed', j === i ? 'true' : 'false');
    }
  }
  $('walk').onclick = () => {
    state.target = state.target === selected ? null : selected;
    close();
  };
  $('travel').onclick = () => {
    if (state.seen.has(selected)) {
      travel(selected);
      close();
    }
  };
  function show() {
    $('discovered').textContent = state.seen.size + ' / ' + places.length;
    $('collection').textContent = state.got.size + ' / ' + honeySpots.length;
    const near = places.findIndex((p) => p.name === region(state.x, state.z));
    select(state.target ?? Math.max(0, near));
    paint(chart, false);
  }
  let last = '';
  function refresh() {
    const name = region(state.x, state.z);
    if (name !== last) {
      $('region').textContent = name;
      last = name;
    }
    paint(mini, true);
    const el = $('pointer'),
      p = places[state.target];
    el.hidden = !p;
    if (p) {
      el.querySelector('svg').style.transform =
        'rotate(' + (Math.atan2(p.x - state.x, state.z - p.z) + state.yaw) + 'rad)';
      el.querySelector('span').textContent =
        p.name + ' · ' + Math.ceil(Math.hypot(p.x - state.x, p.z - state.z)) + ' 米';
    }
  }
  return { refresh, show };
}
