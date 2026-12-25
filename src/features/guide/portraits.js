import { portrait } from '../wardrobe/art.js';
import {
  ink,
  paper,
  gold,
  red,
  teal,
  sky,
  at,
  mirror,
  stroke,
  fill,
  path,
  oval,
  dot,
  bow,
  bloom,
  water,
} from './ink.js';
const cocoa = '#402831',
  pink = '#ffaba4',
  honey = '#ffdd79';
const eye = (x, y, r = 3.5) => oval(x, y, r, r * 1.23, cocoa) + dot(x - 1, y - 1.5, r * 0.39, 'white');
function duck(chick) {
  const down = chick ? '#ffd144' : paper;
  return (
    at(
      chick ? 11 : 0,
      chick ? 14 : 0,
      path('M34 57Q16 64 15 46Q2 56 21 68Z', down) +
        path('M70 52C44 41 16 52 17 64Q19 90 63 88C105 87 111 57 95 51Z', down) +
        fill('M23 71Q63 92 100 66Q96 87 61 87Q34 85 23 71', chick ? '#f2a127' : '#f1d1b8') +
        path('M29 57Q46 45 62 59Q73 70 55 74Q34 77 26 61l10 3Z', chick ? honey : '#fff', ink, 2) +
        stroke('M40 65q9 4 16 0', chick ? '#ecac39' : '#e3c3ac', 3) +
        path('M65 54Q53 26 73 19l-5-6q10-1 16 5c17-1 27 15 19 33Q90 65 65 54Z', down) +
        path('M99 39q8 1 18 6-1 10-18 7l-6-4Z', '#ff9626') +
        stroke('M98 47l16 1', '#b54623', 2) +
        eye(85, 37, 4) +
        oval(80, 46, 6, 3, pink) +
        stroke('M68 30q3-5 8-5', '#fff', 3),
      chick ? 0.84 : 1,
    ) + water
  );
}
function rabbit(winter) {
  const fur = winter ? '#fcfaff' : '#e5ad79',
    shade = winter ? '#c2dbec' : '#b97648';
  return (
    (winter ? oval(65, 91, 49, 6, '#b6dcea') : fill('M18 92 6 70l15 14 3-23 8 24 10-10-4 16Z', '#7caa58')) +
    dot(100, 67, 11, paper, ink) +
    oval(72, 67, 29, 24, fur, ink) +
    oval(79, 75, 18, 15, shade) +
    path('M89 69q9 20-11 22H52q-4-8 13-9', fur) +
    oval(42, 87, 11, 5, paper, ink) +
    at(34, 31, oval(0, 0, 9, 25, fur, ink) + oval(0, 1, 4, 17, pink), 1, -24) +
    at(61, 31, oval(0, 0, 10, 27, fur, ink) + oval(0, 1, 5, 18, pink), 1, 12) +
    path('M24 52q2-21 25-19 25 2 25 25Q73 80 43 78 12 76 24 52Z', fur) +
    fill('M25 63q6-12 18-6 12-5 21 12-7 10-25 7-11-1-14-13Z', paper) +
    eye(32, 55) +
    eye(57, 54) +
    oval(63, 62, 5, 3, pink) +
    oval(43, 61, 4, 2.7, '#b75555') +
    stroke('M43 62q-2 7-6 3m6-3q2 7 6 3M28 63l-12-3m11 7H13m45-3 14-2m-14 6 14 2', ink, 1.45) +
    (winter ? stroke('M94 11v18m-8-14 16 9m0-9-16 9M112 31v12m-6-6h12', '#63a9d8', 3) : '')
  );
}
const wing =
  path('M63 46C35 5 2 9 14 32Q21 54 40 55C10 84 42 100 59 75L65 58Z', cocoa) +
  fill('M59 48C34 15 13 15 21 33Q26 48 54 53Z', '#ff9428') +
  fill('M59 58Q36 60 33 75Q35 89 53 75Z', gold) +
  stroke('M61 52 25 31M60 55 39 81M59 50 39 26', cocoa, 2) +
  dot(28, 25, 3, paper) +
  dot(36, 32, 2, honey) +
  dot(42, 70, 5, cocoa) +
  dot(42, 70, 2, paper);
export const wildlife = {
  rabbit: rabbit(false),
  'snow-rabbit': rabbit(true),
  duck: duck(false),
  duckling: duck(true),
  butterfly:
    mirror(wing) +
    mirror(stroke('M64 43Q62 26 54 23') + dot(54, 23, 2.5, cocoa)) +
    oval(64, 56, 5, 21, cocoa) +
    dot(64, 41, 6, ink) +
    stroke('M64 52v11', '#b27044', 2),
  gull:
    path('M55 56Q37 14 8 17Q15 37 40 67M35 59 10 51l11 23 29-1Z', '#aac4d7') +
    path('M32 64Q61 63 78 51C84 36 100 36 103 52Q106 73 72 78Q46 78 32 64Z', paper) +
    path('M100 51l19 6-19 3Z', gold) +
    eye(94, 51, 2.6) +
    path('M48 68Q42 21 94 8L82 24 93 21 76 39 83 37Q72 73 56 71', '#e8f2fa') +
    fill('M71 18 91 11 78 26 89 24 76 36Q71 29 62 29Z', '#52637a') +
    stroke('M51 65q4-19 14-25m-6 23 11-17', '#abc6df', 3) +
    water,
  firefly:
    dot(52, 68, 29, '#ffe87349') +
    dot(52, 68, 24, '#ffe55085') +
    at(
      63,
      50,
      stroke('M-5-18Q-9-35-23-31M5-18Q9-35 23-31') +
        oval(0, 8, 15, 31, '#534537', ink) +
        oval(0, 22, 14, 17, '#dded53', ink) +
        oval(-4, 26, 6, 7, '#fffca1') +
        at(-16, 2, oval(0, 0, 11, 22, '#b2e7ea', ink), 1, 44) +
        at(16, 2, oval(0, 0, 11, 22, '#d8f4f5', ink), 1, -44) +
        dot(0, -15, 14, '#d66b49', ink) +
        eye(-6, -16) +
        eye(6, -16),
      0.93,
      34,
    ) +
    stroke('M21 16v14m-7-7h14m74 44v12m-6-6h12', gold, 3),
  starfish:
    path('M52 34Q65-14 76 34Q143 29 91 62Q114 116 64 78Q16 116 36 62Q-18 27 52 34Z', '#ef7150') +
    fill('M64 25 71 44 95 43 78 57 85 76 64 65 43 78 49 56 32 44 57 44Z', '#ffa352') +
    mirror(dot(39, 41, 3, paper) + dot(49, 46, 2, paper) + dot(45, 77, 3, paper) + dot(54, 65, 2, paper)) +
    dot(64, 27, 3, paper) +
    dot(64, 38, 2, paper) +
    dot(64, 55, 7, gold),
  fish:
    path('M86 56Q98 39 117 36L111 55 118 75Q100 73 86 61M43 41Q55 16 82 31L78 49M51 73l24 14 6-14', red) +
    path('M12 59Q36 17 88 46L99 57Q51 100 12 59Z', '#ffba42') +
    fill('M19 63Q51 74 91 60Q54 89 19 63Z', '#ffeac1') +
    stroke('M43 44q11 11 1 26M57 42l9 7m5-5 6 4', '#da6e34', 3) +
    path('M51 60q12-5 21 2-14 12-21-2Z', red, ink, 1.6) +
    eye(31, 54, 4) +
    dot(19, 35, 5, sky, teal, 1.4) +
    dot(31, 20, 3, sky, teal, 1.4),
};
function attendant(alpine) {
  const fur = alpine ? '#986c56' : '#dc753a',
    scarf = alpine ? red : teal;
  return (
    path('M37 91q0-30 27-30t27 30Z', scarf) +
    dot(64, 84, 5, gold, ink) +
    mirror(dot(34, 36, 13, fur, ink) + dot(34, 36, 8, cocoa)) +
    path('M22 55C23 13 106 13 106 55Q105 78 64 78T22 55Z', fur) +
    mirror(
      fill('M25 51Q41 69 51 52L64 72Q27 76 25 51', paper) +
        at(46, 56, oval(0, 0, 12, 10, '#472e2b'), 1, -33) +
        stroke('M42 41l12 2', paper, 5) +
        dot(48, 54, 3, '#160f19') +
        dot(47, 53, 1.4, 'white'),
    ) +
    oval(64, 65, 13, 9, paper) +
    oval(64, 61, 5, 3, cocoa) +
    stroke('M60 68q4 3 8 0', ink, 1.5) +
    (alpine
      ? path('M35 31Q35 10 64 11Q95 11 94 34Z', '#4581ab') +
        path('M32 29Q64 19 96 29l2 9Q64 29 30 38Z', teal) +
        dot(64, 10, 7, paper, ink)
      : bloom(91, 32, pink, 1))
  );
}
function explorer(brown) {
  // Reuse the same profile as the HUD, including the player's ear colours.
  const svg = portrait(brown);
  const head = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('<'));
  return (
    path('M38 92q-3-26 26-26t26 26Z', brown ? '#699ec7' : '#f48696') +
    mirror(dot(48, 86, 2.6, gold, ink, 1.4)) +
    '<g transform="translate(14 1) scale(1.39)" stroke="#583529" stroke-width="2.25">' +
    head +
    '</g>' +
    (brown
      ? path('M42 22C42 3 88 3 88 22Q65 15 42 22Z', gold) + stroke('M65 10V6', ink, 4)
      : bow(89, 22, red))
  );
}
export const people = {
  bubu: explorer(true),
  yier: explorer(false),
  town: attendant(false),
  guide: attendant(true),
  miner:
    path('M32 92Q38 54 64 61Q90 54 96 92Z', teal) +
    path('M38 74L64 90 90 74Z', red) +
    oval(64, 53, 40, 27, '#805648', ink) +
    oval(64, 65, 22, 14, '#ffdfb8') +
    mirror(eye(44, 51) + oval(35, 59, 5, 3, pink) + fill('M64 64Q59 56 47 64l-10 1Q44 76 64 68Z', cocoa)) +
    oval(64, 59, 10, 7, '#f0806e', ink) +
    stroke('M60 56h4', '#ffc7b3', 2) +
    path('M26 33Q33 5 64 7Q96 5 102 33Z', gold) +
    path('M21 31Q63 24 107 31v8H21Z', '#f89530') +
    dot(64, 27, 14, cocoa) +
    dot(64, 27, 11, gold) +
    dot(64, 27, 8, '#fffccb') +
    stroke('M39 23l8-6', paper, 3),
  tailor:
    path('M36 93Q40 56 64 56T92 93Z', red) +
    mirror(at(46, 27, oval(0, 0, 10, 23, paper, ink) + oval(0, 0, 5, 17, pink), 1, -13)) +
    oval(64, 54, 36, 24, paper, ink) +
    mirror(eye(50, 53) + oval(41, 62, 6, 3, pink)) +
    oval(64, 59, 4, 3, '#bc6660') +
    stroke('M58 64q3 4 6 0 3 4 6 0', ink, 1.8) +
    bow(84, 29, '#63d5af') +
    bow(64, 84, teal),
};
