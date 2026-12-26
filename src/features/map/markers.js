import { worldLimit } from '../../world/frontier.js';

export const colours = ['#d54635', '#cc7b11', '#00856b', '#2061bd', '#8046ba'];
export const markerLimit = 64;
export const miniLevels = [0.5, 1, 1.5, 2, 3];
export const labelFor = (id, name) =>
  (typeof name === 'string' && Array.from(name.trim()).slice(0, 12).join('')) || '标记 ' + id.slice(5);
export const inBounds = (view, p) => Math.max(Math.abs(view.x - p.x), Math.abs(view.z - p.z)) <= view.range;
export function readMarkers(data) {
  if (!Array.isArray(data)) return [];
  const markers = new Map();
  for (const p of data) {
    if (!p || typeof p.id !== 'string' || !/^mark:[1-9]\d{0,2}$/.test(p.id) || markers.has(p.id)) continue;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.max(Math.abs(p.x), Math.abs(p.z)) > worldLimit)
      continue;
    if (![null, 'town', 'mountain'].includes(p.realm)) continue;
    if (p.realm && Math.max(Math.abs(p.x), Math.abs(p.z)) > 64) continue;
    const { id, x, z, realm } = p;
    markers.set(id, {
      id,
      x,
      z,
      realm,
      name: labelFor(id, p.name),
      color: colours.includes(p.color) ? p.color : colours[0],
    });
    if (markers.size === markerLimit) break;
  }
  return [...markers.values()];
}
export function addMarker(state, p) {
  if (state.markers.length >= markerLimit) return null;
  let n = 1;
  while (state.markers.some((a) => a.id === 'mark:' + n)) n++;
  const marker = {
    id: 'mark:' + n,
    name: '标记 ' + n,
    realm: state.realm ?? null,
    x: Math.round(p.x * 10) / 10,
    z: Math.round(p.z * 10) / 10,
    color: colours[(n - 1) % colours.length],
  };
  state.markers.push(marker);
  return marker;
}
export function eraseMarker(state, marker) {
  const i = state.markers.indexOf(marker);
  if (i < 0) return;
  state.markers.splice(i, 1);
  if (state.target === marker.id) state.target = null;
}
export const isMarker = (p) => typeof p?.id === 'string' && p.id.startsWith('mark:');
export function drawFlag(ctx, x, z, k, color, chosen = false) {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = '#39220d80';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.arc(0, 0, chosen ? 1.55 : 1.2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#fff9db';
  ctx.lineWidth = 0.68;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -0.3);
  ctx.lineTo(0, -10.2);
  ctx.lineTo(7, -8);
  ctx.lineTo(0, -5.4);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.lineWidth = 0.62;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
