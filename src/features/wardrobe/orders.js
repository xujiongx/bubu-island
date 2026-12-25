// Each order adds one category. Pick a different theme and alternate models.
const designs = [
  ['海风假日', [3, 3], [2, 5], [2, 6]],
  ['花田野餐', [1, 0], [4, 1], [3, 2]],
  ['蜜糖舞会', [5, 1], [3, 1], [5, 5]],
  ['森林漫步', [2, 2], [5, 2], [4, 1]],
  ['星夜画室', [4, 4], [2, 3], [1, 6]],
  ['樱桃茶会', [1, 5], [1, 0], [5, 4]],
];

export function commissions(random = Math.random) {
  const options = designs.slice();
  const start = Number(random() < 0.5);
  return Array.from({ length: 3 }, (_, i) => {
    const [theme, ...items] = options.splice(Math.floor(random() * options.length), 1)[0];
    return { theme, model: (start + i) % 2, items: items.slice(0, i + 1) };
  });
}

export function mismatch({ items }, look) {
  return items.findIndex(([style, color], i) => style !== look[i][0] || color !== look[i][1]);
}

export const orderStars = (mistakes) => Math.max(1, 3 - mistakes);
