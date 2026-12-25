import { floors } from '../features/mining/levels.js';
import { doorAt } from '../features/houses/doors.js';
import { boutique, mine, harbor, landing, friend, honeySpots } from '../world/locations.js';

export const honeyTotal = (s) => s.got.size + (s.mineHoney ?? 0);
export const ready = (s) => honeyTotal(s) >= honeySpots.length;
export const near = (s, p) => Math.hypot(s.x - p.x, s.z - p.z);
export function interaction(s) {
  if (s.room) return 'leave';
  if (s.sailing || s.climbing || s.airborne) return null;
  if (doorAt(s)) return 'enter';
  if (
    !s.onIsland &&
    !s.swim &&
    (near(s, mine.owner) < 3.7 ||
      (near(s, mine.mouth) < 4.8 && s.z > mine.mouth.z && Math.abs(s.x - mine.x) < 2.4))
  )
    return 'mine';
  if (s.onIsland && !s.rescued && ready(s) && near(s, friend) < 4.6) return 'rescue';
  if (s.onIsland && !s.swim && near(s, boutique.owner) < 3.3) return 'boutique';
  const pier = s.onIsland ? landing : harbor;
  if (Math.abs(s.z - pier.z) > 1.65 || near(s, pier) > 2.65 || s.swim) return null;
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
