import {
  ink,
  paper,
  gold,
  red,
  teal,
  sky,
  wood,
  at,
  many,
  mirror,
  stroke,
  fill,
  path,
  oval,
  dot,
  star,
  water,
  bloom,
} from './ink.js';
const straw = '#ffdca0',
  pine = '#497747',
  brick = '#bc4d37',
  iron = '#354f67';
const hills =
  path('M6 79 40 30 52 49 78 14 122 79Z', '#7faac9', '#427390', 2) +
  fill('M30 48 40 34 52 56 64 37 78 18 94 43 77 37 69 46 63 41 53 60 38 45Z', '#fff');
const flag =
  stroke('M0 0v-40', ink, 4) +
  path('M0-40q14 7 29 1l-4 9 4 9q-18 5-29-1Z', red) +
  stroke('M6-34h9', '#ffb480', 2);
const shrubs = mirror(
  oval(24, 85, 13, 7, '#82b648', pine, 1.9) + dot(19, 80, 6, '#acd356', pine, 1.8) + dot(26, 84, 2.5, paper),
);
const dial = dot(0, 0, 12, paper, ink, 2) + stroke('M0-8V0L6 3') + dot(0, 0, 1.7, red);
const paned = path('M-9-9H9V9H-9Z', '#74b9c3') + stroke('M-8 0H8M0-8V8', paper, 2);
const door =
  path('M-10 0v-20a10 10 0 0 1 20 0V0Z', teal) + dot(5, -12, 2, gold) + stroke('M-5-20v10', '#4cbbaa', 2);
const book =
  path('M0-8q-7-4-16-2V9Q-5 7 0 12 4 8 16 9V-10Q7-12 0-8Z', paper) +
  stroke('M0-8v18m5-13h6M-5-3h-6', wood, 2);
const fish = path('M-18 0q14-17 28-3l9-6v18l-9-6Q-5 17-18 0Z', sky) + dot(-10, -2, 2, ink);
const bread =
  path('M-17 5Q-19-9 0-10Q18-10 18 4Q18 10 0 10T-17 5Z', '#f4a644') +
  stroke('M-10-6l3 6m5-8 3 6m5-6 3 6', paper, 2.6);
const palette =
  path('M-14 0Q-11-13 2-12T16 0Q16 8 5 5L0 11Q-13 13-14 0Z', paper) +
  dot(-8, 0, 3, red) +
  dot(0, -6, 3, teal) +
  dot(8, -1, 3, gold);
function house(tile, sign, wall = straw, win = paned) {
  return (
    path('M26 88V43L49 17 99 44V88Z', wall) +
    fill('M77 44h21v43H77Z', '#66302038') +
    path('M43 17H84L111 49H69Z', tile) +
    stroke('M57 20 79 46M71 20l21 26M56 30h36M64 39h36', '#ffebaf75', 2) +
    path('M16 49 44 14 74 49H65L44 26 25 49Z', tile) +
    stroke('M27 55h48M77 51V86M27 81H99', wood, 3) +
    at(44, 87, door, 0.91) +
    at(86, 66, win, 0.78) +
    at(44, 43, sign, 0.73) +
    shrubs
  );
}
function booth(produce) {
  const color = produce ? red : teal;
  return (
    mirror(stroke('M27 37V87', ink, 6) + stroke('M27 40V85', wood, 3)) +
    path('M14 42 26 18H102L114 42Z', color) +
    many(7, (i) =>
      at(
        14 + i * 14.2,
        42,
        path('M0 0l' + (12 - i * 3.55) + '-23h11L14 0v5Q8 14 0 5Z', i % 2 ? paper : color, ink, 1.2),
      ),
    ) +
    many(6, (i) =>
      produce
        ? dot(27 + 15 * i, 62, 8, i % 2 ? red : '#9ecc48', ink, 1.5) + dot(25 + 15 * i, 60, 2, paper)
        : bloom(27 + 15 * i, 61, [paper, pink, gold][i % 3], 0.8),
    ) +
    path('M18 68H110V76H18ZM24 76H104V90H24Z', wood) +
    stroke('M33 80v7m11-7v7m11-7v7m11-7v7m11-7v7m11-7v7m11-7v7', straw, 2) +
    stroke('M24 71h79', straw, 2)
  );
}
const pink = '#ff97a1';
function pier(starSide) {
  return (
    at(29, 58, flag, 0.75) +
    path('M12 47H113V60H12ZM43 57H85L102 85H26Z', '#d28b4f') +
    stroke('M43 65H85M38 74H91M32 82H97M19 59V78M109 59V78', ink, 3) +
    mirror(stroke('M28 57V84', ink, 8) + stroke('M28 57V80', wood, 4) + dot(28, 56, 4.5, straw, ink, 1.6)) +
    (starSide
      ? star(83, 35, 19)
      : path('M71 20H95L93 27Q104 44 95 47H71Q62 43 73 27Z', gold) +
        stroke('M69 24H97', teal, 6) +
        stroke('M76 32l-1 6', paper, 3)) +
    water
  );
}
const pineTree = path('M0 0V-7H-13L-6-19H-10L0-41 10-19H6L13-7H0', pine, ink, 2);
export const landmarks = {
  bakery: house(brick, bread),
  clock: house(teal, dial, paper),
  flowers: house('#6d9e4c', bloom(0, 0, pink, 1.32), paper),
  art: house('#9474c8', palette, '#fae3d7'),
  books: house(wood, book, paper),
  fishing: house('#4286aa', fish, paper) + water,
  cabin: house('#9c4b39', at(0, 10, pineTree, 0.59), '#ce8859') + at(108, 91, pineTree, 1.1),
  lodge: hills + house(iron, star(0, 0, 12), '#c38258') + stroke('M20 40 44 13H86L107 39M19 90h90', paper, 6),
  mill:
    path('M39 90 46 31 82 31 90 90Z', straw) +
    path('M35 35Q61-11 93 35Z', brick) +
    at(64, 89, door, 0.86) +
    many(4, (i) =>
      at(
        64,
        47,
        path('M0 0V-43L12-42 11-14H0Z', paper, ink, 2) + stroke('M2-35h9m-9 7h9m-9 7h9', wood, 1.8),
        1,
        i * 90 + 31,
      ),
    ) +
    dot(64, 47, 7, gold, ink) +
    shrubs,
  light:
    fill('M48 27 4 6V43L48 31M80 27 124 6V43L80 31', '#ffda677d') +
    path('M43 87 51 37 77 37 85 87Z', paper) +
    fill('M50 47H78L80 62H48Z', brick) +
    path('M50 35V19H78V35Z', gold) +
    path('M44 19 64 6 84 19Z', red) +
    stroke('M59 22v10m10-10v10', paper, 4) +
    stroke('M43 37H85', iron, 6) +
    at(64, 86, door, 0.63) +
    water,
  tent:
    path('M10 88 47 20H82L119 88Z', '#df8a40') +
    path('M10 88 47 20 81 88Z', '#ffe6a3') +
    path('M28 88 47 47 63 88Z', ink) +
    stroke('M42 12 52 28M53 12 43 28M57 26 87 84', wood, 4) +
    at(105, 90, pineTree, 1.2) +
    shrubs,
  bridge:
    mirror(stroke('M28 54V84M49 48V77', ink, 6)) +
    path('M10 72Q65 35 118 72V82Q65 50 10 82Z', wood) +
    stroke('M12 72Q65 39 116 72', straw, 4) +
    stroke('M13 65V44Q65 12 115 44V65M42 35V53M64 29V48M86 35V53', ink, 5) +
    water,
  lookout:
    at(38, 41, flag, 0.89) +
    many(7, (i) =>
      at(0, i * 7, path('M29 40H99V47H29Z', wood, ink, 1.5) + dot(32, 44, 3, straw) + dot(96, 44, 3, straw)),
    ) +
    stroke('M26 21V40H102V21M27 27H101M64 27V39', ink, 5) +
    stroke('M52 36V93M76 36V93', teal, 5) +
    many(6, (i) => at(52, 46 + i * 8, stroke('M0 0h24', straw, 3))),
  mine:
    path('M6 86 19 41 33 30 41 14 71 12 91 23 113 48 121 86Z', '#968481') +
    path('M33 88V44L64 33 94 44V88Z', '#473445') +
    stroke('M32 84V40H96V84M23 38H105', wood, 9) +
    stroke('M36 90 54 60M92 90 74 60M49 72H79M45 82H84', ink, 4) +
    path('M10 68 15 52 25 61 34 57 32 77 23 89Z', sky, teal) +
    path('M90 85 96 66 104 72 111 64 118 76 110 89Z', '#e5a5ff') +
    dot(64, 43, 6, gold, ink),
  harbor: pier(false),
  landing: pier(true),
  ship:
    stroke('M60 9V65', ink, 5) +
    path('M23 55 54 19V55ZM65 21Q99 30 100 60L65 55Z', paper) +
    star(80, 42, 10) +
    path('M11 60Q57 73 117 59L101 85H30Z', teal) +
    stroke('M19 66Q61 76 111 65', straw, 4) +
    many(4, (i) => dot(42 + i * 16, 77, 4, gold, ink, 1.5)) +
    path('M62 7l24 5-24 7Z', red) +
    water,

  arch:
    stroke('M20 88V61a44 44 0 1 1 88 0V88', ink, 18) +
    stroke('M20 88V61a44 44 0 1 1 88 0V88', '#ff9f88', 13) +
    many(9, (i) => at(64, 61, dot(0, -44, 3, straw), 1, 22.5 * i - 90)) +
    star(64, 23, 19) +
    shrubs,
  portal:
    oval(64, 70, 54, 22, teal, ink) +
    oval(64, 70, 46, 17, '#51d6cb', straw) +
    oval(64, 70, 28, 12, 'none', paper, 1.5) +
    path('M36 70 64 58 92 70 64 82Z', 'none', paper, 2) +
    star(64, 37, 22) +
    star(96, 19, 9) +
    star(27, 43, 7) +
    stroke('M15 23h13m-6-7v14m75 12v12m-6-6h12', gold, 3),
  boutique:
    path('M23 89V45Q24 17 64 17T105 45V89Z', straw) +
    path('M19 54Q18 16 64 16T109 54Z', '#57bdb1') +
    many(7, (i) => at(64, 39, oval(0, -12, 8, 17, i % 2 ? pink : '#ffdabf', ink, 1.4), 1, i * 22 - 66)) +
    dot(64, 38, 8, paper, ink, 2) +
    at(64, 90, door) +
    mirror(at(36, 71, paned, 0.8)) +
    stroke('M20 53h88', teal, 7) +
    shrubs,
  fountain:
    oval(64, 82, 50, 12, '#d0a169', ink) +
    oval(64, 77, 50, 12, sky, ink) +
    path('M51 77Q69 49 36 44H92Q59 49 77 77Z', straw) +
    oval(64, 40, 33, 7, '#6dd2d9', ink) +
    dot(64, 31, 9, gold, ink) +
    mirror(
      stroke('M62 24Q38-3 29 26M43 45Q20 43 21 75M55 43Q37 51 42 74', '#4cafc6', 4) +
        dot(23, 24, 3, sky) +
        dot(39, 30, 3, sky),
    ) +
    water,
  market: booth(false),
  'fruit-stall': booth(true),
  clocktower:
    path('M41 90V42H87V90Z', straw) +
    stroke('M45 21V42M83 21V42M64 21V27', ink, 4) +
    path('M33 22 64 4 95 22Z', teal) +
    dot(64, 38, 2.5, ink) +
    path('M55 37Q58 35 58 31a6 6 0 0 1 12 0Q70 35 73 37Z', gold, ink, 2) +
    stroke('M61 32l1-3', paper, 2) +
    stroke('M39 43H89M40 70H88M48 43V70M80 43V70', wood, 4) +
    at(64, 56, dial, 1) +
    at(64, 89, door, 0.55) +
    shrubs,
  arcade:
    at(-2, 33, house(teal, bloom(0, 0, red), straw), 0.57) +
    at(52, 33, house(brick, book, paper), 0.57) +
    at(21, 17, house(wood, bread), 0.71) +
    stroke('M7 17Q64 50 121 17', ink, 1.8) +
    many(7, (i) =>
      at(
        13 + i * 17,
        21 + 12 * Math.sin((i * Math.PI) / 6),
        path('M-6 0H6L0 12Z', [red, teal, gold][i % 3], ink, 1.2),
      ),
    ),
  garden:
    stroke('M38 79V44a26 26 0 0 1 52 0V79', wood, 8) +
    many(9, (i) => at(64, 44, bloom(0, -26, i % 2 ? red : pink, 0.66), 1, 22.5 * i - 90)) +
    path('M17 69H111V87H17Z', straw) +
    stroke('M12 89h104M16 72h96', wood, 6) +
    shrubs +
    many(6, (i) => bloom(24 + i * 16, 65 - 6 * Math.sin(i * 5), [red, paper, gold][i % 3], 0.82)),
  ski:
    hills +
    path('M9 83Q45 59 119 78V90H9Z', paper, '#6799b8', 2) +
    mirror(stroke('M29 87V29', ink, 9)) +
    stroke('M28 85V31', red, 6) +
    stroke('M100 85V31', '#5aa0d7', 6) +
    path('M17 22H111V42H17Z', teal) +
    star(64, 31, 13) +
    stroke('M25 32h21m36 0h21', straw, 3),
  lift:
    stroke('M6 31 122 9M68 20 56 25 64 44', iron, 5) +
    path('M29 50Q33 36 64 36T99 50V78Q97 90 64 90T29 78Z', red) +
    path('M33 51Q60 45 95 51V68H33Z', sky) +
    stroke('M53 50V66M75 50V66', iron, 4) +
    stroke('M44 80h40', straw, 3),
  summit:
    hills +
    at(40, 62, flag, 1.28) +
    path('M30 68H98L121 91H7Z', wood) +
    stroke('M12 86H116M18 80H110M26 73H102', straw, 2) +
    stroke('M27 51V71M101 51V71M23 55H105', ink, 4) +
    path('M53 47H96V64H53Z', teal) +
    stroke('M60 58l8-6 5 6 6-6 8 6', paper, 2),
};
