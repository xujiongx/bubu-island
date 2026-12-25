import { goods, tools, harvestable } from './goods.js';

// Counts are cumulative. Handing produce to the merchant never undoes a commission.
const n = (s, id) => s.bag.found[id] ?? 0;
const kinds = (s, kind) => Object.keys(s.bag.found).filter((id) => goods[id]?.kind === kind && n(s, id) > 0);
const tally = (s, ...ids) => ids.reduce((v, id) => v + n(s, id), 0);
const animals = Object.values(goods)
  .filter((g) => g.kind === 'animal')
  .map((g) => g.id);
const specimens = [...harvestable, ...animals];
function specimenHint(s) {
  const missing = specimens.filter((id) => !n(s, id));
  if (!missing.length) return '全部收齐了，已经卖出的也记在册里。';
  const names = missing
    .slice(0, 4)
    .map((id) => goods[id].name)
    .join('、');
  return (
    '还缺' + names + (missing.length > 4 ? '等 ' + missing.length + ' 种' : '') + '。可以在图鉴里找线索。'
  );
}
export const tasks = [
  {
    id: 'meadow',
    name: '草甸初采',
    issuer: '绒绒',
    description: '累计采集 3 份植物，向绒绒领取捕虫网。',
    hint: '靠近闪光的花或小蘑菇，按 X 采集。摘到或捡到的苹果也算。',
    goal: 3,
    count: (s) => tally(s, ...kinds(s, 'plant')),
    tool: 'net',
    coins: 12,
  },
  {
    id: 'wings',
    name: '翅膀的秘密',
    issuer: '阿梨',
    description: '用捕虫网捕到 1 只蝴蝶或萤火虫。',
    hint: '白天在花丛找蝴蝶，夜里在草坡找萤火虫。',
    after: 'meadow',
    goal: 1,
    count: (s) => tally(s, 'butterfly', 'firefly'),
    tool: 'snare',
    coins: 18,
  },
  {
    id: 'orchard',
    name: '苹果篮',
    issuer: '岩叔',
    description: '帮码头的船员收集 2 个苹果。',
    hint: '到风铃草甸西侧的苹果树下，每按一次 X 摘 1 个。捡到的落果也算。',
    goal: 2,
    count: (s) => n(s, 'apple'),
    tool: 'wader',
    coins: 15,
  },
  {
    id: 'barter',
    name: '第一笔生意',
    issuer: '阿梨',
    description: '在商店累计卖出 3 份动植物。',
    hint: '按 K 打开背包，进入商店的出售页。',
    goal: 3,
    count: (s) => s.bag.sold,
    coins: 15,
  },
  {
    id: 'fallen',
    name: '摇落的红果',
    issuer: '岩叔',
    description: '把撞树掉落的苹果捡起 3 个。',
    hint: '跑向挂着红果的树干，撞下树上剩余的苹果。等苹果落地后，按 X 逐个捡起。',
    after: 'orchard',
    goal: 3,
    count: (s) => s.bag.fallen,
    coins: 21,
  },
  {
    id: 'cottontail',
    name: '草间白尾巴',
    issuer: '绒绒',
    description: '在林间用柔绳套捕捉 2 只草地兔。',
    hint: '兔子受惊会跑开。使用香草饵能延长捕捉距离。',
    after: 'wings',
    goal: 2,
    count: (s) => n(s, 'rabbit'),
    coins: 24,
  },
  {
    id: 'lake',
    name: '涟漪湖来信',
    issuer: '阿梨',
    description: '用水岸网捕捉 2 只水鸟。',
    hint: '在涟漪湖寻找白鸭、小鸭或海鸥，游泳时也能使用水岸网。',
    after: 'orchard',
    goal: 2,
    count: (s) => tally(s, 'duck', 'duckling', 'gull'),
    coins: 24,
  },
  {
    id: 'flashes',
    name: '一盏小夜灯',
    issuer: '一二宝',
    description: '在夜色中捕捉 2 只萤火虫。',
    hint: '设置里打开夜景，去草地找发光的小点，靠近后按 X。',
    after: 'meadow',
    goal: 2,
    count: (s) => n(s, 'firefly'),
    coins: 20,
  },
  {
    id: 'angler',
    name: '渔舍的晚餐',
    issuer: '岩叔',
    description: '使用渔舍的钓竿钓起 3 条海湾鱼。',
    hint: '在风铃岛东岸进入海风渔舍，打开海湾垂钓。钓起就算数。',
    goal: 3,
    count: (s) => n(s, 'fish'),
    coins: 24,
  },
  {
    id: 'album',
    name: '四季标本册',
    issuer: '绒绒',
    description: '亲手采集 5 种不同的植物。',
    hint: '找野花、苹果、香蒲、向日葵和闪光的小蘑菇。同一物种只算一次。',
    after: 'meadow',
    goal: 5,
    count: (s) => kinds(s, 'plant').length,
    coins: 35,
  },
  {
    id: 'coast',
    name: '薄荷海的礼物',
    issuer: '一二宝',
    description: '采 1 朵朱槿，捕捉 1 只海星。',
    hint: '乘船到星贝岛，在花径寻找闪光的朱槿，去海滩用水岸网捉海星。',
    after: 'orchard',
    goal: 2,
    count: (s) => ['hibiscus', 'starfish'].filter((id) => n(s, id)).length,
    coins: 40,
  },
  {
    id: 'bells',
    name: '花市开张',
    issuer: '阿梨',
    description: '摇响风铃镇的 3 枚风铃，采到月季和雏菊。',
    hint: '救援后从传送阵去风铃镇，在东花园和花市寻找闪光的花。',
    goal: 5,
    count: (s) =>
      [1, 2, 4].filter((mask) => s.bells & mask).length + Number(!!n(s, 'rose')) + Number(!!n(s, 'daisy')),
    coins: 45,
  },
  {
    id: 'snow',
    name: '白松峰足迹',
    issuer: '小松',
    description: '登顶白松峰，捕捉 1 只雪兔。',
    hint: '沿三段绳道登山。雪兔在驿站附近，靠近后按 X 自动使用柔绳套。',
    after: 'wings',
    goal: 2,
    count: (s) => Number(!!s.summited) + Number(!!n(s, 'snow-rabbit')),
    coins: 65,
  },
  {
    id: 'keeper',
    name: '海岛博物家',
    issuer: '一二宝',
    description: '收集全部 ' + harvestable.length + ' 种可采植物和 ' + animals.length + ' 种动物。',
    hint: specimenHint,
    after: 'album',
    goal: specimens.length,
    count: (s) => specimens.filter((id) => n(s, id)).length,
    coins: 160,
  },
];
export const taskById = (id) => tasks.find((t) => t.id === id);
export function taskInfo(state, t) {
  const claimed = state.bag.claimed;
  const locked = t.after && !claimed.includes(t.after);
  const progress = Math.min(t.goal, t.count(state));
  const status = claimed.includes(t.id)
    ? 'claimed'
    : locked
    ? 'locked'
    : progress === t.goal
    ? 'ready'
    : 'active';
  const reward = (t.tool ? tools[t.tool].name + ' · ' : '') + t.coins + ' 金币';
  const hint = typeof t.hint === 'function' ? t.hint(state) : t.hint;
  return {
    ...t,
    hint,
    progress,
    reward,
    tool: t.tool ?? null,
    status,
    requires: taskById(t.after)?.name ?? '',
  };
}
export const tasksFor = (state) => tasks.map((t) => taskInfo(state, t));
