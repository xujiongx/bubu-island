import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { bridges } from '../../src/world/land.js';
import { harbor, honeySpots, mine, places } from '../../src/world/locations.js';
import { decor } from '../../src/world/decor.js';
import { flora } from '../../src/world/flora.js';
import { createMineExterior } from '../../src/features/mining/mineArt.js';

// Flood-fill a half-metre grid from the meadow. Include swimming and bridge railings.
test('all destinations and honey jars are reachable from the meadow', () => {
  const blocks = [],
    shadows = [],
    scene = new Scene();
  decor(scene, blocks, shadows);
  flora(scene, blocks, shadows);
  createMineExterior(scene, blocks, shadows);
  const n = 433,
    edge = 216,
    mask = new Uint8Array(n * n);
  const index = (x, z) => Math.round(x * 2) + edge + (Math.round(z * 2) + edge) * n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i - edge) / 2,
        z = (j - edge) / 2;
      if (
        Math.hypot(x, z) > 105 ||
        bridges.some((b) => Math.abs(Math.abs(x - b.x) - (b.w - 0.14)) < 0.435 && Math.abs(z - b.z) < b.half)
      )
        mask[j * n + i] = 1;
    }
  for (const [x, z, r] of blocks) {
    const margin = Math.ceil((r + 0.36) * 2);
    for (let i = -margin; i <= margin; i++)
      for (let j = -margin; j <= margin; j++) {
        const u = (Math.round(2 * x) + i) / 2,
          v = (Math.round(2 * z) + j) / 2;
        if (Math.hypot(u - x, v - z) < r + 0.36) mask[index(u, v)] = 1;
      }
  }
  const queue = [index(0, 32)];
  mask[queue[0]] = 2;
  for (let i = 0; i < queue.length; i++)
    for (const dir of [-n, n, -1, 1]) {
      const next = queue[i] + dir;
      if (mask[next] === 0) {
        mask[next] = 2;
        queue.push(next);
      }
    }
  for (const p of [...places, harbor, mine]) assert.equal(mask[index(p.x, p.z)], 2, p.name);
  for (const [x, z] of honeySpots) assert.equal(mask[index(x, z)], 2, 'Honey at ' + x + ', ' + z);
});
