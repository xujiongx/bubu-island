// Indices in these lists are persisted. Each choice stores [item, colour] for one slot.
export const palette = ['#f37f96', '#ffbb46', '#84cba6', '#76afe5', '#b399e3', '#f35147', '#704c42'];
export const labels = [
  ['经典原色', '草莓裙', '背带裤', '水手服', '连帽衫', '小蜜蜂'],
  ['无头饰', '蝴蝶结', '贝雷帽', '小皇冠', '小雏菊', '小嫩芽'],
  ['无配件', '圆眼镜', '小墨镜', '斜挎包', '围巾', '领结'],
];
export const colors = [
  [0, 0, 3, 3, 2, 1],
  [0, 5, 1, 1, 0, 2],
  [0, 6, 6, 1, 5, 5],
];

export const defaultLooks = {
  yier: [
    [1, 0],
    [1, 5],
    [0, 6],
  ],
  bubu: [
    [2, 3],
    [2, 1],
    [0, 6],
  ],
};

export const bearColors = {
  yier: '#fffdfb',
  bubu: '#dda58b',
  dark: '#502720',
  ink: '#4b251f',
  yierBlush: '#ffb9b5',
  bubuBlush: '#ffcb83',
  tongue: '#ff9190',
};

// Front view of the 12bb profile in the 72 × 64 portrait frame. Both SVG
// portraits and the canvas miner use these paths, with eyelids local to each eye.
export const facePaths = {
  outline:
    'M36 10.4C18.6 10.4 6.4 23 8.4 41.2C8.6 43.4 7.8 44.5 7.8 47.2C7.8 55.8 14.4 57.2 36 57.2S64.2 55.8 64.2 47.2C64.2 44.5 63.4 43.4 63.6 41.2C65.6 23 53.4 10.4 36 10.4Z',
  smile: 'M33.5 40.8C33.5 42.4 35.3 42.2 36 41.1C36.7 42.2 38.5 42.4 38.5 40.8',
  open: 'M33.4 40.5Q34.6 41.6 36 40.7Q37.4 41.6 38.6 40.5C38.8 47.6 33.2 47.6 33.4 40.5Z',
  happyEye: 'M-2.3 0Q0 -2.7 2.3 0',
  sleepyEye: 'M-2.3 0Q0 1.6 2.3 0',
  squeezeEye: 'M-1.5 -1.7L1.4 0L-1.5 1.7',
  glasses: 'M10 41.5 19 39.5M32.5 39.2Q36 36.7 39.5 39.2M53 39.5 62 41.5',
  glint: 'M22.75 38l1.5-1.5M43.25 38l1.5-1.5',
};
