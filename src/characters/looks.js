// Indices in these lists are persisted. Each choice stores [item, colour] for one slot.
export const palette = ['#f37f96', '#ffbb46', '#84cba6', '#76afe5', '#b399e3', '#f35147', '#704c42'];
export const labels = [
  [
    '经典原色',
    '草莓裙',
    '背带裤',
    '水手服',
    '连帽衫',
    '小蜜蜂',
    '樱花浴衣',
    '云朵睡衣',
    '棒球衫',
    '侦探风衣',
    '烘焙围裙',
    '星月裙',
  ],
  [
    '无头饰',
    '蝴蝶结',
    '贝雷帽',
    '小皇冠',
    '小雏菊',
    '小嫩芽',
    '花簪',
    '睡帽',
    '棒球帽',
    '侦探帽',
    '厨师帽',
    '星月帽',
  ],
  [
    '无配件',
    '圆眼镜',
    '小墨镜',
    '斜挎包',
    '围巾',
    '领结',
    '小团扇',
    '月亮链',
    '运动耳机',
    '相机',
    '胡萝卜包',
    '小翅膀',
  ],
];
export const colors = [
  [0, 0, 3, 3, 2, 1, 0, 3, 5, 1, 2, 4],
  [0, 5, 1, 1, 0, 2, 0, 3, 5, 1, 2, 4],
  [0, 6, 6, 1, 5, 5, 0, 3, 5, 6, 1, 4],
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
  yier: '#fffefd',
  bubu: '#dfa889',
  dark: '#502720',
  ink: '#4b251f',
  yierBlush: '#ffbcb8',
  bubuBlush: '#ffcd85',
  tongue: '#ff9190',
};

// Front view of the 12bb profile in the 72 × 64 portrait frame. Both SVG
// portraits and the canvas miner use these paths, with eyelids local to each eye.
export const facePaths = {
  outline:
    'M36 10.4C18.6 10.4 6.4 23 8.5 41.2C8.7 43.4 8 44.5 8 47.2C8 55.3 14.9 57.2 36 57.2S64 55.3 64 47.2C64 44.5 63.3 43.4 63.5 41.2C65.6 23 53.4 10.4 36 10.4Z',
  smile: 'M33.5 41.4C33.5 43 35.3 42.8 36 41.7C36.7 42.8 38.5 43 38.5 41.4',
  open: 'M33.4 41.1Q34.6 42.2 36 41.3Q37.4 42.2 38.6 41.1C38.8 48.2 33.2 48.2 33.4 41.1Z',
  happyEye: 'M-2.3 0Q0 -2.7 2.3 0',
  sleepyEye: 'M-2.3 0Q0 1.6 2.3 0',
  squeezeEye: 'M-1.5 -1.7L1.4 0L-1.5 1.7',
  glasses: 'M10 41.5 19 39.5M32.5 39.2Q36 36.7 39.5 39.2M53 39.5 62 41.5',
  glint: 'M22.75 38l1.5-1.5M43.25 38l1.5-1.5',
};
