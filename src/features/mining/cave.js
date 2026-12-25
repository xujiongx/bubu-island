import { seed } from '../../shared/math.js';

// All scenery is painted just once per size and floor, underneath the moving hook and ore.
// On the fifth floor, the honey-coloured lamps are reflected in the crystals.
const veins = [
  ['#665384', '#343261', '#232043', '#ab93f8', '#5b8dd4', '#7af6ff'],
  ['#487290', '#213f61', '#1d2345', '#71bdd7', '#299aa0', '#79ffd2'],
  ['#965e83', '#483466', '#2b204b', '#cd98e4', '#ae66c2', '#ffabe1'],
  ['#5858a0', '#273865', '#1e1c48', '#7b9de6', '#6486ed', '#a8bfff'],
  ['#9b637a', '#543652', '#2f2047', '#dea379', '#bd7355', '#ffdc82'],
];

export function paintCave(ctx, w, h, deck, level = 1) {
  if (!(w > 0 && h > deck && deck > 0)) return;
  const rand = seed(12781 + level * 137);
  const [upper, middle, deep, gleam, shade, crystal] = veins[(Math.max(level, 1) - 1) % veins.length];
  const center = w / 2,
    depth = h - deck,
    scale = Math.min(1.18, w / 780, depth / 468);
  const { PI, sin, cos } = Math;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  function gradient(y0, y1, ...colors) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function shape(points, fill, stroke, line = 1) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  }
  function box(x, y, width, height, color, radius = 0) {
    ctx.fillStyle = color;
    if (!radius) ctx.fillRect(x, y, width, height);
    else {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      ctx.fill();
    }
  }
  function dot(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * PI);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function glow(x, y, radius, tint, aspect = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, aspect);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    g.addColorStop(0, tint);
    g.addColorStop(1, tint.slice(0, 7) + '00');
    box(-radius, -radius, radius * 2, radius * 2, g);
    ctx.restore();
  }
  // Broken columns of distant basalt, fading into the shaft.
  function ridge(y, rise, fill, upward = 1) {
    const p = [[-1, y]];
    for (let x = -1; x < w + 1; ) {
      const width = 18 + rand() * 78;
      const d = rise * upward * (0.2 + rand() * 0.8);
      p.push(
        [x, y - d * 0.45],
        [x + width * 0.29, y - d],
        [x + width * 0.58, y - d * 0.88],
        [x + width, y - d * 0.3],
      );
      x += width;
    }
    p.push([w + 1, y]);
    shape(p, fill);
  }
  box(0, 0, w, h, gradient(0, deck + depth * 0.31, '#211e41', upper, middle));
  box(0, deck, w, depth, gradient(deck, h, middle, middle, deep));
  glow(center, deck + 0.23 * depth, w * 0.65, gleam + '55', depth / w);
  ridge(h, depth * 0.8, deep + '46');
  ridge(h, depth * 0.5, deep + '50');
  ridge(deck, depth * 0.27, deep + '46', -1);
  // A misty railway at the back of the cavern. The steep sides keep the play area quiet.
  function trestle(x0, x1, y0, slope, span, alpha) {
    const count = Math.max(2, Math.ceil((x1 - x0) / span)),
      step = (x1 - x0) / count;
    const y = (x) => y0 + (x - x0) * slope;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const wood = '#1d1737';
    for (let i = 0; i <= count; i++) {
      const x = x0 + i * step;
      box(x, y(x) - 14, 5, h, wood);
      if (i === count) break;
      for (let j = 0; j < 3; j++) {
        const a = y(x) + 6 + j * step * 1.3,
          b = a + step * 1.3;
        shape(
          [
            [x, a],
            [x + step, b],
            [x, b],
            [x + step, a + step * slope],
          ],
          null,
          wood,
          3.5,
        );
      }
      if (i % 3 === 1) {
        glow(x + 2, y(x) - 14, 27, '#ffc66e95');
        dot(x + 2, y(x) - 14, 2.4, '#ffdc97');
      }
    }
    shape(
      [
        [x0, y0],
        [x1, y(x1)],
      ],
      null,
      wood,
      8,
    );
    shape(
      [
        [x0, y0 - 13],
        [x1, y(x1) - 13],
      ],
      null,
      wood,
      2.6,
    );
    ctx.restore();
  }
  trestle(-10, w + 10, deck + depth * 0.65, (-0.085 * depth) / w, 66, 0.17);
  glow(center, deck + 0.64 * depth, w * 0.58, middle + '95', depth / w);
  for (let i = 0; i < 5; i++) {
    const x = center + (rand() - 0.5) * w * 0.63,
      size = w * (0.03 + rand() * 0.07);
    const drift = 0.26 * (x - center) + w * 0.06;
    shape(
      [
        [x, deck],
        [x + size, deck],
        [x + size * 1.8 + drift, h],
        [x + drift, h],
      ],
      gradient(deck, h, gleam + '1e', gleam + '00'),
    );
  }
  box(0, deck, w, depth, gradient(deck, h, '#161437a5', '#17143900', '#1714392a', '#15132da9'));
  // The warm upper gallery, behind the miner.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, deck);
  ctx.clip();
  ridge(deck, deck * 0.82, '#38295787');
  trestle(-12, w + 10, deck * 0.54, (0.14 * deck) / w, 46, 0.59);
  ridge(0, deck * 0.45, '#21193085', -1);
  ridge(0, deck * 0.21, '#211932ac', -1);
  glow(center, deck - 95, Math.min(0.35 * w, 314), '#ffad5a86', 0.69);
  ctx.restore();
  for (let i = 0; i < (w * h) / 2800; ++i) {
    const x = rand() * w,
      y = rand() * h;
    dot(x, y, 0.42 + 1.27 * rand(), y < deck ? '#ffcf8666' : '#d4cfff32');
  }
  // Clustered rock strata on the two sides. Each front edge is a separate bevel.
  function rock(x, y, rx, ry, ink, highlight) {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i - 2.5 + rand() * 0.21) * PI) / 4,
        r = 0.71 + rand() * 0.36;
      p.push([x + cos(a) * rx * r, y + sin(a) * ry * r]);
    }
    shape(p, ink);
    const mid = [x + rx * 0.18, y - ry * 0.38];
    shape([p[7], p[0], p[1], p[2], mid], highlight);
    shape([p[2], p[3], p[4], mid], '#b1a1ff15');
    shape([p[3], p[4], p[5], p[6]], '#0b0c231f');
  }
  for (let i = 0; i < 2; i++) {
    ctx.save();
    if (i) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    for (let y = deck - 12; y < h + 75; y += 58 * scale) {
      const rx = (58 + rand() * 49) * scale,
        x = (rand() * 38 - 8) * scale;
      rock(x, y, rx, (70 + rand() * 48) * scale, '#241f497a', '#b2a4ff12');
    }
    for (let y = deck; y < h + 55; y += 44 * scale) {
      const rx = (42 + rand() * 37) * scale;
      rock(0, y, rx, (56 + rand() * 27) * scale, '#221e3b', '#403660');
    }
    ctx.restore();
  }
  // Timber frames, rope bindings, cast iron straps and brass nail heads.
  function bolt(x, y, r = 2.55) {
    dot(x, y + 1, r + 0.8, '#442031');
    dot(x, y, r, '#b18a68');
    dot(x - 0.5, y - 0.8, r * 0.56, '#ffdb93');
  }
  function plank(x1, y1, x2, y2, size, lit = false) {
    const length = Math.hypot(x2 - x1, y2 - y1),
      top = -size / 2;
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
    box(-2, top - 2, length + 4, size + 4, '#362133', 4);
    box(
      0,
      top,
      length,
      size,
      lit
        ? gradient(top, -top, '#ffb555', '#c8682f', '#813923')
        : gradient(top, -top, '#bb6031', '#82412b', '#522635'),
      3,
    );
    box(1, top, length - 2, 2, lit ? '#ffdc82' : '#ee9654', 1);
    for (let j = 0; j < length / 14; j++) {
      const x = 2 + rand() * (length - 16),
        y = top + 4 + rand() * (size - 8);
      const end = Math.min(x + 11 + rand() * 50, length - 3);
      shape(
        [
          [x, y],
          [(x + end) / 2, y + 1.6],
          [end, y],
        ],
        null,
        j % 3 ? '#52202a53' : '#ffcf764c',
        rand() * 1.9 + 0.4,
      );
    }
    if (length > 50) {
      bolt(10, 0);
      bolt(length - 10, 0);
    }
    ctx.restore();
  }
  for (const side of [0, 1]) {
    ctx.save();
    if (side) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    const x = w * 0.105;
    plank(x + 8, deck - 100, x + 101, deck - 15, 19);
    plank(x - 1, -12, x + 6, deck, 38);
    for (const y of [deck - 45, deck - 120]) {
      box(x - 18, y, 46, 14, '#3f2632', 4);
      box(x - 16, y + 2, 42, 10, gradient(y, y + 12, '#b68a7d', '#664556'), 3);
      bolt(x - 7, y + 6);
      bolt(x + 18, y + 6);
    }
    plank(13 * scale, deck + 115 * scale, 134 * scale, deck - 7, 17 * scale);
    plank(27 * scale, deck - 12, 20 * scale, deck + 112 * scale, 29 * scale);
    ctx.restore();
  }
  const boards = Math.max(4, Math.round(w / 178)),
    bw = w / boards;
  box(0, deck - 7, w, 28, gradient(deck - 7, deck + 21, '#20132792', '#20132700'));
  box(0, deck - 25, w, 32, '#361d36');
  for (let i = 0; i < boards; i++) plank(i * bw + 1, deck - 10, (i + 1) * bw - 2, deck - 10, 22, true);
  box(0, deck - 24, w, 4, '#ffce78');
  for (let i = 1; i < boards; i++) {
    const x = i * bw;
    if (Math.abs(x - center) < 54) continue;
    box(x - 12, deck - 22, 24, 25, '#392032', 4);
    box(x - 10, deck - 21, 20, 22, gradient(deck - 21, deck + 2, '#c49c79', '#76637a', '#43344d'), 3);
    bolt(x, deck - 10, 3.5);
  }
  function lamp(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    glow(0, 0, 139, '#fb8c3c71');
    shape(
      [
        [0, -deck / s],
        [0, -27],
      ],
      null,
      '#482635',
      5.2,
    );
    shape(
      [
        [-1, -deck / s],
        [-1, -27],
      ],
      null,
      '#b06934',
      2.2,
    );
    dot(0, -25, 9, '#342135');
    dot(0, -25, 5, '#db9044');
    box(-16, -14, 32, 34, '#392332', 5);
    box(-12, -11, 24, 29, gradient(-11, 18, '#ff8f12', '#ffe747', '#ff990e'), 4);
    shape(
      [
        [-18, -9],
        [-16, -15],
        [-8, -19],
        [8, -19],
        [16, -15],
        [18, -9],
      ],
      gradient(-19, -9, '#9b5140', '#e67e33'),
      '#462437',
      3,
    );
    box(-17, 17, 34, 8, '#552632', 3);
    box(-16, 17, 32, 3, '#ffac48', 1.5);
    glow(0, 4, 60, '#ffb017d9');
    box(-8, -8, 16, 23, '#fff7aa', 5);
    dot(-1, 3, 6.5, '#fffdf2');
    shape(
      [
        [-14, 15],
        [-9, 11],
        [-9, -8],
      ],
      null,
      '#c26524',
      2.5,
    );
    shape(
      [
        [14, 15],
        [9, 11],
        [9, -8],
      ],
      null,
      '#c26524',
      2.5,
    );
    glow(0, 4, 27, '#fff292bb');
    ctx.restore();
  }
  for (const side of [0, 1]) {
    ctx.save();
    if (side) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    const x = Math.min(w * 0.292, center - 132);
    const cable = (t) => [t * x, deck - 98 + 47 * sin(PI * t) - 36 * t];
    const p = Array.from({ length: 32 }, (_, i) => cable(i / 31));
    shape(p, null, '#352237', 4.2);
    shape(p, null, '#b36032', 1.8);
    for (const j of [0.14, 0.38, 0.63, 0.84]) {
      const [u, v] = cable(j);
      box(u - 3, v - 1, 6, 10, '#4a2b33', 1);
      dot(u, v + 9, 3.4, '#ffc550');
      glow(u, v + 9, 17, '#ffd258a1');
      dot(u, v + 9, 2.1, '#fff2bb');
    }
    lamp(x, deck - 77, 0.68 + 0.29 * scale);
    ctx.restore();
  }
  // A tiny loaded cart and a tool crate on the gallery floor.
  const propScale = Math.min(1, w / 930, (deck - 25) / 140);
  ctx.save();
  ctx.translate(w * 0.195, deck - 24);
  ctx.scale(propScale, propScale);
  const iron = '#342032';
  for (const x of [-21, 21]) {
    dot(x, -8, 9, iron);
    dot(x, -8, 6, '#726179');
    bolt(x, -8, 2.6);
  }
  for (const [x, y, s] of [
    [-20, -41, 13],
    [20, -40, 15],
    [-2, -48, 12],
    [-7, -39, 15],
    [6, -36, 13],
  ]) {
    rock(x, y, s, s * 0.95, '#c1681e', '#ffd54d');
  }
  shape(
    [
      [-36, -40],
      [36, -40],
      [27, -12],
      [-27, -12],
    ],
    gradient(-40, -12, '#63819a', '#47516d', '#3c334d'),
    iron,
    3,
  );
  box(-40, -43, 80, 8, iron, 2);
  box(-38, -42, 76, 4, '#c88756', 1.5);
  for (const s of [-1, 1]) {
    bolt(s * 25, -31, 2.3);
    bolt(s * 21, -18, 2.3);
  }
  shape(
    [
      [-9, -28],
      [-5, -31],
      [5, -31],
      [9, -28],
      [0, -18],
    ],
    '#ffcf62',
    '#382135',
    1.7,
  );
  ctx.restore();
  ctx.save();
  ctx.translate(w * 0.8, deck - 24);
  ctx.scale(propScale, propScale);
  box(-27, -37, 54, 37, iron, 3);
  for (let j = 0; j < 3; j++)
    box(-25, -34 + j * 11, 50, 10, gradient(-34 + j * 11, -24 + j * 11, '#cf7544', '#92412d'), 1);
  plank(-19, -4, 19, -32, 7, true);
  for (const x of [-23, 23]) {
    box(x - 4, -37, 8, 37, '#864336', 2);
    bolt(x, -31, 2);
    bolt(x, -5, 2);
  }
  ctx.translate(17, -12);
  ctx.rotate(0.48);
  box(-4, -42, 8, 55, '#402435', 3);
  box(-2, -40, 4, 51, '#f1a04f', 2);
  shape(
    [
      [-24, -29],
      [-13, -40],
      [0, -43],
      [14, -41],
      [24, -33],
      [10, -35],
      [0, -34],
      [-11, -34],
    ],
    gradient(-43, -30, '#ffdfa1', '#8496a7', '#55516e'),
    iron,
    2.3,
  );
  box(-4, -43, 8, 11, iron, 2);
  bolt(0, -38, 2.5);
  ctx.restore();
  // The opening in front of the shaft frames the cavern without covering any ore.
  function cluster(x, y, unit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    glow(18, -17, 90, shade + 'aa');
    for (const [a, l, r] of [
      [-0.12, 51, 7],
      [0.32, 76, 11],
      [1.03, 54, 9],
      [0.7, 40, 6],
    ]) {
      ctx.save();
      ctx.rotate(a);
      shape(
        [
          [-r, 0],
          [-r, -l * 0.77],
          [2, -l],
          [r, -l * 0.76],
          [r, 0],
        ],
        gradient(-l, 0, crystal, shade, '#37295b'),
        deep,
        2.4,
      );
      shape(
        [
          [2, -l],
          [r, -l * 0.76],
          [r, 0],
          [2, 0],
        ],
        '#37236177',
      );
      shape(
        [
          [-r, -l * 0.77],
          [2, -l],
          [r, -l * 0.76],
          [1, -l * 0.71],
        ],
        crystal + 'eb',
      );
      shape(
        [
          [-r, 0],
          [-r, -l * 0.77],
          [2, -l],
          [1, -l * 0.71],
        ],
        '#ffffff64',
      );
      shape(
        [
          [1, -l * 0.7],
          [2, -l + 1],
          [r - 1, -l * 0.78],
        ],
        null,
        '#fffde8b0',
        1.25,
      );
      ctx.restore();
    }
    glow(26, -43, 41, crystal + '3e');
    rock(8, 8, 34, 18, '#191730', '#3e365f');
    ctx.restore();
  }
  for (const side of [0, 1]) {
    ctx.save();
    if (side) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    for (let y = deck + 150 * scale; y < h + 30; y += 29 * scale) {
      rock(-4, y, (32 + rand() * 22) * scale, (32 + rand() * 24) * scale, '#17152e', '#31294e');
    }
    cluster(15 * scale, deck + depth * (side ? 0.38 : 0.6), scale * (side ? 0.8 : 0.94));
    cluster(16 * scale, h - 22 * scale, scale * (side ? 1 : 0.73));
    ctx.restore();
  }
  box(0, h - 10 * scale, w, 10 * scale, '#17152e');
  for (let x = 0; x < w + 48; x += 42 * scale) {
    rock(x, h + 6 * scale, (39 + rand() * 34) * scale, (21 + 19 * rand()) * scale, '#15152e', '#262142');
  }
  ctx.restore();
}
