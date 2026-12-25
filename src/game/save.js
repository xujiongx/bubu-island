import { honeySpots, places } from '../world/locations.js';
import { floors } from '../features/mining/levels.js';
import { copyLooks } from '../features/wardrobe/outfits.js';
import { ready, roomIds } from './progress.js';
import { weatherNames } from '../world/weather.js';

const storageKey = 'bubu-windbell-v1';

// Movement, active voyages and navigation targets reset on reload.
export function loadState(storage) {
  const state = {
    got: new Set(),
    looks: copyLooks(),
    mineHoney: 0,
    mineBest: 0,
    endlessBest: 0,
    roomBest: {},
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
    music: true,
    effects: true,
    narration: true,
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
  if (Number.isSafeInteger(save.endlessBest) && save.endlessBest > 0) state.endlessBest = save.endlessBest;
  for (const id of roomIds) {
    const stars = save.roomBest?.[id];
    if (Number.isInteger(stars) && stars >= 1 && stars <= 3) state.roomBest[id] = stars;
  }
  if (ready(state)) {
    state.onIsland = save.onIsland === true;
    state.rescued = save.rescued === true;
    state.tracking = !state.rescued;
  }
  // A muted legacy save should still be silent when the two new buses are introduced.
  if (save.voices === false) state.music = state.effects = false;
  for (const k of ['night', 'quality', 'tipsOpt', 'voices', 'music', 'effects', 'narration'])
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
        music: state.music,
        effects: state.effects,
        narration: state.narration,
        onIsland,
        rescued,
        mineHoney,
        mineBest,
        endlessBest: state.endlessBest,
        roomBest: state.roomBest,
      }),
    );
    return true;
  } catch {
    // Offline browsing may disable storage.
    return false;
  }
}
