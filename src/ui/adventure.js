import { trackedErrand } from '../features/errands/data.js';
const $ = (id) => document.getElementById(id);
const obstruction = { water: '水深', edge: '边界', slope: '陡坡', obstacle: '障碍' };
export function bindAdventure({ state, controls, combat, shortcut }) {
  const { car } = controls.ride;
  const command = (code) => () => shortcut({ code, preventDefault() {} });
  for (const [id, code] of Object.entries({
    ride: 'KeyV',
    swap: 'KeyH',
    attack: 'KeyZ',
    weapon: 'KeyL',
    jobs: 'KeyN',
  }))
    $(id).onclick = command(code);
  function label(id, value, key) {
    const text = $(id).querySelector('span');
    if (text && text.textContent !== value) text.textContent = value;
    const hint = $(id).querySelector('kbd');
    if (hint.textContent !== key) hint.textContent = key;
  }
  return () => {
    const { driving, pad1, room, realm } = state;
    const task = trackedErrand(state);
    $('hud').classList.toggle('driving', driving);
    $('ride').hidden = !!(room || realm);
    $('swap').hidden = !driving || !(state.p2 || state.rescued);
    const speed = obstruction[car.blocked] ?? Math.round(Math.abs(car.speed) * 3.6) + ' km/h';
    label(
      'ride',
      driving ? (car.driver === 1 ? '布布' : '一二') + ' · ' + speed + ' · 下车' : '小笨汽车',
      pad1 ? 'L3' : 'V',
    );
    label('swap', '', pad1 ? 'Y' : 'H');
    const progress = task?.progress.replace(/讨伐(.+)并拾取 /, '$1 ').replace('累计驾驶 ', '试车 ');
    label('jobs', progress ?? '营地任务', pad1 ? 'RT+LB' : 'N');
    const title = task ? task.title + ' · ' + task.progress : '营地任务手册 (N)';
    if ($('jobs').title !== title) $('jobs').title = title;
    $('combatActions').hidden = driving || !combat.active || !!(room || realm || state.sailing);
    if (!$('combatActions').hidden) {
      const sword = state.weapons[0] === 'sword';
      label('weapon', sword ? '换弓' : '换剑', pad1 ? 'Y' : 'L');
      label('attack', sword ? '火焰剑' : '冰霜弓', pad1 ? 'RB' : 'Z');
    }
  };
}
