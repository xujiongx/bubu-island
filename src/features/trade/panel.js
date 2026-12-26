import { goods, tools, honeyPrice } from './goods.js';
import { trade, honeyLeft, sellPrice } from './ledger.js';
import { tasksFor } from './tasks.js';
import { icon } from './icons.js';

const pages = { bag: '背包', store: '商店', tasks: '委托' };
const keys = { bag: 'K', store: 'U', tasks: 'T' };
const modes = { buy: '购买', sell: '出售', exchange: '兑换' };
const kinds = { supply: '消耗品', upgrade: '永久升级', plant: '植物', animal: '动物', material: '战利品' };
const statuses = { active: '进行中', ready: '可领取', claimed: '已领取', locked: '未解锁' };
const portraits = { 绒绒: 'tailor', 阿梨: 'town', 岩叔: 'miner', 小松: 'guide', 一二宝: 'yier' };
const honey = {
  id: 'honey',
  name: '蜂蜜',
  description: '在岛上拾取、挖矿或首次赢得房间小游戏可获得蜂蜜。兑换不影响出航和救援。',
};
const coin = icon('coin');
const gear = Object.values(tools);
const products = Object.values(goods);
const shop = products.filter((g) => g.price);

const action = (id, label, disabled = false, style = 'primary') =>
  `<button data-action="${id}" class="${style}"${disabled ? ' disabled' : ''}>${label}</button>`;
const active = (yes) => ` aria-pressed="${yes}"`;
const mark = (text) => `<small>${text}</small>`;
function taskCard(t, tracked) {
  const status = tracked && t.status === 'active' ? '追踪中' : statuses[t.status];
  return `<button data-task="${t.id}" data-status="${t.status}">
    ${icon(portraits[t.issuer])}
    <span>${t.name}<small>${t.issuer} · ${t.progress} / ${t.goal}</small></span><b>${status}</b>
  </button>`;
}
function itemCard(g, note, locked) {
  return `<button data-item="${g.id}"${locked ? ' class="sealed"' : ''}>
    ${icon(g.id)}<span>${g.name}</span><small>${note}</small>
  </button>`;
}
function profile(id, title, caption, description, more = '') {
  return `<div class="tradeProfile">
    <div class="tradeArt">${icon(id)}</div><div><small>${caption}</small><h2>${title}</h2></div>
  </div><p>${description}</p>${more}`;
}
function job(t, tracked) {
  const progress = `<div class="tradeGoal">
    <progress value="${t.progress}" max="${t.goal}" aria-label="委托进度"></progress>${t.progress} / ${t.goal}
  </div>`;
  const bonus = '<div class="tradeBonus">' + (t.tool ? icon(t.tool) : coin) + t.reward + '</div>';
  const button =
    t.status === 'ready'
      ? action('claim', '领取奖励')
      : t.status === 'locked'
      ? action('prerequisite', '先去完成「' + t.requires + '」')
      : t.status === 'claimed'
      ? action('claim', '已领取', true)
      : action('track', tracked ? '取消追踪' : '追踪委托', false, tracked ? 'soft' : 'primary');
  return (
    profile(
      portraits[t.issuer],
      t.name,
      t.issuer + ' · ' + statuses[t.status],
      t.description,
      progress + '<p class="tradeHint">' + t.hint + '</p>' + bonus,
    ) + button
  );
}

export function createSatchel({ state, voice, save }) {
  const root = document.getElementById('satchel');
  const find = (selector) => root.querySelector(selector);
  const tabs = Object.entries(pages)
    .map(
      ([id, name]) => `<button data-page="${id}" title="${name} (${keys[id]})">${icon(id)}${name}</button>`,
    )
    .join('');
  root.innerHTML = `<button class="close" aria-label="关闭"><svg><use href="#cross"/></svg></button>
    <header><nav aria-label="行囊菜单">${tabs}</nav>
      <div class="tradeFunds">
        <span title="可兑换的蜂蜜">${icon('honey')}<b id="bagHoney"></b></span>
        <span title="金币">${coin}<b id="bagCoins"></b></span>
      </div>
    </header>
    <div class="tradeBody">
      <section><div id="tradeBar"></div><div id="tradeList"></div></section>
      <article id="tradeDetail"></article>
    </div>
    <div id="tradeNotice" role="status"></div>`;
  const list = find('#tradeList'),
    detail = find('#tradeDetail'),
    bar = find('#tradeBar'),
    notice = find('#tradeNotice');
  let page, mode, selected, quantity, pending, jobs, tip;
  const stock = (g) => state.bag.items[g.id] ?? 0;
  const limit = (g) =>
    mode === 'buy'
      ? g.kind === 'upgrade'
        ? Number(!stock(g) && state.bag.coins >= g.price)
        : Math.floor(state.bag.coins / g.price)
      : mode === 'sell'
      ? stock(g)
      : honeyLeft(state);
  const held = (g) => (g === honey ? honeyLeft(state) : stock(g));
  function inventory(g, jobs) {
    if (tools[g.id]) {
      const owned = state.bag.tools.includes(g.id);
      const body = profile(g.id, g.name, owned ? '已解锁 · 自动使用' : '待解锁工具', g.description);
      if (owned) return body + '<p class="tradeHint">靠近动物按 X 或点捕捉，会自动使用相应工具。</p>';
      return body + action('quest', '查看「' + jobs.find((t) => t.tool === g.id).name + '」');
    }
    const label = g === honey ? '可兑换 ' + held(g) + ' 罐' : kinds[g.kind] + ' · 持有 ' + held(g);
    const body = profile(g.id, g.name, label, g.description);
    if (g === honey) return body + action('toExchange', '去兑换金币');
    if (g.sell) return body + action('toSell', '去出售 · 每份 ' + sellPrice(state, g.id) + ' 金币');
    if (g.id === 'bait')
      return (
        body + '<p class="tradeHint">当前增益剩余 ' + state.bag.lure + ' 次</p>' + action('use', '使用 1 份')
      );
    return body + action('buy', '已生效', true);
  }
  function offer(g) {
    const price = mode === 'buy' ? g.price : mode === 'sell' ? sellPrice(state, g.id) : honeyPrice;
    const max = limit(g),
      name = modes[mode],
      total = quantity * price;
    const label =
      (g === honey ? '可兑换' : kinds[g.kind] + ' · 持有') + ' ' + held(g) + (g === honey ? ' 罐' : '');
    const bought = g.kind === 'upgrade' && stock(g);
    const priceText =
      coin +
      price +
      ' / ' +
      (g === honey ? '罐' : '份') +
      (mode === 'sell' && state.bag.items.badge ? ' · 已加价' : '');
    const body = profile(
      g.id,
      g.name,
      label,
      g.description,
      '<div class="tradeBonus">' + priceText + '</div>',
    );
    if (pending) {
      const change = (mode === 'buy' ? '支付' : '获得') + total + ' 金币';
      return (
        body +
        `<strong>${name}${g.name} × ${quantity}，${change}？</strong>
        <div class="tradeRow">${action('cancel', '取消', false, 'soft')}${action(
          'confirm',
          '确认' + name,
        )}</div>`
      );
    }
    if (!max)
      return (
        body +
        action(
          mode,
          bought
            ? '已生效'
            : mode === 'buy'
            ? '还差 ' + (price - state.bag.coins) + ' 金币'
            : '暂无可兑换蜂蜜',
          true,
        )
      );
    const step = (id, label, title, disabled) =>
      `<button data-qty="${id}" aria-label="${title}"${disabled ? ' disabled' : ''}>${label}</button>`;
    const qty =
      g.kind === 'upgrade'
        ? ''
        : '<div class="tradeQty">' +
          step('minus', '−', '减少', quantity === 1) +
          '<b>' +
          quantity +
          '</b>' +
          step('plus', '＋', '增加', quantity >= max) +
          step('max', '最大', '最大数量', quantity >= max) +
          '</div>';
    return body + qty + action(mode, name + ' · ' + (mode === 'buy' ? '−' : '+') + total + ' 金币');
  }
  function render(message = '', reset = false) {
    const { bag } = state;
    jobs = tasksFor(state);
    const ready = jobs.filter((t) => t.status === 'ready');
    const scroll = reset ? 0 : list.scrollTop;
    for (const button of root.querySelectorAll('[data-page]'))
      button.setAttribute('aria-pressed', button.dataset.page === page);
    find('[data-page="tasks"] small')?.remove();
    if (ready.length) find('[data-page="tasks"]').insertAdjacentHTML('beforeend', mark(ready.length));
    find('#bagCoins').textContent = bag.coins;
    find('#bagHoney').textContent = honeyLeft(state);
    if (page === 'tasks') {
      const chosen =
        jobs.find((t) => t.id === selected) ??
        ready[0] ??
        jobs.find((t) => t.id === bag.tracked) ??
        jobs.find((t) => t.status === 'active') ??
        jobs[0];
      selected = chosen.id;
      bar.innerHTML = '<span>海岛委托</span><b>已完成 ' + bag.claimed.length + ' / ' + jobs.length + '</b>';
      list.className = 'jobs';
      list.innerHTML = jobs.map((t) => taskCard(t, t.id === bag.tracked)).join('');
      tip = '按 X 采集或捕捉。领取工具后，捕捉时会自动使用。';
    } else {
      const owned = products.filter(stock);
      const items =
        page === 'bag'
          ? [...gear, honey, ...owned]
          : mode === 'sell'
          ? owned.filter((g) => g.sell)
          : mode === 'buy'
          ? shop
          : [honey];
      const preferred = page === 'bag' ? bag.tools[0] ?? 'honey' : null;
      const chosen = items.find((g) => g.id === (selected ?? preferred)) ?? items[0];
      selected = chosen?.id;
      list.className = page === 'store' ? mode : 'items';
      if (page === 'bag') {
        bar.innerHTML = `<span>捕捉工具 · ${bag.tools.length} / ${gear.length}</span><b>香草饵剩余 ${bag.lure} 次</b>`;
        tip = '按 X 采闪光的花和小蘑菇、摘苹果或捕捉动物。完成委托解锁工具。';
      } else {
        bar.innerHTML = Object.entries(modes)
          .map(
            ([id, name]) =>
              '<button data-mode="' +
              id +
              '"' +
              active(mode === id) +
              '>' +
              (id === 'exchange' ? '蜂蜜' : '') +
              name +
              '</button>',
          )
          .join('');
        tip = {
          buy: '永久升级只需买一次，香草饵购买后在背包里使用。',
          sell: '出售保留图鉴与累计记录，交付任务需留足材料。',
          exchange: '每罐蜂蜜兑换 ' + honeyPrice + ' 金币，每罐只能兑换一次。',
        }[mode];
      }
      list.innerHTML = items
        .map((g) => {
          const locked = tools[g.id] && !bag.tools.includes(g.id);
          let note = '× ' + held(g);
          if (tools[g.id]) note = locked ? '待解锁' : '自动使用';
          else if (page === 'store' && mode === 'buy')
            note = g.kind === 'upgrade' && stock(g) ? '已生效' : coin + g.price;
          else if (page === 'store' && mode === 'sell') note += ' · ' + coin + sellPrice(state, g.id);
          return itemCard(g, note, locked);
        })
        .join('');
      if (page === 'store' && mode === 'exchange') {
        const spent = bag.exchanged;
        list.insertAdjacentHTML(
          'beforeend',
          `<div class="honeyLedger">
          <span>累计收集 <b>${spent + honeyLeft(state)} 罐</b></span>
          <span>已兑换 <b>${spent} 罐</b></span>
          <span>累计换得 <b>${spent * honeyPrice} 金币</b></span>
        </div>`,
        );
      }
      if (!chosen) list.innerHTML = '<div class="tradeEmpty">' + icon('basket') + '还没有可出售的物品</div>';
    }
    updateDetail(message);
    list.scrollTop = scroll;
    if (reset) list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  // Keep the scrolling list and its SVGs mounted while browsing or adjusting quantities.
  function updateDetail(message = '') {
    for (const button of list.querySelectorAll('button')) {
      const id = button.dataset.item ?? button.dataset.task;
      button.setAttribute('aria-pressed', id === selected);
    }
    if (page === 'tasks')
      detail.innerHTML = job(
        jobs.find((t) => t.id === selected),
        state.bag.tracked === selected,
      );
    else if (!selected)
      detail.innerHTML =
        profile(
          'net',
          '去岛上采集',
          '小提示',
          '在闪光的花、小蘑菇或苹果树旁按 X 采集。完成「草甸初采」领取捕虫网，再靠近蝴蝶或萤火虫按 X 捕捉。',
        ) + action('meadow', '查看草甸初采');
    else {
      const chosen = selected === 'honey' ? honey : tools[selected] ?? goods[selected];
      detail.innerHTML = page === 'bag' ? inventory(chosen, jobs) : offer(chosen);
    }
    notice.textContent = message || tip;
    notice.classList.toggle('feedback', !!message);
    detail.scrollTop = 0;
  }
  function show(target = 'bag', id = null, tab = 'buy') {
    page = target;
    mode = tab;
    selected = id;
    quantity = 1;
    pending = false;
    render('', true);
    find('[data-page="' + page + '"]').focus({ preventScroll: true });
  }
  function focus(selector) {
    const button = find(selector) ?? find('#tradeList [aria-pressed="true"]') ?? find('[data-mode="sell"]');
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest' });
  }
  function cancel() {
    pending = false;
    updateDetail();
    focus('[data-action="' + mode + '"]');
  }
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.matches('.close,:disabled')) return;
    const data = button.dataset;
    const cmd = data.action;
    if (cmd === 'confirm' && event.detail > 1) return;
    if (cmd === 'claim' || cmd === 'track' || cmd === 'use' || (cmd === 'confirm' && pending)) {
      const result = trade(state, pending ? mode : cmd, selected, pending ? quantity : 1);
      pending = false;
      quantity = 1;
      const failed = result.ok && save() === false;
      voice.sfx(result.ok ? (cmd === 'claim' ? 'win' : cmd === 'confirm' ? 'honey' : 'chime') : 'drop');
      render(result.message + (failed ? ' · 未能保存进度' : ''));
      focus('#tradeList [aria-pressed="true"]');
      return;
    }
    voice.sfx('switch');
    if (data.page) return show(data.page);
    if (data.mode || cmd === 'toExchange' || cmd === 'toSell') {
      show('store', data.mode ? null : selected, data.mode ?? (cmd === 'toSell' ? 'sell' : 'exchange'));
      return focus('[data-mode="' + mode + '"]');
    }
    if (cmd === 'quest' || cmd === 'prerequisite' || cmd === 'meadow') {
      const id =
        cmd === 'quest'
          ? jobs.find((t) => t.tool === selected).id
          : cmd === 'prerequisite'
          ? jobs.find((t) => t.id === selected).after
          : 'meadow';
      show('tasks', id);
      return focus('#tradeList [aria-pressed="true"]');
    }
    if (data.item || data.task) {
      selected = data.item ?? data.task;
      pending = false;
      quantity = 1;
      updateDetail();
      return focus(
        event.detail === 0 ? '#tradeDetail [data-action]:enabled' : '#tradeList [aria-pressed="true"]',
      );
    }
    if (data.qty) {
      const max = limit(selected === 'honey' ? honey : goods[selected]);
      quantity =
        data.qty === 'max' ? max : Math.max(1, Math.min(max, quantity + (data.qty === 'plus' ? 1 : -1)));
      updateDetail();
      return focus('[data-qty="' + data.qty + '"]:enabled, [data-action="' + mode + '"]');
    }
    if (cmd === 'cancel') return cancel();
    if (cmd === mode) {
      pending = true;
      updateDetail('请确认数量和金币。');
      focus('[data-action="cancel"]');
    }
  });
  function key(event) {
    if (!root.open) return false;
    if (pending && event.code === 'Escape') {
      cancel();
      return true;
    }
    if (event.repeat && ['Space', 'Enter'].includes(event.code)) {
      return true;
    }
    return false;
  }
  return {
    show,
    key,
    get page() {
      return page;
    },
  };
}
