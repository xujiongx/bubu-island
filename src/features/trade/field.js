import { createHarvest } from './harvest.js';
import { createCapture } from './capture.js';
import { goods } from './goods.js';
import { icon } from './icons.js';
import { collect } from './ledger.js';
import { tasks, tasksFor } from './tasks.js';
import { interaction } from '../../game/progress.js';

const $ = (id) => document.getElementById(id);
export function updatePockets(state) {
  const jobs = tasksFor(state);
  const ready = jobs.filter((t) => t.status === 'ready');
  const selected = jobs.find((t) => t.id === state.bag.tracked) ?? ready[0];
  $('coins').textContent = state.bag.coins;
  $('bagButton').querySelector('i').hidden = !ready.length;
  $('bagButton').title = '背包 (K) · 商店 (U) · ' + state.bag.coins + ' 金币';
  $('tasksLink').textContent =
    '岛民委托与背包' + (ready.length ? ' · ' + ready.length + ' 项可领奖' : '') + ' ›';
  const button = $('commission');
  button.hidden = !selected;
  if (selected) {
    button.dataset.task = selected.id;
    button.querySelector('span').textContent =
      selected.id === 'meadow' && selected.status === 'active' ? '采集植物' : selected.name;
    button.querySelector('b').textContent =
      selected.status === 'ready' ? '可领奖' : selected.progress + ' / ' + selected.goal;
    button.classList.toggle('ready', selected.status === 'ready');
    button.title = '岛民委托 (T) · ' + selected.description + ' ' + selected.hint;
  }
}
export function createField({ state, game, book, save, notify, voice, show, blocked }) {
  $('bagButton').insertAdjacentHTML('afterbegin', icon('bag'));
  $('coins').insertAdjacentHTML('beforebegin', icon('coin'));
  $('commission').insertAdjacentHTML('afterbegin', icon('tasks'));
  $('commission').onclick = () => show('tasks', $('commission').dataset.task);
  $('bagButton').onclick = () => show('bag');
  $('tasksLink').onclick = () => show('tasks');
  updatePockets(state);
  function award(id, count, options) {
    const before = tasksFor(state).filter((t) => t.status === 'ready');
    const result = collect(state, id, count, options);
    if (!result.ok) {
      notify(result.message, 'sprig');
      return false;
    }
    if (goods[id].kind !== 'material') book.discover(id);
    if (options?.label) result.message += ' · ' + options.label;
    const saved = save();
    const ready = tasksFor(state).find((t) => t.status === 'ready' && !before.some((old) => old.id === t.id));
    const extra = !saved ? ' · 未能存档' : ready ? ' · ' + ready.name + ' 可领奖' : '';
    if (id !== 'fish') notify(result.message + extra, 'sprig', extra ? 2600 : 1450);
    return true;
  }
  const harvest = createHarvest({ state, game, award, notify, voice, save });
  const capture = createCapture({ state, game, award, notify, voice });
  // Only offer the locked-animal shortcut if there is nothing the player can take now.
  function choose(actor) {
    if (!actor || state.driving) return;
    const plant = harvest.target(actor);
    const animal = capture.target(actor);
    const hit = chooseTarget(plant, animal);
    if (hit) return { hit, actor };
  }
  function act(actor, selection) {
    if (blocked() || !actor || (actor !== state && actor !== state.other)) return;
    const hit = selection ?? choose(actor)?.hit;
    if (!hit) {
      notify('找带金星的成熟植株、落果或动物', 'sprig');
      return;
    }
    if (hit.tool && !hit.ready) {
      show('tasks', tasks.find((t) => t.tool === hit.tool).id);
      return;
    }
    const kind = hit.tool ? capture : harvest;
    const first = !state.bag.found[hit.id];
    if (!kind.act(actor, hit)) notify(hit.tool ? '它跑开了，靠近再试试吧' : '再靠近一些吧', 'sprig');
    else if (first) voice.find(actor === state ? 'bubu' : 'yier', !!hit.tool);
    refresh();
    $('world').focus({ preventScroll: true });
  }
  const button = $('gather'),
    label = button.querySelector('span');
  let prompt;
  button.onclick = () => {
    if (prompt) act(prompt.actor, prompt.hit);
  };
  function refresh() {
    const first = choose(state),
      second = choose(state.other);
    prompt = second && (!first || priority(second.hit) > priority(first.hit)) ? second : first;
    button.hidden = !prompt;
    if (!prompt) return;
    const { actor, hit } = prompt;
    const p2 = actor !== state;
    const text = (p2 ? 'P2 · ' : '') + hit.label;
    if (label.textContent !== text) label.textContent = text;
    button.querySelector('kbd').hidden = (p2 || state.pad1) && !!interaction(state, actor);
    button.classList.toggle('animal', !!hit.tool);
    button.classList.toggle('missing', hit.ready === false);
  }
  return { act, award, refresh, harvest, capture };
}

const priority = (hit) => (hit.drop ? 4 : hit.ready ? 3 : hit.tool ? 1 : 2);
export function chooseTarget(plant, animal) {
  if (!plant || !animal) return plant ?? animal;
  return priority(plant) > priority(animal) ? plant : animal;
}
