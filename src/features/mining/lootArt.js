const { sin, cos, PI } = Math;
const ink = '#2a2144';
const paths = new Map();
function art(c, d, color, stroke = ink, width = 2.4) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  const path = paths.get(d);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(path);
  }
  c.fillStyle = color;
  c.fill(path);
}
function disk(c, x, y, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, 2 * PI);
  c.fill();
}
function tint(c, top, middle, bottom) {
  const g = c.createLinearGradient(0, -18, 0, 18);
  g.addColorStop(0, top);
  g.addColorStop(0.62, middle);
  g.addColorStop(1, bottom);
  return g;
}
function cart(c, item) {
  for (const x of [-13, 13]) {
    disk(c, x, 14, 7.4, ink);
    disk(c, x, 14, 5.6, '#b6bdce');
    disk(c, x, 14, 3.8, '#465578');
    disk(c, x + cos(item.spin) * 2.7, 14 + sin(item.spin) * 2.7, 1.55, '#f7eedf');
  }
  art(c, 'M-21 -5 -19 -12 -12 -15 -8 -13 -3 -21 6 -23 13 -14 21 -13 23 -7Z', '#ff9b15', ink, 4);
  art(
    c,
    'M-19 -8 -18 -12 -12 -14 -7 -11 -13 -9ZM-5 -15 -3 -20 6 -22 8 -18 3 -13ZM11 -11 15 -13 21 -12 18 -9Z',
    '#fff984',
    null,
  );
  art(c, 'M-22 -6H22L17 11H-17Z', tint(c, '#d6ebff', '#6887b3', '#354566'), ink, 4);
  art(c, 'M-23 -9H23V-4H-23Z', '#f4a644', ink, 3);
  art(c, 'M-22 -8H22V-7H-22Z', '#ffe8ad', null);
  art(c, 'M0 -4 2 0 7 0 3 3 4 8 0 5 -4 8 -3 3 -7 0 -2 0Z', '#ffdb4b', '#7d4117', 2);
  for (const x of [-14, 14]) disk(c, x, 2, 1.8, '#e5f1ff');
}
function chest(c, item) {
  c.save();
  c.translate(0, -25);
  c.scale(0.23 + 0.77 * Math.abs(cos(item.flap * 16)), 1);
  art(c, 'M0 0Q-17 -6 -21 -1T0 0Q17 6 21 1T0 0', '#91e2ff');
  c.restore();
  art(c, 'M-3 -15V-24Q0 -29 3 -24V-15Z', '#ffcc4d');
  art(
    c,
    'M-20 17V-10Q-20 -18 -12 -18H12Q20 -18 20 -10V17Z',
    tint(c, '#fe8a88', '#dd3f58', '#813254'),
    ink,
    4,
  );
  art(c, 'M-21 -5H21V1H-21ZM-18 -15H-13V15H-18ZM13 -15H18V15H13Z', '#ffc657', '#91333a', 2.3);
  art(c, 'M-10 -15H11V-12H-10Z', '#ffdfab', null);
  art(c, 'M-5 -8H5V5L0 9 -5 5Z', '#ffe683', ink, 3);
  disk(c, 0, -2, 2.7, ink);
  art(c, 'M-1 -1H1L2 4H-2Z', ink, null);
  for (const x of [-15.5, 15.5]) disk(c, x, 11, 1.6, '#fff8c9');
}
function firefly(c, item) {
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.rotate(sin(item.flap * 14) * 0.34);
    art(c, 'M6 3Q22 -4 25 5Q25 13 6 9Z', '#58e5e5');
    art(c, 'M6 0Q14 -24 28 -15Q34 -5 8 6Z', '#bafff6', ink, 3.2);
    art(c, 'M10 2L26 -12 20 -3Z', '#65cded', null);
    c.restore();
  }
  art(c, 'M0 -23 12 -10 16 6 0 23 -16 6 -12 -10Z', tint(c, '#ffffbb', '#31f3ba', '#2361ad'), ink, 4);
  art(c, 'M0 -21 -4 -8 8 0 1 20 15 6 11 -9Z', '#03ad9b', null);
  art(c, 'M0 -21 -12 -9 -14 4 -5 -2Z', '#ebffdc', null);
  art(c, 'M-8 4 0 -5 8 4 0 14Z', '#fff9a8', '#087689', 2);
  disk(c, -2, 2, 2.6, 'white');
}

const paint = { cart, chest, firefly };
export function drawLoot(c, item) {
  c.lineCap = 'round';
  const g = c.createRadialGradient(0, 0, 11, 0, 0, 55);
  g.addColorStop(0, item.type === 'firefly' ? '#67ffdabe' : item.type === 'cart' ? '#ffe27799' : '#ff87bba1');
  g.addColorStop(1, '#fae7e300');
  disk(c, 0, 0, 55, g);
  paint[item.type](c, item);
}

// The rails belong to the fixed backdrop. The trolley itself is always drawn
// at the exact coordinate used by the collision test, even after resizing.
export function rails(c, d) {
  const cart =
    d.items.find((item) => item.type === 'cart') ?? (d.load?.type === 'cart' ? d.load : d.p2?.load);
  if (cart?.type !== 'cart') return;
  c.save();
  c.translate(d.field.w / 2, d.field.deck + cart.v * d.field.depth + cart.r * 0.9);
  const span = d.field.span * 0.51 + cart.r * 1.05;
  const n = Math.ceil(span / (cart.r * 0.7));
  for (let i = -n; i <= n; i++) {
    const x = (span * i) / n;
    c.fillStyle = '#261d3a';
    c.fillRect(x - 4, -6, 8, 16);
    c.fillStyle = '#ad7261';
    c.fillRect(x - 3, -5, 6, 13);
    disk(c, x, 5, 1.7, '#693e3c');
  }
  c.fillStyle = '#1e1b39';
  c.fillRect(-span - 7, -2, span * 2 + 14, 7);
  c.fillStyle = '#c9b5c9';
  c.fillRect(-span - 6, -1, span * 2 + 12, 2);
  c.restore();
}

export function powers(c, d) {
  const { field: f, active } = d;
  if (active.frost) {
    const frost = c.createLinearGradient(0, 0, 0, f.depth);
    frost.addColorStop(0, '#64cfff42');
    frost.addColorStop(0.5, '#78daff12');
    frost.addColorStop(1, '#76eaff52');
    c.fillStyle = frost;
    c.fillRect(-f.w / 2, 0, f.w, f.h - f.deck);
    for (const o of d.items) {
      if (!o.mobile) continue;
      disk(c, o.x, o.y, o.r * 1.18, '#81faff36');
      c.strokeStyle = '#ccfbff';
      c.lineWidth = 1.6;
      c.stroke();
    }
  }
  hookPower(c, d, d);
  if (d.p2) hookPower(c, d, d.p2);
}
function hookPower(c, { field, active, t }, { angle, length, origin, magnetic }) {
  const k = field.scale;
  c.save();
  c.translate(origin, 0);
  c.rotate(-angle);
  if (magnetic) {
    disk(c, 0, length, 45 * k, '#ff76a532');
    c.strokeStyle = '#ffadc2';
    c.lineWidth = 2.5 * k;
    c.stroke();
    disk(c, 0, length, (22 + 19 * ((t * 1.65) % 1)) * k, '#ff76a51f');
    c.stroke();
  }
  if (active.winch) {
    for (const x of [-12, 12]) {
      for (let y = (1 - ((t * 5) % 1)) * 34; y < length - 10; y += 34) {
        c.fillStyle = '#ffdb85';
        c.fillRect(x * k, y, k * 2.5, 12 * k);
      }
    }
  }
  c.restore();
}
