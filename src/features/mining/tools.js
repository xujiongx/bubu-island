import { toolKit, useTool } from './endless.js';

const icons = {
  magnet:
    '<g transform="rotate(40 16 16)"><path d="M4 5h8v13a4 4 0 0 0 8 0V5h8v13a12 12 0 0 1-24 0Z" fill="#f97569"/><path d="M4 5h8v7H4zm16 0h8v7h-8z" fill="#e8f6ff"/><path d="M7 17q0 6 5 8" fill="none" stroke="#ffbeb1"/></g>',
  frost:
    '<path d="M16 1 29 9v14l-13 8L3 23V9Z" fill="#5acff9"/><path d="M16 5v22m-9-6L25 11M7 11l18 10M12 7l4 3 4-3m0 18-4-3-4 3M7 15l4-1-1-4m15 7-4 1 1 4m-15-5 4 1-1 4m15-7-4-1 1-4" fill="none" stroke="#f4ffff"/>',
  winch:
    '<circle cx="16" cy="16" r="14" fill="#ffbd3b"/><circle cx="16" cy="16" r="10.5" fill="#f1852c"/><path d="M19 2 7 18h7l-1 12 12-17h-7Z" fill="#fff5a8"/>',
};

export function createTools(container, activate) {
  const entries = Object.entries(toolKit).map(([id, item]) => {
    const button = document.createElement('button');
    button.id = 'tool-' + id;
    button.title = item.name + ' · ' + item.effect;
    button.setAttribute('aria-label', button.title);
    button.innerHTML =
      '<kbd></kbd><svg viewBox="0 0 32 32" fill="none" stroke="#442943" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
      icons[id] +
      '</svg>' +
      '<span>' +
      item.name +
      '</span><b></b>';
    button.onclick = () => activate(id);
    container.append(button);
    return { id, item, button, key: button.firstElementChild, stock: button.lastElementChild };
  });
  return function update(d, gamepad) {
    for (const { id, item, button, key, stock } of entries) {
      const hotkey = gamepad ? item.pad : item.key.slice(-1);
      if (key.textContent !== hotkey) key.textContent = hotkey;
      const remaining = d.active[id];
      const count = remaining ? (id === 'magnet' ? '✓' : Math.ceil(remaining) + 's') : '×' + d.tools[id];
      if (stock.textContent !== count) stock.textContent = count;
      button.classList.toggle('powered', !!remaining);
      button.disabled = !remaining && !d.tools[id];
    }
  };
}

export function equip(d, id) {
  const item = toolKit[id];
  if (!item) return false;
  const used = useTool(d, id);
  const effect = id === 'magnet' && d.p2 ? '两人各一钩强吸，穿过岩石' : item.effect;
  const text =
    used || d.active[id] ? effect : d.tools[id] ? '放钩前或放钩时使用磁石' : '吊起补给箱可补充道具';
  d.tip = { text, until: d.t + 2.3 };
  return used;
}

const previews = [
  '放钩开始计时 · 吊起宝箱补充道具',
  '磁石穿岩 · 冰晶停表 · 绞盘加速',
  '运金车 250 分 · 星萤晶 350 分',
];
export function digHint(d) {
  if (d.tip?.until > d.t) return d.tip.text;
  if (!d.started) {
    if (d.endless) return previews[Math.floor(d.t / 4) % previews.length];
    return d.p2 ? '两人合计 · 放钩开始计时' : '瞄准后放钩开始计时';
  }
  if (d.t < d.suppliedUntil) return '补给到手！三种道具各 +1';
  const item = d.load ?? d.p2?.load;
  if (item) return item.name + ' · ' + item.points + ' 分';
  if (d.p2) return '布布 ' + d.contribution[0] + ' · 一二 ' + d.contribution[1];
  return '本层奖励 ' + d.level.reward + ' 罐蜂蜜';
}
