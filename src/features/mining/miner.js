import { bearColors, defaultLooks, facePaths, palette } from '../../characters/looks.js';

const { PI, sin, cos } = Math;
const cacao = '#572e24',
  bossInk = '#321c1c',
  iron = '#403138',
  sides = [-1, 1];
// Curves are fixed in character space. Only the transforms of individual joints change.
const curves = new Map();
function paint(c, path, fill, stroke, width) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(path);
  }
}
function shape(c, d, fill, stroke, width = 2.6) {
  if (!curves.has(d)) curves.set(d, new Path2D(d));
  paint(c, curves.get(d), fill, stroke, width);
}
function oval(c, x, y, w, h, fill, stroke, width = 2.6) {
  const path = new Path2D();
  path.ellipse(x, y, w, h, 0, 0, 2 * PI);
  paint(c, path, fill, stroke, width);
}
function line(c, x, y, u, v, color, w) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function fade(c, top, bottom, a, b) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function eyes(c, t, x, y, r) {
  const blink = Math.min(1, Math.abs((t % 4.1) - 2.8) * 12);
  for (const s of sides) {
    c.save();
    c.translate(x * s, y);
    c.scale(r / 5, r / 5);
    if (blink < 0.32) shape(c, 'M-4 0 Q0 1 4 0', null, bossInk, 2.9);
    else {
      c.scale(1, blink);
      oval(c, 0, 0, 5, 6.45, bossInk);
      oval(c, -1.65, -2, 1.86, 2.02, '#fffdfa');
      oval(c, 1.43, 3.1, 0.95, 1.06, '#ffca8d');
    }
    c.restore();
  }
}
// Helmet brim runs along y = 0. The little light pulses independently of the crank.
function helmet(c, t) {
  const gold = fade(c, -39, 0, '#ffcf4f', '#ee7217');
  shape(c, 'M-38 -4 C-37 -25 -24 -37 0 -37 S37 -25 38 -4Z', gold, cacao, 3);
  shape(c, 'M-10 -18 L-8 -36 Q-8 -40 0 -40 T8 -36 L10 -18', gold, '#ac5415', 2);
  shape(c, 'M-5 -36 H3 M-29 -21 Q-26 -26 -18 -29', null, '#fff7b3', 3.3);
  shape(c, 'M-37 -15 Q0 -20 37 -15 L38 -7 H-38Z', '#754329', cacao, 2);
  for (const s of sides) oval(c, 29 * s, -11.5, 1.85, 1.85, '#ffd267');
  shape(c, 'M-41 -7 Q0 -12 41 -7 Q45 -5 43 -1 Q41 2 33 1 Q0 -2 -33 1 Q-46 2 -41 -7Z', gold, cacao, 3);
  shape(c, 'M-37 -5 L-18 -6.5', null, '#fff3ab', 2.7);
  lamp(c, t);
}
function lamp(c, t) {
  oval(c, 0, -16, 15, 15, '#493645', cacao, 2);
  oval(c, 0, -16, 12.8, 12.8, fade(c, -29, -4, '#ffee9b', '#da8131'));
  oval(c, 0, -16, 10, 10, '#fff8a2', iron, 2);
  const glow = c.createRadialGradient(0, -16, 6, 0, -16, 25 + sin(t * 4));
  glow.addColorStop(0, '#fffbbd9c');
  glow.addColorStop(1, '#ffdb6400');
  oval(c, 0, -16, 27, 27, glow);
  oval(c, 0, -16, 7.1, 7.1, '#fffef0');
}

// Same slot order and colours as the 3D wardrobe. The lamp sits on a separate strap
// so the chosen headpiece stays visible at work.
const milk = '#fff6db',
  honey = '#ffcb48';
function daisy(c, x, y, size, color = milk) {
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5;
    oval(c, x + sin(a) * size * 0.6, y - cos(a) * size * 0.6, size * 0.42, size * 0.42, color);
  }
  oval(c, x, y, size * 0.38, size * 0.38, '#ffad32');
}
function bow(c, x, y, scale, color) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    shape(c, 'M2 0Q16 -16 16 -4V5Q16 15 2 3Z', color, cacao, 1.8);
    line(c, 4, 1, 8, 0, '#6c222643', 2);
    c.restore();
  }
  oval(c, 0, 1, 4.6, 4.9, color, cacao, 1.7);
  c.restore();
}
function sparkle(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  shape(c, 'M0 -1L.3 -.32L1 -.26L.47 .25L.62 1L0 .62L-.62 1L-.47 .25L-1 -.26L-.3 -.32Z', honey, cacao, 0.24);
  c.restore();
}
function hat(c, id, color) {
  c.save();
  c.translate(0, -38);
  if (id === 1) {
    c.translate(-29, -1);
    c.rotate(-0.33);
    bow(c, 0, 0, 1.1, color);
  } else if (id === 2) {
    c.rotate(-0.15);
    oval(c, -5, -10, 3.4, 4.7, color, cacao, 1.8);
    shape(c, 'M-36 1Q-42 -4 -31 -8Q-9 -18 20 -10Q38 -5 29 2Q16 12 -27 9Q-33 8 -36 1Z', color, cacao, 2.6);
    shape(c, 'M-34 3 Q-8 7 29 0 Q19 10 -27 9Z', '#84373636');
    shape(c, 'M-28 -5 Q-20 -9 -11 -9', null, '#fff9df90', 2.4);
    daisy(c, 14, 2, 6);
  } else if (id === 3) {
    c.rotate(-0.15);
    shape(c, 'M-17 -14L-7 -6L0 -18L7 -6L17 -14L13 2Q0 7 -13 2Z', color, cacao, 2);
    for (const i of [-1, 0, 1]) oval(c, i * 17, i ? -14 : -18, 2.4, 2.4, color, cacao, 1.3);
    shape(c, 'M0 0Q-7 -5 -4 -7Q-2 -9 0 -6Q2 -9 4 -7Q7 -5 0 0', '#ef4066');
  } else if (id === 4) daisy(c, 32, 4, 13, color);
  else if (id === 5) {
    line(c, 0, -2, 0, -10, '#517343', 3);
    shape(c, 'M0 -8Q-17 -5 -18 -17Q-5 -19 0 -9Q5 -19 18 -17Q17 -5 0 -8Z', color, cacao, 2);
  } else if (id === 6) {
    line(c, -45, 4, -17, -9, honey, 3);
    line(c, -40, -1, -40, 11, cacao, 1.8);
    oval(c, -40, 12, 3, 4, color, cacao, 1.2);
    daisy(c, -29, -2, 11, color);
    daisy(c, -39, 1, 5);
  } else if (id === 7) {
    shape(c, 'M-28 2 Q-21 -26 7 -16 Q25 -13 35 -2 L19 -4V3Z', color, cacao, 2);
    shape(c, 'M-15 -3Q-11 -13 0 -17M3 -5L4 -13', null, milk, 3);
    shape(c, 'M-28 -3Q-6 -9 20 -4L21 4Q-3 -1 -28 5Z', milk, cacao, 2);
    oval(c, 34, -1, 5, 5, milk, cacao, 1.7);
  } else if (id === 8 || id === 9) {
    shape(c, 'M-27 1Q-26 -17 0 -17T27 1Z', color, cacao, 2);
    if (id === 9) {
      for (const x of [-14, 0, 14]) line(c, x, -14, x, -1, '#78412788', 3);
      for (const y of [-11, -6]) line(c, -21, y, 21, y, '#78412788', 2);
    } else sparkle(c, 5, -9, 5);
    shape(c, 'M-27 -2Q2 -6 26 -2L34 4Q16 10 -27 1Z', color, cacao, 2);
  } else if (id === 10) {
    shape(c, 'M-21 2V-5C-34 -6 -30 -21 -14 -17Q0 -29 14 -17C30 -21 34 -6 21 -5V2Z', milk, cacao, 2);
    shape(c, 'M-21 -5Q0 -9 21 -5V2H-21Z', color, cacao, 1.8);
  } else if (id === 11) {
    shape(c, 'M-21 -2Q0 -34 22 -15L11 -14L22 -1Z', color, cacao, 2);
    oval(c, 0, -1, 31, 5, color, cacao, 2);
    shape(c, 'M3 -17Q-3 -8 9 -11C5 -2 -11 -10 3 -17Z', honey);
    sparkle(c, 21, -15, 4.4);
  }
  c.restore();
}
function bearHead(c, t, gaze, joy, tired, look, white) {
  const [, [piece, hatColor], [extra, accent]] = look;
  const { bubu, ink, bubuBlush, yier, yierBlush, dark, tongue } = bearColors;
  c.save();
  // Map the portrait's face into the space between the miner's hat and collar.
  c.scale(1.84, 1.84);
  c.translate(-36, -33.8);
  const fur = white ? fade(c, 10.4, 57.2, '#fff', '#f9e8df') : fade(c, 10.4, 57.2, '#f0b599', '#cd9179');
  fur.addColorStop(0.67, white ? yier : bubu);
  for (const s of sides) {
    const x = 36 + s * 19.1;
    oval(c, x, 14.9, 6.65, 6.65, white ? dark : fur, cacao, 1.5);
    if (!white) oval(c, x, 15.1, 4.32, 4.32, ink);
  }
  shape(c, facePaths.outline, fur, cacao, 1.5);
  c.translate(gaze * 2, joy ? -0.8 : 0);
  const blink = Math.min(1, Math.abs((t % 4.241) - 4.03) / 0.114);
  for (const s of sides) {
    oval(c, 36 + s * 18.45, 47.45, 5.1, 5.1, white ? yierBlush : bubuBlush);
    c.save();
    c.translate(36 + s * 10.3, 40.4);
    if (joy) shape(c, facePaths.happyEye, null, ink, 1.4);
    else if (tired) {
      c.scale(-s, 1);
      shape(c, facePaths.squeezeEye, null, ink, 1.4);
    } else if (blink < 0.3) shape(c, facePaths.sleepyEye, null, ink, 1.4);
    else oval(c, 0, 0, 2.5, 2.5 * blink, ink);
    c.restore();
  }
  if (joy) shape(c, facePaths.open, tongue, ink, 1.15);
  else if (tired) oval(c, 36, 42, 1.55, 1.95, ink);
  else shape(c, facePaths.smile, null, ink, 1.25);
  if (extra === 1 || extra === 2) {
    const color = palette[accent];
    shape(c, facePaths.glasses, null, color, 1.35);
    for (const s of sides) {
      const x = 36 + s * 10.25;
      oval(c, x, 39.5, 6.7, extra === 1 ? 6.7 : 5.4, extra === 1 ? '#eefaff24' : '#291c21', color, 1.45);
    }
    if (extra === 2) shape(c, facePaths.glint, null, '#fffc', 1.1);
  }
  c.restore();
  shape(c, 'M-49 -7Q0 -13 49 -7L47 -15Q0 -21 -47 -15Z', '#865038', cacao, 2.1);
  c.save();
  c.translate(gaze * 4, 0);
  c.scale(0.75, 0.75);
  lamp(c, t);
  c.restore();
  if (extra === 8) {
    shape(c, 'M-51 -1C-56 -65 56 -65 51 -1', null, palette[accent], 5);
    for (const side of sides) {
      oval(c, side * 51, 6, 7, 13, palette[accent], cacao, 2);
      sparkle(c, side * 51, 6, 4);
    }
  }
  hat(c, piece, palette[hatColor]);
  if (tired) {
    c.translate(49, -21 + sin(t * 9) * 3);
    shape(c, 'M0 -10Q13 6 0 6Q-12 6 0 -10Z', '#86e2ff', '#397798', 1.5);
    oval(c, -2, 1, 1.3, 2, 'white');
  }
}
function winch(c, spin) {
  const wood = fade(c, -26, -1, '#eb9949', '#a75125');
  const brass = fade(c, -19, -10, '#fff29a', '#ef9b27');
  shape(c, 'M-46 -7 H46 L48 1 H-48Z', wood, cacao, 3);
  shape(c, 'M-49 -18 H49 V-10 H-49Z', '#73626a', iron, 2.5);
  shape(c, 'M-26 -26 H26 V-3 H-26Z', wood, cacao, 2);
  // Rounded brass ridges on the rotating barrel.
  for (let x = -19; x <= 19; x += 6.3) {
    line(c, x - 1.5, -24, x + 1.5, -5, '#884526', 6.9);
    line(c, x - 1.5, -24, x + 1.5, -5, '#e7a54f', 5);
    line(c, x - 0.5, -18 + sin(spin) * 4, x, -16 + sin(spin) * 4, '#ffdc83', 3.7);
  }
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    shape(c, 'M22 -25 Q22 -28 26 -28 H30 Q33 -28 33 -25 V-3 H22Z', '#6c5b63', iron, 2.2);
    shape(c, 'M27 -1 L29 -22 Q34 -28 39 -22 L43 -1Z', wood, cacao, 2.8);
    oval(c, 34, -15, 5, 5, brass, iron, 2.5);
    oval(c, 33, -16, 1.7, 1.7, '#fff4b4');
    c.restore();
  }
  shape(c, 'M-10 -5 Q0 -11 10 -5 V1 H-10Z', '#7b7079', iron, 2.6);
  oval(c, 0, -1, 5, 3.2, '#35202a');
}
function arm(c, s, x, y, style, cloth, fur) {
  const a = 22 * s,
    b = -47;
  line(c, a, b, x, y, cacao, 21);
  line(c, a, b, x, y, fur, 15.6);
  if (!style) return;
  c.save();
  c.translate(a, b);
  c.rotate(Math.atan2(y - b, x - a));
  const len = Math.hypot(y - b, x - a) * ([4, 6, 7, 9].includes(style) ? 0.74 : 0.45);
  const sleeve = style >= 4 && style !== 10 ? cloth : milk;
  c.fillStyle = sleeve;
  c.fillRect(-1, -10, len + 1, 20);
  line(c, -1, -10, len, -10, cacao, 2.1);
  line(c, -1, 10, len, 10, cacao, 2.1);
  line(c, len, -10, len, 10, cacao, 1.8);
  line(c, len - 3, -9, len - 3, 9, style === 5 ? cacao : cloth, 2);
  c.restore();
}
function body(c, look, leftX, leftY, rightX, rightY, t, fur) {
  const [[style, clothId], , [extra, accent]] = look;
  const cloth = palette[clothId],
    accessory = palette[accent];
  for (const s of sides) {
    if (style === 5 || extra === 11) {
      c.save();
      c.translate(24 * s, -47);
      c.rotate(s * 0.42);
      oval(c, s * 14, 0, 14.5, 7.5, extra === 11 ? accessory : '#c1e9ee', cacao, 2);
      c.rotate(-s * 1.05);
      oval(c, s * 15, 0, 18, 9, extra === 11 ? accessory : '#e6faff', cacao, 2.2);
      c.restore();
    }
    arm(c, s, s < 0 ? leftX : rightX, s < 0 ? leftY : rightY, style, cloth, fur);
  }
  const shirt = style === 0 ? fur : style >= 4 ? cloth : milk;
  shape(c, 'M-25 -64Q-34 -49 -32 -28Q-31 -13 0 -13T32 -28Q34 -49 25 -64Q0 -79 -25 -64Z', shirt, cacao);
  if (style === 1 || style === 2) {
    for (const s of sides) line(c, 17 * s, -60, 13 * s, -39, cloth, 6);
    shape(c, 'M-21 -45Q0 -42 21 -45L22 -37L29 -35L28 -22H-28L-29 -35L-22 -37Z', cloth, '#5c383750', 1.6);
    for (const s of sides) oval(c, s * 13, -42, 2.6, 2.6, honey, '#77432e80', 1.1);
    if (style === 1) {
      shape(c, 'M-5 -43Q0 -48 5 -43Q6 -36 0 -34Q-6 -36 -5 -43', '#f64151');
      line(c, -3, -45, 3, -45, '#6fa645', 2.5);
      for (const s of sides) daisy(c, s * 19, -31, 3.6);
    } else {
      shape(c, 'M-9 -39H9V-29L0 -26L-9 -29Z', null, '#4c322758', 1.3);
      shape(c, 'M0 -38L2 -35L5 -34L3 -31L3 -28L0 -30L-3 -28L-3 -31L-5 -34L-2 -35Z', honey);
    }
  } else if (style === 3) {
    shape(c, 'M-23 -55L0 -45L23 -55L23 -45L0 -37L-23 -45Z', cloth);
    bow(c, 0, -40, 0.7, '#f2534a');
    line(c, -28, -31, 28, -31, cloth, 2.7);
  } else if (style === 4) {
    for (const s of sides) line(c, 6 * s, -57, 9 * s, -40, milk, 2.3);
    shape(c, 'M0 -30Q-8 -35 -5 -38Q-3 -40 0 -37Q3 -40 5 -38Q8 -35 0 -30', milk);
  } else if (style === 5) {
    for (const y of [-43, -30]) line(c, -27, y, 27, y, cacao, 6.6);
    daisy(c, 0, -48, 7);
  } else if (style === 6) {
    shape(c, 'M-21 -60L-2 -45L19 -61M-2 -45L-12 -34', null, milk, 4);
    line(c, -29, -33, 29, -33, honey, 7);
    daisy(c, 17, -43, 4);
  } else if (style === 7) {
    line(c, 0, -57, 0, -27, milk, 2);
    for (const s of sides) {
      oval(c, 16 * s, -39, 9, 3.2, milk);
      oval(c, 17 * s, -41, 4, 4, milk);
    }
  } else if (style === 8) {
    shape(c, 'M-17 -44L-12 -49V-31M-6 -43Q2 -55 6 -46Q7 -42 -5 -32H7', null, milk, 4);
    line(c, -29, -28, 29, -28, milk, 2);
  } else if (style === 9) {
    shape(c, 'M-16 -60L0 -39L16 -60', null, cacao, 4);
    line(c, -30, -32, 30, -32, cacao, 5);
    for (const side of sides) oval(c, 12 * side, -41, 2.7, 2.7, cacao);
  } else if (style === 10) {
    shape(c, 'M-14 -38H14V-27H-14Z', milk, cacao, 1.3);
    oval(c, 1, -40, 9, 4.5, '#e9a749', cacao, 1.3);
    for (const x of [-4, 0, 4]) line(c, x - 1, -43, x + 1, -40, milk, 1.3);
  } else if (style === 11) {
    line(c, -27, -47, 27, -47, honey, 3);
    for (const x of [-18, 0, 18]) sparkle(c, x, -35, 5);
  }
  if (extra === 3) {
    line(c, -23, -57, 14, -33, cacao, 3.1);
    shape(c, 'M7 -42L27 -39L25 -25L5 -28Z', accessory, cacao, 1.7);
    daisy(c, 16, -35, 4.5);
  } else if (extra === 4) {
    c.save();
    c.translate(9, -53);
    c.rotate(-0.236 + 0.06 * sin(t * 4));
    shape(c, 'M-5 0H6V19H-5Z', accessory, cacao, 1.7);
    for (let x = -4; x <= 5; x += 3) line(c, x, 18, x, 21, milk, 1.7);
    c.restore();
    shape(c, 'M-29 -60Q0 -54 29 -60L27 -49Q0 -40 -27 -49Z', accessory, cacao, 2.3);
  } else if (extra === 5) bow(c, 0, -47, 0.85, accessory);
  else if (extra === 6) {
    line(c, -32, -32, -39, -45, honey, 3);
    oval(c, -40, -46, 10, 10, accessory, cacao, 2);
    daisy(c, -40, -46, 6);
  } else if (extra === 7) {
    shape(c, 'M-18 -55Q0 -28 18 -55', null, honey, 2.5);
    shape(c, 'M0 -46Q-6 -34 8 -36C-1 -22 -15 -40 0 -46Z', accessory, cacao, 1.5);
  } else if (extra === 9) {
    shape(c, 'M-16 -58L-10 -42H10L16 -58', null, cacao, 2);
    shape(c, 'M-13 -45H13V-30H-13Z', accessory, cacao, 1.8);
    oval(c, 0, -37, 6, 6, iron, milk, 2);
  } else if (extra === 10) {
    line(c, -18, -56, 14, -36, cacao, 3);
    shape(c, 'M4 -28Q6 -44 19 -42Q34 -31 4 -28Z', accessory, cacao, 1.8);
    shape(c, 'M20 -42L19 -50M20 -42L27 -47', null, '#75b864', 3);
  }
}
function paw(c, x, y, white) {
  const fur = white
    ? fade(c, y - 10, y + 10, '#fff', '#f9e8df')
    : fade(c, y - 10, y + 10, '#efb69b', '#cf937b');
  oval(c, x, y, 10.3, 9.6, fur, cacao, 2.5);
}
// Keep the handle in place when the reel changes direction or stops.
const cranks = new WeakMap();
function crank(hook, t, phase) {
  const state = cranks.get(hook) ?? { t, spin: -0.37 };
  const speed = phase === 'down' ? 10 : phase === 'haul' ? -5.8 : phase === 'up' ? -10 : 0;
  state.spin = (state.spin + speed * Math.min(0.1, Math.max(0, t - state.t))) % (2 * PI);
  state.t = t;
  cranks.set(hook, state);
  return state.spin;
}

/** Draw from the cable outlet at (0, 0), in the same coordinates as the hook. */
export function drawMiner(c, d, hook, look) {
  const { t } = d,
    { phase, angle, burst } = hook;
  const white = hook === d.p2;
  look ??= white ? defaultLooks.yier : defaultLooks.bubu;
  const cheer = d.result === 'won',
    joy = cheer || (burst && burst.points >= 100 && t - burst.t < 0.48),
    tired = hook.load?.type === 'stone',
    moving = phase === 'up' || phase === 'haul',
    spin = crank(hook, t, phase),
    gaze = joy ? 0 : sin(angle),
    lift = cheer ? sin(t * 13) * 4 : 0,
    handX = 56 + cos(spin) * 4,
    handY = -19 + sin(spin) * 10,
    leftX = cheer ? -55 : -36,
    leftY = cheer ? -61 + lift : -27,
    rightX = cheer ? 55 : handX,
    rightY = cheer ? -61 - lift : handY;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  body(c, look, leftX, leftY, rightX, rightY, t, white ? bearColors.yier : bearColors.bubu);
  c.save();
  c.translate(gaze * 2, -103 + sin(t * 3) * 0.9 + (moving ? sin(spin) * 1.4 : 0) - lift);
  c.rotate(gaze * 0.065 + (cheer ? sin(t * 8) * 0.06 : 0));
  bearHead(c, t, gaze, joy, tired, look, white);
  c.restore();
  winch(c, spin);
  line(c, 47, -14, handX, handY, iron, 9);
  line(c, 47, -14, handX, handY, '#d89a4b', 4.6);
  line(c, handX - 5, handY, handX + 10, handY, iron, 8);
  paw(c, leftX, leftY, white);
  paw(c, rightX, rightY, white);
  c.restore();
}
/** 岩叔, matching the mole at the mine entrance. Origin at the portrait center. */
export function drawBoss(c, t, speech = 0) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.arc(0, 0, 49.9, 0, 2 * PI);
  c.clip();
  oval(c, 0, 50, 38, 29, '#287877', cacao, 3);
  for (const s of sides) {
    line(c, s * 19, 28, s * 16, 48, '#144d53', 8);
    oval(c, s * 17, 42, 3.7, 3.7, '#ffcf59', cacao, 1.3);
  }
  shape(c, 'M-26 25 Q-3 17 26 25 Q27 36 -3 43 Q-23 37 -26 25Z', '#ee5033', cacao, 2.5);
  c.translate(0, -11 + sin(t * 3) * 1.06);
  c.rotate(0.025 * sin(t * 2));
  shape(
    c,
    'M-40 12 Q-39 -19 0 -19 Q39 -19 40 12 Q42 42 0 44 Q-42 42 -40 12Z',
    fade(c, -7, 42, '#876052', '#523437'),
    '#3d2527',
    3,
  );
  for (const s of sides) {
    oval(c, 29 * s, 24, 6.6, 3.3, '#d87d68');
    line(c, s * 16, 5, s * 23, 6.7, '#e1a57f', 3.1);
  }
  eyes(c, t + 0.71, 19.5, 14, 3.65);
  oval(c, 0, 28, 22, 15, fade(c, 13, 43, '#ffe9c3', '#ffcd9d'));
  if (speech > 0.08) {
    oval(c, 0, 35, 5.8, 1.3 + speech * 4.2, bossInk);
    oval(c, 0, 36 + speech * 2, 3.2, speech * 1.7, '#ef9183');
  } else shape(c, 'M-6 34 Q0 40 6 34', null, bossInk, 2.2);
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    shape(c, 'M0 27 Q6 19 13 25 T29 27 Q17 40 0 29Z', '#3d2626', '#38201f', 1.3);
    c.restore();
  }
  oval(c, 0, 20, 11, 8.5, fade(c, 12, 29, '#ffac8e', '#e95856'), '#773e35', 2.4);
  oval(c, -3.4, 16.7, 3.9, 1.6, '#ffddc7');
  c.scale(0.94, 0.93);
  helmet(c, t);
  c.restore();
}
