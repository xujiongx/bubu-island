import { TAU } from '../../shared/math.js';
import { buoyColors, lane, litBuoy } from './rules.js';
import { cell } from './illustration.js';

const ink = '#653727';
function mill(p, r, t) {
  const { rect, line, oval, path, shadow, sky, clouds, hill, around, star, glow } = p;
  sky();
  clouds(t);
  hill(398, 166, 410, 150, '#9bbaa0');
  hill(83, 215, 360, 144, '#80b284');
  hill(590, 185, 375, 214, '#689f7a');
  for (let j = 0; j < 15; j++)
    p.pine(j * 51, 291 + Math.sin(j) * 11, 62 + ((j * 37) % 42), j % 2 ? '#4c8964' : '#5a9566');
  path([246, 289, 280, 121, 360, 121, 392, 289], '#f5d7a5', '#ae7854');
  path([261, 135, 320, 70, 379, 135], '#b05233', '#96482b');
  path([361, 135, 392, 289, 365, 289, 341, 135], '#ad69362e');
  for (let j = 0; j < 10; j++) rect(282 + ((j * 17) % 66), 157 + 10 * j, 14, 5, 2, '#edb26a');
  rect(300, 231, 39, 58, 18, '#855034');
  line([320, 234, 320, 283], '#713b21', 2);
  oval(313, 259, 3, 3, '#ffcd69');
  for (let x of [283, 357]) {
    rect(x - 9, 189, 18, 26, 7, '#588485', '#c78545', 3);
    line([x - 9, 203, x + 9, 203], '#f6d79a', 3);
  }
  around(320, 143, t * 0.73, () => {
    for (let j = 0; j < 4; j++)
      around(0, 0, (j * TAU) / 4, () => {
        rect(-4, 23, 29, 102, 2, '#fff4d3', '#ba8351', 3);
        for (let k = 0; k < 5; k++) line([0, 36 + 20 * k, 25, 36 + 20 * k], '#d6a576', 2);
        line([0, 0, 0, 127], '#916140', 6);
      });
    oval(0, 0, 15, 15, '#ad7347', '#7d4f2f');
  });
  hill(111, 279, 710, 292, '#dba349');
  hill(598, 253, 590, 258, '#edbd60');
  for (let j = 0; j < 80; j++) {
    const x = (j * 43) % 720,
      y = 270 + ((j * 19) % 199);
    line([x, y + 35, x + 4, y + 6], '#bf852e', 2);
    oval(x + 6, y, 4, 13, '#ffda7a', null, 0, 0.37);
  }
  for (let i = 0; i < 5; i++) {
    const x = lane(i);
    rect(x - 66, 0, 132, 456, 0, i === r.index ? '#ffffee36' : '#ffffff09');
    if (i < 4) for (let k = 0; k < 17; k++) rect(x + 69, k * 28, 2, 12, 1, '#fffde688');
  }
  const drops = r.stars
    ? []
    : r.time
      ? r.drops
      : [
          { i: 1, born: -0.65, duration: 2 },
          { i: 3, born: -1.25, duration: 2 },
          { i: 4, born: -0.37, duration: 2, stone: true },
        ];
  for (const d of drops) {
    const x = lane(d.i),
      y = -40 + (410 * (r.time - d.born)) / d.duration;
    if (d.stone) {
      around(x, y, t * 1.8, () => {
        path([-32, 11, -23, -23, -4, -34, 27, -16, 36, 15, 11, 29, -20, 27], '#737582', '#432e31', 5);
        path([-30, 10, -23, -22, -4, -31, 19, -16, -7, -4], '#b0b8b7');
        line([13, 4, 23, 8, 8, 20], '#484557', 5);
      });
    } else
      around(x, y, 0.27 * Math.sin(2 * t + x), () => {
        glow(0, 0, 65, '#fff9bd');
        for (const s of [-1, 0, 1])
          around(0, 20, 0.57 * s, () => {
            line([0, 26, 0, -48], ink, 8);
            line([0, 26, 0, -48], '#ffd23c', 4);
            for (let k = 0; k < 5; k++)
              oval(k % 2 ? 6 : -6, -17 - k * 9, 7, 13, '#ffd435', '#96441e', 2, k % 2 ? 0.5 : -0.5);
          });
        rect(-19, 13, 38, 15, 5, '#f5673e', ink, 3);
        star(30, -40, 12, '#fff9b8', null, 4);
      });
  }
  around(r.x, 388, 0, () => {
    shadow(0, 49, 70, 11);
    const bundles = Math.ceil(r.score / 2);
    for (let j = 0; j < bundles; j++) {
      const offset = j - (bundles - 1) / 2;
      around(offset * 14, -12, offset * 0.17, () => {
        line([0, 0, 0, -50], '#ae5c24', 5);
        for (let k = 0; k < 5; k++)
          oval(k % 2 ? 4 : -4, -17 - k * 7, 6, 11, '#ffdf41', '#a9611c', 2, k % 2 ? 0.48 : -0.48);
      });
    }
    path([-64, -12, -46, 44, 46, 44, 64, -12], '#c16d30', ink, 6);
    for (let a = -3; a <= 3; a++) line([a * 17, -8, a * 13, 42], '#8c4527', 5);
    for (let j = 0; j < 3; j++) line([-53 + j * 3, 3 + j * 14, 53 - j * 3, 3 + j * 14], '#f2ae58', 8);
    rect(-70, -24, 140, 20, 9, '#ffc668', ink, 5);
    star(0, 18, 18, '#ffe17a', ink);
  });
}
function water(p, t, y, night) {
  const { rect, line } = p;
  rect(0, y, 720, 456 - y, 0, night ? ['#345d89', '#122c51'] : ['#69d6cb', '#3095ab', '#135575']);
  for (let j = 0; j < 54; j++) {
    const x = (j * 137 + Math.sin(j + t * 2) * 11) % 720,
      h = y + 9 + ((j * 119) % (450 - y));
    line([x, h, x + 15 + (j % 37), h], '#f6f6c032', 2 + (j % 3));
  }
}
function light(p, r, t, cursor) {
  const { rect, shadow, sky, path, oval, line, star, glow, around, focus, text } = p;
  sky(true);
  around(167, 86, Math.sin(t * 0.71) * 0.2, () => path([0, -3, 674, -68, 674, 63, 0, 5], '#fff6af41'));
  water(p, t, 213, true);
  path([0, 182, 64, 170, 122, 173, 207, 192, 289, 240, 0, 248], '#222d46');
  path([135, 188, 152, 76, 181, 76, 197, 201], '#fff3ce', '#532d36');
  path([145, 118, 188, 109, 191, 135, 141, 144], '#c94742');
  rect(144, 74, 45, 27, 5, '#fefcbd', ink);
  rect(136, 99, 61, 9, 3, '#ff684b', ink);
  path([135, 74, 168, 50, 199, 74], '#ed493a', ink);
  glow(168, 89, 49, '#fff167');
  const beam = r.playback !== null ? litBuoy(r) : r.time - r.pulseTime < 0.3 ? r.pulse : -1;
  for (let i = 0; i < 4; i++) {
    const [x, y] = cell(r.id, i),
      lit = beam === i;
    for (let j = 0; j < 4; j++) {
      const a = 18 + Math.sin(j + t) * 6;
      line([x - a + j * 6, 418 + 9 * j, x + a + j * 6, 418 + 9 * j], buoyColors[i] + '66', 4);
    }
    if (lit) glow(x, y - 26, 139, '#fffa9e');
    around(x, y + Math.sin(t * 2.7 + i) * 6, 0.06 * Math.sin(t * 2 + i), () => {
      shadow(0, 69, 67, 10);
      rect(-21, -51, 42, 81, 8, '#e3d3b6', '#303853', 5);
      rect(-41, -14, 82, 62, 14, buoyColors[i], '#303853', 5);
      rect(-39, 15, 78, 14, 0, '#faf9e5');
      rect(-62, 39, 124, 27, 13, buoyColors[i], '#303853', 5);
      oval(0, -40, 39, 39, lit ? '#ffffbf' : buoyColors[i], lit ? '#fffddf' : '#29304d', 6);
      oval(-15, -60, 12, 6, '#ffffff7d', null, 0, -0.43);
      if (lit) {
        star(0, -40, 28, '#ffa419');
        star(39, -90, 16, '#fffcc4', null, 4);
      } else text(i + 1, 0, -36, 34, '#2d2b45');
      if (cursor && i === r.index && r.playback === null) focus(0, -4, 134, 169, t);
    });
  }
  rect(271, 95, 299, 69, 34, '#142c51d9', '#fdf3ce6e', 2);
  for (let i = 0; i < r.pattern.length; i++) {
    const pitch = Math.min(53, 268 / r.pattern.length);
    const x = 421 + (i - (r.pattern.length - 1) / 2) * pitch;
    if (i < r.heard) star(x, 130, Math.min(19, pitch * 0.46), '#ffda53');
    else
      oval(
        x,
        130,
        12,
        12,
        beam >= 0 && i === Math.floor((r.playback - 0.32) / r.beat) ? '#ffe777' : '#b9ddf262',
        '#c4ebef',
        2,
      );
  }
}
function fish(p, x, y, d, size, fill) {
  const { around, path, oval, line } = p;
  around(
    x,
    y,
    0,
    () => {
      path([-24 * d, 0, -55 * d, -21, -48 * d, 0, -55 * d, 21], fill, ink);
      path([-18 * d, -17, 0, -33, 15 * d, -12], fill, ink);
      oval(0, 0, 39, 23, fill, ink, 4);
      oval(5 * d, 11, 24, 8, '#fff9cead');
      oval(19 * d, -4, 8, 9, '#fff7da', ink, 2);
      oval(22 * d, -4, 4, 5, '#173642');
      line([-16 * d, -13, -20 * d, 0, -17 * d, 11], '#fff4d987', 5);
    },
    size,
  );
}
function fishing(p, r, t) {
  const { line, sky, hill, oval, rect, wood, glow, text, clouds, around } = p;
  sky();
  clouds(t);
  hill(413, 141, 371, 113, '#a5bd94');
  hill(120, 129, 229, 91, '#75ae78');
  hill(610, 143, 254, 88, '#63a277');
  for (let j = 0; j < 10; j++) p.pine(500 + j * 25, 199, 33 + ((j * 13) % 31), '#3d825d');
  for (let j = 0; j < 3; j++) {
    const bx = 377 + j * 49,
      by = 76 + Math.sin(t + j) * 9 + j * 17;
    line([bx, by - 6, bx + 8, by, bx + 16, by - 6], '#426b80', 3);
  }
  water(p, t, 194, false);
  glow(601, 196, 99, '#fff09767');
  for (let j = 0; j < 13; j++) {
    const bx = 600 + Math.sin(3 * j + t) * 21,
      by = 198 + j * 4.4;
    line([bx - 25 + j, by, bx + 25 - j, by], '#ffefb290', 2.7);
  }
  for (let z = 0; z < 25; z++) {
    const bx = (z * 67) % 720,
      h = 18 + ((z * 23) % 68),
      s = Math.sin(t + z) * 11;
    line([bx, 457, bx + 6, 458 - h * 0.47, bx + s, 458 - h], z % 2 ? '#344e5c' : '#205369', 4);
    oval(bx + s + 7, 458 - h * 0.8, 6, 14, z % 2 ? '#427568' : '#277063', null, 0, 0.6);
  }
  for (let i = 0; i < 6; i++) {
    const d = i % 2 ? 1 : -1;
    fish(
      p,
      ((i * 151 + t * (26 + 4 * i)) % 910) * d + (d < 0 ? 815 : -95),
      286 + 23 * i + Math.sin(i + t * 2) * 12,
      d,
      0.65 + i * 0.03,
      ['#71c4af', '#f49258', '#ddcf66'][i % 3],
    );
  }
  for (let i = 0; i < 44; i++) {
    const y = 460 - ((i * 53 + t * 32) % 242);
    oval(((i * 113) % 730) + Math.sin(y / 26) * 6, y, 2 + (i % 5), 2 + (i % 5), null, '#d6fded88', 1.5);
  }
  const reeling = r.stage === 'reel',
    bite = r.stage === 'bite';
  const x = 401 + 18 * Math.sin(t * 1.7),
    y = 218 + 5 * Math.sin(t * 4) + (bite ? 36 : 0);
  wood(-10, 150, 178, 31);
  wood(92, 180, 35, 94, 4);
  line([38, 141, 176, 50, 257, 35, 313, 48], ink, 13);
  line([38, 139, 176, 48, 257, 33, 313, 46], '#c68951', 7);
  oval(91, 129, 16, 16, '#d5975a', ink, 4);
  oval(91, 129, 8, 8, '#854931');
  line([91, 129, 106, 134], ink, 5);
  for (let j = 0; j < 4; j++) oval(118 + j * 15, 90 - j * 10, 4, 11, '#ad683d', ink, 2, -0.56);
  if (r.stars) {
    line([313, 46, 368, 134], '#fffcdd', 3);
    glow(367, 213, 157, '#fff4c4');
    around(367, 208, -1.33, () => fish(p, 0, 0, 1, 2.25, '#ffc34d'));
    for (const [cx, cy] of [
      [279, 137],
      [473, 202],
      [269, 274],
    ])
      p.star(cx, cy, 21, '#ffda4a', '#fff9c7');
    return;
  }
  line([313, 46, x, y], '#fffcdd', 3);
  if (!reeling) {
    oval(x, 219, 62 + Math.sin(t * 4) * 11, 14, null, '#d3fff7', 3);
    if (bite) {
      glow(x, y, 92, '#ffeb74');
      text('!', x + 14, 166, 77, '#ff5c33', '#fffbe2');
    }
    around(x, y, bite ? 0.39 : Math.sin(t) * 0.1, () => {
      line([0, -57, 0, 36], '#663820', 6);
      oval(0, 0, 17, 32, '#f8f1ce', ink, 3);
      rect(-17, -18, 34, 25, 9, '#ee5239');
      oval(0, -44, 6, 13, '#f85542', ink, 2);
    });
  } else {
    const fy = 368 - (115 * r.line) / (6 + r.score);
    line([x, y, x + 14, fy], '#fff4ce', 3);
    fish(p, x - 37, fy, 1, 1.56, '#ffc34d');
    rect(150, 81, 424, 87, 27, '#163d50df');
    rect(193, 107, 338, 20, 10, '#f17b51');
    rect(231, 107, 255, 20, 3, '#70ce88');
    rect(189 + 338 * r.tension, 99, 10, 37, 5, '#fffac7', '#75332d', 2);
    for (let i = 0; i < 6 + r.score; i++) oval(238 + i * 37, 149, 9, 9, i < r.line ? '#ffcb59' : '#647f88');
  }
}
function cabin(p, r, t) {
  const { sky, hill, pine, wood, line, oval, rect, around, clouds } = p;
  sky();
  clouds(t);
  hill(513, 168, 391, 288, '#89b37c');
  hill(114, 223, 299, 234, '#80a56b');
  for (let i = 0; i < 20; i++)
    pine((i * 59) % 753, 375 + 23 * Math.sin(i), 135 + ((i * 137) % 79), i % 2 ? '#477e62' : '#568e6d');
  hill(130, 352, 693, 120, '#729855');
  hill(601, 365, 380, 110, '#85aa5a');
  for (let j = 0; j < 29; j++) {
    const x = (j * 41) % 720,
      y = 385 + ((j * 13) % 32);
    line([x - 3, y + 6, x, y - 4, x + 3, y + 6], '#5e884b', 4);
    if (j % 4 === 0) p.flower(x, y - 10, 6, '#ffe8a4');
  }
  for (let x of [53, 624]) wood(x, 10, 44, 424);
  wood(0, 0, 720, 39);
  wood(0, 417, 720, 44);
  for (let x of [75, 646])
    for (let y of [20, 435]) {
      oval(x, y, 9, 9, '#977156', ink);
      line([x - 4, y + 4, x + 4, y - 4], ink, 3);
    }
  function beam(x, y, w) {
    wood(x - w / 2, y - 18, w, 36, 7, ['#ffdb87', '#e09144']);
    if (w > 53) for (let d of [-1, 1]) oval(x + d * (w * 0.5 - 13), y, 4, 4, '#89482d');
  }
  r.stack.forEach(({ x, w }, i) => beam(x, 398 - i * 36, w));
  const top = r.stack.at(-1),
    y = 95 + 5 * Math.sin(t * 3);
  if (!r.finished) {
    for (let d of [-1, 1]) line([r.beam, 8, r.beam + d * top.w * 0.36, y], '#653727', 5);
    rect(r.beam - 24, 8, 48, 37, 7, '#cc5a36', ink, 4);
    oval(r.beam, 26, 10, 10, '#ffda71', ink, 3);
    for (let d of [-1, 1])
      for (let h = y + 30; h < 373 - r.score * 36; h += 19)
        line([top.x + (d * top.w) / 2, h, top.x + (d * top.w) / 2, h + 8], '#fffde49e', 3);
    beam(r.beam, y, top.w);
  }
  if (r.scrap && !r.finished) {
    const s = r.scrap,
      age = r.time - s.time;
    if (age < 1)
      around(s.x + age * 62 * s.sign, 398 - r.score * 36 + age * age * 620, age * 3 * s.sign, () =>
        beam(0, 0, s.w),
      );
  }
}
function tent(p, r, t) {
  const { sky, hill, pine, oval, path, line, glow, star } = p;
  sky(true, false);
  hill(506, 256, 514, 270, '#1e3854');
  hill(8, 225, 410, 289, '#234560');
  for (let i = 0; i < 16; i++) pine(50 * i - 13, 473, 85 + ((i * 47) % 67), '#18333e');
  for (let j = 0; j < 37; j++) {
    const x = 25 + ((j * 73) % 665) + Math.cos(t + j) * 9,
      y = 285 + ((j * 53) % 164) + Math.sin(t + j * 4) * 11;
    glow(x, y, 15, '#e3ff6a69');
    oval(x, y, 2.3, 2.3, '#e3ff82');
  }
  for (const i of r.route)
    for (const d of [1, 5])
      if ((d !== 1 || i % 5 !== 4) && r.route.includes(i + d)) {
        line([...cell(r.id, i), ...cell(r.id, i + d)], '#ded5eb57', 5);
      }
  if (r.visited.length > 1)
    line(
      r.visited.flatMap((i) => cell(r.id, i)),
      '#ffdd78',
      7,
    );
  for (const i of r.route) {
    const [x, y] = cell(r.id, i),
      lit = r.visited.includes(i);
    if (i === r.index) {
      glow(x, y, 55, '#ffc24b');
      oval(x, y, 37 + Math.sin(t * 6) * 3, 37 + Math.sin(t * 6) * 3, null, '#fff5a2', 5);
    }
    if (i === r.route[0]) {
      path([x - 39, y + 25, x, y - 30, x + 40, y + 25], '#ff9c3f', '#ffe2a2', 4);
      path([x - 17, y + 24, x, y - 9, x + 19, y + 24], '#863737');
    } else if (i === r.route.at(-1)) {
      glow(x, y, 45, '#fff690');
      oval(x, y, 28, 28, '#fff4ad');
      oval(x + 13, y - 8, 23, 23, '#283653');
    } else star(x, y, lit ? 25 : 21, lit ? '#ffcc42' : '#29466a', lit ? '#fff2a4' : '#d7eaff');
  }
}
export const landscape = { mill, light, fishing, cabin, tent };
