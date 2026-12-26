import { Vector3 } from 'three';
import { sat } from '../../shared/math.js';
import { strikeEffect } from '../../world/reactions.js';

// Preview the closest living opponent, including a possible ice/fire combo.
// A clear habitat has no remaining target and no reaction to advertise.
export function reactionHint(player, monsters, weather) {
  let closest,
    range = Infinity;
  for (const m of monsters) {
    if (m.hp <= 0) continue;
    const d = (m.x - player.x) ** 2 + (m.z - player.z) ** 2;
    if (d <= range) {
      closest = m;
      range = d;
    }
  }
  return closest ? strikeEffect(weather, player.weapon, closest).label : '';
}

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}
function bar(node, amount) {
  const value = 'scaleX(' + sat(amount).toFixed(3) + ')';
  if (node.style.transform !== value) node.style.transform = value;
}
function health(parent) {
  const track = document.createElement('div');
  track.className = 'battleTrack';
  const fill = document.createElement('i');
  track.append(fill);
  parent.append(track);
  return fill;
}
function playerStatus(panel, index) {
  const row = document.createElement('div');
  row.className = 'bearStatus';
  const title = document.createElement('span'),
    weapon = document.createElement('span'),
    numbers = document.createElement('b');
  weapon.className = 'battleWeapon';
  title.append(index ? '一二' : '布布', weapon);
  const effect = document.createElement('em');
  const meters = document.createElement('div');
  const life = health(meters),
    ready = health(meters);
  row.append(title, effect, meters, numbers);
  panel.append(row);
  return (player, monsters, weather) => {
    row.hidden = !player;
    if (!player) return;
    const bow = player.weapon === 'bow';
    row.classList.toggle('bow', bow);
    row.classList.toggle('hurt', player.hit > 0);
    row.classList.toggle('danger', player.hp <= 0.3 * player.maxHp);
    text(weapon, bow ? ' · 弓' : ' · 剑');
    text(effect, reactionHint(player, monsters, weather));
    text(numbers, Math.ceil(Math.max(0, player.hp)) + '/' + player.maxHp);
    bar(life, player.hp / player.maxHp);
    bar(ready, 1 - (player.cooldown || 0) / (bow ? 0.82 : 0.5));
  };
}
function monsterStatus(layer) {
  const tag = document.createElement('div');
  tag.className = 'monsterStatus';
  const status = document.createElement('span');
  tag.append(status);
  const fill = health(tag);
  layer.append(tag);
  const screen = new Vector3();
  return (monster, camera) => {
    const alive = monster && monster.phase !== 'dead' && monster.hp > 0;
    if (alive) screen.set(monster.x, monster.y + 2.35, monster.z).project(camera);
    const visible = alive && Math.abs(screen.x) <= 1 && Math.abs(screen.y) <= 1 && Math.abs(screen.z) <= 1;
    if (tag.hidden !== !visible) tag.hidden = !visible;
    if (!visible) return;
    const x = (50 + screen.x * 50).toFixed(2),
      y = (50 - screen.y * 50).toFixed(2);
    tag.style.transform = 'translate(' + x + 'vw,' + y + 'vh) translate(-50%,-100%)';
    const winding = monster.phase === 'windup';
    tag.classList.toggle('windup', winding);
    tag.classList.toggle('frozen', monster.freeze > 0);
    text(status, monster.freeze > 0 ? '冰冻' : winding ? '蓄力！' : monster.burn > 0 ? '灼烧' : '');
    bar(fill, monster.hp / monster.maxHp);
  };
}

// Keep the readout outside the render canvas so the meters stay sharp at
// reduced resolution and never get baked into a player's souvenir photos.
export function createCombatHud(camera) {
  const hud = globalThis.document?.getElementById?.('hud');
  if (!hud || !camera) return () => {};
  const layer = document.createElement('div');
  layer.id = 'battleHud';
  layer.hidden = true;
  const panel = document.createElement('div');
  panel.className = 'battleStatus';
  const area = document.createElement('strong');
  area.setAttribute('role', 'status');
  panel.append(area);
  const players = [playerStatus(panel, 0), playerStatus(panel, 1)];
  const labels = [];
  layer.append(panel);
  hud.insertBefore(layer, hud.querySelector('#identity'));
  return (model, weather = {}) => {
    if (layer.hidden !== !model.zone) {
      layer.hidden = !model.zone;
      hud.classList.toggle('fighting', !layer.hidden);
    }
    if (layer.hidden) return;
    const alive = model.monsters.filter((m) => m.hp > 0).length;
    const info = model.cleared > 0 ? '已清理 · ' + Math.ceil(model.cleared) + ' 秒' : '剩余 ' + alive + ' 只';
    text(area, model.combo?.message ?? model.zone.name + ' · ' + info);
    players.forEach((show, i) => show(model.players[i], model.monsters, weather));
    camera.updateMatrixWorld();
    while (labels.length < model.monsters.length) labels.push(monsterStatus(layer));
    labels.forEach((show, i) => show(model.monsters[i], camera));
  };
}
