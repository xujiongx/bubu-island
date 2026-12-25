import {
  ink,
  paper,
  gold,
  red,
  teal,
  wood,
  at,
  many,
  mirror,
  path,
  stroke,
  fill,
  oval,
  dot,
  bloom,
  water,
} from './ink.js';
const green = '#7aba53',
  leaf = '#407947',
  lime = '#c1d858',
  pink = '#ff9db1';
const blade = (x, y, angle, s = 1, c = green) =>
  at(x, y, path('M0 0Q-20-15 3-33Q16-9 0 0Z', c, leaf, 2) + stroke('M0-3 1-23', leaf, 1.8), s, angle);
const stem = stroke('M64 92Q58 63 68 27', leaf, 6) + blade(62, 88, -60, 1.22) + blade(64, 75, 52, 1.04, lime);
function conifer(snow) {
  return (
    path('M58 93 57 63H70L72 93Z', wood) +
    many(3, (i) =>
      at(
        64,
        55 - i * 16,
        path(
          'M0-22Q-11 5-41 20L-25 23-29 30Q-10 31 0 24Q21 33 33 28L28 23 41 21Q11 6 0-22Z',
          snow ? '#438489' : i === 0 ? '#30806a' : i === 1 ? '#519c68' : '#90bf53',
          '#315848',
        ) +
          (snow
            ? path(
                'M0-25Q-12-2-37 12Q-27 20-15 12Q-3 23 11 11Q25 18 33 11Q15 1 0-25Z',
                '#f4fcff',
                '#669bb2',
                2,
              )
            : stroke('M-17 15l-4 6m21-6v4m13-6 6 8', lime, 2.4)),
        1 - i * 0.16,
      ),
    )
  );
}
function broadleaf(kind) {
  const cherry = kind === 'sakura';
  return (
    path('M53 92Q66 69 39 44L64 60 85 40Q65 71 77 92Z', wood) +
    stroke('M62 83l2-10', '#ffbe77', 3) +
    path(
      'M23 53C10 54 13 25 36 28Q39 9 58 12Q74 1 89 21Q111 19 109 41C122 61 92 72 77 62Q56 75 48 64Q22 71 23 53Z',
      cherry ? '#e77493' : '#528d43',
      cherry ? '#a45266' : '#3c693b',
    ) +
    fill(
      'M18 45Q17 28 38 30Q40 12 58 15Q77 5 86 23Q106 20 108 40L87 47Q72 60 57 47Q41 59 33 45Z',
      cherry ? '#ffb2be' : '#93c645',
    ) +
    stroke('M29 40q1-7 10-6m11-9q2-6 8-5M82 35q-6-6-10 1', cherry ? '#ffe1d7' : lime, 4) +
    [
      [31, 51],
      [48, 35],
      [61, 54],
      [73, 25],
      [85, 46],
      [99, 36],
    ]
      .map(([x, y], i) =>
        cherry
          ? bloom(x, y, i % 2 ? pink : paper, 0.61, 5)
          : kind === 'apple'
            ? dot(x, y, 6.6, red, ink, 1.5) +
              dot(x - 2, y - 2, 2, paper) +
              stroke('M' + x + ' ' + (y - 6) + 'l2-5', ink, 2)
            : blade(x, y, i % 2 ? -31 : 55, 0.29, i % 2 ? green : lime),
      )
      .join('')
  );
}
const bonnet = (x, y, s) =>
  at(
    x,
    y,
    path('M-10 0Q-6-16-10-39H9Q6-20 12 0Z', paper) +
      oval(0, -34, 32, 10, '#fed59a', ink) +
      stroke('M-25-35l17 6m31-6-14 6M1-35v8', '#b7794e', 2) +
      path('M-35-34C-32-76 27-84 35-34Q6-26-35-34Z', red) +
      dot(-17, -48, 5, paper) +
      dot(-1, -60, 4, paper) +
      dot(13, -47, 7, paper) +
      dot(-4, -38, 3, paper),
    s,
  );
export const plants = {
  grass:
    many(9, (i) =>
      at(
        64,
        90,
        path('M0 0Q-11-32 1-61Q0-29 9-2Z', i % 2 ? lime : green, leaf, 1.75),
        i % 3 === 0 ? 0.78 : 0.96,
        -72 + 18 * i,
      ),
    ) + stroke('M23 91h85', leaf, 4),
  shrub:
    oval(64, 66, 43, 24, '#559c49', leaf) +
    many(13, (i) =>
      blade(
        33 + i * 5,
        66 + 15 * Math.sin(i * 0.76 + 1.5),
        i % 2 ? -26 : 34,
        0.8 + 0.32 * Math.cos(i * 2),
        [green, lime, '#64ad52'][i % 3],
      ),
    ) +
    many(5, (i) => dot(34 + i * 15, 69 + Math.sin(i * 4) * 8, 4, red, ink, 1.5)),
  wildflower:
    stroke('M38 44Q53 70 62 92L88 44M62 92V23', leaf, 4) +
    blade(62, 91, -71) +
    blade(67, 88, 59) +
    bloom(63, 27, red, 1.65) +
    bloom(92, 43, '#c69bf3', 1.43) +
    bloom(32, 46, gold, 1.54),
  oak: broadleaf('oak'),
  apple: broadleaf('apple'),
  sakura: broadleaf('sakura'),
  pine: conifer(false),
  'snow-pine': conifer(true),
  sunflower:
    stem +
    bloom(64, 37, gold, 2.69, 14) +
    dot(64, 37, 16, '#90502c', ink) +
    many(8, (i) => at(64, 37, dot(0, -10, 2, '#e79745'), 1, 45 * i)) +
    dot(64, 37, 3, gold),
  mushroom: bonnet(50, 89, 1.12) + bonnet(87, 92, 0.69) + blade(76, 91, -23, 0.49),
  cattail:
    many(3, (i) =>
      at(
        43 + i * 21,
        89,
        stroke('M0 0V-55', leaf, 4) +
          stroke('M0-43V-73', ink, 11) +
          stroke('M-1-46V-70', wood, 6) +
          stroke('M-2-58v-10', '#efae64', 2),
        i === 1 ? 1.07 : 0.81,
        17 * (i - 1),
      ),
    ) +
    blade(64, 91, -52, 1.6) +
    blade(64, 91, 47, 1.45, lime) +
    water,
  palm:
    path('M37 90Q65 58 60 31L69 30Q79 60 54 91Z', '#daa35f') +
    stroke('M51 78l8 2M56 67l8 2m-4-13 9 2M62 45h6', ink, 2) +
    many(6, (i) =>
      at(
        65,
        35,
        path('M0 0Q6-30 47-13L33-9 24-13 27-8Q9-7 0 0Z', i % 2 ? green : teal, leaf, 2),
        [1, 0.81, 0.6, 0.6, 0.8, 1][i],
        [193, 227, 268, 317, 359, 405][i],
      ),
    ) +
    dot(58, 42, 8, wood, ink) +
    dot(71, 43, 8, wood, ink) +
    fill('M13 93Q49 74 93 92Z', '#f4bb62'),
  hibiscus:
    stem +
    at(
      64,
      37,
      many(5, (i) =>
        at(
          0,
          0,
          path('M0 0Q-29-19-10-27Q-4-34 2-29Q24-30 15-12Z', '#ff7066', '#ad443e', 1.6) +
            stroke('M0-3l-3-16m3 16 7-11', '#d3434b', 1.5),
          1,
          i * 72,
        ),
      ) +
        dot(0, 0, 10, '#bb3345') +
        stroke('M0 0Q16-11 26-29', gold, 4) +
        dot(21, -25, 3, gold) +
        dot(28, -24, 3, gold) +
        dot(27, -31, 3, red),
    ),
  rose:
    stem +
    path('M39 29Q35 12 53 15Q63 0 80 13Q98 11 94 31C109 57 66 73 45 57Q16 43 39 29Z', '#e64562', '#933555') +
    path('M36 27Q50 33 59 52 61 16 93 21Q91 43 70 53Q47 69 36 27Z', '#ff8497', '#ac344c') +
    path('M44 19Q60 7 78 17L62 36Q58 26 44 19Z', pink, '#ac344c') +
    stroke('M53 20q11-5 14 2l-5 5', '#af2348', 2.7),
  daisy:
    stem + bloom(64, 37, paper, 2.53, 11) + dot(64, 37, 11, '#f5a723', ink, 1.5) + dot(60, 34, 4, '#ffe999'),
};
