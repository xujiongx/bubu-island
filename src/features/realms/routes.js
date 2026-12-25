import { friend } from '../../world/locations.js';

export const destinations = {
  friend: { ...friend, name: '星贝岛', angle: -Math.PI / 2, detail: '星星拱门 · 贝壳换装屋' },
  town: { name: '风铃镇', detail: '逛花市，寻找三枚风铃' },
  mountain: { name: '白松雪山', detail: '攀登雪峰 · 单双人滑雪' },
};
export const isRealm = (id) => id === 'town' || id === 'mountain';
const gate = { id: 'gate', x: 0, z: 10, name: '传送阵', text: '走进光圈，可传送到另外两处目的地。' };
export const townPins = [
  { ...gate, label: [44, 80] },
  {
    id: 'market',
    x: -6,
    z: 1,
    label: [21, 49],
    name: '花市',
    text: '找花店老板阿梨，摇响花市的风铃。',
    bell: 1,
  },
  {
    id: 'clocktower',
    x: 0,
    z: -9,
    label: [50, 20],
    name: '钟楼广场',
    text: '喷泉北侧的钟楼下挂着一枚铜铃。',
    bell: 2,
  },
  { id: 'garden', x: 12, z: 5, label: [79, 57], name: '东花园', text: '在花园里听听风铃的声音。', bell: 4 },
  {
    id: 'fruit-stall',
    x: -12.5,
    z: -2.35,
    label: [17, 32],
    name: '苹果摊',
    text: '可买补给、出售动植物，或用蜂蜜兑换金币。',
  },
];
export const mountainPins = [
  { ...gate, label: [38, 87] },
  {
    id: 'guide',
    x: -3,
    z: 2,
    label: [26, 69],
    name: '向导小松',
    text: '沿正北的绳索上山。向导可以告诉你攀登技巧。',
  },
  {
    id: 'ski',
    x: 7,
    z: 3,
    label: [73, 75],
    name: '滑雪场',
    text: '穿过旗门，躲开障碍。可选单人计时或双人比赛。',
  },
  {
    id: 'summit',
    x: 0,
    z: -43,
    label: [54, 16],
    name: '白松峰',
    text: '在雪坡前按跳跃开始攀登，向前爬过三段雪坡。到达峰顶也能出发滑雪。',
  },
];
export const realmPins = (id) => (id === 'town' ? townPins : mountainPins);
export const bellCount = (state) => townPins.filter((p) => p.bell & state.bells).length;
export function nearbyRealm(state, actor) {
  if (!state.rescued) return null;
  return (
    realmPins(state.realm).find(
      (p) =>
        Math.hypot(actor.x - p.x, actor.z - p.z) < (p.id === 'gate' ? 3.55 : p.id === 'summit' ? 3 : 2.65),
    )?.id ?? null
  );
}
