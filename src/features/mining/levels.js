// Mine coordinates are relative to the winch. Each stage is a separate, hand-placed vein.
export const minerals = {
  nugget: { name: '金块', points: 100, radius: 23, grip: 0.16, speed: 1.38 },
  honey: { name: '蜜晶', points: 200, radius: 36, grip: 0.27, speed: 0.8 },
  gem: { name: '蓝宝石', points: 300, radius: 21, grip: 0.18, speed: 1.22 },
  stone: { name: '岩石', points: 20, radius: 30, grip: 0.5, speed: 0.52 },
};
export const floors = [
  { name: '琥珀浅层', target: 300, seconds: 45, reward: 1, layout: ['N.H.N', 'H.O.G', 'N..HN', '.GNO.'] },
  { name: '萤光岩洞', target: 500, seconds: 38, reward: 2, layout: ['O.N.H', '.HO.N', 'G.NO.', 'OH.GH'] },
  { name: '蔷薇矿脉', target: 700, seconds: 32, reward: 3, layout: ['NH.O.', 'GO.NH', '.NGO.', 'HON.G'] },
  { name: '星砂深井', target: 900, seconds: 27, reward: 4, layout: ['H.ON.', '.GN.O', 'NOH.G', 'G.OHN'] },
  { name: '蜂王宝库', target: 1100, seconds: 23, reward: 5, layout: ['NO.HO', 'H.G.N', 'GONOH', 'OH.GG'] },
];
