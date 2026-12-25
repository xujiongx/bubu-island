import { buildings } from '../../world/land.js';

// These entries share the building transform used by the terrain and exterior meshes.
const styles = {
  '-11,-2': ['mill', '麦穗磨坊', 0xb95334, 0xf6ddad],
  '-22,-3': ['bakery', '麦香面包房', 0xb34534, 0xffdfab],
  '-8,-19': ['clock', '滴答钟表铺', 0x377c78, 0xf3e6cc],
  '8,-10': ['flowers', '春芽花房', 0x428857, 0xf4e3be],
  '17,-19': ['art', '彩虹画室', 0x7261a4, 0xf1dacf],
  '72,28': ['light', '海角灯塔', 0x2a687d, 0xefe5d1],
  '57,38': ['fishing', '海风渔舍', 0x3174a0, 0xd6e6df],
  '-57,25': ['cabin', '松林木屋', 0x904839, 0xd9ad78],
  '-25,-54': ['books', '山顶书屋', 0x8f5239, 0xffedc4],
  '-47,30': ['tent', '松果帐篷', 0xbd6833, 0xfadeab],
};

export const tentSite = ['tent', -47, 30, 0.84];

export function localPoint(x, z, yaw, u, v) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { x: x + u * c + v * s, z: z + v * c - u * s };
}

export const houses = [...buildings, tentSite].map(([type, cx, cz, yaw]) => {
  const [id, name, accent, wall] = styles[cx + ',' + cz];
  // Cottage doors are on the left of the front window. Aim beyond the outer step.
  const u = type === 'house' ? -0.956 : 0;
  const v = type === 'house' ? 3.64 : type === 'tent' ? 3.25 : 4.108;
  return { id, name, accent, wall, yaw, ...localPoint(cx, cz, yaw, u, v) };
});

export function doorAt(s) {
  if (s.room || s.sailing || s.swim || s.onIsland || s.climbing) return null;
  return houses.find((door) => Math.hypot(s.x - door.x, s.z - door.z) < 1.6) ?? null;
}
