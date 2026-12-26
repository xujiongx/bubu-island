import { floors } from '../features/mining/levels.js';
import { endlessReward } from '../features/mining/endless.js';
import { doorAt, houses } from '../features/houses/doors.js';
import { nearbyRealm } from '../features/realms/routes.js';
import { boutique, mine, harbor, landing, friend, honeySpots } from '../world/locations.js';

export const roomIds = [...houses.map((house) => house.id), 'boutique'];
// A first win per venue is worth one jar. Derive the count from the stars
// so a retry, a better score or a reload cannot pay out twice.
export const roomHoney = (s) => (s.roomBest ? Object.keys(s.roomBest).length : 0);
export const honeyTotal = (s) => s.got.size + (s.mineHoney ?? 0) + roomHoney(s);
export function honeySources(s) {
  const extra = roomHoney(s);
  return (
    '岛上拾取 ' +
    s.got.size +
    ' 罐 · 挖矿奖励 ' +
    s.mineHoney +
    ' 罐' +
    (extra ? ' · 小游戏 ' + extra + ' 罐' : '')
  );
}
export const ready = (s) => honeyTotal(s) >= honeySpots.length;
export const near = (s, p) => Math.hypot(s.x - p.x, s.z - p.z);
export function interaction(s, actor = s) {
  if (s.room) return 'leave';
  if (s.driving || s.sailing || actor.climbing || actor.airborne) return null;
  if (s.realm) return nearbyRealm(s, actor);
  if (doorAt(actor)) return 'enter';
  if (
    !s.onIsland &&
    !actor.swim &&
    (near(actor, mine.owner) < 3.7 ||
      (near(actor, mine.mouth) < 4.8 && actor.z > mine.mouth.z && Math.abs(actor.x - mine.x) < 2.4))
  )
    return 'mine';
  if (s.onIsland && !s.rescued && ready(s) && near(actor, friend) < 4.6) return 'rescue';
  if (s.onIsland && s.rescued && near(actor, friend) < 4.6) return 'gate';
  if (s.onIsland && !actor.swim && near(actor, boutique.owner) < 3.3) return 'boutique';
  const pier = s.onIsland ? landing : harbor;
  if (Math.abs(actor.z - pier.z) > 1.65 || near(actor, pier) > 2.65 || actor.swim) return null;
  if (!ready(s)) return 'locked';
  return s.onIsland ? 'return' : 'depart';
}

// All sources unlock the voyage once. Only physical jars are removed from the map.
function unlockVoyage(state, wasReady) {
  if (wasReady || !ready(state)) return false;
  state.target = null;
  state.tracking = true;
  return true;
}

export function collectHoney(state, index) {
  if (!Number.isInteger(index) || !honeySpots[index] || state.got.has(index)) return false;
  const wasReady = ready(state);
  state.got.add(index);
  return unlockVoyage(state, wasReady);
}

export function rewardMining(state, floor) {
  if (!Number.isInteger(floor) || floor < 1 || floor > floors.length) return false;
  const wasReady = ready(state);
  state.mineHoney += floors[floor - 1].reward;
  state.mineBest = Math.max(state.mineBest, floor);
  return unlockVoyage(state, wasReady);
}

export function rewardEndless(state, floor) {
  if (!Number.isSafeInteger(floor) || floor < 1) return false;
  const wasReady = ready(state);
  state.mineHoney += endlessReward(floor);
  state.endlessBest = Math.max(state.endlessBest ?? 0, floor);
  return unlockVoyage(state, wasReady);
}

export function rewardRoom(state, id, stars) {
  if (!roomIds.includes(id) || !Number.isInteger(stars) || stars < 1 || stars > 3) return null;
  const previous = state.roomBest[id] ?? 0;
  if (previous >= stars) return null;
  const wasReady = ready(state);
  state.roomBest[id] = stars;
  return { first: previous === 0, unlocked: unlockVoyage(state, wasReady) };
}
