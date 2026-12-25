import { honeySpots, places } from '../world/locations.js';
import { floors } from '../features/mining/levels.js';
import { copyLooks } from '../features/wardrobe/outfits.js';
import { ready, roomIds } from './progress.js';
import { weatherNames } from '../world/weather.js';
import { isRealm } from '../features/realms/routes.js';
import { entries, infer } from '../features/guide/entries.js';
import { freshBag, readBag, writeBag } from '../features/trade/ledger.js';

const storageKey = 'bubu-windbell-v1';

// Movement, active voyages and navigation targets reset on reload.
export function loadState(storage) {
  const state = {
    got: new Set(),
    bag: freshBag(),
    looks: copyLooks(),
    mineHoney: 0,
    mineBest: 0,
    endlessBest: 0,
    roomBest: {},
    roomEndless: {},
    realm: null,
    bells: 0,
    summited: false,
    skiBest: 0,
    guide: new Set(),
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
    const rounds = save.roomEndless?.[id];
    if (id !== 'boutique' && Number.isSafeInteger(rounds) && rounds > 0) state.roomEndless[id] = rounds;
  }
  if (ready(state)) {
    state.onIsland = save.onIsland === true;
    state.rescued = save.rescued === true;
    if (state.rescued) {
      if (state.onIsland && isRealm(save.realm)) state.realm = save.realm;
      if (Number.isInteger(save.bells) && save.bells >= 0 && save.bells <= 7) state.bells = save.bells;
      state.summited = save.summited === true;
      if (Number.isSafeInteger(save.skiBest) && save.skiBest > 0) state.skiBest = save.skiBest;
    }
    state.tracking = !state.rescued;
  }
  state.bag = readBag(state, save.bag);
  for (const id of Object.keys(state.bag.found)) state.guide.add(id);
  const known = new Set(entries.map((e) => e.id));
  if (Array.isArray(save.guide)) for (const id of save.guide) if (known.has(id)) state.guide.add(id);
  for (const id of infer(state)) state.guide.add(id);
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
        bag: writeBag(state.bag),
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
        roomEndless: state.roomEndless,
        realm: state.realm,
        bells: state.bells,
        summited: state.summited,
        skiBest: state.skiBest,
        guide: [...state.guide],
      }),
    );
    return true;
  } catch {
    // Offline browsing may disable storage.
    return false;
  }
}
