import { sat as clamp } from '../shared/math.js';
import { clear, batchDetails } from './geometry.js';
import { palette } from './looks.js';
import { dress } from '../features/wardrobe/clothes.js';
import { hat, extra } from '../features/wardrobe/accessories.js';
import { fitTrimmings } from '../features/wardrobe/trimmings.js';

// Keep the knees in front of the hem and slip the satchel over the hip
// when the paws rest on the floor. Also run on paused outfit changes.
export function fitWardrobe(b) {
  const seat = b.motion?.seated || 0;
  const skirt = b.outfit === 1 || b.outfit === 11;
  const tunicHem = b.outfit === 6 || b.outfit === 9 || b.outfit === 10;
  // Without a hem, the seated paws can tuck in level with the toes.
  const tucked = b.outfit ? 0 : seat;
  const offset = b.outfit === 11 ? 0.046 : tunicHem ? 0.066 : 0;
  for (const arm of b.arms) {
    arm.socket.scale.z = 1 - 0.233 * tucked;
    arm.socket.position.z = seat * (skirt || tunicHem ? 0.15 : b.outfit ? 0.128 : 0.07);
    // On the classic look the belly overlaps the relaxed paws. Keep cuffs
    // and the hand carrying a fan forward even when changing a paused pose.
    if (!b.outfit && !(b.holdsFan && arm === b.arms[b.index])) {
      arm.socket.position.z -= 0.262 * arm.relaxed;
    }
    // Ease the paws out around wide hems only as the shoulders swing down.
    const { x, z } = arm.pivot.quaternion;
    const resting = clamp(1.7 - 16 * (x * x + z * z));
    if (b.outfit === 11) arm.socket.position.z += 0.101 * arm.relaxed;
    arm.socket.position.x =
      arm.side *
      ((b.outfit ? 0.026 : 0) + resting * offset) *
      (1 - seat) *
      (1 - (b.motion?.linked ?? 0));
    arm.sleeve.scale.y = 1 - 0.135 * seat;
    arm.sleeve.position.y = b.outfit === 11 ? -0.024 * arm.relaxed : 0;
  }
  const extension = seat * (skirt ? 0.471 : tunicHem ? 0.4 : b.outfit ? 0.327 : 0.299);
  for (const leg of b.legs) {
    leg.hip.position.z = extension;
    leg.thigh.position.z = -0.047 * tucked;
    leg.thigh.position.x = -leg.side * seat * 0.054;
  }
  if (b.bag) {
    const side = [4, 6, 9, 13, 14].includes(b.moveId) ? 1 : seat;
    b.extras.rotation.y = 0.067 + 0.43 * side;
    b.bag.scale.setScalar(1 - 0.245 * side);
    b.bag.position.z = 0.654 + 0.045 * side;
    b.bag.position.y = 0.519 + 0.291 * side;
    b.strap.scale.y = 1 - 0.38 * side;
    b.strap.position.y = 0.458 * side;
  }
  fitTrimmings(b);
}

// A new hat or colour should leave the other garments and all joints intact.
export function wardrobe(b, choices) {
  b.look ??= [];
  const suit = choices[0][0], accessory = choices[2][0];
  const oldAccessory = b.look[2]?.[0];
  b.bib.visible = b.white && !suit && ![4, 5, 7].includes(accessory);
  b.holdsFan = accessory === 6;
  b.fitOutlines(suit !== 0);
  // The star dress drops its brooch under a pendant. The bee keeps only one pair of wings.
  const refit = (suit === 11 || suit === 5) && oldAccessory !== accessory;
  [dress, hat, extra].forEach((make, slot) => {
    const [item, color] = choices[slot];
    const previous = b.look[slot];
    if (previous && previous[0] === item && previous[1] === color && !(make === dress && refit)) return;
    if (make === dress) {
      clear(b.clothes);
      for (const arm of b.arms) clear(arm.sleeve);
      for (const leg of b.legs) clear(leg.cuff);
    } else if (make === hat) clear(b.hat);
    else {
      b.bag = b.strap = null;
      b.extras.rotation.y = 0;
      clear(b.extras);
      clear(b.glasses);
    }
    make(b, item, palette[color], accessory);
    if (make === dress) batchDetails(b.clothes);
    b.look[slot] = [item, color];
  });
  fitWardrobe(b);
}
