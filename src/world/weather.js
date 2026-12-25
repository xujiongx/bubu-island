import { ease, lerp, sin, smooth } from '../shared/math.js';

export const weatherNames = { auto: '自动', sunny: '晴天', cloudy: '多云', rain: '下雨', mist: '薄雾' };
const forecasts = {
  sunny: { cloud: 0.14, wind: 0.28, rain: 0, fog: 0 },
  cloudy: { cloud: 0.72, wind: 0.64, rain: 0, fog: 0.13 },
  rain: { cloud: 1, wind: 0.86, rain: 1, fog: 0.44 },
  mist: { cloud: 0.38, wind: 0.12, rain: 0, fog: 1 },
};
// Clearings between showers give the ground time to dry. Durations include the crossfade.
const cycle = [
  ['sunny', 85],
  ['cloudy', 53],
  ['rain', 58],
  ['mist', 55],
  ['sunny', 98],
  ['mist', 48],
  ['cloudy', 62],
];

export function createWeather(mode = 'auto') {
  const current = mode === 'auto' ? cycle[0][0] : mode;
  const state = { ...forecasts[current], current, wet: forecasts[current].rain, breeze: 0, night: 0 };
  let elapsed = 0,
    index = 0,
    time = 0;
  function advance(dt, choice = mode, night = state.night) {
    time += dt;
    state.night = night;
    if (choice !== mode) {
      // Return to automatic weather from the selected sky, without a sudden clear spell.
      index = cycle.findIndex(([key]) => key === state.current);
      elapsed = 0;
      mode = choice;
    }
    if (mode === 'auto') {
      elapsed += dt;
      while (elapsed >= cycle[index][1]) {
        elapsed -= cycle[index][1];
        index = (index + 1) % cycle.length;
      }
    }
    const [key, duration] = cycle[index];
    const from = mode === 'auto' ? key : mode;
    const to = cycle[(index + 1) % cycle.length][0];
    const blend = mode === 'auto' ? smooth(duration - 15, duration, elapsed) : 0;
    state.current = blend < 0.5 ? from : to;
    for (const k of ['cloud', 'wind', 'rain', 'fog'])
      state[k] = lerp(forecasts[from][k], forecasts[to][k], blend);
    state.wind *= 0.94 + 0.13 * sin(time * 0.47) + 0.07 * sin(time * 1.29);
    state.breeze += dt * state.wind;
    state.wet = ease(state.wet, state.rain, state.wet < state.rain ? 0.6 : 0.06, dt);
  }
  advance(0);
  return { state, advance };
}
