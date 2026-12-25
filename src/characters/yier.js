import { createWorldBear } from './bear.js';
import { defaultLooks } from './looks.js';

// Keep the companion update signature used by rescue and path following.
export function createYier(choices = defaultLooks.yier) {
  const yier = createWorldBear(0, choices);
  const animate = yier.update;
  yier.updatePlayer = animate;
  yier.update = (t, dt, speed = 0, swim = false, trapped = false) =>
    animate(t, dt, speed, false, 0, swim, trapped);
  return yier;
}
