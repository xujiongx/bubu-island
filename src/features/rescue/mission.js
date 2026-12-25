import { speakLine } from '../dialogue/line.js';
import { honeySpots } from '../../world/locations.js';
import { ready, interaction, honeyTotal } from '../../game/progress.js';
import { actionLabels, updateHud } from '../../ui/hud.js';
const $ = (id) => document.getElementById(id);

export function showMission(state, { act, close, travel, voice }) {
  const stage = state.rescued ? 3 : state.onIsland ? 2 : ready(state) ? 1 : 0;
  $('chapter').textContent = stage === 3 ? '已完成' : '主线';
  $('progress').textContent = Math.min(honeySpots.length, honeyTotal(state)) + ' / ' + honeySpots.length;
  $('mineLink').hidden = state.onIsland;
  $('tailorLink').hidden = !state.onIsland;
  $('tailorLink').onclick = () => {
    close();
    travel('boutique');
  };
  $('honeySources').textContent =
    '岛上拾取 ' + state.got.size + ' 罐  ·  挖矿奖励 ' + state.mineHoney + ' 罐';
  $('honeySources').hidden = !state.mineHoney;
  $('story').textContent = [
    `漂流瓶里有一张字条：“布布，我被泡泡困在星贝岛了！请带上 ${honeySpots.length} 罐蜂蜜来救我。——一二宝”`,
    '蜂蜜号已经准备好啦！去风铃岛东北岸的蜂蜜码头，在木栈桥尽头登船，出发去救一二宝。',
    '一二宝在星星拱门旁边！走到泡泡前，让蜂蜜的甜香飘进去，魔法就会消失。',
    '“布布，谢谢你来救我！” 一二想和你一起去星贝岛北边，找绒绒换身新衣服，再去看风铃岛的风景。',
  ][stage];
  speakLine($('story'), stage === 1 || stage === 2 ? 'bubu' : 'yier', state, voice);
  document
    .querySelectorAll('#steps li')
    .forEach((li, i) => (li.className = i < stage ? 'done' : i === stage ? 'active' : ''));
  const action = interaction(state);
  let label, run;
  if (['depart', 'return', 'rescue'].includes(action)) {
    label = actionLabels[action];
    run = act;
  } else if (stage === 0 || stage === 2) {
    label = state.tracking ? '取消任务指引' : stage === 0 ? '指引到最近的蜂蜜' : '指引到一二宝身边';
    run = () => {
      state.tracking = !state.tracking;
      state.target = null;
    };
  } else {
    label = state.onIsland ? '前往返航码头' : '前往蜂蜜码头';
    run = () => travel(state.onIsland ? 'landing' : 'harbor');
  }
  $('missionGo').textContent = label;
  $('missionGo').onclick = () => {
    close();
    run();
    updateHud(state);
  };
  $('mineLink').onclick = () => {
    close();
    travel('mine');
  };
}
