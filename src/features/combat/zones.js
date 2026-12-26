// Keep the camp itself safe. The habitat markers point to open ground nearby.
export const zones = [
  ['moss', '苔团狸', -1869, -495, 'cedars'],
  ['sand', '沙盔蝎', 1964, -858, 'dunes'],
  ['bog', '荷叶蛙', -1560, 2179, 'fen'],
  ['frost', '霜角兽', -1441, -2485, 'ice'],
  ['crystal', '晶翼蝠', 0, 1522, 'caveHeart'],
].map(([id, name, x, z, home]) => ({ id, name, x, z, home, radius: 19 }));
