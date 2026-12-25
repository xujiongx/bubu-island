import { honeyTotal } from '../../game/progress.js';
import { goods, tools, honeyPrice, gearFor, harvestable } from './goods.js';
import { mushroomSlots } from './mushrooms.js';
import { tasks, taskInfo, taskById } from './tasks.js';

// Progress counts jars earned. Only the difference is available at the exchange.
export const honeyLeft = (s) => Math.max(0, honeyTotal(s) - (s.bag?.exchanged ?? 0));
export function sellPrice(s, id) {
  const base = Object.hasOwn(goods, id) ? goods[id].sell : 0;
  return base ? Math.ceil(base * (s.bag.items.badge ? 1.25 : 1)) : 0;
}
const valid = (n) => Number.isSafeInteger(n) && n > 0;
const positive = (n) => (valid(n) ? n : 0);
const add = (a, b) => Math.min(Number.MAX_SAFE_INTEGER, a + b);
// Keep one new layout for this page until a saved seed is available.
const initialSeed = Math.floor(Math.random() * 2 ** 32);
export function freshBag() {
  return {
    coins: 0,
    exchanged: 0,
    items: {},
    found: {},
    fallen: 0,
    sold: 0,
    tools: [],
    lure: 0,
    claimed: [],
    tracked: 'meadow',
    cooldowns: {},
    appleStock: {},
    seed: initialSeed,
    mushroomTurns: mushroomSlots.map(() => 0),
  };
}
// Only partially picked trees have stock. An active cooldown means the tree is empty.
function partialTrees(data, cooldowns) {
  return Object.fromEntries(
    Object.entries(data ?? {}).filter(
      ([key, remaining]) =>
        /^p:(home|town):apple:-?\d{1,5}:-?\d{1,5}$/.test(key) &&
        !cooldowns[key] &&
        (remaining === 1 || remaining === 2),
    ),
  );
}
function validTimerKey(key) {
  if (key.startsWith('p:forage:')) {
    const slot = /^p:forage:mushroom:(0|[1-9]\d*)$/.exec(key);
    return !!slot && Number(slot[1]) < mushroomSlots.length;
  }
  return key.length <= 110 && /^(a|p):/.test(key);
}
export function activeCooldowns(data, now = Date.now()) {
  const entries = Object.entries(data ?? {}).filter(
    ([key, value]) => validTimerKey(key) && valid(value) && value > now && value <= now + 600000,
  );
  return Object.fromEntries(entries);
}
export function readBag(s, data) {
  const b = freshBag();
  if (!data || typeof data !== 'object' || Array.isArray(data)) return b;
  for (const key of ['coins', 'lure', 'sold']) b[key] = positive(data[key]);
  b.exchanged = Math.min(positive(data.exchanged), honeyTotal(s));
  for (const g of Object.values(goods)) {
    const qty = positive(data.items?.[g.id]);
    if (qty) b.items[g.id] = g.kind === 'upgrade' ? 1 : qty;
    const total = Math.max(positive(data.found?.[g.id]), qty);
    if (g.sell && total) b.found[g.id] = total;
  }
  b.fallen = Math.min(positive(data.fallen), b.found.apple ?? 0);
  // An earned tool is permanent. Reconstruct ownership from the associated one-time reward.
  const restored = { ...s, bag: b };
  for (const t of tasks) {
    if (
      !Array.isArray(data.claimed) ||
      !data.claimed.includes(t.id) ||
      taskInfo(restored, t).status !== 'ready'
    )
      continue;
    b.claimed.push(t.id);
    if (t.tool) b.tools.push(t.tool);
  }
  const track = taskById(data.tracked);
  if (data.tracked === null) b.tracked = null;
  else if (track && (!track.after || b.claimed.includes(track.after)) && !b.claimed.includes(track.id))
    b.tracked = track.id;
  else if (b.claimed.includes(b.tracked)) b.tracked = null;
  b.cooldowns = activeCooldowns(data.cooldowns);
  b.appleStock = partialTrees(data.appleStock, b.cooldowns);
  if (Number.isInteger(data.seed) && data.seed >= 0 && data.seed < 2 ** 32) b.seed = data.seed;
  if (Array.isArray(data.mushroomTurns)) {
    b.mushroomTurns = mushroomSlots.map((size, i) => {
      const turn = data.mushroomTurns[i];
      return Number.isInteger(turn) && turn >= 0 && turn < size ? turn : 0;
    });
  }
  return b;
}
export function writeBag(b) {
  const cooldowns = activeCooldowns(b.cooldowns);
  return {
    ...b,
    cooldowns,
    appleStock: partialTrees(b.appleStock, cooldowns),
    mushroomTurns: [...b.mushroomTurns],
  };
}
const fail = (message) => ({ ok: false, message });
const ok = (message) => ({ ok: true, message });
function remove(items, id, count) {
  if (items[id] === count) delete items[id];
  else items[id] -= count;
}
export function collect(s, id, count = 1, { fallen = false } = {}) {
  const b = s.bag;
  const item = typeof id === 'string' && Object.hasOwn(goods, id) && goods[id];
  if (!item?.sell || !valid(count)) return fail('找不到这件采集物');
  if (item.kind === 'plant' && !harvestable.includes(id)) return fail('这种植物只供观赏');
  const gear = gearFor(id);
  if (gear && !b.tools.includes(gear)) return fail('请先解锁' + tools[gear].name);
  const dropped = fallen && id === 'apple';
  const qty = count + (item.kind === 'plant' && b.items.basket && id !== 'apple' ? 1 : 0);
  const next = (b.items[id] ?? 0) + qty;
  if (!valid(next)) return fail('物品数量已达上限');
  b.items[id] = next;
  b.found[id] = add(b.found[id] ?? 0, qty);
  if (dropped) b.fallen = add(b.fallen, qty);
  if (gear && b.lure) b.lure--;
  return { ...ok(item.name + ' +' + qty), qty };
}
export function trade(s, action, id, count = 1) {
  const b = s.bag;
  if (!valid(count) || typeof id !== 'string') return fail('请选择有效数量');
  if (action === 'track' || action === 'claim') {
    const t = taskById(id);
    if (!t || count !== 1) return fail('没有这项委托');
    const info = taskInfo(s, t);
    if (info.status === 'claimed') return fail('奖励已经领取');
    if (info.status === 'locked') return fail('先完成「' + info.requires + '」');
    if (action === 'track') {
      b.tracked = b.tracked === id ? null : id;
      return ok(b.tracked ? '正在追踪「' + t.name + '」' : '已取消追踪');
    }
    if (info.status !== 'ready') return fail('委托尚未完成');
    if (!valid(b.coins + t.coins)) return fail('金币已达上限');
    b.claimed.push(id);
    b.coins += t.coins;
    if (t.tool) b.tools.push(t.tool);
    if (b.tracked === id)
      b.tracked = tasks.find((x) => x.after === id && !b.claimed.includes(x.id))?.id ?? null;
    return ok((t.tool ? '已解锁' : '获得 ') + info.reward);
  }
  const g = Object.hasOwn(goods, id) && goods[id];
  const held = b.items[id] ?? 0;
  if (action === 'use' && id === 'bait') {
    if (count > held) return fail('香草饵不足');
    if (!valid(b.lure + 3 * count)) return fail('使用次数已达上限');
    remove(b.items, id, count);
    b.lure += count * 3;
    return ok('香草饵生效 · 剩余 ' + b.lure + ' 次');
  }
  if (action === 'buy' && g?.price) {
    if (g.kind === 'upgrade' && (count !== 1 || held)) return fail('永久升级只需购买一次');
    const cost = g.price * count;
    if (!valid(cost) || cost > b.coins) return fail('金币不足，先出售物品或兑换蜂蜜吧');
    if (!valid(held + count)) return fail('物品数量已达上限');
    b.coins -= cost;
    b.items[id] = held + count;
    return ok('购入' + g.name + ' ×' + count + ' · −' + cost + ' 金币');
  }
  if (action === 'sell' && g?.sell) {
    if (count > held) return fail('背包中的数量不足');
    const income = count * sellPrice(s, id);
    if (!valid(b.coins + income)) return fail('金币已达上限');
    remove(b.items, id, count);
    b.sold = add(b.sold, count);
    b.coins += income;
    return ok('售出' + g.name + ' ×' + count + ' · +' + income + ' 金币');
  }
  if (action === 'exchange' && id === 'honey') {
    if (count > honeyLeft(s)) return fail('可兑换蜂蜜不足');
    const income = count * honeyPrice;
    if (!valid(b.coins + income) || !valid(b.exchanged + count)) return fail('金币已达上限');
    b.exchanged += count;
    b.coins += income;
    return ok('兑换 ' + count + ' 罐蜂蜜 · +' + income + ' 金币');
  }
  return fail('这件物品不能这样使用');
}
