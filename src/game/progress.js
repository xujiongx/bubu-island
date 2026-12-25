import { floors } from '../features/mining/levels.js';
import { doorAt } from '../features/houses/doors.js';
import { boutique, mine, harbor, landing, friend, honeySpots } from '../world/locations.js';

export const honeyTotal = (s) => s.got.size + (s.mineHoney ?? 0);
export const ready = (s) => honeyTotal(s) >= honeySpots.length;
export const near = (s, p) => Math.hypot(s.x - p.x, s.z - p.z);
export function interaction(s, actor = s) {
  if (s.room) return 'leave';
  if (s.sailing || actor.climbing || actor.airborne) return null;
  if (doorAt(actor)) return 'enter';
  if (
    !s.onIsland &&
    !actor.swim &&
    (near(actor, mine.owner) < 3.7 ||
      (near(actor, mine.mouth) < 4.8 && actor.z > mine.mouth.z && Math.abs(actor.x - mine.x) < 2.4))
  )
    return 'mine';
  if (s.onIsland && !s.rescued && ready(s) && near(actor, friend) < 4.6) return 'rescue';
  if (s.onIsland && !actor.swim && near(actor, boutique.owner) < 3.3) return 'boutique';
  const pier = s.onIsland ? landing : harbor;
  if (Math.abs(actor.z - pier.z) > 1.65 || near(actor, pier) > 2.65 || actor.swim) return null;
  if (!ready(s)) return 'locked';
  return s.onIsland ? 'return' : 'depart';
}

// Both sources unlock the voyage once. Only physical jars are removed from the map.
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
