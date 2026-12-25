const { PI, sin, cos } = Math;
const cacao = '#572e24',
  ink = '#321c1c',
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
function eyes(c, t, x, y, r, joy = false) {
  const blink = Math.min(1, Math.abs((t % 4.1) - 2.8) * 12);
  for (const s of sides) {
    c.save();
    c.translate(x * s, y);
    c.scale(r / 5, r / 5);
    if (joy || blink < 0.32) shape(c, joy ? 'M-5 0 Q0 -7 5 0' : 'M-4 0 Q0 1 4 0', null, ink, 2.9);
    else {
      c.scale(1, blink);
      oval(c, 0, 0, 5, 6.45, ink);
      oval(c, -1.65, -2, 1.86, 2.02, '#fffdfa');
      oval(c, 1.43, 3.1, 0.95, 1.06, '#ffca8d');
    }
    c.restore();
  }
}
// Helmet brim runs along y = 0. The little light pulses independently of the crank.
function helmet(c, t, orange = false) {
  const gold = fade(c, -39, 0, orange ? '#ffcf4f' : '#ffe977', orange ? '#ee7217' : '#f9a115');
  shape(c, 'M-38 -4 C-37 -25 -24 -37 0 -37 S37 -25 38 -4Z', gold, cacao, 3);
  shape(c, 'M-10 -18 L-8 -36 Q-8 -40 0 -40 T8 -36 L10 -18', gold, '#ac5415', 2);
  shape(c, 'M-5 -36 H3 M-29 -21 Q-26 -26 -18 -29', null, '#fff7b3', 3.3);
  shape(c, 'M-37 -15 Q0 -20 37 -15 L38 -7 H-38Z', '#754329', cacao, 2);
  for (const s of sides) oval(c, 29 * s, -11.5, 1.85, 1.85, '#ffd267');
  shape(c, 'M-41 -7 Q0 -12 41 -7 Q45 -5 43 -1 Q41 2 33 1 Q0 -2 -33 1 Q-46 2 -41 -7Z', gold, cacao, 3);
  shape(c, 'M-37 -5 L-18 -6.5', null, '#fff3ab', 2.7);
  oval(c, 0, -16, 15, 15, '#493645', cacao, 2);
  oval(c, 0, -16, 12.8, 12.8, fade(c, -29, -4, '#ffee9b', '#da8131'));
  oval(c, 0, -16, 10, 10, '#fff8a2', iron, 2);
  const glow = c.createRadialGradient(0, -16, 6, 0, -16, 25 + sin(t * 4));
  glow.addColorStop(0, '#fffbbd9c');
  glow.addColorStop(1, '#ffdb6400');
  oval(c, 0, -16, 27, 27, glow);
  oval(c, 0, -16, 7.1, 7.1, '#fffef0');
}

function bearHead(c, t, gaze, joy) {
  const fur = fade(c, -14, 40, '#eba460', '#b15e34');
  for (const s of sides) {
    oval(c, 38 * s, -7, 13.5, 14, '#d78242', cacao, 3);
    oval(c, 38 * s, -7, 8.8, 9, '#ffaf7d', '#8c4027', 2.3);
  }
  shape(c, 'M-41 9C-41 -18 -26 -26 0 -26 C26 -26 41 -18 41 9 Q42 42 0 42 Q-42 42 -41 9Z', fur, cacao, 3.4);
  c.save();
  c.translate(gaze * 3, joy ? -2 : 0);
  for (const s of sides) oval(c, s * 29, 21, 6.3, 3.7, '#ff9578');
  eyes(c, t, 19, 11, 4.9, joy);
  oval(c, 0, 22, 17, 14, fade(c, 10, 36, '#fff0c9', '#ffd49e'));
  shape(c, 'M-6 17 C-9 11 9 11 6 17 Q0 25 -6 17Z', ink);
  oval(c, -2.2, 15.1, 1.96, 0.87, '#d68f6c');
  if (joy) {
    oval(c, 0, 25, 6.2, 5.1, ink);
    oval(c, 0, 27.7, 4.3, 2.2, '#ff8271');
  } else shape(c, 'M0 19 V23 M-8 23 Q-5 29 0 23 Q5 29 8 23', null, ink, 2.8);
  c.restore();
  shape(c, 'M-39 2 Q0 -1 39 2 L40 7 Q0 3 -40 7Z', '#9c442f48');
  helmet(c, t);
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
function arm(c, s, x, y) {
  line(c, 21 * s, -37, x, y, cacao, 21);
  line(c, 21 * s, -37, x, y, fade(c, -44, -22, '#e59252', '#b36032'), 15.4);
}
function paw(c, x, y) {
  oval(c, x, y, 10.6, 10, fade(c, y - 10, y + 10, '#eca462', '#bf6634'), cacao, 2.7);
  for (let i = 0; i < 2; i++) line(c, x - 3 + i * 5, y + 4, x - 3 + i * 5, y + 6, '#a45a34', 1.9);
}

// Keep the handle in place when the reel changes direction or stops.
const cranks = new WeakMap();
function crank(c, t, phase) {
  const state = cranks.get(c) ?? { t, spin: -0.37 };
  const speed = phase === 'down' ? 10 : phase === 'haul' ? -5.8 : phase === 'up' ? -10 : 0;
  state.spin = (state.spin + speed * Math.min(0.1, Math.max(0, t - state.t))) % (2 * PI);
  state.t = t;
  cranks.set(c, state);
  return state.spin;
}

/** Draw from the cable outlet at (0, 0), in the same coordinates as the hook. */
export function drawMiner(c, t, phase = 'swing', angle = 0) {
  const joy = phase === 'cheer',
    moving = phase === 'up' || phase === 'haul',
    spin = crank(c, t, phase),
    gaze = joy ? 0 : sin(angle),
    lift = joy ? sin(t * 13) * 4 : 0,
    handX = 56 + cos(spin) * 4,
    handY = -19 + sin(spin) * 10,
    leftX = joy ? -53 : -36,
    leftY = joy ? -56 + lift : -27;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Flowing scarf ends and body, behind the face.
  c.save();
  c.translate(-23, -51);
  c.rotate(0.05 * sin(t * 4));
  shape(c, 'M0 0 Q-20 4 -39 -7 L-37 6 Q-16 17 0 9Z', '#eb3325', cacao, 2.7);
  shape(c, 'M-32 -2 L-31 6', null, '#ffcf43', 3.4);
  c.restore();
  oval(c, 0, -27, 29, 26, '#bf6432', cacao, 3);
  oval(c, 0, -24, 20, 18, '#ffdcac');
  arm(c, -1, leftX, leftY);
  arm(c, 1, joy ? 53 : handX, joy ? -56 - lift : handY);
  shape(
    c,
    'M-30 -53 Q0 -62 30 -53 Q32 -42 20 -40 Q-6 -23 -19 -40 Q-32 -41 -30 -53Z',
    fade(c, -50, -32, '#ff5c35', '#c82128'),
    cacao,
    3,
  );
  shape(c, 'M-24 -46 Q-5 -39 13 -45', null, '#ff9261', 2.6);
  c.save();
  c.translate(gaze * 2, -96.5 + sin(t * 3) * 0.84 + (moving ? sin(spin) : 0));
  c.rotate(gaze * 0.055 + (joy ? sin(t * 8) * 0.06 : 0));
  bearHead(c, t, gaze, joy);
  c.restore();
  winch(c, spin);
  line(c, 47, -14, handX, handY, iron, 9);
  line(c, 47, -14, handX, handY, '#d89a4b', 4.6);
  line(c, handX - 5, handY, handX + 10, handY, iron, 8);
  paw(c, leftX, leftY);
  paw(c, joy ? 53 : handX, joy ? -56 - lift : handY);
  c.restore();
}

/** 岩叔, matching the mole at the mine entrance. Origin at the portrait center. */
export function drawBoss(c, t) {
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
  shape(c, 'M-6 34 Q0 40 6 34', null, ink, 2.2);
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    shape(c, 'M0 27 Q6 19 13 25 T29 27 Q17 40 0 29Z', '#3d2626', '#38201f', 1.3);
    c.restore();
  }
  oval(c, 0, 20, 11, 8.5, fade(c, 12, 29, '#ffac8e', '#e95856'), '#773e35', 2.4);
  oval(c, -3.4, 16.7, 3.9, 1.6, '#ffddc7');
  c.scale(0.94, 0.93);
  helmet(c, t, true);
  c.restore();
}
