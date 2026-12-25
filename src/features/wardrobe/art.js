import { bearColors, defaultLooks, facePaths, palette } from '../../characters/looks.js';

// Adapted from the supplied 12bb outfit and gesture illustrations.
const iconPaths = {
  hanger:
    '<path d="M9 6a3 3 0 1 1 5 2.24c-1.05.88-2 1.05-2 2.76l9.2 6a1.35 1.35 0 0 1-.9 2.4H3.7a1.35 1.35 0 0 1-.9-2.4l9.2-6"/>',
  dice: '<rect x="3.3" y="3.3" width="17.4" height="17.4" rx="4.6" transform="rotate(-12 12 12)"/><path d="M7.55 9.01h.05m4.36 3h.05m4.37 2.95h.05" stroke-width="3.1"/>',
  reset: '<path d="M4 5v5h5M4 10a8.2 8.2 0 1 1 .8 6.5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m4.7 12 5 5 10-10" stroke-width="2.8"/>',
};
export function icon(k, size = 19) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">' +
    iconPaths[k] +
    '</svg>'
  );
}
function wrap(art, cls = 'illustration') {
  return (
    '<svg class="' +
    cls +
    '" aria-hidden="true" viewBox="0 0 72 64" fill="none" stroke="#583529" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round">' +
    art +
    '</svg>'
  );
}
function face(brown = false, mode = -1) {
  const { bubu, yier, dark, ink, bubuBlush, yierBlush, tongue } = bearColors;
  const fur = brown ? bubu : yier;
  let ears = '',
    features = '';
  for (const side of [-1, 1]) {
    const ear = 36 + side * 19.1;
    ears += dot(ear, 14.9, 6.65, brown ? fur : dark, dark);
    if (brown) ears += dot(ear, 15.1, 4.32, ink);
    features += dot(36 + side * 18.45, 47.45, 5.1, brown ? bubuBlush : yierBlush);
    const x = 36 + side * 10.3;
    let lid;
    if (mode === 2) lid = facePaths.squeezeEye;
    else if (mode === 6) lid = facePaths.sleepyEye;
    else if (mode === 3 || mode === 4 || (mode === 1 && side < 0)) lid = facePaths.happyEye;
    features += lid
      ? `<g transform="translate(${x} 40.4) scale(${-side} 1)">${p(lid, 'none', ink, 1.65)}</g>`
      : dot(x, 40.4, 2.5, ink);
  }
  let mouth = p(facePaths.smile, 'none', ink, 1.5);
  if ([1, 2, 3, 4, 5].includes(mode)) mouth = p(facePaths.open, tongue, ink, 1.4);
  if (mode === 'mission') {
    mouth =
      '<path class="waiting" d="M23 33q3 .5 5-1.5M49 33q-3 .5-5-1.5M33.5 43q2.5-3.5 5 0" stroke-width="1.7"/>' +
      '<g class="reunited">' +
      mouth +
      '</g>';
  }
  return ears + p(facePaths.outline, fur, dark, 2.05) + features + mouth;
}
export function portrait(brown) {
  return wrap(face(brown), 'portrait');
}
export function actionArt(i) {
  if (i >= 9) return wrap(newMoveArt(i), 'action-art');
  if (i === 8) {
    return wrap(
      '<path d="M21 38Q17 45 17 58Q36 61 55 58Q55 46 51 38Z" fill="#fffdfb"/>' +
        '<path d="M25 55c1 8 12 7 8-2m6 0c-4 9 7 10 8 2" fill="#fffdfb"/>' +
        '<g fill="#502720"><ellipse cx="17" cy="55" rx="3.4" ry="4.8" transform="rotate(-20 17 55)"/>' +
        '<ellipse cx="55" cy="55" rx="3.4" ry="4.8" transform="rotate(20 55 55)"/>' +
        '<path d="M33 43q-3 7 3 3 6 4 3-3Z"/></g>' +
        '<g transform="translate(5.4 -5) scale(.85)">' +
        face(false) +
        '</g>',
      'action-art',
    );
  }
  if (i === 7) {
    return wrap(
      '<g transform="translate(33 20) scale(.545) rotate(-8 36 35)">' +
        face(true, 4) +
        '</g><g transform="translate(1 20) scale(.545) rotate(8 36 35)">' +
        face(false, 4) +
        '</g><path d="M36 25C14 11 30 2 36 12 43 2 57 11 36 25Z" fill="#ff687f" stroke="#d94c60" stroke-width="1.7"/>',
      'action-art',
    );
  }
  const brown = [2, 5].includes(i),
    paint = brown ? bearColors.bubu : bearColors.yier;
  const angle = [0, -10, 0, 11, 0, -16, 14][i],
    f = face(brown, i);
  const motion = [
    '<path d="M19 49Q16 58 22 59H50Q56 58 53 49Q36 52 19 49Z" fill="#fffdfb"/><path d="M31 51q-1 6 5 2 6 4 5-2Z" fill="#502720"/>',
    '<path d="M51 52c1-4 4-13 10-12q9 3 2 13-4 5-8 4" fill="#fffdfb"/><path stroke="#fe8558" stroke-width="3" d="m57 19 3-6m2 10 6-3"/>',
    '<path d="M13 35q-11-8-11 0t14 9M59 35q11-8 11 0T56 44M25 47q-6 12 5 8l6-5 6 5q11 4 5-8" fill="' +
      paint +
      '"/><path stroke="#f3954c" d="m14 52-2 6m46-6 2 6"/>',
    '<path d="M5 34q-5-11 4-11l8 8m42 9q8 3 7 8t-12 1" fill="#fffdfb"/><path d="M55 15V5l9-2v10M55 13q-6-2-6 2.5t6-1m9-3q-6-2-6 2.5t6-1" stroke="#d27a51" stroke-width="2.8"/>',
    '<path fill="#ff687f" stroke="#e34b69" d="M36 57C8 43 30 34 36 44c6-10 28-1 0 13Z"/><path d="M19 47q9-2 10 6t-13 1m37-7q-9-2-10 6t13 1" fill="#fffdfb"/>',
    '<path stroke="#ef954c" stroke-width="3" d="M10 35Q-6 58 40 57c21 0 28-7 24-17m-6 2 6-4 5 5"/>',
    '<path d="M16 51c0-7 10-7 11-1 1 8-11 8-11 1m15 3c0-7 10-7 11-1 1 8-11 8-11 1" fill="#fffdfb"/><path d="M48 14h7l-7 8h7m4-17h9l-9 10h9" stroke="#699aad" stroke-width="3"/>',
  ];
  return wrap(
    '<g transform="translate(6,' +
      (i === 2 ? '-3' : '2') +
      ') scale(.84) rotate(' +
      angle +
      ' 36 35)">' +
      f +
      '</g>' +
      motion[i],
    'action-art',
  );
}
const p = (d, c, stroke = '#79483a', sw = 2.15) =>
  '<path d="' + d + '" fill="' + c + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
const dot = (x, y, r, c, s = 'none') =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" stroke="' + s + '"/>';
const flower = (x, y, r) =>
  [0, 1, 2, 3, 4, 5]
    .map((i) => dot(x + r * Math.sin(i * 1.047), y + r * Math.cos(i * 1.047), r * 0.62, '#fffdf4', '#e3be87'))
    .join('') + dot(x, y, 0.71 * r, '#ffbe37');
export function lookArt(tab, i, c) {
  if (i === 0) {
    if (tab === 0) return portrait(false);
    return wrap(
      '<g stroke="#b69c8d" stroke-width="3.2"><circle cx="36" cy="32" r="19"/><path d="M23 19l26 26"/></g>',
    );
  }
  return wrap(itemPaths(tab, i, c));
}
function itemPaths(tab, i, c) {
  if (i >= 6) return themedArt(tab, i, c);
  const W = '#fff9e3',
    D = '#633628',
    Z = 'none',
    H = '#ffc958';
  const shirt = p('M25 10 14 14 5 25l11 8 5-5-1 24q16 4 32 0l-1-24 5 5 11-8-9-11-11-4q-11 9-22 0Z', W);
  const bib = p('M16 13 24 10l2 16h20l2-16 8 3-3 18 1 8H18l1-8Z', c);
  let art = '';
  if (tab === 0) {
    art = [
      null,
      shirt +
        bib +
        p('M18 31q-3 11-9 19 26 13 54 0-8-13-9-19Z', c) +
        p('M14 48q23 10 44 0', Z, W, 2.6) +
        flower(24, 41, 2.05) +
        flower(50, 42, 2.05) +
        p('M36 31c-9-6-10 5 0 10 10-5 9-16 0-10Z', '#f74758', '#bb3839', 1.2) +
        p('m33 28 3 1 3-1', Z, '#659040', 2.8),
      shirt +
        p('M18 13 25 10l1 14h20l1-14 7 3-1 16q6 9 3 26l-17 1-3-9-3 9-17-1q-3-17 3-26Z', c) +
        p('M29 34h14v9l-7 2-7-2Z', Z, '#386e97', 1.7) +
        p('m36 34 1.7 3 3.4.5-2.5 2.2.6 3.3-3.2-1.7-3.2 1.7.6-3.3-2.3-2.2 3.2-.5Z', H, Z),
      shirt +
        p('M14 14 25 9q11 6 22 0l11 5-22 19Z', c) +
        p('M19 15 36 28l17-13M20 47h32', Z, W) +
        p('m35 28-9 7 6 11 4-9 5 9 6-10-10-8Z', '#ff7668') +
        p('M21 47h29m-28-5h28', Z, c, 3),
      p('M20 20Q11 4 36 5q25-1 16 15l8 4 8 20-12 5-5-9 2 15H19l2-15-5 9-12-5 8-20 8-4Z', c) +
        p('M20 19q14-17 32 0l-16 7Z', W) +
        p('M31 26v9m10-9v8', Z, W, 2.6) +
        p('M29 39h14l5 9H24Z', Z, D, 1.5),
      p('M22 24C5-5-8 38 19 33m31-9C67-5 80 38 53 33', '#e3fcff') +
        p('M19 14q17 7 34 0l10 10-8 7-3-2q9 27-16 27T20 29l-3 2-8-7Z', c) +
        p('M20 29h32l1 6H19Zm0 13h32l-3 6H23Z', D) +
        flower(36, 19, 4.3),
    ][i];
    if (i === 1 || i === 2) art += dot(24, 29, 2.35, H, '#b97635') + dot(48, 29, 2.35, H, '#b97635');
  } else if (tab === 1) {
    art = [
      null,
      p('M24 33 14 53l10-2 5 5 7-21 7 21 5-5 10 2-10-20Z', c) +
        p('M34 25Q4 0 6 29q-3 29 28 8h4q31 21 28-8Q68 1 38 25Z', c) +
        p('M33 24h6q5 0 5 7t-5 7h-6q-5 0-5-7t5-7Z', c) +
        p('M28 30 19 27m25 3 9-3', Z, D, 1.35),
      '<g transform="rotate(-10 36 32)">' +
        p('M34 19V9h6l1 10M14 36v10q20 13 43 1l2-11Z', c) +
        p('M8 30Q23 7 48 16q17 6 18 16C67 51-7 45 8 30Z', c) +
        flower(49, 32, 4.6) +
        '</g>',
      p('M14 48 8 18l15 11L36 9l13 20 15-11-6 30q-21 8-44 0Z', c) +
        p('M15 43q21 6 42 0', Z, W, 2.75) +
        dot(8, 17, 3.5, c, D) +
        dot(36, 9, 3.5, c, D) +
        dot(64, 17, 3.5, c, D) +
        p('m36 29 4 6-4 6-4-6Z', '#fa717d'),
      '<g transform="translate(36 32)">' +
        Array.from(
          { length: 7 },
          (_, j) =>
            '<ellipse transform="rotate(' +
            (j * 360) / 7 +
            ')" cx="0" cy="-13.8" rx="8.1" ry="13" fill="' +
            c +
            '"/>',
        ).join('') +
        '</g>' +
        dot(36, 32, 10, H, '#b66b39'),
      p('M36 54q-1-14-2-20Q8 37 7 12q24-3 28 18Q41 9 64 10q-2 26-26 24Z', c) +
        p('M35 32 20 22m17 11 16-12', Z, '#51885b', 1.9),
    ][i];
  } else {
    art = [
      null,
      p('M5 30 9 19M67 30l-4-11M31 31q5-6 10 0', Z, c, 3.6) +
        [20, 52]
          .map(
            (x) =>
              '<circle cx="' + x + '" cy="32" r="13" fill="#eefaff" stroke="' + c + '" stroke-width="3.4"/>',
          )
          .join('') +
        p('M13 31q1-5 6-6m26 6q1-5 6-6', Z, 'white', 3.6),
      p('M7 24q12-5 26 1h6q15-6 26-1-1 20-13 20T39 30h-6q-2 14-13 14T7 24Z', '#433437', c, 3) +
        p('m16 31 4-4m1 8 6-6m19 1 3-3', Z, '#ece8df', 2.5),
      p('M17 37Q13 7 37 7t19 30', Z, D, 4) +
        p('M12 29q0-4 5-4h38q5 0 5 4v19q0 7-6 7H18q-6 0-6-7Z', c) +
        p('M12 30q22 22 48 0', Z, D, 1.5) +
        flower(36, 39, 4.9),
      p('M18 25q-7 11-2 31h15l3-28M40 27l2 24h18l-6-27Z', c) +
        p('M12 14q23-8 48 0 7 6 2 18-23 9-52 0-5-12 2-18Z', c) +
        p('m16 49 14-1m13-4 15-2M17 25q12 5 27 3', Z, W, 2.8),
      p('M36 27Q4 2 6 31t30 5Q66 60 66 31T36 27Z', c) + p('M29 25h14v13H29Z', c),
    ][i];
  }
  return art;
}

const transform = (tx, art) => '<g transform="' + tx + '">' + art + '</g>';
const sparkle = (x, y, r = 1) =>
  transform(
    'translate(' + x + ' ' + y + ') scale(' + r + ')',
    p('M0-8 2-2 8 0 2 2 0 8-2 2-8 0-2-2Z', '#ffcb50', '#d67e3b', 1.35),
  );
const star = (x, y, r) =>
  transform(
    'translate(' + x + ' ' + y + ') scale(' + r + ')',
    p('M0-9 3-3 10-2 5 3 6 10 0 6-6 10-5 3-10-2-3-3Z', '#ffdd77', '#b16b3a', 1.5),
  );
const moon = (x, y, r, c) =>
  transform(
    'translate(' + x + ' ' + y + ') scale(' + r + ')',
    p('M2-11C-4 0 3 7 12 4A12 12 0 1 1 2-11Z', c, '#87523c', 1.8),
  );
function themedArt(k, i, c) {
  const milk = '#fff9e7',
    honey = '#ffcb5b',
    dark = '#693b2c',
    n = 'none',
    green = '#67b983';
  const base =
    'M25 9Q36 16 47 9L58 13 68 29 54 35 51 27 54 54 Q36 59 18 54 L21 27 18 35 4 29 14 13Z';
  const stripe = (path, width = 2) => p(path, n, milk, width);
  if (k === 0)
    switch (i) {
      case 6:
        return (
          p(
            'M24 8 8 15 3 41 16 44 20 34 14 52Q36 61 58 52L52 34 56 44 69 41 64 15 48 8 36 14Z',
            c,
          ) +
          p('M24 8 36 14 48 8 51 12 30 35H22l11-12-13-11Z', milk) +
          p('M33 23 46 9', n, dark, 1.4) +
          p('M18 30 Q36 32 54 30L55 39Q36 42 17 39Z', honey) +
          dot(36, 36, 3.5, '#ff7866', dark) +
          flower(13, 24, 3) +
          flower(59, 31, 2.4) +
          flower(42, 47, 3.1) +
          flower(28, 49, 1.6)
        );
      case 7:
        return (
          p(
            'M22 9 Q36 16 50 9L61 15 69 41 56 45 52 36 54 54 Q36 58 18 54L20 36 16 45 3 41 11 15Z',
            c,
          ) +
          stripe(
            'M23 10Q23 21 36 23V55 M49 10Q49 20 36 23 M18 49Q36 52 54 49M6 37 16 40M66 37 56 40',
            2.7,
          ) +
          dot(30, 30, 2, milk) +
          dot(30, 41, 2, milk) +
          p('M42 39c-6 0-6-7-2-8 1-7 10-7 10 0 6 1 5 8 0 8Z', milk, '#b1bfdc', 1.3)
        );
      case 8:
        return (
          p(base, milk) +
          p('M21 15V29L18 35 4 29 14 13 23 10ZM51 15V29L54 35 68 29 58 13 49 10Z', c) +
          p('M26 20v33m6-34v34m6-34v35m6-35v34', n, c, 0.7) +
          p('M24 9Q36 27 48 9M18 51Q36 55 54 51', n, c, 3) +
          stripe('M8 26 18 31M64 26 54 31') +
          p('m25 31 5-4v16m7-13c0-6 10-5 10 0 0 5-10 8-10 13h11', n, c, 3.8)
        );
      case 9:
        return (
          p(
            'M23 10Q36 16 49 10L59 15 69 41 56 45 53 38 57 54Q36 59 15 54L19 38 16 45 3 41 13 15Z',
            c,
          ) +
          p('M23 8 36 27 49 8 55 16 48 18 52 22 36 31 20 22 24 18 17 16Z', '#af7851') +
          p('M18 36H54V42H18Z', '#a87047') +
          p('M31 35H41V43H31Z', honey) +
          [29, 43].map((x) => dot(x, 31, 2.4, dark) + dot(x, 48, 2.4, dark)).join('')
        );
      case 10:
        return (
          p(base, milk) +
          p('M18 12 25 9 27 23H45L47 9 54 12 51 29 58 54Q36 60 14 54L21 29Z', c) +
          stripe('M21 30Q36 33 51 30') +
          p('M24 37H48V47Q36 53 24 47Z', milk, dark, 1.6) +
          p('M29 45Q24 39 33 37C45 33 49 42 42 44Z', '#ecaa56', '#975435', 1.5) +
          stripe('M32 38l2 3m3-4 2 3', 1.5)
        );
      case 11:
        return (
          p(
            'M23 8Q36 18 49 8C65 4 69 29 52 26L49 27 62 51Q36 64 10 51L23 27 20 26C3 30 7 5 23 8Z',
            c,
          ) +
          p('M22 27H50L52 32H20Z', honey) +
          stripe('M14 46Q20 53 26 48Q36 56 46 48Q52 53 58 46', 2.7) +
          moon(36, 19, 0.56, honey) +
          star(26, 40, 0.54) +
          star(46, 42, 0.46) +
          sparkle(36, 46, 0.48)
        );
    }
  if (k === 1)
    switch (i) {
      case 6:
        return (
          p('M11 48 57 13M49 27v18', n, '#b97943', 3.6) +
          p('M37 29Q38 5 19 9Q15 28 37 29M35 31Q49 18 60 29Q49 46 35 31Z', green) +
          Array.from({ length: 5 }, (_, j) =>
            transform(
              'rotate(' + 72 * j + ' 34 26)',
              p('M34 26C10 13 30 3 34 11C38 3 58 13 34 26Z', c, dark, 1.4),
            ),
          ).join('') +
          dot(34, 26, 5, honey, dark) +
          flower(20, 35, 5.8) +
          flower(49, 12, 4.9) +
          dot(49, 41, 3.4, honey, dark) +
          p('M49 45 43 57Q49 60 55 57Z', c)
        );
      case 7:
        return (
          p('M10 39Q16 5 43 13Q58 17 63 38L51 32 53 43Z', c) +
          stripe('M20 40Q21 16 35 13M33 39Q32 16 38 14M45 39Q42 22 43 15', 4) +
          p('M12 37Q32 31 50 38Q57 40 52 51Q33 47 10 50Q4 40 12 37Z', milk) +
          dot(61, 40, 7.4, milk, dark)
        );
      case 8:
        return (
          dot(31, 10, 4, c, dark) +
          p('M7 39 Q6 10 31 10Q54 10 55 38L31 45Q20 45 7 39Z', c) +
          p('M30 11Q19 16 20 42', n, dark, 1.5) +
          p('M21 42Q46 28 64 41Q70 46 61 49Q40 53 21 42Z', c) +
          star(38, 25, 0.72) +
          stripe('M40 44q10 2 17 1')
        );
      case 9:
        return (
          p('M23 6Q14 15 33 17H39Q58 15 49 6L36 14Z', dark) +
          p('M11 40Q14 14 35 14Q57 14 61 40Z', c) +
          p('M21 35V19M36 15V37M51 19V35M19 22H53M14 30H58', n, '#a36238', 2.1) +
          p('M10 35Q36 30 62 35L69 46Q60 50 56 42Q35 57 16 42Q10 50 3 46Z', c) +
          p('M20 37V48Q25 57 31 48V35Z', c)
        );
      case 10:
        return (
          p('M15 37C-2 37 1 9 20 15C23 2 48 1 52 15C71 9 74 37 57 37L55 53Q36 59 16 53Z', milk) +
          p('M16 37Q36 41 56 37V49Q36 53 16 49Z', c) +
          p('M24 19Q22 25 25 30M45 19Q49 24 46 30', n, '#dbc2a5') +
          p('M30 41Q34 36 42 41L36 50Z', '#ff9547', dark, 1.1) +
          p('M32 36L36 39 40 35M36 39V33', n, green, 3)
        );
      case 11:
        return (
          p('M17 40Q25 2 40 7L56 16 43 17 55 40Z', c) +
          p('M19 32Q36 38 51 32L55 41H17Z', honey) +
          p('M15 39Q36 44 57 39C76 40 68 55 36 55S-4 40 15 39Z', c) +
          moon(34, 23, 0.61, honey) +
          star(56, 20, 0.48) +
          sparkle(17, 17, 0.7)
        );
    }
  switch (i) {
    case 6:
      return transform(
        'rotate(20 36 32)',
        p('M33 34H39V57Q36 62 33 57Z', honey) +
          dot(36, 25, 20, c, dark) +
          dot(36, 25, 16, milk) +
          p('M26 34Q36 20 47 21', n, '#aa7652', 2.4) +
          Array.from({ length: 5 }, (_, j) =>
            dot(36 + 6 * Math.sin(j * 1.257), 24 + 6 * Math.cos(j * 1.257), 4.35, c),
          ).join('') +
          dot(36, 24, 3.2, honey),
      );
    case 7:
      return (
        p('M10 11Q11 39 36 39Q61 39 62 11', n, '#ae6940', 2.2) +
        Array.from({ length: 11 }, (_, j) =>
          dot(
            36 + 25.8 * Math.sin(j * 0.29 - 1.45),
            10 + 29 * Math.cos(j * 0.29 - 1.45),
            2.9,
            honey,
            '#ba7746',
          ),
        ).join('') +
        moon(36, 45, 1.04, c) +
        sparkle(45, 43, 0.7)
      );
    case 8:
      return (
        p('M10 38C4-3 68-3 62 38', n, dark, 9) +
        p('M10 38C4-3 68-3 62 38', n, c, 5) +
        [0, 1]
          .map((x) =>
            transform(
              x ? 'translate(72 0) scale(-1 1)' : 'translate(0 0)',
              p('M9 30Q13 25 20 27V53Q8 54 5 44Q3 37 9 30Z', c) +
                p('M18 30C18 24 26 23 26 30V51C26 57 18 57 18 51Z', milk) +
                star(11, 40, 0.47),
            ),
          )
          .join('')
      );
    case 9:
      return (
        p('M11 33 20 10H52L61 33', n, dark, 3) +
        p('M10 20H62Q66 20 66 25V49Q66 54 61 54H11Q6 54 6 49V25Q6 20 10 20Z', c) +
        p('M6 31V24Q6 20 10 20H17V16H29V20H62Q66 20 66 24V31Z', '#f1e8d7') +
        dot(36, 37, 14, milk, dark) +
        dot(36, 37, 10, '#344454', dark) +
        dot(33, 34, 3, '#c6ebf7') +
        p('M54 26h5', n, dark, 3.5)
      );
    case 10:
      return (
        p('M16 40Q6 5 37 10Q60 12 55 32', n, dark, 3) +
        p('M44 24Q35 4 46 8L50 19Q53 2 60 10L56 20Q71 11 67 24L50 30Z', green) +
        p('M11 48Q25 14 46 23Q62 33 49 46Q42 55 15 56Q8 57 11 48Z', c) +
        p('M27 30 32 37M37 52 33 46M18 42 22 45', n, '#924d2f') +
        dot(46, 36, 3, milk)
      );
    case 11:
      return (
        [0, 1]
          .map((x) =>
            transform(
              x ? 'translate(72 0) scale(-1 1)' : 'translate(0 0)',
              p('M36 35C24 29 20 12 6 11Q0 23 11 30Q6 42 19 42Q20 54 36 49Z', c) +
                stripe('M11 30 21 34M19 42 24 42', 3),
            ),
          )
          .join('') + star(36, 40, 1.02)
      );
  }
}
export function setArt(brown, id, hue) {
  const hatTransforms = [
    'translate(4 3) scale(.41)',
    'translate(13 -5) scale(.64)',
    'translate(13 -3) scale(.62)',
    'translate(12 -2) scale(.66)',
    'translate(16 -3) scale(.55)',
    'translate(16 -4) scale(.54)',
  ];
  const body = transform('translate(19 34) scale(.475)', themedArt(0, id, hue));
  const head = transform('translate(11 4) scale(.695)', face(brown, id === 7 ? 6 : -1));
  return wrap(body + head + transform(hatTransforms[id - 6], themedArt(1, id, hue)));
}
function newMoveArt(i) {
  const brown = [10, 11, 15].includes(i),
    fill = brown ? bearColors.bubu : bearColors.yier;
  const head = (tx, mode) => transform(tx, face(brown, mode));
  const accent = (path) => p(path, 'none', '#ee8247', 3);
  const paw = (x, y, angle, fur = fill) =>
    transform(
      'translate(' + x + ' ' + y + ') rotate(' + angle + ')',
      '<ellipse rx="6.5" ry="9.8" fill="' + fur + '"/>',
    );
  switch (i) {
    case 9:
      return (
        head('translate(7 -2) scale(.8)', 4) +
        paw(29, 48, 24) +
        paw(43, 48, -24) +
        accent('M35 9V3M27 11l-4-5M43 11l4-5') +
        sparkle(55, 47, 0.68)
      );
    case 10:
      return (
        paw(21, 50, 19) +
        paw(51, 50, -19) +
        head('translate(4 8) scale(.89 .78)', 6) +
        accent('M4 13v12l-3-4M67 13v12l3-4') +
        p('M27 8q9-4 18 0', 'none', '#cc784e', 2.5)
      );
    case 11:
      return (
        paw(30, 52, 53, '#713f31') +
        paw(48, 51, -52, '#713f31') +
        head('translate(16 -1) scale(.75) rotate(12 36 34)', 2) +
        paw(54, 44, 42) +
        paw(16, 37, 114) +
        accent('M3 16h13M10 23H2M3 50h11')
      );
    case 12:
      return (
        head('translate(7 0) scale(.8)', 6) +
        paw(10, 42, -29) +
        paw(62, 42, 29) +
        accent('M3 19 8 14 13 19M8 14v11M59 19l5-5 5 5M64 14v11')
      );
    case 13:
      return (
        head('translate(6 2) scale(.84) rotate(-9 36 35)', 3) +
        p('M16 38l-2 5m7-5-2 5M49 34l-2 5m7-5-2 5', 'none', '#e36768', 2.3) +
        paw(27, 45, -14) +
        paw(41, 43, 14)
      );
    case 14:
      return (
        head('translate(-1 7) scale(.8) rotate(8 36 35)', 6) +
        paw(43, 47, 69) +
        p('M55 28C31 12 50 5 55 15C62 5 79 16 55 28Z', '#ff7580', '#cb4858', 1.85) +
        accent('M49 33l3-3m7 7 4-2')
      );
    case 15:
      return (
        head('translate(8 1) scale(.8) rotate(18 36 35)', 4) +
        paw(18, 48, 64) +
        paw(46, 53, 64) +
        accent('M5 25Q3 32 6 37M61 45q5-4 6-10') +
        p('M52 11l5-7 6 7h-4v7h-4v-7Z', '#f9b053', 'none')
      );
    case 16:
    case 17: {
      const high = i === 16;
      const pair =
        transform('translate(-1 12) scale(.51) rotate(-10 36 35)', face(false, 4)) +
        transform('translate(36 12) scale(.51) rotate(10 36 35)', face(true, high ? 4 : 2));
      return (
        pair +
        p('M13 41Q10 57 24 53L28 44', '#fffdfa') +
        p('M59 41Q62 57 48 53L44 44', '#e5a57e') +
        (high
          ? paw(30, 38, 19, '#fffdfa') + paw(42, 38, -19, '#e5a57e') + sparkle(36, 13, 1)
          : paw(28, 46, -64, '#fffdfa') + paw(44, 46, 64, '#e5a57e') + accent('M27 57q9 4 18 0'))
      );
    }
  }
}

// Centre the same wardrobe illustrations on the ears, eyes or collar.
const hatFits = [
  null,
  [20, 15, 0.44, -19],
  [34, 11.5, 0.66, 0, 0.43],
  [34, 9, 0.36, -10],
  [53.4, 15.6, 0.32],
  [36, 6, 0.34],
  [19, 15, 0.43, -12],
  [36, 11, 0.69, 4, 0.51],
  [36, 12, 0.68, -2, 0.49],
  [36, 12, 0.73, -3, 0.5],
  [36, 11, 0.53, 0, 0.42],
  [36, 11, 0.57, -6, 0.44],
];
const accessoryFits = [
  null, null, null,
  [45, 60, 0.24], [36, 59, 0.4], [36, 60, 0.29],
  [59, 53, 0.38, -18], [36, 56, 0.28], [36, 28, 1.18, 0, 0.83],
  [43, 59, 0.31], [46, 58, 0.33], [36, 56, 1.02, 0, 0.61],
];
function fitted(tab, [item, color]) {
  if (!item) return '';
  const shade = palette[color];
  if (tab === 2 && item <= 2) {
    const dark = item === 2;
    let frame = p(facePaths.glasses, 'none', shade, 1.4);
    for (const x of [25.75, 46.25]) {
      frame += `<ellipse cx="${x}" cy="39.5" rx="6.7" ry="${dark ? 5.4 : 6.7}" fill="${dark ? '#291c21' : '#eefaff24'}" stroke="${shade}" stroke-width="1.5"/>`;
    }
    return frame + (dark ? p(facePaths.glint, 'none', '#fffc', 1.1) : '');
  }
  const [x, y, width, angle = 0, height = width] = (tab === 1 ? hatFits : accessoryFits)[item];
  const transform = `translate(${x} ${y}) rotate(${angle}) scale(${width} ${height}) translate(-36 -32)`;
  return '<g transform="' + transform + '">' + itemPaths(tab, item, shade) + '</g>';
}
function dressedFace(brown, [[outfit, color], hat, extra]) {
  const fur = brown ? bearColors.bubu : bearColors.yier;
  const shirt = outfit ? palette[color] : fur;
  const collar = p('M18 61Q18 48 36 48T54 61Q36 73 18 61Z', shirt, '#583529', 2);
  let trim = '';
  if (!brown && !outfit && extra[0] < 4) {
    trim = p('M31 60Q31 57 36 58Q41 57 41 60Q40 63 36 60Q32 63 31 60Z', bearColors.dark, 'none');
  }
  if (outfit === 1 || outfit === 2) {
    trim = dot(26, 61, 1.8, '#ffdb6a') + dot(46, 61, 1.8, '#ffdb6a');
  } else if (outfit === 3) trim = p('M24 56 36 63 48 56', 'none', '#fffdf4', 2.5);
  else if (outfit === 4) trim = p('M31 56v6m10-6v6', 'none', '#fffdf4');
  else if (outfit === 5) trim = p('M21 59q15 6 30 0', 'none', '#583529', 3);
  const wings = extra[0] === 11;
  const accessory = fitted(2, extra);
  const head = face(brown, brown ? -1 : 'mission') + fitted(1, hat);
  return (wings ? accessory : '') + collar + trim + head + (wings ? '' : accessory);
}

export function updatePortraits(looks = defaultLooks) {
  document.getElementById('bubuPortrait').innerHTML = dressedFace(true, looks.bubu);
  document.getElementById('yierPortrait').innerHTML = dressedFace(false, looks.yier);
}
