import { story } from '../../audio/story.js';
import { honeyLeft } from '../trade/ledger.js';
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
  $('honeySources').textContent =
    honeySources(state) +
    (state.bag.exchanged ? ' · 已兑换 ' + state.bag.exchanged + ' 罐，剩余 ' + honeyLeft(state) + ' 罐' : '');
  $('honeySources').hidden = !state.mineHoney && !roomHoney(state) && !state.bag.exchanged;
  $('story').textContent = story(stage, honeySpots.length);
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
