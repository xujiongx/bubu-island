import { drawMiner } from './miner.js';
import { paintCave } from './cave.js';
import { drawLoot, powers, rails } from './lootArt.js';
const { sin, PI } = Math;
function path(c, points, color, stroke, width = 2) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function dot(c, x, y, r, fill, stroke, w = 2) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * PI);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function sparkle(c, x, y, r, color = '#fffad2') {
  path(
    c,
    [
      [x, y - r * 1.5],
      [x + r * 0.24, y - r * 0.26],
      [x + r, y],
      [x + r * 0.24, y + r * 0.26],
      [x, y + r * 1.5],
      [x - r * 0.24, y + r * 0.26],
      [x - r, y],
      [x - r * 0.24, y - r * 0.26],
    ],
    color,
  );
}
function rock(c, gray) {
  const [a, b, d, e, f, g, h] = gray
    ? ['#35314b', '#686381', '#8787a1', '#abaac4', '#555169', '#d3cedc', '#4e475e']
    : ['#873c22', '#f5960c', '#ffb719', '#ffe059', '#d86c11', '#fffba3', '#bc4d14'];
  const points = [
      [-24, -6],
      [-12, -20],
      [5, -23],
      [19, -13],
      [24, 6],
      [14, 19],
      [-9, 23],
      [-23, 12],
    ],
    hub = [-2, -4],
    base = [7, 12];
  path(c, points, b, a, 5.6);
  const [p, q, r, s, t, u, v, w] = points;
  path(c, [p, q, r, hub], e);
  path(c, [r, s, t, hub], d);
  path(c, [p, hub, w], d);
  path(c, [w, hub, base, v], b);
  path(c, [s, t, u, base], f);
  path(c, [v, base, u], h);
  path(c, [p, q, r, [-10, -16]], g);
  path(c, [hub, r, [4, -15]], g);
  path(
    c,
    [
      [3, 3],
      [9, 0],
      [14, 3],
      [9, 9],
      [4, 8],
    ],
    f,
  );
  path(
    c,
    [
      [9, 0],
      [14, 3],
      [11, 4],
    ],
    e,
  );
}
function jewel(c) {
  const p = [
    [-24, -6],
    [-13, -18],
    [12, -18],
    [24, -6],
    [0, 22],
  ];
  path(c, p, '#158dd7', '#21305c', 6);
  const [a, b, d, e, f] = p,
    l = [-10, -6],
    r = [10, -6],
    top = [0, -18];
  path(c, [a, b, l], '#d8ffff');
  path(c, [l, b, top], '#32dfff');
  path(c, [top, l, r], '#b4ffff');
  path(c, [top, d, r], '#57eefa');
  path(c, [r, d, e], '#35b6fd');
  path(c, [a, l, f], '#45dffa');
  path(c, [l, r, f], '#199bee');
  path(c, [r, e, f], '#456bea');
  path(c, [a, e, [2, -3]], '#dfffff');
  path(c, [l, b, [0, -18]], '#fff9ee');
  path(c, [l, [-7, -5], f], '#acfcff');
}
function crystal(c) {
  function shard(x, y, r, a) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(r, r);
    const p = [
        [-12, -12],
        [-1, -24],
        [12, -12],
        [12, 11],
        [0, 19],
        [-12, 12],
      ],
      mid = [-3, -6];
    const [l, t, h, b, e, g] = p;
    path(c, p, '#ffa10d', '#8f421f', 4.3);
    path(c, [l, t, mid], '#fffdb9');
    path(c, [mid, t, h], '#ffe154');
    path(c, [l, mid, [-3, 13], g], '#ffdc35');
    path(c, [g, [-3, 9], b, e], '#fa7b0e');
    path(c, [mid, h, b, [6, 14]], '#ffad0a');
    path(
      c,
      [
        [-9, -8],
        [-6, -7],
        [-6, 6],
        [-9, 4],
      ],
      '#fff8ae',
    );
    path(
      c,
      [
        [5, -9],
        [10, -12],
        [10, 4],
      ],
      '#ffd236',
    );
    c.restore();
  }
  shard(-12, 4, 0.75, -0.73);
  shard(11, 5, 0.79, 0.57);
  shard(-1, -1, 1.03, 0.04);
  path(
    c,
    [
      [0, 3],
      [5, 7],
      [5, 12],
      [0, 15],
      [-5, 12],
      [-5, 7],
    ],
    '#fff29c',
    '#e87a0c',
    1.3,
  );
}
export function ore(c, o, x, y, t) {
  c.save();
  c.translate(x, y);
  c.rotate(o.tilt);
  c.scale(o.r / 24, o.r / 24);
  c.lineJoin = 'round';
  if (o.mobile) {
    drawLoot(c, o);
    c.restore();
    return;
  }
  const gem = o.type === 'gem',
    gold = o.type === 'honey',
    gray = o.type === 'stone';
  if (!gray) {
    const glow = c.createRadialGradient(0, 0, 10, 0, 0, 48);
    glow.addColorStop(0, gem ? '#23f4ff94' : '#ffb01aa3');
    glow.addColorStop(1, '#fcf0b100');
    dot(c, 0, 0, 48, glow);
  }
  c.save();
  c.shadowColor = '#120e3380';
  c.shadowOffsetY = 4;
  c.shadowBlur = 5;
  dot(c, 0, 1, gray ? 21 : 16, '#41214e');
  c.restore();
  if (gem) jewel(c);
  else if (gold) crystal(c);
  else rock(c, gray);
  if (!gray) {
    const size = Math.max(0, Math.sin(t * 3.65 + o.u * 25 + o.v * 16));
    sparkle(c, -13, -14, 3 + size * 5, '#fffef2');
    if (size > 0.16) sparkle(c, 20, -19, size * 4.6, gem ? '#97fbff' : '#fff28f');
  }
  c.restore();
}
function claw(c, d, hook) {
  const { angle, phase, length, load } = hook,
    k = d.field.scale,
    second = hook === d.p2;
  c.save();
  c.rotate(-angle);
  c.lineJoin = c.lineCap = 'round';
  if (phase === 'swing') {
    c.save();
    c.strokeStyle = second ? '#ffaacaaa' : '#ffefab9c';
    c.lineWidth = 3.7 * k;
    c.setLineDash([0.5, 13 * k]);
    c.beginPath();
    c.moveTo(0, length + 35 * k);
    c.lineTo(0, length + 133 * k);
    c.stroke();
    c.restore();
  }
  const line = (color, w, dash = []) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, length - 10 * k);
    c.setLineDash(dash);
    c.lineWidth = w * k;
    c.strokeStyle = color;
    c.stroke();
  };
  line('#482c31', 7);
  line(second ? '#f47c96' : '#ec9b46', 4);
  line(second ? '#ffdfeb' : '#ffe589', 3, [2 * k, 6 * k]);
  c.setLineDash([]);
  c.translate(0, length - 11 * k);
  if (load) {
    c.save();
    c.rotate(angle);
    ore(c, load, Math.sin(angle) * load.r, Math.cos(angle) * load.r, d.t);
    c.restore();
  }
  c.scale(k, k);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const r = load ? load.radius : 18;
    c.rotate(load ? -0.11 : 0.21);
    const x = r + 2,
      y = load ? r * 1.35 : 24;
    path(
      c,
      [
        [1, 3],
        [x, -6],
        [x + 6, y * 0.5],
        [x - 4, y],
        [x - 1, y * 0.48],
        [x - 6, 2],
        [1, 9],
      ],
      second ? '#e47993' : '#d69a55',
      '#502b31',
      3.3,
    );
    path(
      c,
      [
        [x, -5],
        [x + 5, y * 0.5],
        [x - 3, y - 3],
        [x + 1, y * 0.46],
      ],
      '#d5edf2',
    );
    path(
      c,
      [
        [x, -5],
        [x - 1, -1],
        [3, 6],
        [2, 3],
      ],
      second ? '#ffeaf3' : '#ffe28c',
    );
    dot(c, x - 1, 0, 3.75, '#cebccc', '#50303b', 2);
    c.restore();
  }
  path(
    c,
    [
      [-6, -11],
      [6, -11],
      [9, 3],
      [-9, 3],
    ],
    '#8093a3',
    '#382a37',
    3,
  );
  dot(c, 0, 2, 9, second ? '#ff84a4' : '#ffb130', '#482635', 3);
  dot(c, -1, 1, 4, second ? '#fff0f7' : '#fff2a5', second ? '#bf4167' : '#db772a', 1.5);
  c.restore();
}
export function scenePainter(canvas, getLook) {
  const c = canvas.getContext('2d'),
    back = document.createElement('canvas');
  let scaleX, scaleY;
  function resize(d, low) {
    const { w, h, deck } = d.field;
    const scale =
      Math.min(devicePixelRatio, 2, Math.sqrt(3400000 / (innerWidth * innerHeight))) * (low ? 0.78 : 1);
    canvas.width = back.width = Math.round(innerWidth * scale);
    canvas.height = back.height = Math.round(innerHeight * scale);
    scaleX = canvas.width / w;
    scaleY = canvas.height / h;
    const bg = back.getContext('2d');
    bg.scale(scaleX, scaleY);
    paintCave(bg, w, h, deck, d.index + 1);
    if (d.endless) rails(bg, d);
  }
  function paint(d) {
    const { field: f, t } = d;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(back, 0, 0);
    c.setTransform(scaleX, 0, 0, scaleY, canvas.width / 2, scaleY * f.deck);
    for (let i = 0; i < 33; i++) {
      const y = ((i * 121.6 + t * 8) % f.h) - f.deck;
      dot(
        c,
        sin(i * 273) * f.w * 0.5 + 12 * sin(i + t),
        y,
        1.3 + 0.63 * sin(i * 57),
        `rgba(251,232,161,${0.32 + 0.22 * sin(t * 2 + i)})`,
      );
    }
    for (const o of d.items) ore(c, o, o.x, o.y, t);
    if (d.endless) powers(c, d);
    player(d, d);
    if (d.p2) player(d, d.p2);
  }
  function player(d, hook) {
    const { burst, origin } = hook;
    const second = hook === d.p2;
    c.save();
    c.translate(origin, 0);
    claw(c, d, hook);
    if (d.p2) c.scale(0.79, 0.79);
    drawMiner(c, d, hook, getLook(second));
    if (burst && d.t - burst.t < 0.92) {
      const a = (d.t - burst.t) / 0.92;
      c.save();
      c.globalAlpha = Math.min(1, (1 - a) * 3);
      for (let i = 0; i < 15; i++) {
        const angle = i * 2.41,
          size = (1 - a) * 6;
        sparkle(
          c,
          Math.sin(angle) * (20 + a * 97),
          35 + Math.cos(angle) * a * 63 + a * a * 64,
          size,
          i % 2 ? '#fff38e' : '#ffb93c',
        );
      }
      c.font = '900 32px "Arial Rounded MT Bold",Arial';
      c.lineWidth = 6;
      c.strokeStyle = '#713528';
      c.fillStyle = second ? '#ffdcea' : '#ffed76';
      c.textAlign = 'center';
      c.strokeText('+' + burst.points, 88, 47 - 63 * a);
      c.fillText('+' + burst.points, 88, 47 - 63 * a);
      c.restore();
    }
    c.restore();
  }
  return { resize, paint };
}
