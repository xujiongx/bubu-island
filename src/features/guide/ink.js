// Small ink drawings use fixed coordinates and no SVG IDs. The same drawing
// can appear at two sizes, in both the index and the facing page.
export const ink = '#643e32',
  paper = '#fff9e8',
  gold = '#ffbd38',
  red = '#ed6251',
  teal = '#328981',
  sky = '#9ee3ec',
  wood = '#b46d42';
export const many = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
export const at = (x, y, content, scale = 1, angle = 0) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ') scale(' +
  scale +
  ') rotate(' +
  angle +
  ')">' +
  content +
  '</g>';
export const path = (d, color = 'none', stroke = ink, w = 2.5) =>
  '<path d="' + d + '" fill="' + color + '" stroke="' + stroke + '" stroke-width="' + w + '"/>';
export const stroke = (d, color = ink, w = 2.5) => path(d, 'none', color, w);
export const fill = (d, color) => path(d, color, 'none');
export const oval = (x, y, w, h, color, stroke = 'none', width = 2.5) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  w +
  '" ry="' +
  h +
  '" fill="' +
  color +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  width +
  '"/>';
export const dot = (x, y, r, color, stroke = 'none', width) => oval(x, y, r, r, color, stroke, width);
export const mirror = (piece) => piece + '<g transform="translate(128) scale(-1 1)">' + piece + '</g>';
export const star = (x, y, r) =>
  at(
    x,
    y,
    path('M0-12 4-4 12-3 6 3 8 11 0 7-8 11-6 3-12-3-4-4Z', gold, ink, 1.6) +
      fill('M0-10V0L-9-2-3-3Z', '#fff683'),
    r / 12,
  );
export const water = stroke('M13 86q8-4 17 0t17 0 17 0 17 0 17 0 17 0M37 94h18m12 0h27', '#54b4c4', 4);
export function bloom(x, y, color, r = 1, n = 6) {
  return at(
    x,
    y,
    many(n, (i) => at(0, 0, path('M-2 0Q-10-11 0-12 9-12 2 0Z', color, '#8e4c40', 0.9), 1, (i * 360) / n)) +
      dot(0, 0, 4, gold, '#a56030', 1.2) +
      dot(-1, -1, 1.5, paper),
    r,
  );
}
export const bow = (x, y, color) =>
  at(
    x,
    y,
    path('M0 0Q-18-14-15-2T0 2Q16 12 15 0T0 0Z', color, ink, 1.8) + dot(0, 0, 4, gold, ink, 1.4),
    1,
    -10,
  );
