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
