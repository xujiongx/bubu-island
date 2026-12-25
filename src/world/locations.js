// Existing place and honey indices are part of saved games. Append new entries without reordering.
export const mine = {
  name: '蜜晶矿场',
  x: -2,
  z: -20.7,
  angle: 0,
  owner: { x: -3.95, z: -22 },
  mouth: { x: -2, z: -25 },
};
export const harbor = { name: '蜂蜜码头', x: 74.65, z: -48, angle: -Math.PI / 2, from: 65, to: 76 };
export const landing = { name: '星贝岛', x: 111.25, z: -48, angle: Math.PI / 2, from: 116.5, to: 110 };
export const friend = { name: '一二宝', x: 130, z: -48 };

// Label coordinates are percentages of the full map. The pin dots stay on the actual landmarks.
export const places = [
  {
    name: '风铃草甸',
    x: 0,
    z: 32,
    angle: 0,
    label: [45, 71],
    icon: 'meadow',
    text: '顺着小路走，沿河的风车一直在转。',
  },
  {
    name: '麦穗风车村',
    x: -4.2,
    z: -0.34,
    angle: 1.28,
    label: [44, 43],
    icon: 'mill',
    text: '顺着村中小路往北，就能找到岩叔的蜜晶矿场。',
  },
  {
    name: '松果营地',
    x: -41,
    z: 33,
    angle: 1.05,
    label: [25, 67],
    icon: 'tent',
    text: '沿着松林找一找，帐篷边也藏着蜂蜜。',
  },
  {
    name: '蘑菇森林',
    x: -46,
    z: -34,
    angle: 0,
    label: [28, 29],
    icon: 'mush',
    text: '巨大的红蘑菇，在林间撑起了一把把伞。',
  },
  {
    name: '绯樱山丘',
    x: 38,
    z: -37,
    angle: 0,
    label: [69, 29],
    icon: 'bloom',
    text: '从山顶的花树下，可以看到大半座岛。',
  },
  {
    name: '海角灯塔',
    x: 61,
    z: 29.8,
    angle: -1.36,
    label: [81, 67],
    icon: 'light',
    text: '白色灯塔守着沙滩和礁石间的海湾。',
  },
  {
    name: '向日葵坡',
    x: 22,
    z: 56,
    angle: -2.3,
    label: [61, 83],
    icon: 'sun',
    text: '沿着金黄的花田，一路走到海边。',
  },
  {
    name: '涟漪湖',
    x: 18,
    z: 28.8,
    angle: 0,
    label: [68, 53],
    icon: 'water',
    text: '跳进湖里游一游，和小鸭子们打声招呼。',
  },
];

export const honeySpots = [
  [0, 11.8],
  [-2.46, 0.12],
  [-15, -9],
  [11, -15],
  [22, -5],
  [43, 0],
  [32, 18],
  [20, 9],
  [14, 31],
  [53, 33],
  [74, 23],
  [38, 53],
  [16, 64],
  [1, 52],
  [-20, 40],
  [-43, 33],
  [-59, 18],
  [-43, 4],
  [-45, -33],
  [-60, -44],
  [-24, -47],
  [-5, -61],
  [37, -42],
  [55, -35],
];

// The map pin is the safe stopping point facing the shop, separate from the owner and walls.
export const boutique = {
  name: '贝壳换装屋',
  x: 126.48,
  z: -52.52,
  angle: 0,
  owner: { x: 124.72, z: -53.58 },
  building: { x: 126.35, z: -56.77 },
};
