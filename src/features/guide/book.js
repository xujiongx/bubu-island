import { entries, observe } from './entries.js';
import { illustration } from './art.js';

const $ = (id) => document.getElementById(id);
const categories = { animal: '动物', plant: '植物', building: '建筑', npc: '角色' };
const images = new Map();
function drawing(e) {
  if (!images.has(e.id)) images.set(e.id, illustration(e));
  return images.get(e.id);
}
export function createBook(state, game, save, voice) {
  const book = $('guidebook'),
    tabs = $('guideTabs'),
    grid = $('guideList'),
    badge = $('journal').querySelector('i');
  const known = state.guide;
  const fresh = new Set();
  const total = () => known.size + ' / ' + entries.length;
  let selected,
    category = 'animal',
    next = 0,
    saved = true;
  $('journalScore').textContent = total();
  function discover(id) {
    if (known.has(id)) return false;
    known.add(id);
    fresh.add(id);
    badge.hidden = false;
    $('journalScore').textContent = total();
    return true;
  }
  function scan(now, activity, force = false) {
    if (!force && !activity && now < next) return;
    next = now + 260;
    let changed = false;
    for (const id of observe(state, game, activity)) {
      if (discover(id)) changed = true;
    }
    if (changed) saved = save();
  }
  function detail(entry) {
    const unlocked = known.has(entry.id);
    selected = entry;
    for (const el of grid.children) el.setAttribute('aria-pressed', String(el.dataset.entry === entry.id));
    $('guideNumber').textContent =
      'No. ' +
      String(1 + entries.indexOf(entry)).padStart(2, '0') +
      '  ·  ' +
      (unlocked ? '已发现' : '寻找线索');
    $('guideName').textContent = unlocked ? entry.name : '尚未发现';
    $('guideWhere').textContent = entry.location;
    $('guideDescription').textContent = unlocked ? entry.description : entry.hint;
    $('guideImage').innerHTML = drawing(entry);
    $('guideImage').classList.toggle('unseen', !unlocked);
    $('guideDetail').scrollTop = 0;
  }
  function list(type, active) {
    category = type;
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.kind === type));
    const shown = entries.filter((e) => e.category === type);
    grid.replaceChildren(
      ...shown.map((e) => {
        const el = document.createElement('button');
        el.dataset.entry = e.id;
        el.classList.toggle('unseen', !known.has(e.id));
        el.classList.toggle('newFind', fresh.has(e.id));
        el.innerHTML = drawing(e);
        const name = document.createElement('span');
        name.textContent = known.has(e.id) ? e.name : '待发现';
        el.append(name);
        el.onclick = () => {
          voice.sfx('switch');
          detail(e);
        };
        return el;
      }),
    );
    detail(active ?? shown.find((e) => fresh.has(e.id)) ?? shown.find((e) => known.has(e.id)) ?? shown[0]);
    grid.scrollTop = 0;
    grid.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
  }
  function show() {
    scan(performance.now(), null, true);
    if (!saved) saved = save();
    $('guideTotal').textContent = (saved ? '已收录 ' : '未存档 ') + total();
    tabs.replaceChildren(
      ...Object.entries(categories).map(([type, title]) => {
        const members = entries.filter((e) => e.category === type);
        const tab = document.createElement('button');
        tab.dataset.kind = type;
        tab.textContent = title;
        const count = document.createElement('small');
        count.textContent = members.filter((e) => known.has(e.id)).length + '/' + members.length;
        tab.append(count);
        tab.onclick = () => {
          voice.sfx('switch');
          list(type);
        };
        return tab;
      }),
    );
    const recent = [...fresh].at(-1);
    const entry = entries.find((e) => e.id === recent) ?? selected;
    list(entry?.category ?? category, entry);
    tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    badge.hidden = true;
  }
  book.addEventListener('close', () => fresh.clear());
  return { scan, show, discover };
}
