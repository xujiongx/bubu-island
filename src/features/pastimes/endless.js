import { pastimes } from './catalog.js';

// The run has no final round. Cap the pressures separately so later boards
// still leave time for the longest legal inputs on a directional controller.
const rounds = {
  mill: [31, 26, '麦穗更多，石头更密'],
  bakery: [34, 25, '炉温升高，订单增多'],
  clock: [36, 24, '指针变快，亮区变窄'],
  flowers: [82, 45, '管线更长，转动次数减少'],
  art: [46, 21, '颜料会在调色后换位'],
  light: [69, 52, '信号变长，闪烁加快'],
  fishing: [45, 30, '鱼更有力，咬钩更短'],
  cabin: [34, 20, '木料变窄，吊钩加速'],
  books: [74, 40, '翻牌更快，配对次数减少'],
  tent: [67, 37, '路线更长，回退次数减少'],
};

export function challenge(id, round) {
  const game = pastimes[id];
  if (!round) return { round: 0, tier: 0, seconds: game.seconds, goal: game.goal };
  const tier = Math.min(12, round);
  const [first, fastest, hint] = rounds[id];
  const seconds = Math.round(first + ((fastest - first) * (tier - 1)) / 11);
  const config = { round, tier, hint, seconds, goal: game.goal };
  if (id === 'mill') config.goal += Math.floor(tier / 2);
  if (id === 'bakery') config.goal += Math.floor((2 * tier) / 3);
  if (id === 'books') config.maxMoves = 20 - Math.floor((2 * tier) / 3);
  if (id === 'tent') config.maxErrors = 18 - tier;
  if (['clock', 'art', 'fishing', 'light'].includes(id)) config.maxErrors = 5 - Math.floor(tier / 4);
  return config;
}
