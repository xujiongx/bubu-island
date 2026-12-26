import { sitesById } from '../../world/frontier.js';
import { goods } from '../trade/goods.js';

// All nine residents stand just off the centreline. A traveller can speak
// from the landing, or drive straight through the camp in either direction.
export const npcs = [
  [
    'cedars',
    '松果',
    '护林员',
    'squirrel',
    '#b76639',
    '#326648',
    '日晷上的苔藓又厚了。昨晚有一串小爪印，一直通到树顶。',
    '树根上白白的那条线，是我小时候量身高留下的。',
  ],
  [
    'wind',
    '风麦',
    '修车师',
    'fox',
    '#ed9746',
    '#286483',
    '丘顶的旗子拍得啪啪响。小笨汽车转弯前，记得先松油门。',
    '要是车里有一股烤栗子味，那是我把午饭忘在工具箱里了。',
  ],
  [
    'fen',
    '芦芽',
    '摆渡人',
    'otter',
    '#a06850',
    '#32857c',
    '先听蛙鸣，再找水道。那几片会蹦的荷叶可不能踩。',
    '今天捞到一只小木船，船上坐着一颗橡果。是谁放的呢？',
  ],
  [
    'dunes',
    '沙栗',
    '石匠',
    'fox',
    '#f5c87e',
    '#af4a30',
    '石门上的刻纹是我师父留下的。刮过一阵风，就又露出一行。',
    '我给水壶缝了两层布套，沙子还是钻到了壶盖里。',
  ],
  [
    'tide',
    '小汐',
    '守塔人',
    'otter',
    '#c78961',
    '#2e7399',
    '退潮时礁盘会露出一圈白边，像给海面缝了一圈花。',
    '灯亮的时候，海鸥会一个挨一个地站在栏杆上等船。',
  ],
  [
    'ice',
    '白榛',
    '巡山员',
    'fox',
    '#edf1ed',
    '#985168',
    '回程请走迎风坡。背风的雪看着平整，底下常有空洞。',
    '雪刚落下的时候，松针会发出很轻很轻的沙沙声。',
  ],
  [
    'prairie',
    '麦穗',
    '磨坊主',
    'squirrel',
    '#d59659',
    '#a9572e',
    '我在等第一袋面粉。苹果派出炉时，你们要来分一块吗？',
    '风车每转八圈，我就把面团翻个面。今天怕是要忙坏啦。',
  ],
  [
    'skyGarden',
    '铃羽',
    '调律师',
    'owl',
    '#f4e1bd',
    '#537eb3',
    '听，东边的风在吹高音，西边的风在和它唱和声。',
    '上一次调音的时候，一朵云钻进了我的琴管里。',
  ],
  [
    'caveBridge',
    '阿砾',
    '探矿师',
    'owl',
    '#9482a3',
    '#554c87',
    '悬灯的倒影在石头里晃。别紧张，是晶面在反光。',
    '在桥头轻敲三下，能听见来自晶宫的回声。',
  ],
].map(([site, name, role, animal, fur, coat, ...lines]) => {
  const p = sitesById.get(site);
  return {
    id: 'npc:' + site,
    site,
    name,
    role,
    animal,
    fur,
    coat,
    lines,
    x: p.x + 2.65,
    z: p.z + (site === 'caveBridge' ? 0.95 : -0.95),
    text: p.name + ' · ' + role + '，靠近后对话接取任务。',
  };
});

const people = new Map(npcs.map((p) => [p.site, p]));
const travel = (site) => sitesById.get(site).name;
const gatheringSpots = {
  apple: '风铃草甸西侧的苹果树',
  sunflower: '风铃岛南面的向日葵坡',
  wildflower: '风铃草甸的花丛',
  hibiscus: '潮歌环礁海岸或星贝岛花径',
  cattail: '月苇湿地或涟漪湖的浅滩',
};
const bring = (item, count) => ({ item, count });
const hunt = (drop, enemy, count) => ({ drop, enemy, count });
const visit = (...sites) => ({ sites, count: sites.length });
const drive = (count) => ({ drive: true, count });
export const errands = [
  {
    id: 'moss',
    from: 'cedars',
    title: '日晷上的爪印',
    text: '苔团狸把日晷当成了窝。帮我赶走它们，再留一把苔绒给我比对爪印。',
    needs: [hunt('moss', '苔团狸', 2), bring('moss', 1)],
    coins: 54,
    bait: 1,
  },
  {
    id: 'cones',
    from: 'cedars',
    to: 'ice',
    title: '寄往雪岭的信',
    text: '白榛问我山下的杉树发芽了没有。帮我把这封信送上雪岭吧，里面还夹了一枝新芽。',
    reply: '是春天的味道！我把它夹进巡山日记啦。',
    coins: 28,
  },
  {
    id: 'road',
    from: 'wind',
    title: '小笨汽车试车记',
    text: '小笨汽车跑满一千米后，把沿途的驾驶感受告诉我吧。以前跑过的里程也算。',
    needs: [drive(1000)],
    coins: 42,
    bait: 1,
  },
  {
    id: 'loop',
    from: 'wind',
    title: '西境巡回路线',
    text: '开车试一试更远的路，顺道看看古林、丘陵和湿地的营地是否都平安。',
    needs: [drive(3500), visit('cedars', 'wind', 'fen')],
    coins: 84,
    bait: 2,
  },
  {
    id: 'lotus',
    from: 'fen',
    title: '荷叶下的种子',
    text: '荷叶蛙带着荷籽蹦来蹦去。帮我收回两颗，再带一束香蒲来，我想在渡口种一片小花园。',
    needs: [hunt('bog', '荷叶蛙', 2), bring('bog', 2), bring('cattail', 1)],
    coins: 82,
    bait: 1,
  },
  {
    id: 'plate',
    from: 'dunes',
    title: '石门的新护板',
    text: '风沙快把门脚磨穿啦。沙盔蝎的甲片最耐磨，帮我带两片回来做护板吧。',
    needs: [hunt('sand', '沙盔蝎', 2), bring('sand', 2)],
    coins: 68,
  },
  {
    id: 'glass',
    from: 'dunes',
    to: 'tide',
    title: '给灯塔的图纸',
    text: '我画了一张挡风石墙的图纸，托你交给守塔人小汐。请把信封捂好，别让海水浸湿。',
    reply: '有了这道挡风墙，风再大也吹不灭灯了。谢谢你们！',
    coins: 32,
    bait: 1,
  },
  {
    id: 'garland',
    from: 'tide',
    title: '归航的花环',
    text: '岛上的朱槿开了吧？我想用朱槿和野花编只花环，挂在塔门口迎接晚归的船。',
    needs: [bring('hibiscus', 1), bring('wildflower', 3)],
    coins: 48,
    bait: 2,
  },
  {
    id: 'pass',
    from: 'ice',
    title: '雪线巡查',
    text: '山口有霜角兽出没。请帮我赶走三只，留下的霜角你们带走就好。',
    needs: [hunt('frost', '霜角兽', 3)],
    coins: 63,
    bait: 2,
  },
  {
    id: 'picnic',
    from: 'prairie',
    title: '风车下午茶',
    text: '能到风铃岛摘两只苹果，再捎上一朵向日葵吗？一份做果馅，一份点缀餐桌。',
    needs: [bring('apple', 2), bring('sunflower', 1)],
    coins: 45,
    bait: 1,
  },
  {
    id: 'post',
    from: 'prairie',
    title: '七枚旅印',
    text: '我想给每座营地送面包。请走访七座地表营地，回来告诉我哪条路顺风。',
    needs: [visit('cedars', 'wind', 'fen', 'dunes', 'tide', 'ice', 'prairie')],
    coins: 90,
    bait: 3,
  },
  {
    id: 'echo',
    from: 'skyGarden',
    title: '从云端到地心',
    text: '天台和晶宫两端的回声能配成和弦。请到两处都听一听，再回来找我调音。',
    needs: [visit('skyCrown', 'caveHeart')],
    coins: 72,
    bait: 2,
  },
  {
    id: 'chime',
    from: 'skyGarden',
    title: '雪晶风铃',
    text: '我想用霜角做铃管、晶翼做风舌。雪岭和地下各跑一趟，帮我凑齐材料吧。',
    needs: [bring('frost', 1), bring('crystal', 1)],
    coins: 78,
  },
  {
    id: 'wings',
    from: 'caveBridge',
    title: '石桥守灯人',
    text: '晶翼蝠总绕着灯索打转。赶走两只，再给我一片晶翼，我想把灯光引到桥下去。',
    needs: [hunt('crystal', '晶翼蝠', 2), bring('crystal', 1)],
    coins: 64,
    bait: 2,
  },
].map((job) => ({
  needs: [],
  bait: 0,
  ...job,
  issuer: people.get(job.from),
  recipient: people.get(job.to ?? job.from),
}));

const byId = new Map(errands.map((e) => [e.id, e]));
export function readErrands(saved) {
  const known = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => byId.has(id)))] : []);
  const done = known(saved?.done);
  const active = known(saved?.active).filter((id) => !done.includes(id));
  return { active, done, tracked: active.includes(saved?.tracked) ? saved.tracked : null };
}

function requirement(s, need) {
  const { sites, item, drop, count } = need;
  if (sites) {
    const missing = sites.filter((site) => !s.surveyed.has(site));
    return {
      label: '到访营地',
      value: count - missing.length,
      count,
      hint: missing.length ? '还要去' + missing.map(travel).join('、') : '',
      nextSite: missing[0],
    };
  }
  if (item) {
    const value = s.bag.items[item] ?? 0;
    return {
      label: '交付' + goods[item].name,
      value,
      count,
      hint: value < count ? gatheringSpots[item] : undefined,
    };
  }
  if (drop) return { label: '讨伐' + need.enemy + '并拾取', value: s.bag.found[drop] ?? 0, count };
  return { label: '累计驾驶', value: Math.floor(s.odometer ?? 0), count, unit: '米' };
}

export function status(s, job) {
  const { active, done } = s.errands;
  if (done.includes(job.id)) return 'done';
  if (!active.includes(job.id)) return 'open';
  return job.needs.every((n) => requirement(s, n).value >= n.count) ? 'ready' : 'active';
}
export function requirements(s, job) {
  return job.needs.map((n) => {
    const { label, value, count, hint, nextSite, unit = '' } = requirement(s, n);
    return {
      text: label + ' ' + Math.min(value, count) + '/' + count + unit,
      hint,
      nextSite,
      complete: value >= count,
    };
  });
}
export function trackedErrand(s) {
  const job = byId.get(s.errands?.tracked);
  if (!job || !s.errands.active.includes(job.id)) return null;
  const progress =
    requirements(s, job).find((n) => !n.complete)?.text ?? (job.to ? '送信给' : '交给') + job.recipient.name;
  return { title: job.title, progress, target: job.recipient.id };
}

// The journal can track and navigate. Only a conversation with the issuer or
// recipient can start or settle a job. Never spend historical discovery counts.
export function perform(s, action, id, npcId) {
  const job = byId.get(id);
  if (!job) return false;
  const log = s.errands;
  const phase = status(s, job);
  if (action === 'accept' && phase === 'open' && npcId === job.issuer.id) {
    log.active.push(id);
    log.tracked = id;
    return true;
  }
  if (action === 'track' && log.active.includes(id)) {
    log.tracked = log.tracked === id ? null : id;
    return true;
  }
  if (action !== 'deliver' || phase !== 'ready' || npcId !== job.recipient.id) return false;
  const { bag } = s;
  const nextCoins = bag.coins + job.coins,
    nextBait = (bag.items.bait ?? 0) + job.bait;
  if (!Number.isSafeInteger(nextCoins) || !Number.isSafeInteger(nextBait)) return false;
  for (const { item, count } of job.needs)
    if (item) {
      if ((bag.items[item] -= count) === 0) delete bag.items[item];
    }
  bag.coins = nextCoins;
  if (job.bait) bag.items.bait = nextBait;
  log.active.splice(log.active.indexOf(id), 1);
  log.done.push(id);
  if (log.tracked === id) log.tracked = log.active.at(-1) ?? null;
  return true;
}
