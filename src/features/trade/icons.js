import { illustration } from '../guide/art.js';
import { entries } from '../guide/catalog.js';
import {
  ink,
  paper,
  gold,
  red,
  teal,
  sky,
  at,
  path,
  oval,
  dot,
  stroke,
  star,
  many,
  bloom,
} from '../guide/ink.js';

const green = '#76bd69',
  leaf = '#3f7746',
  ochre = '#a76427',
  mint = '#a5e0bf';
const svg = (content) =>
  '<svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
  content +
  '</svg>';
const handle = (d) => stroke(d, ink, 13) + stroke(d, '#edb06b', 7);
const apple =
  path('M0 -11C10 -21 22 -13 20 1Q16 22 0 17Q-16 22 -20 1C-23 -14 -9 -19 0 -11Z', red) +
  stroke('M-13 -3Q-11 -9 -8 -8', paper, 3) +
  stroke('M0 -10Q0 -17 -4 -21', ink, 3) +
  path('M1 -14Q1 -26 14 -23Q12 -13 1 -14Z', green, leaf, 2);
const pictures = {
  moss:
    path('M47 85Q12 77 12 35L28 42 24 18Q49 23 58 50Q72 23 90 28Q87 72 53 85Z', green, leaf, 4) +
    stroke('M48 82Q48 60 32 37M54 81Q62 57 77 44', paper, 4) +
    bloom(72, 24, paper, 1.3),
  sand: many(3, (i) =>
    at(
      50,
      60 - 18 * i,
      path('M-34 3L-22-11 3-15 32-5 37 4 13 26-16 26Z', '#d98740', ink, 4) +
        path('M-33 3L0-4 36 4 13 12-14 12Z', '#fdd58b', ochre, 2),
    ),
  ),
  bog:
    path('M13 41Q52 16 88 44Q70 82 52 87 23 72 13 41Z', teal) +
    oval(50, 39, 39, 21, mint, leaf, 4) +
    many(5, (i) =>
      dot(29 + 21 * (i % 3) + 10 * Math.floor(i / 3), 34 + 13 * Math.floor(i / 3), 7, gold, ochre, 2),
    ),
  frost:
    path('M12 76Q52 59 67 9L68 36 89 22Q84 70 34 91Z', '#95d5f6', '#325c8e', 4) +
    stroke('M36 71Q63 53 67 40M26 70L40 82', paper, 4) +
    star(28, 27, 14),
  crystal:
    path('M10 84L24 40 80 8 71 37 90 34 70 61 83 64 41 84Z', '#b7a4fc', '#533882', 4) +
    stroke('M11 83L71 37 41 83M31 66L29 39 68 23', paper, 4) +
    star(77, 79, 12),
  bag:
    stroke('M37 25V18Q49 -2 63 18V25', ink, 7) +
    path('M20 58Q3 57 7 77Q7 90 27 87H73Q93 90 93 77Q97 57 80 58Z', '#d48e49', ink, 4) +
    path('M16 48Q15 19 48 19T84 48V76Q84 90 73 90H27Q16 90 16 76Z', teal, ink, 4) +
    path('M15 45Q15 18 48 18T85 45Q85 59 49 56T15 45Z', mint, ink, 4) +
    path('M25 77Q25 62 34 62H66Q75 62 75 77V90H25Z', '#f4b365', ink, 3.5) +
    stroke('M35 74H65', ink, 4) +
    path('M53 73V80H60V73Z', gold) +
    path('M41 46H59V58H41Z', gold, ink, 3.5) +
    stroke('M29 36Q34 28 44 28', paper, 4),
  coin:
    dot(50, 53, 43, '#e28b27', '#944c23', 6) +
    dot(50, 47, 42, '#ffdf64', '#9d561e', 5) +
    dot(50, 47, 30, gold, '#d58a1d', 4) +
    path('M50 25 57 39 72 42 61 53 63 68 50 61 37 68 39 53 28 42 43 39Z', '#fff5af', '#df8d25', 3) +
    stroke('M18 38Q22 22 39 15', '#fff6d2', 7),
  store:
    path('M16 40H84V86H16Z', paper, ink, 4) +
    path('M26 50H48V74H26ZM58 55H75V86H58Z', teal, ink, 3) +
    stroke('M37 51V73M27 61H47', paper, 3) +
    path('M7 35 21 12H79L93 35V40Q85 57 72 42Q61 56 50 42Q39 56 28 42Q15 57 7 40Z', red, ink, 4) +
    path('M28 40V35L35 14H46L44 35V44Q38 51 28 40M56 44V35L54 14H65L72 35V40Q62 50 56 44', paper, 'none') +
    stroke('M10 87H90', ink, 5),
  tasks:
    path('M26 13H74Q84 13 84 22V85Q84 93 74 93H26Q16 93 16 85V22Q16 13 26 13Z', '#e9a456', ink, 4) +
    path('M25 25H75V84H25Z', paper, ink, 3) +
    path('M32 24V13H42Q50 -3 58 13H68V24Z', gold, ink, 4) +
    stroke('M33 40 38 45 47 34M33 60 38 65 47 54', teal, 5) +
    stroke('M56 40H67M56 60H67', ink, 4) +
    star(76, 76, 20),
  net:
    handle('M15 88 51 49') +
    path('M35 22Q4 64 45 67Q78 68 89 39Z', '#d9f4f3', teal, 3) +
    stroke('M28 37 52 66M22 49 38 66M43 37 62 63M53 33 27 57M72 34 38 65M82 42 57 65', '#79b8bd', 2.4) +
    at(61, 30, oval(0, 0, 31, 17, sky, ink, 8) + oval(0, 0, 31, 17, 'none', gold, 3.5), 1, 15) +
    stroke('M26 74 30 78M32 68 36 72', teal, 3),
  snare:
    at(
      48,
      48,
      many(
        4,
        (i) => oval(0, i * 5 - 8, 39, 22, 'none', ink, 8) + oval(0, i * 5 - 8, 39, 22, 'none', '#eeb869', 4),
      ),
      1,
      -24,
    ) +
    path('M28 56 45 68 34 83 17 70Z', mint, ink, 3) +
    stroke('M29 63Q52 85 78 77T82 55T71 69', ink, 9) +
    stroke('M29 63Q52 85 78 77T82 55T71 69', '#ffcd79', 4) +
    bloom(27, 63, paper, 0.9),
  wader:
    handle('M84 88 54 57') +
    path('M15 34 24 68Q32 87 60 75L72 35Z', '#afdeeb', '#39758b', 3) +
    stroke('M29 44 48 77M46 44 61 71M62 45 34 73M47 44 25 64', '#508ea8', 2.6) +
    oval(43, 34, 34, 22, '#d9f6f3', ink, 9) +
    oval(43, 34, 34, 22, 'none', teal, 5) +
    stroke('M67 73 74 66M74 81 81 74', teal, 4) +
    path('M9 75Q18 70 27 75T45 75M8 84Q17 79 26 84T44 84 62 84', 'none', '#3286ae', 3.5),
  basket:
    handle('M23 50Q22 10 50 10T77 50') +
    at(36, 39, apple, 0.95, -15) +
    at(68, 37, apple, 0.84, 24) +
    path('M17 49 23 85Q48 94 77 85L83 49Z', '#eeb464') +
    stroke('M22 66H78M33 55 37 86M66 55 63 86M50 55V88', ochre, 3) +
    path('M14 46H86V57H14Z', '#ffde82') +
    bloom(72, 56, paper, 1.07),
  bait:
    path('M32 36 23 19Q43 28 55 13Q62 27 75 21L65 38Q113 87 60 89Q-11 93 32 36Z', '#d9e699') +
    stroke('M30 35Q46 41 69 35', ink, 8) +
    stroke('M30 35Q46 41 69 35', red, 4) +
    path('M42 70Q22 68 23 49Q44 48 42 70M43 70Q45 44 62 47Q62 67 43 70Z', green, leaf) +
    stroke('M42 76Q43 65 52 56M42 69L33 59', leaf) +
    many(5, (i) => dot(60 + i * 7, 84 - (i % 2) * 10, 6, '#be7d45', ink, 1.8)),
  badge:
    path('M29 59 20 93 39 86 49 95 56 65 65 95 75 86 89 89 75 53Z', red) +
    dot(50, 42, 36, gold, ochre, 4) +
    dot(50, 42, 28, teal, ochre, 3) +
    stroke('M50 64V30', paper, 3) +
    many(3, (i) =>
      at(50, 42 + i * 8, path('M0 0Q-11 0 -12 -11Q-1 -10 0 0Q0 -11 12 -12Q12 0 0 0Z', gold, ochre, 1.4)),
    ) +
    path('M50 35Q39 26 50 18Q61 26 50 35Z', gold, ochre, 1.5) +
    star(80, 17, 11),
  apple: at(50, 54, apple, 1.94),
  honey: '<use x="8" y="8" width="84" height="84" href="#jar"/>',
};
const labels = new Map(entries.map((e) => [e.id, e]));
export function icon(id) {
  if (pictures[id]) return svg(pictures[id]);
  return illustration(labels.get(id));
}
