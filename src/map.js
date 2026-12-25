import {
  ground,
  road,
  buildings,
  trails,
  bridges,
  seed,
  honeySpots,
  places,
  harbor,
  mine,
  landing,
  friend,
  cos,
  sin,
  TAU,
  region,
} from './land.js';
import { near, ready, interaction, honeyTotal } from './quest.js';
const $ = (id) => document.getElementById(id);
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

// Label positions are percentages of the full map. The pin dots stay on the actual landmarks.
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
const mainPins = places.map((p, id) => ({ ...p, id, label: labels[id] }));
const dock = { ...harbor, id: 'harbor', label: [83, 16] };
const jetty = {
  ...landing,
  id: 'landing',
  name: '星贝码头',
  label: [19, 34],
  text: '回到木栈桥尽头，乘船返回风铃岛。',
};
const clearing = { ...friend, id: 'friend', label: [62, 34] };
const minePin = {
  ...mine,
  id: 'mine',
  label: [47, 25],
  text: '风车村北边的地下矿场。找矿场主岩叔聊聊，下井挖矿赚蜂蜜。',
};
mainPins.push(dock, minePin);
const islandPins = [jetty, clearing];
const jars = honeySpots.map(([x, z]) => ({ x, z, name: '蜂蜜' }));

export function maps(blocks, state, travel, close) {
  const base = landscape(blocks, mainland),
    mini = $('mini').getContext('2d'),
    chart = $('chart').getContext('2d');
  let inset, selected;
  const pins = () => (state.onIsland ? islandPins : mainPins);
  function destination() {
    if (state.sailing) return null;
    if (!state.tracking) return pins().find((p) => state.target === p.id);
    if (state.onIsland) return state.rescued ? jetty : clearing;
    if (ready(state)) return dock;
    let closest,
      distance = Infinity;
    for (const [i, jar] of jars.entries()) {
      if (state.got.has(i)) continue;
      const d = near(state, jar);
      if (d < distance) {
        distance = d;
        closest = jar;
      }
    }
    return closest;
  }
  function unlocked(p) {
    if (p === minePin) return !state.onIsland;
    if (p === dock || p === jetty) return ready(state) && (p === jetty) === !!state.onIsland;
    return p !== clearing && !state.onIsland && state.seen.has(p.id);
  }
  function paint(ctx, small, target) {
    const { x, z, yaw, got } = state;
    const size = ctx.canvas.width,
      view = state.onIsland ? island : mainland,
      range = small ? (state.onIsland && !state.sailing ? 13 : 28) : view.range,
      scale = size / (2 * range),
      k = range / (small ? 28 : 108);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#57bfd8';
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      size / 2 - (small ? x : view.x) * scale,
      size / 2 - (small ? z : view.z) * scale,
    );
    if (small || !state.onIsland)
      ctx.drawImage(base, -mainland.range, -mainland.range, mainland.range * 2, mainland.range * 2);
    if (state.onIsland || (small && x + range > island.x - island.range)) {
      inset ??= landscape(blocks, island);
      ctx.drawImage(
        inset,
        island.x - island.range,
        island.z - island.range,
        island.range * 2,
        island.range * 2,
      );
    }
    voyage(ctx);
    if (!state.onIsland) {
      ctx.save();
      ctx.translate(mine.mouth.x, mine.mouth.z);
      const r = small ? 2.45 : 3.6;
      disk(ctx, 0, 0, r, '#75422b', '#fff3bc', 0.45);
      ctx.scale(r, r);
      ctx.rotate(0.67);
      ctx.lineWidth = 0.24;
      ctx.strokeStyle = '#ffb531';
      ctx.beginPath();
      ctx.moveTo(0, -0.38);
      ctx.lineTo(0, 0.68);
      ctx.stroke();
      ctx.lineWidth = 0.29;
      ctx.strokeStyle = '#fff9d0';
      ctx.beginPath();
      ctx.moveTo(-0.64, -0.24);
      ctx.quadraticCurveTo(0, -0.83, 0.64, -0.24);
      ctx.stroke();
      ctx.restore();
    }
    if (target) {
      ctx.strokeStyle = '#c75424';
      ctx.setLineDash([1.3 * k, 1.6 * k]);
      ctx.lineWidth = 0.74 * k;
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(target.x, target.z);
      ctx.stroke();
      ctx.setLineDash([]);
      disk(ctx, target.x, target.z, 2.7 * k, '#f57132', '#fff6db', 0.76 * k);
    }
    if (!state.onIsland)
      jars.forEach(({ x: u, z: v }, i) => {
        if (!got.has(i)) {
          const r = small ? 1.38 : 1.7;
          disk(ctx, u, v, r + 0.27, '#fff5bd', '#a66623', 0.36);
          disk(ctx, u, v, r - 0.16, '#ffb012');
          disk(ctx, u - 0.35, v - 0.4, r * 0.33, '#fff5bf');
        }
      });
    if (!small) {
      for (const p of pins()) {
        const [a, b] = p.label;
        ctx.strokeStyle = '#fff6de';
        ctx.lineWidth = 1.09 * k;
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(view.x + ((a - 50) * range) / 50, view.z + ((b - 50) * range) / 50);
        ctx.stroke();
        disk(
          ctx,
          p.x,
          p.z,
          2.33 * k,
          unlocked(p) || (p === clearing && state.rescued) ? '#348668' : '#f96835',
          '#fff6de',
          0.82 * k,
        );
      }
    } else if (state.onIsland && !state.rescued && !state.sailing && target !== clearing) {
      disk(ctx, friend.x, friend.z, 1.74 * k, '#f96835', '#fff6de', 0.58 * k);
    }
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-yaw);
    ctx.scale(k, k);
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
    } else ctx.scale(1.33, 1.33);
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
  function select(p) {
    selected = p;
    const known = unlocked(p);
    $('selected').textContent = p.name;
    $('description').textContent = p.text;
    $('walk').textContent = destination() === p ? '取消指引' : '指引方向';
    $('travel').disabled = !known || !!state.sailing;
    $('travel').textContent = known
      ? '传送到这里'
      : p === dock
        ? '集齐蜂蜜后传送'
        : p === clearing
          ? '步行前往'
          : '发现后可传送';
    for (const [i, place] of pins().entries()) {
      const el = $('pins').children[i];
      el.classList.toggle('visited', unlocked(place) || (place === clearing && state.rescued));
      el.classList.toggle('chosen', place === p);
      el.setAttribute('aria-pressed', String(place === p));
    }
  }
  $('walk').onclick = () => {
    state.target = destination() === selected ? null : selected.id;
    state.tracking = false;
    close();
  };
  $('travel').onclick = () => {
    if (!state.sailing && unlocked(selected)) {
      travel(selected.id);
      close();
    }
  };
  function show() {
    $('maptitle').lastChild.textContent = state.onIsland ? landing.name + '地图' : '风铃岛地图';
    $('discovered').textContent = state.seen.size + ' / ' + places.length;
    $('collection').title = '岛上拾取 ' + state.got.size + ' 罐 · 挖矿奖励 ' + state.mineHoney + ' 罐';
    $('collection').textContent =
      honeyTotal(state) > honeySpots.length
        ? honeyTotal(state) + ' 罐'
        : honeyTotal(state) + ' / ' + honeySpots.length;
    dock.text = ready(state)
      ? '前往栈桥尽头，乘船去星贝岛。'
      : '在岛上拾取或挖矿攒够 24 罐蜂蜜，就能乘船去救一二宝。';
    clearing.name = state.rescued ? '贝壳广场' : friend.name;
    clearing.text = state.rescued
      ? '一二宝获救了！一起去海边找贝壳吧。'
      : '沿沙路穿过贝壳拱门，用蜂蜜救出一二宝。';
    const points = pins();
    $('pins').replaceChildren(
      ...points.map((p) => {
        const el = document.createElement('button');
        el.className = 'pin';
        const [a, b] = p.label;
        el.style.left = a + '%';
        el.style.top = b + '%';
        const label = document.createElement('b');
        label.textContent = p.name;
        el.append(label);
        el.onclick = () => select(p);
        return el;
      }),
    );
    const active = destination(),
      current = region(state.x, state.z),
      fallback = state.onIsland
        ? state.rescued
          ? jetty
          : clearing
        : (points.find((p) => p.name === current) ?? points[0]);
    select(points.includes(active) ? active : fallback);
    paint(chart, false, active);
  }
  let last = '';
  function refresh() {
    const name = state.sailing ? '薄荷海' : state.onIsland ? landing.name : region(state.x, state.z);
    if (name !== last) {
      $('region').textContent = name;
      last = name;
    }
    const el = $('pointer'),
      p = destination();
    paint(mini, true, p);
    const distance = p && near(state, p);
    el.hidden =
      !p ||
      distance < 1.2 ||
      (p === minePin && interaction(state) === 'mine') ||
      (p === clearing && interaction(state) === 'rescue') ||
      ((p === dock || p === jetty) && !!interaction(state));
    if (!el.hidden) {
      el.querySelector('svg').style.transform =
        'rotate(' + (Math.atan2(p.x - state.x, state.z - p.z) + state.yaw) + 'rad)';
      el.querySelector('span').textContent = p.name + ' · ' + Math.ceil(distance) + ' 米';
    }
  }
  return { refresh, show };
}
