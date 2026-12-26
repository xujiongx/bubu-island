import { ease, lerp, sat, sin, smooth } from '../shared/math.js';
import { advanceSeason, yearLength } from './seasons.js';

export const weatherNames = {
  auto: '自动',
  sunny: '晴天',
  cloudy: '多云',
  rain: '下雨',
  mist: '薄雾',
  snow: '飘雪',
  dust: '风沙',
};
const forecasts = {
  sunny: { cloud: 0.14, wind: 0.28, rain: 0, fog: 0, snow: 0, dust: 0 },
  cloudy: { cloud: 0.72, wind: 0.64, rain: 0, fog: 0.13, snow: 0, dust: 0 },
  rain: { cloud: 1, wind: 0.86, rain: 1, fog: 0.44, snow: 0, dust: 0 },
  mist: { cloud: 0.38, wind: 0.12, rain: 0, fog: 1, snow: 0, dust: 0 },
  snow: { cloud: 0.84, wind: 0.53, rain: 0, fog: 0.41, snow: 1, dust: 0 },
  dust: { cloud: 0.44, wind: 0.96, rain: 0, fog: 0.62, snow: 0, dust: 1 },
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
const cycleLength = cycle.reduce((sum, [, duration]) => sum + duration, 0);
const fields = Object.keys(forecasts.sunny);

// A front crosses the entire world. Local conditions modify that same front
// continuously, so crossing a coast or treeline never restarts the weather.
const profiles = {
  meadow: {},
  forest: { haze: 0.08, gust: -0.1 },
  swamp: { haze: 0.35, gust: -0.09 },
  ocean: { gust: 0.14 },
  hills: { gust: 0.07 },
  alpine: { freeze: 1, gust: 0.13 },
  sky: { freeze: 0.52, gust: 0.19, haze: -0.19 },
  desert: { arid: 1, gust: 0.09 },
};

function localForecast(w, { arid, freeze, haze, gust }) {
  const storm = w.rain;
  const cold = lerp(w.winter, 1, freeze);
  w.snow = (1 - arid) * cold * (storm + 0.34 * (1 - storm) * smooth(0.4, 0.7, w.cloud));
  w.dust = arid * (storm + 0.25 * (1 - storm) * smooth(0.42, 0.68, w.cloud));
  w.rain = (1 - arid) * (1 - cold) * storm;
  w.cloud = sat(w.cloud - 0.16 * w.snow - 0.56 * w.dust - 0.06 * w.summer);
  w.fog = sat(w.fog * (1 - arid) + 0.62 * w.dust + haze + 0.08 * w.autumn - 0.04 * w.summer);
  w.wind = sat(w.wind + gust + 0.11 * w.autumn - 0.28 * w.snow + 0.18 * w.dust);
  if (w.dust > Math.max(0.28, w.rain, w.snow)) w.current = 'dust';
  else if (w.snow > Math.max(0.28, w.rain)) w.current = 'snow';
  else if (w.current === 'mist' && arid > 0.5) w.current = 'sunny';
}

export function createWeather(mode = 'auto', season = 'auto', biome = 'meadow', yearTime = 0) {
  const state = {
    current: 'sunny',
    wet: 0,
    breeze: 0,
    night: 0,
    biome,
    yearTime: Number.isFinite(yearTime) && yearTime >= 0 ? yearTime % yearLength : 0,
  };
  let elapsed = 0,
    index = 0,
    time = 0,
    returning = null,
    powder = 0;
  const local = { freeze: 0, arid: 0, haze: 0, gust: 0 };
  const factors = Object.keys(local);
  function advance(
    dt,
    choice = mode,
    night = state.night,
    calendar = season,
    region = state.biome,
    shelter = region === state.biome ? state.shelter : undefined,
  ) {
    time += dt;
    state.night = night;
    season = calendar;
    advanceSeason(state, dt, season);
    const profile = profiles[region] ?? profiles.meadow;
    const relocate = state.frost === undefined || (!dt && region !== state.biome) || state.biome === 'cavern';
    for (const k of factors) {
      const target = profile[k] ?? 0;
      local[k] = relocate ? target : ease(local[k], target, 0.9, dt);
    }
    state.biome = region;
    state.shelter = region === 'cavern' ? sat(shelter ?? 1) : 0;
    if (choice !== mode) {
      // Return from a manual sky at a matching point in the front. A forced
      // blizzard in summer fades to rain rather than vanishing in one frame.
      returning = choice === 'auto' ? mode : null;
      index = cycle.findIndex(([key]) => key === mode);
      if (index < 0) index = 2;
      elapsed = 0;
      mode = choice;
    }
    if (mode === 'auto') {
      if (dt >= cycleLength) returning = null;
      elapsed = (elapsed + dt) % cycleLength;
      while (elapsed >= cycle[index][1]) {
        elapsed -= cycle[index][1];
        index = (index + 1) % cycle.length;
        returning = null;
      }
      const [from, duration] = cycle[index];
      const to = cycle[(index + 1) % cycle.length][0];
      const blend = smooth(duration - 15, duration, elapsed);
      state.current = blend < 0.5 ? from : to;
      for (const k of fields) state[k] = lerp(forecasts[from][k], forecasts[to][k], blend);
      localForecast(state, local);
      if (returning) {
        const fade = smooth(0, 10, elapsed);
        for (const k of fields) state[k] = lerp(forecasts[returning][k], state[k], fade);
        if (fade < 0.5) state.current = returning;
        if (fade === 1) returning = null;
      }
    } else {
      state.current = mode;
      Object.assign(state, forecasts[mode]);
    }
    // Rain and wind fade under the same roof as the light and the sky.
    const exposure = 1 - state.shelter;
    if (state.shelter) for (const k of fields) state[k] *= exposure;
    state.wind = sat(state.wind * (0.94 + 0.13 * sin(time * 0.47) + 0.07 * sin(time * 1.29)));
    state.breeze += dt * state.wind;
    state.wet = ease(state.wet, state.rain, state.wet < state.rain ? 0.6 : 0.06, dt);
    // A winter base plus fresh powder. Rain washes off the latter more quickly.
    powder = ease(powder, state.snow, powder < state.snow ? 0.09 : 0.02 + 0.16 * state.rain, dt);
    state.frost = exposure * (1 - local.arid) * Math.max(state.winter, powder);
  }
  advance(0);
  state.wet = state.rain;
  return { state, advance };
}
