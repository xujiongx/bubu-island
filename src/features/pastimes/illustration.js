import { TAU, seed } from '../../shared/math.js';

export const width = 720,
  height = 456;
const ink = '#693e2d';
export function pen(canvas) {
  const c = canvas.getContext('2d');
  c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  c.lineJoin = c.lineCap = 'round';
  function gradient(y, h, colors) {
    if (!Array.isArray(colors)) return colors;
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function paint(fill, rim, size = 3) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (rim) {
      c.strokeStyle = rim;
      c.lineWidth = size;
      c.stroke();
    }
  }
  function rect(x, y, w, h, r, fill, rim, size) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(gradient(y, h, fill), rim, size);
  }
  function oval(x, y, rx, ry, fill, rim, size = 3, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, TAU);
    paint(gradient(y - ry, ry * 2, fill), rim, size);
  }
  function path(points, fill, rim, size) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    if (fill) c.closePath();
    paint(fill, rim, size);
  }
  const line = (points, color, size) => path(points, null, color, size);
  function around(x, y, a, draw, scale = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(scale, scale);
    draw();
    c.restore();
  }
  function text(value, x, y, font = 28, fill = ink, rim) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 ' + font + 'px "Arial Rounded MT Bold", "PingFang SC", sans-serif';
    if (rim) {
      c.lineWidth = 5;
      c.strokeStyle = rim;
      c.strokeText(value, x, y);
    }
    c.fillStyle = fill;
    c.fillText(value, x, y);
  }
  function star(x, y, rad, color = '#ffda52', rim = '#9d5424', n = 5) {
    const points = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (TAU * i) / (n * 2),
        s = rad * (i % 2 ? 0.5 : 1);
      points.push(x + Math.sin(a) * s, y - Math.cos(a) * s);
    }
    path(points, color, rim, Math.min(4, rad * 0.1));
  }
  function glow(x, y, rad, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    oval(x, y, rad, rad, g);
  }
  function focus(x, y, w, h, t) {
    const v = 4 + 2 * Math.sin(t * 5);
    rect(x - w / 2 - v, y - h / 2 - v, w + v * 2, h + v * 2, 20, null, '#41342d95', 9);
    rect(x - w / 2 - v, y - h / 2 - v, w + v * 2, h + v * 2, 20, null, '#fff9c6', 5);
  }
  function flower(x, y, r, color, stem = false) {
    if (stem) {
      line([x, y, x + r * 0.4, y + 2 * r], '#35785a', r * 0.18);
      oval(x + r * 0.8, y + r, r * 0.8, r * 0.31, '#81bc65', '#418263', 2, -0.55);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      oval(
        x + Math.sin(a) * r * 0.56,
        y + Math.cos(a) * r * 0.56,
        r * 0.4,
        r * 0.55,
        color,
        '#88493c33',
        1,
        -a,
      );
    }
    oval(x, y, r * 0.39, r * 0.39, '#ffce39', '#df842e', 2);
  }
  function pine(x, y, s, green = '#428372') {
    rect(x - s * 0.04, y - s * 0.3, s * 0.08, s * 0.34, 3, '#654436');
    for (let i = 0; i < 3; i++) {
      const w = (0.31 - i * 0.04) * s,
        h = y - (0.1 + 0.22 * i) * s;
      path([x - w, h, x, h - s * 0.46, x + w, h, x, h + s * 0.05], green);
      path([x - w, h, x, h - s * 0.46, x, h + s * 0.05], '#fff4aa20');
      for (let j = 1; j <= 3; j++)
        line(
          [x, h - s * 0.23 + j * s * 0.07, x + w * j * 0.18, h - s * 0.07 + j * s * 0.04],
          '#071e3920',
          s * 0.013,
        );
    }
  }
  function wood(x, y, w, h, r = 8, fill = ['#efb16a', '#c7783f'], rim = ink) {
    rect(x, y, w, h, r, fill, rim, 3);
    line([x + r, y + 4, x + w - r, y + 4], '#ffe9a881', 2);
    if (w > 49) {
      const rand = seed(Math.floor(x * y + w));
      for (let i = 0; i < h / 8; i++) {
        const px = x + 10 + rand() * (w - 36),
          py = y + 8 + rand() * (h - 15);
        line([px, py, px + Math.min(65 * rand() + 5, x + w - px - 10), py + rand() * 2.5], '#5c311c24', 1.8);
      }
    }
  }
  function clouds(t) {
    for (let i = 0; i < 5; i++) {
      const x = ((i * 222 + t * (5 + i * 1.7)) % 1000) - 125,
        y = 64 + ((i * 73) % 112);
      around(
        x,
        y,
        0,
        () => {
          oval(-34, 0, 46, 17, '#fff9ec');
          oval(-8, -11, 33, 26, '#fff9ec');
          oval(27, 0, 39, 16, '#fff9ec');
        },
        0.6 + (i % 3) * 0.22,
      );
    }
  }
  function sky(night = false, sun = true) {
    rect(
      0,
      0,
      width,
      height,
      0,
      night ? ['#132349', '#32528b', '#ec8880'] : ['#65bce2', '#beeae8', '#ffe1a7'],
    );
    if (sun) {
      glow(608, 76, 134, night ? '#fffdb746' : '#fff6bc');
      oval(608, 76, 33, 33, '#fff9c0');
    }
    if (night) {
      const roll = seed(4);
      for (let i = 0; i < 120; i++) {
        const s = roll() * 1.7 + 0.7;
        oval(roll() * width, roll() * height * 0.7, s, s, '#eefcff9a');
      }
    }
  }
  function hill(x, y, r, h, fill) {
    oval(x, y + h, r, h, fill);
  }
  function shadow(x, y, w, h) {
    oval(x, y, w, h, '#371d2447');
  }
  return {
    c,
    rect,
    oval,
    path,
    line,
    text,
    around,
    star,
    glow,
    focus,
    flower,
    pine,
    wood,
    clouds,
    sky,
    hill,
    shadow,
  };
}

// Coordinates in this file and in the game drawings are in the same space,
// so resizing the canvas never changes the board or the cursor's cell.
export const cells = {
  bakery: [3, 160, 132, 200, 191],
  flowers: [4, 186, 105, 116, 122],
  books: [4, 132, 90, 152, 138],
  tent: [5, 116, 78, 122, 100],
  art: [4, 135, 381, 150, 126],
  light: [4, 114, 333, 164, 180],
};
export function cell(id, i) {
  const [n, x, y, w, h] = cells[id];
  return [x + (i % n) * w, y + Math.floor(i / n) * h];
}
export function hit(id, x, y) {
  if (id === 'mill') return Math.min(4, Math.max(0, Math.floor((x - 10) / 140)));
  if (!cells[id]) return 0;
  const [n, ox, oy, w, h] = cells[id];
  const i = Math.round((x - ox) / w),
    j = Math.round((y - oy) / h);
  return i < 0 || i >= n || j < 0 ? -1 : j * n + i;
}
