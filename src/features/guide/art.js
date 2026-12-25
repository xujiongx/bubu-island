import { oval } from './ink.js';
import { wildlife, people } from './portraits.js';
import { plants } from './botanical.js';
import { landmarks } from './landmarks.js';

const pictures = { animal: wildlife, npc: people, plant: plants, building: landmarks };
export function illustration(entry) {
  const picture = pictures[entry.category]?.[entry.id];
  return (
    '<svg aria-hidden="true" viewBox="0 0 128 104" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    oval(65, 91, 44, 5, '#81543a26') +
    (picture ?? '') +
    '</svg>'
  );
}
