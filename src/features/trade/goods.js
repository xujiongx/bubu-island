import { entries } from '../guide/catalog.js';

export const honeyPrice = 8;
// Other plant products retain their prices so existing stock can still be sold.
export const harvestable = [
  'apple',
  'wildflower',
  'cattail',
  'sunflower',
  'hibiscus',
  'rose',
  'daisy',
  'mushroom',
];
export const tools = {
  net: { id: 'net', name: '捕虫网', description: '捕捉蝴蝶和夜间的萤火虫。完成「草甸初采」获得。' },
  snare: { id: 'snare', name: '柔绳套', description: '轻轻套住草地兔或雪兔。完成「翅膀的秘密」获得。' },
  wader: { id: 'wader', name: '水岸网', description: '捕捉鸭群、海鸥和海星。完成「苹果篮」获得。' },
};
const gear = {
  butterfly: 'net',
  firefly: 'net',
  rabbit: 'snare',
  'snow-rabbit': 'snare',
  duck: 'wader',
  duckling: 'wader',
  gull: 'wader',
  starfish: 'wader',
};
export const gearFor = (id) => (Object.hasOwn(gear, id) ? gear[id] : null);
const crops = {
  grass: ['草叶', 2],
  shrub: ['灌木枝', 3],
  wildflower: ['野花', 4],
  oak: ['橡果', 6],
  apple: ['苹果', 7],
  pine: ['松果', 6],
  sakura: ['樱花', 8],
  sunflower: ['向日葵', 7],
  mushroom: ['红伞蘑菇', 9],
  cattail: ['香蒲', 6],
  palm: ['椰子', 10],
  hibiscus: ['朱槿', 12],
  rose: ['月季', 12],
  daisy: ['雏菊', 9],
  'snow-pine': ['雪松果', 15],
};
const wildlife = {
  rabbit: 22,
  duck: 23,
  duckling: 18,
  butterfly: 12,
  gull: 32,
  firefly: 16,
  fish: 14,
  starfish: 27,
  'snow-rabbit': 40,
};
function descriptionFor({ id, location }) {
  const tool = tools[gearFor(id)];
  if (tool) return location + ' · 靠近后按 X，自动使用' + tool.name + '。';
  if (id === 'fish') return '在海风渔舍借用钓竿，每钓到一条即可入包。';
  if (id === 'apple') return '树下每按一次 X 摘 1 个。撞树会震落剩下的苹果，走近后逐个捡起。';
  if (id === 'mushroom') return '找草甸和林间闪光的小红伞。采后会异地再生，雨雾天多收一份。';
  if (harvestable.includes(id))
    return location + ' · 认准带金星的成熟植株，靠近按 X 采集。春雨催花，霜冻会延缓再生。';
  return location + ' · 现在只供观赏，背包里已有的仍可出售。';
}
const natural = entries
  .filter((e) => e.category === 'plant' || e.category === 'animal')
  .map((e) => {
    const { id, category: kind } = e;
    const [name, sell] = crops[id] ?? [e.name, wildlife[id]];
    return [id, { id, name, kind, description: descriptionFor(e), sell }];
  });
export const materials = [
  ['moss', '苔绒', '苔团狸', '雾杉古林', 13],
  ['sand', '沙甲片', '沙盔蝎', '琥珀沙海', 16],
  ['bog', '荷籽', '荷叶蛙', '月苇湿地', 15],
  ['frost', '霜角', '霜角兽', '白棱雪岭', 20],
  ['crystal', '晶翼', '晶翼蝠', '星髓晶宫', 22],
].map(([id, name, enemy, site, sell]) => ({
  id,
  name,
  kind: 'material',
  sell,
  description: site + '附近的' + enemy + '掉落。可以交给营地伙伴完成委托，或在商店出售。',
}));
export const goods = {
  ...Object.fromEntries(materials.map((g) => [g.id, g])),
  bait: {
    id: 'bait',
    name: '香草饵',
    kind: 'supply',
    price: 9,
    description: '在背包使用后，接下来 3 次成功捕捉的距离增加 1.5 米，次数可累加。',
  },
  basket: {
    id: 'basket',
    name: '采集竹篮',
    kind: 'upgrade',
    price: 80,
    description: '永久生效。采花、香蒲和小蘑菇时多得 1 份。摘苹果和捡落果仍是每次 1 个。',
  },
  badge: {
    id: 'badge',
    name: '金穗徽章',
    kind: 'upgrade',
    price: 180,
    description: '永久生效。动植物和战利品的出售单价提高 25%，向上取整。',
  },
  ...Object.fromEntries(natural),
};
