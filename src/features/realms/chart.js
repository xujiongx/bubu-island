import { disk, poly } from '../map/cartography.js';
import { pitches } from './art/terrain.js';
import { realmPins } from './routes.js';

export const realmViews = { town: { x: 0, z: 0, range: 26 }, mountain: { x: 0, z: -15, range: 36 } };
export function localChart(ctx, state, blocks) {
  const snow = state.realm === 'mountain';
  ctx.fillStyle = snow ? '#9fbfd6' : '#76a16d';
  ctx.fillRect(-90, -90, 180, 180);
  const ink = snow ? '#5695b4' : '#a88053';
  if (snow) {
    for (let i = 0; i < 60; i++) {
      const x = (i % 2 ? -1 : 1) * (19 + ((i * 13) % 18)),
        z = ((i * 17) % 78) - 56;
      poly(
        ctx,
        [
          [x - 6, z + 3],
          [x, z - 5],
          [x + 6, z + 3],
        ],
        i % 3 ? '#a9d1e6' : '#87b0c5',
      );
      poly(
        ctx,
        [
          [x - 2.5, z - 2],
          [x, z - 5],
          [x + 2.5, z - 2],
          [x, z - 2.6],
        ],
        '#fff',
      );
    }
    ctx.fillStyle = '#d9ecf8';
    ctx.fillRect(-18, -47, 36, 63);
    for (const [base, top] of pitches) {
      ctx.fillStyle = '#b5d9ec';
      ctx.fillRect(-18, top, 36, base - top);
      ctx.fillStyle = '#fff9e9';
      ctx.fillRect(-3, top - 1, 6, base - top + 2);
      for (let z = base - 1; z > top; z -= 2.4)
        poly(
          ctx,
          [
            [-1, z + 0.36],
            [0, z - 0.36],
            [1, z + 0.36],
          ],
          ink,
        );
    }
    for (const x of [4.8, 9.2]) {
      ctx.fillStyle = x > 7 ? '#227cba' : '#cd5735';
      ctx.fillRect(x - 0.27, 2, 0.54, 5);
    }
  } else {
    ctx.fillStyle = '#e9c89e';
    ctx.fillRect(-22, -18, 44, 36);
    ctx.fillStyle = '#ffe0ac';
    ctx.fillRect(-22, -5, 44, 6);
    ctx.fillRect(-3, -18, 6, 36);
    disk(ctx, 0, -2, 4.5, '#eee2c1', ink, 0.2);
    disk(ctx, 0, -2, 2.25, '#72c7dc', '#fff8dd');
  }
  for (const { x, z, r, w, d } of blocks) {
    if (r) {
      if (r > 0.24 && r < 2)
        disk(ctx, x, z, r + 0.33, snow ? '#55938d' : '#71924f', snow ? '#e1f3f2' : '#b1c978', 0.28);
    } else if (w > 0.35 && d > 0.35) {
      ctx.fillStyle = snow ? '#6094ab' : '#c87c59';
      ctx.fillRect(x - w / 2, z - d / 2, w, d);
      ctx.fillStyle = snow ? '#f3fdff' : '#ffbc74';
      ctx.fillRect(x - w / 2, z - d / 2, w, d * 0.42);
    }
  }
  for (const p of realmPins(state.realm)) {
    const found = p.bell && state.bells & p.bell;
    disk(ctx, p.x, p.z, 1.05, p.id === 'gate' ? '#31b7bd' : found ? '#37a57f' : '#e99728', '#fff9d4', 0.36);
  }
}
