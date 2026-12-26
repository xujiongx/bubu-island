import { smooth } from '../shared/math.js';

export const seasonNames = { auto: '自动', spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季' };
const seasons = ['spring', 'summer', 'autumn', 'winter'];
export const seasonLength = 360;
export const yearLength = seasonLength * seasons.length;

// Keep the automatic calendar when a season is pinned. The last half minute of
// each season blends into the next, including the winter-to-spring thaw.
export function advanceSeason(state, dt, choice) {
  const fixed = seasons.indexOf(choice);
  if (fixed < 0) state.yearTime = (state.yearTime + dt) % yearLength;
  const index = fixed < 0 ? Math.floor(state.yearTime / seasonLength) : fixed;
  const next = (index + 1) % seasons.length;
  const blend = fixed < 0 ? smooth(seasonLength - 30, seasonLength, state.yearTime % seasonLength) : 0;
  for (const key of seasons) state[key] = 0;
  state[seasons[index]] = 1 - blend;
  state[seasons[next]] = blend;
  state.season = seasons[blend < 0.5 ? index : next];
}
