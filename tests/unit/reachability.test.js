import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { floor } from '../../src/world/land.js';
import { harbor, honeySpots, mine, places } from '../../src/world/locations.js';
import { decor } from '../../src/world/decor.js';
import { flora } from '../../src/world/flora.js';
import { createMineExterior } from '../../src/features/mining/mineArt.js';
import { createLookout } from '../../src/game/lookout.js';
import { createClimbing } from '../../src/game/climbing.js';
import { moveWithinWorld, playerRadius, resolveSolids } from '../../src/game/collision.js';
import { houses, doorAt } from '../../src/features/houses/doors.js';
import { interaction } from '../../src/game/progress.js';

// Flood-fill a half-metre grid from the meadow, including swimming, decks and rails.
test('landmarks, jars, all ten doors and the lookout ladder are reachable from the meadow', () => {
  const blocks = [],
    shadows = [],
    scene = new Scene();
  decor(scene, blocks, shadows);
  flora(scene, blocks, shadows);
  createMineExterior(scene, blocks, shadows);
  const lookout = createLookout(scene, blocks);
  const n = 433,
    edge = 216,
    mask = new Uint8Array(n * n);
  const index = (x, z) => Math.round(x * 2) + edge + (Math.round(z * 2) + edge) * n;
  const point = (x, z) => ({ x, z, y: floor(x, z), energy: 1 });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i - edge) / 2,
        z = (j - edge) / 2;
      const p = point(x, z);
      moveWithinWorld(p, [], x, z);
      if (Math.hypot(x, z) > 105 || p.x !== x || p.z !== z) mask[j * n + i] = 1;
    }
  // Project only cells inside each bounding square. This uses the same rotated
  // faces, corners and height-dependent clearance as the character controller.
  for (const block of blocks) {
    const [cx, cz, r] = block,
      margin = Math.ceil((r + playerRadius) * 2);
    for (let i = -margin; i <= margin; i++)
      for (let j = -margin; j <= margin; j++) {
        const x = (Math.round(cx * 2) + i) / 2,
          z = (Math.round(cz * 2) + j) / 2;
        if (Math.abs(x) > 105 || Math.abs(z) > 105) continue;
        const p = point(x, z);
        resolveSolids(p, [block]);
        if (p.x !== x || p.z !== z) mask[index(x, z)] = 1;
      }
  }
  const queue = [index(0, 32)];
  assert.equal(mask[queue[0]], 0, 'spawn');
  mask[queue[0]] = 2;
  for (let i = 0; i < queue.length; i++)
    for (const dir of [-n, n, -1, 1]) {
      const next = queue[i] + dir;
      if (mask[next] === 0) {
        mask[next] = 2;
        queue.push(next);
      }
    }
  function accessible(cx, cz, check) {
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const x = (Math.round(2 * cx) + i) / 2,
          z = (Math.round(2 * cz) + j) / 2;
        if (mask[index(x, z)] !== 2) continue;
        const p = point(x, z);
        p.swim = p.y < -0.44;
        if (check(p)) return true;
      }
    return false;
  }
  for (const p of [...places, harbor, mine]) assert.equal(mask[index(p.x, p.z)], 2, p.name);
  for (const [x, z] of honeySpots)
    assert.ok(
      accessible(x, z, (p) => Math.hypot(x - p.x, z - p.z) <= 1.28),
      'Honey at ' + x + ', ' + z,
    );
  assert.equal(new Set(houses.map((h) => h.id)).size, 10);
  for (const door of houses)
    assert.ok(
      accessible(door.x, door.z, (p) => doorAt(p) === door && interaction(p) === 'enter'),
      door.name,
    );
  assert.ok(
    accessible(lookout.x, lookout.z, (p) => {
      const climb = createClimbing(p, blocks, lookout);
      return climb.check() && p.climbKind === 'ladder' && climb.grab();
    }),
    'lookout ladder',
  );
});
