import { TAU } from '../../shared/math.js';
import { cell } from './illustration.js';
import { paint, swatches } from './rules.js';

const ink = '#673721';
function oven(p, r, t, cursor) {
  const { rect, line, oval, star, shadow, around, glow, focus } = p;
  rect(0, 0, 720, 456, 0, ['#753a2c', '#b0532b']);
  for (let y = 0; y < 456; y += 42)
    for (let x = -(y % 84); x < 720; x += 86) rect(x, y, 82, 38, 6, '#ffb47744', '#4b252337', 2);
  rect(29, 19, 662, 417, 32, ['#40262a', '#6e3531', '#bc5829'], '#e9904d', 9);
  glow(362, 398, 351, '#ffa83676');
  for (const y of [170, 361]) {
    rect(57, y - 83, 606, 106, 16, ['#87422a', '#c6662f'], '#3c2525');
    for (let j = 0; j < 17; j++) line([75 + j * 35, y - 80, 69 + j * 36, y + 16], '#632e2477', 5);
    rect(49, y + 13, 622, 17, 7, ['#f5b166', '#99512f'], '#492622');
  }
  r.heat.forEach((v, i) => {
    const [x, y] = cell(r.id, i);
    const done = v >= 1,
      hot = v > 1.32;
    shadow(x, y + 20, 77, 20);
    if (done) glow(x, y, 100, hot ? '#ff4d28' : '#ffcd35');
    if (v >= 0)
      around(
        x,
        y + 16,
        ((i % 3) - 1) * 0.06,
        () => {
          const body = done ? ['#fff19c', '#ffb43b', '#b45016'] : ['#fff6d8', '#f5cf90', '#c99466'];
          if (i % 3 === 1) for (const d of [-1, 1]) oval(d * 43, -61, 22, 22, body, ink, 4);
          oval(0, -35, 72, 43, body, done ? '#ffdd65' : ink, 5);
          for (let j = 0; j < 21; j++) {
            const u = ((j * 37) % 105) - 52,
              h = (j * 43) % 38;
            oval(u, -48 + h, 1.1, 0.94, '#af4d212f');
          }
          if (i % 3 === 1) {
            for (const d of [-1, 1]) {
              oval(d * 26, -40, 4, 6, ink);
              oval(d * 41, -25, 9, 5, '#e9935e');
            }
            oval(0, -27, 15, 10, '#fff3c4');
            oval(0, -33, 6, 4, ink);
            line([0, -32, 0, -26, -5, -24], ink, 2);
            line([0, -26, 5, -24], ink, 2);
          } else
            for (let k = -1; k <= 1; k++)
              oval(k * 34, -56 + Math.abs(k) * 7, 6, 20, '#fff6c4', '#dfa865', 2, 0.55);
          if (done) {
            for (let k = -1; k <= 1; k++) {
              const a = t * 5 + k;
              line(
                [k * 29, -83, k * 29 + 4 * Math.sin(a), -94, k * 29 - 4 * Math.sin(a), -106],
                '#fff5da9c',
                4,
              );
            }
            star(61, -63, 21 + 2 * Math.sin(t * 8), '#ffdb37', '#fffbc5');
          }
        },
        0.6 + Math.min(1, v) * 0.4,
      );
    rect(x - 73, y + 51, 146, 12, 6, '#3b1a1e', '#df9966', 2);
    rect(x + 22, y + 54, 40, 6, 3, '#ffdc6e');
    if (v >= 0) oval(x - 70 + v * 91, y + 57, 7, 10, hot ? '#ff8978' : '#fffce9', ink, 2);
    if (cursor && r.index === i) focus(x, y - 4, 176, 152, t);
  });
}
function gear(p, x, y, r, t) {
  const { around, rect, oval, line } = p;
  around(x, y, t, () => {
    for (let i = 0; i < 12; i++)
      around(0, 0, (i / 12) * TAU, () => rect(-12, r * 0.76, 24, 24, 5, '#d18239', ink));
    oval(0, 0, 0.86 * r, 0.86 * r, ['#ffdf8d', '#bc632a'], ink, 5);
    oval(0, 0, 0.62 * r, 0.62 * r, '#66372e', ink);
    for (let j = 0; j < 6; j++) around(0, 0, (j / 6) * TAU, () => line([0, 0, 0, r * 0.62], '#d1964a', 11));
    oval(0, 0, 12, 12, '#ffe3a3', ink);
  });
}
function clock(p, r, t) {
  const { c, wood, around, oval, line, rect, star, text, path, glow } = p;
  for (let k = -1; k < 8; k++) wood(95 * k, 0, 95, 456, 5, ['#7e412e', '#9d5137', '#723526']);
  rect(21, 21, 678, 414, 32, ['#32232a', '#6c3830'], '#ecb567', 6);
  for (const sign of [-1, 1]) {
    const x = 360 + sign * 253;
    gear(p, x, 75, 76, sign * t * 0.57);
    gear(p, x + sign * 13, 203, 58, -sign * t * 0.76);
    around(x, 205, Math.sin(t * 3.6) * 0.21, () => {
      line([0, 0, 0, 138], ink, 20);
      line([0, 0, 0, 138], '#f5c268', 11);
      oval(0, 142, 44, 44, ['#ffe89b', '#d58233'], ink, 6);
      oval(0, 142, 31, 31, null, '#fae598', 4);
      star(0, 142, 20);
    });
  }
  around(360, 228, 0, () => {
    oval(0, 6, 215, 215, '#35232a80');
    oval(0, 0, 213, 213, ['#fff3af', '#b16230', '#ffca6a'], ink, 6);
    oval(0, 0, 196, 196, ['#fffcec', '#ffe2ac'], '#955b33', 6);
    oval(0, 0, 138, 138, null, '#cfac79', 2);
    const sector = (radius, color, w) => {
      c.beginPath();
      c.arc(0, 0, radius, r.target - r.width, r.target + r.width);
      c.lineCap = 'butt';
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
      c.lineCap = 'round';
    };
    sector(156, '#2b997c', 72);
    for (let i = 0; i < 60; i++)
      around(0, 0, (i / 60) * TAU, () => line([0, -187, 0, i % 5 ? -179 : -170], '#623720', i % 5 ? 2 : 5));
    for (let i = 1; i <= 12; i++)
      text(i, Math.sin((i * TAU) / 12) * 113, -Math.cos((i * TAU) / 12) * 113, 27);
    const bx = Math.cos(r.target) * 155,
      by = Math.sin(r.target) * 155;
    glow(bx, by, 37, '#ffef7c');
    star(bx, by, 23, '#ffd83a', '#fffdbe');
    around(0, 0, r.angle, () => {
      line([-40, 5, 153, 5], '#67372144', 13);
      path([-44, -11, 128, -6, 136, -17, 172, 0, 136, 17, 128, 6, -44, 11], '#d45237', '#823a26', 4);
      line([-38, -6, 124, -3], '#ff9566', 3);
    });
    oval(0, 0, 22, 22, '#ffcd6b', ink, 4);
    oval(0, 0, 11, 11, '#a1442a');
  });
}
function pipes(p, r, t, cursor) {
  const { c, rect, line, oval, focus, flower, glow, around } = p;
  rect(0, 0, 720, 456, 0, ['#7ba353', '#c4cf73', '#7ca251']);
  for (let i = 0; i < 74; i++) {
    const x = (i * 171) % 720,
      y = (i * 73) % 444;
    if (x > 107 && x < 613 && y > 22 && y < 441) continue;
    oval(x, y, 14, 5, i % 2 ? '#5e8f48' : '#749e47', null, 0, Math.cos(i));
    if (i % 5 === 1) flower(x, y, 11, ['#fff1ad', '#fdece1', '#ffa67d'][i % 3]);
  }
  rect(109, 27, 502, 407, 34, '#6e7731');
  rect(112, 22, 496, 406, 29, '#65432f', '#f8d378', 5);
  line([37, 49, 37, 105, 138, 105], ink, 50);
  line([37, 49, 37, 105, 138, 105], '#e2ad53', 43);
  line([37, 49, 37, 105, 138, 105], '#289acf', 26);
  oval(37, 46, 25, 15, '#59e0f7', ink, 5);
  line([580, 349, 637, 349, 637, 373], ink, 43);
  line([580, 349, 637, 349, 637, 373], '#d99a4c', 36);
  r.pipes.forEach((mask, i) => {
    const [x, y] = cell(r.id, i);
    const wet = r.wet.includes(i);
    rect(x - 56, y - 59, 112, 118, 13, wet ? ['#d6ead0', '#86bdae'] : ['#f4d69b', '#cfa569']);
    const pts = [];
    for (let n = 0; n < 4; n++) if (mask & (1 << n)) pts.push(x + [0, 58, 0, -58][n], y + [-61, 0, 61, 0][n]);
    c.lineCap = 'butt';
    for (const [w, color] of [
      [50, '#734732'],
      [43, wet ? '#75e2eb' : '#f6bb73'],
      [30, wet ? '#228ecc' : '#b97448'],
    ]) {
      line([...pts.slice(0, 2), x, y, ...pts.slice(2)], color, w);
    }
    c.lineCap = 'round';
    for (let n = 0; n < 4; n++)
      if (mask & (1 << n))
        around(x, y, (n * TAU) / 4, () => {
          rect(-28, -53, 56, 11, 4, '#ffc85f', ink, 2);
          if (wet) oval(0, -14 - ((t * 30 + 7 * i) % 24), 5, 6, '#acfafa');
        });
    oval(x, y, 17, 17, wet ? '#99eef4' : '#ffd98a', ink, 3);
    line([x - 6, y + 5, x + 6, y - 5], ink, 3);
    if (i === r.index && cursor) focus(x, y, 98, 104, t);
  });
  if (r.stars) line([592, 349, 637, 349, 637, 373], '#228ecc', 21);
  oval(667, 414, 46, 12, '#5d502a');
  for (let i = 0; i < 3; i++)
    around(668, 407, (i - 1) * 0.55, () => {
      const dy = i === 1 ? -105 : -75;
      line([0, 0, 0, dy], '#377341', 8);
      oval(12, dy * 0.45, 19, 8, '#69b354', '#28572a', 2, -0.5);
      if (r.stars) {
        glow(0, dy, 48, '#fff196');
        flower(0, dy, 28, ['#ff859d', '#fff9e1', '#ffb767'][i]);
      } else oval(0, dy, 13, 22, '#ff92a1', '#bc4258', 3, 0.08 * Math.sin(t));
    });
}
function canvasArt(p, r, t, cursor) {
  const { rect, oval, wood, path, flower, text, line, star, around, focus } = p;
  for (let j = 0; j < 7; j++) wood(-15, 68 * j, 750, 69, 6, ['#8f5045', '#713834']);
  rect(30, 21, 476, 273, 14, '#f7ddb2', ink, 5);
  const pigment = (k) =>
    r.order.indexOf(k) < r.score ? swatches[k][1] : k === r.order[r.score] ? '#ffe5ae' : '#fff9e7';
  const edge = '#a46e51';
  rect(46, 36, 444, 242, 5, pigment(4), edge);
  oval(403, 86, 31, 31, pigment(5), edge);
  for (let j = 0; j < 10; j++) around(403, 86, (j * TAU) / 10, () => line([0, 37, 0, 43], edge, 3));
  path(
    [46, 202, 46, 164, 116, 87, 180, 146, 262, 85, 339, 157, 430, 122, 490, 167, 490, 200],
    pigment(2),
    edge,
  );
  rect(46, 177, 444, 100, 0, '#99d8d7', edge);
  for (let j = 0; j < 8; j++)
    line([383 + ((j * 37) % 76), 196 + j * 8, 404 + ((j * 37) % 76), 196 + j * 8], '#f1ffea', 3);
  path([46, 237, 106, 212, 165, 202, 264, 197, 329, 215, 391, 241, 409, 277, 46, 277], pigment(1), edge);
  rect(150, 123, 146, 98, 5, '#ffe7b9', edge);
  rect(202, 172, 41, 49, 14, '#9d6552', edge);
  for (const x of [161, 257]) {
    rect(x, 165, 26, 31, 4, '#addcdb', edge);
    line([x + 13, 165, x + 13, 196], edge);
    line([x, 181, x + 26, 181], edge);
  }
  path([125, 149, 221, 68, 321, 149], pigment(0), edge);
  for (let j = 0; j < 9; j++) flower(74 + j * 35, 237 + Math.sin(j * 6.9) * 12, 13, pigment(3));
  const k = r.order[r.score] ?? r.order[5];
  if (!r.finished) {
    const [x, y] = [
      [220, 122],
      [327, 255],
      [104, 142],
      [115, 237],
      [83, 65],
      [403, 86],
    ][k];
    star(x, y, 13 + Math.sin(t * 4) * 3, '#f5b527', '#996331');
  }
  rect(525, 22, 163, 267, 20, '#fff8dd', ink, 5);
  text('色卡', 606, 55, 26);
  oval(606, 121, 48, 45, swatches[k][1], ink, 3);
  text(swatches[k][0], 606, 193, 29);
  const components = r.finished ? swatches[k].slice(2) : r.mixed;
  for (const [slot, x] of [565, 644].entries()) {
    oval(x, 244, 23, 23, paint[components[slot]]?.[1] ?? '#e9d4a8', '#a87c4f', 3);
  }
  text('+', 603, 245, 28);
  if (!r.finished) text('?', 644, 245, 26);
  wood(38, 288, 470, 16);
  rect(45, 321, 630, 119, 53, ['#ffe0a3', '#d8a36a'], ink, 4);
  r.palette.forEach((slot, i) => {
    const [name, color] = paint[slot];
    const [x, y] = cell(r.id, i);
    oval(x, y + 3, 50, 49, '#814837');
    oval(x, y, 48, 47, color, '#b37448', 3);
    oval(x - 18, y - 29, 14, 6, '#fffbe287', null, 0, -0.58);
    if (slot === r.mixed[0]) oval(x, y, 54, 54, null, '#72e5cd', 6);
    text(name, x, y + 3, 28, slot === 0 || slot === 2 ? '#fff8da' : ink);
    if (cursor && i === r.index) focus(x, y, 111, 98, t);
  });
}
function stamp(p, k, x, y, bounce) {
  const { oval, star, line, rect, flower, path, around } = p;
  around(
    x,
    y,
    -0.14 * bounce,
    () => {
      if (k === 0) star(0, 0, 34);
      if (k === 1) flower(0, 0, 28, '#ee6f80');
      if (k === 2) {
        for (const d of [-1, 1]) oval(d * 21, -18, 12, 12, '#db995e', ink);
        oval(0, 3, 32, 26, '#e4a767', ink);
        for (const d of [-1, 1]) oval(d * 12, 1, 3, 5, ink);
        oval(0, 10, 5, 3, ink);
      }
      if (k === 3) {
        path([-24, -1, -37, -14, -37, 13, -24, 4], '#6db59d', ink);
        oval(2, 0, 28, 19, '#58bad3', ink);
        oval(15, -3, 3, 4, ink);
      }
      if (k === 4) {
        oval(0, 2, 25, 25, '#e45934', ink);
        line([0, -17, 4, -32], ink, 4);
        oval(11, -26, 13, 6, '#81aa41', ink, 2, -0.43);
      }
      if (k === 5) {
        rect(-10, -12, 20, 38, 9, '#f4cb9a', ink);
        oval(0, -9, 31, 17, '#9666c1', ink);
        for (const j of [-1, 1]) oval(j * 13, -10, 5, 5, '#fff0be');
      }
    },
    1 + 0.2 * bounce,
  );
}
function books(p, r, t, cursor) {
  const { oval, rect, line, path, wood, focus, star } = p;
  rect(0, 0, 720, 456, 0, ['#305b56', '#253939']);
  for (let row = 0; row < 3; row++) wood(10, 142 + row * 138, 700, 21, 5);
  r.cards.forEach((k, i) => {
    const [x, y] = cell(r.id, i);
    const matched = r.found.includes(i),
      open = matched || r.open.includes(i);
    const base = matched
      ? '#78b478'
      : open
        ? '#ffcb68'
        : ['#aa514b', '#507ca6', '#568d77'][Math.floor(i / 4)];
    rect(x - 56, y - 50, 112, 108, 10, '#804433', '#412128', 4);
    rect(x - 55, y - 49, 110, 102, 9, '#edd8a3');
    line([x - 48, y + 49, x + 44, y + 49], '#b78b5f', 2);
    rect(x - 56, y - 58, 112, 102, 9, base, '#442738', 3);
    rect(x - 49, y - 51, 98, 88, 5, open ? '#fff5d5' : null, '#ffdb8f', 2);
    if (open) {
      const fresh = r.open.at(-1) === i || (!r.open.length && r.found.slice(-2).includes(i));
      const progress = fresh && !r.finished ? Math.min(1, (r.time - r.noted) / 0.25) : 1;
      const bounce = Math.sin(progress * Math.PI);
      stamp(p, k, x, y - 6, bounce);
      if (matched) star(x + 41, y - 42, 15 + bounce * 6);
    } else {
      line([x - 39, y - 51, x - 39, y + 37], '#ffdb8f', 2);
      oval(x + 6, y - 5, 26, 26, null, '#ffdb8f', 2);
      star(x + 6, y - 5, 18, '#ffdb8f', null, 4);
      path(
        [x + 19, y - 57, x + 36, y - 57, x + 36, y - 27, x + 28, y - 34, x + 19, y - 27],
        '#ffcc68',
        ink,
        2,
      );
    }
    if (i === r.index && cursor) focus(x, y, 132, 120, t);
  });
}
export const workshop = { bakery: oven, clock, flowers: pipes, art: canvasArt, books };
