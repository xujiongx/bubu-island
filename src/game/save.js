import { readErrands } from '../features/errands/data.js';
import { readMarkers, miniLevels } from '../features/map/markers.js';
import { honeySpots, places } from '../world/locations.js';
import { floors } from '../features/mining/levels.js';
import { copyLooks } from '../features/wardrobe/outfits.js';
import { ready, roomIds } from './progress.js';
import { weatherNames } from '../world/weather.js';
import { seasonNames, yearLength } from '../world/seasons.js';
import { sitesById, worldLimit, outlying } from '../world/frontier.js';
import { isRealm } from '../features/realms/routes.js';
import { entries, infer } from '../features/guide/entries.js';
import { freshBag, readBag, writeBag } from '../features/trade/ledger.js';

const storageKey = 'bubu-windbell-v1';

// A page getting dismissed must not overwrite a newer save from another tab.
const snapshots = new WeakMap();
export function checkpoint(state, storage) {
  try {
    const db = storage ?? localStorage;
    return snapshots.get(state) === db.getItem(storageKey) && saveState(state, db);
  } catch {
    return false;
  }
}

// The original islands keep their safe spawns. Wilderness trips resume on the
// sampled floor, never with an old jump velocity or an unloaded climbing anchor.
function expedition(p) {
  if (
    !p ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    Math.max(Math.abs(p.x), Math.abs(p.z)) > worldLimit ||
    !outlying(p.x, p.z)
  )
    return null;
  return { x: p.x, z: p.z, yaw: Number.isFinite(p.yaw) ? p.yaw % (2 * Math.PI) : 0 };
}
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
    markers: [],
    errands: readErrands(),
    weapons: ['sword', 'bow'],
    odometer: 0,
    miniZoom: 1,
    night: false,
    weather: 'auto',
    season: 'auto',
    yearTime: 0,
    surveyed: new Set(),
    expedition: null,
    quality: false,
    tipsOpt: true,
    voices: true,
    music: true,
    effects: true,
    narration: true,
  };
  let save;
  try {
    const data = (storage ?? localStorage).getItem(storageKey);
    snapshots.set(state, data);
    save = JSON.parse(data);
  } catch {
    return state;
  }
  if (!save || typeof save !== 'object') return state;
  state.errands = readErrands(save.errands);
  if (Number.isFinite(save.odometer) && save.odometer >= 0 && save.odometer <= Number.MAX_SAFE_INTEGER)
    state.odometer = save.odometer;
  if (Array.isArray(save.weapons))
    state.weapons = state.weapons.map((w, i) =>
      ['sword', 'bow'].includes(save.weapons[i]) ? save.weapons[i] : w,
    );
  state.markers = readMarkers(save.markers);
  if (miniLevels.includes(save.miniZoom)) state.miniZoom = save.miniZoom;
  state.looks = copyLooks(save.looks);
  if (typeof save.season === 'string' && Object.hasOwn(seasonNames, save.season)) state.season = save.season;
  if (Number.isFinite(save.yearTime) && save.yearTime >= 0 && save.yearTime < yearLength)
    state.yearTime = save.yearTime;
  if (Array.isArray(save.surveyed))
    for (const id of save.surveyed) if (sitesById.has(id)) state.surveyed.add(id);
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
  if (!state.onIsland) state.expedition = expedition(save.expedition);
  state.bag = readBag(state, save.bag);
  const known = new Set(entries.map((e) => e.id));
  for (const id of Object.keys(state.bag.found)) if (known.has(id)) state.guide.add(id);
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
    const data = JSON.stringify({
      got: [...got],
      markers: state.markers,
      errands: state.errands,
      weapons: state.weapons,
      odometer: state.odometer,
      miniZoom: state.miniZoom,
      bag: writeBag(state.bag),
      looks: state.looks,
      seen: [...seen],
      night,
      weather: state.weather,
      season: state.season,
      yearTime: state.yearTime,
      surveyed: [...(state.surveyed ?? [])],
      expedition: state.onIsland || state.realm || state.room || state.sailing ? null : expedition(state),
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
    });
    (storage ?? localStorage).setItem(storageKey, data);
    snapshots.set(state, data);
    return true;
  } catch {
    // Offline browsing may disable storage.
    return false;
  }
}
