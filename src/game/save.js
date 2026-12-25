import { honeySpots, places } from '../world/locations.js';
import { floors } from '../features/mining/levels.js';
import { copyLooks } from '../features/wardrobe/outfits.js';
import { ready } from './progress.js';
import { weatherNames } from '../world/weather.js';

const storageKey = 'bubu-windbell-v1';

// Movement, active voyages and navigation targets reset on reload.
export function loadState(storage) {
  const state = {
    got: new Set(),
    looks: copyLooks(),
    mineHoney: 0,
    mineBest: 0,
    onIsland: false,
    rescued: false,
    sailing: false,
    tracking: false,
    seen: new Set([0]),
    target: null,
    night: false,
    weather: 'auto',
    quality: false,
    tipsOpt: true,
    voices: true,
  };
  let save;
  try {
    save = JSON.parse((storage ?? localStorage).getItem(storageKey));
  } catch {
    return state;
  }
  if (!save || typeof save !== 'object') return state;
  state.looks = copyLooks(save.looks);
  if (typeof save.weather === 'string' && Object.hasOwn(weatherNames, save.weather))
    state.weather = save.weather;
  if (Array.isArray(save.got)) {
    for (const i of save.got) if (Number.isInteger(i) && honeySpots[i]) state.got.add(i);
  }
  if (Array.isArray(save.seen)) {
    for (const i of save.seen) if (Number.isInteger(i) && places[i]) state.seen.add(i);
  }
  if (Number.isSafeInteger(save.mineHoney) && save.mineHoney > 0) state.mineHoney = save.mineHoney;
  if (Number.isInteger(save.mineBest) && save.mineBest >= 1 && save.mineBest <= floors.length)
    state.mineBest = save.mineBest;
  if (ready(state)) {
    state.onIsland = save.onIsland === true;
    state.rescued = save.rescued === true;
    state.tracking = !state.rescued;
  }
  for (const k of ['night', 'quality', 'tipsOpt', 'voices'])
    if (typeof save[k] === 'boolean') state[k] = save[k];
  return state;
}

export function saveState(state, storage) {
  const { got, seen, night, quality, tipsOpt, voices, onIsland, rescued, mineHoney, mineBest } = state;
  try {
    (storage ?? localStorage).setItem(
      storageKey,
      JSON.stringify({
        got: [...got],
        looks: state.looks,
        seen: [...seen],
        night,
        weather: state.weather,
        quality,
        tipsOpt,
        voices,
        onIsland,
        rescued,
        mineHoney,
        mineBest,
      }),
    );
    return true;
  } catch {
    // Offline browsing may disable storage.
    return false;
  }
}
