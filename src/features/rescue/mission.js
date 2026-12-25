import { speakLine } from '../dialogue/line.js';
import { honeySpots } from '../../world/locations.js';
import { ready, interaction, honeyTotal, honeySources, roomHoney } from '../../game/progress.js';
import { actionLabels, updateHud } from '../../ui/hud.js';
const $ = (id) => document.getElementById(id);

export function showMission(state, { act, close, travel, voice }) {
  const stage = state.rescued ? 3 : state.onIsland ? 2 : ready(state) ? 1 : 0;
  $('chapter').textContent = stage === 3 ? '已完成' : '主线';
  $('progress').textContent = Math.min(honeySpots.length, honeyTotal(state)) + ' / ' + honeySpots.length;
  $('mineLink').hidden = state.onIsland;
  $('tailorLink').hidden = !state.onIsland || !!state.realm;
  $('portalLink').hidden = !state.rescued || !!state.realm;
  $('portalLink').onclick = () => {
    close();
    travel('friend');
  };
  $('tailorLink').onclick = () => {
    close();
    travel('boutique');
  };
  $('honeySources').textContent = honeySources(state);
  $('honeySources').hidden = !state.mineHoney && !roomHoney(state);
  $('story').textContent = [
    `漂流瓶里有一张字条：“布布，我被泡泡困在星贝岛了！请带上 ${honeySpots.length} 罐蜂蜜来救我。——一二宝”`,
    '蜂蜜号已经准备好啦！去风铃岛东北岸的蜂蜜码头，在木栈桥尽头登船，出发去救一二宝。',
    '一二宝在星星拱门旁边！走到泡泡前，让蜂蜜的甜香飘进去，魔法就会消失。',
    '布布，谢谢你来救我！星星拱门下的传送阵亮了。我们去风铃镇找风铃，还是去白松雪山滑雪呀？',
  ][stage];
  speakLine($('story'), stage === 1 || stage === 2 ? 'bubu' : 'yier', state, voice);
  document
    .querySelectorAll('#steps li')
    .forEach((li, i) => (li.className = i < stage ? 'done' : i === stage ? 'active' : ''));
  const action = interaction(state);
  let label, run;
  if (state.realm) {
    label = '回到星贝岛传送阵';
    run = () => travel('friend');
  } else if (['depart', 'return', 'rescue'].includes(action)) {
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
