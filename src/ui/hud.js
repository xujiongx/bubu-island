import { honeySpots } from '../world/locations.js';
import { honeySources, honeyTotal, interaction, ready } from '../game/progress.js';
import { doorAt } from '../features/houses/doors.js';
import { pastimes } from '../features/pastimes/catalog.js';
import { bellCount } from '../features/realms/routes.js';
const $ = (id) => document.getElementById(id);

let timer;
export function notify(message, icon = 'jar', duration = 1750) {
  const el = $('toast');
  el.querySelector('use').setAttribute('href', '#' + icon);
  el.querySelector('span').textContent = message;
  el.classList.add('shown');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('shown'), duration);
}
export function updateHoney(state) {
  const total = honeyTotal(state);
  $('count').textContent = total;
  $('total').textContent = total > honeySpots.length ? '罐' : honeySpots.length;
  $('loot').classList.toggle('overflow', total > honeySpots.length);
  $('loot').title = '主线任务 (J) · ' + honeySources(state);
}

export const actionLabels = {
  gate: '使用传送阵',
  market: '与阿梨交谈 · 摇铃',
  clocktower: '摇响钟楼风铃',
  garden: '摇响花园风铃',
  guide: '询问登山向导',
  ski: '进入滑雪场',
  summit: '从山顶滑雪',
  enter: '进入房屋',
  leave: '回到屋外',
  mine: '与矿场主岩叔交谈',
  boutique: '与绒绒交谈 · 换装',
  locked: '查看出航条件',
  depart: '登船去星贝岛',
  return: '乘船回风铃岛',
  rescue: '用蜂蜜救出一二宝',
};
export function updateHud(state, partner) {
  const first = interaction(state);
  const second = !first && partner && interaction(state, partner);
  const action = first || second;
  $('interact').hidden = !action;
  const play = $('roomPlay');
  play.hidden = !state.room;
  if (state.room) {
    const id = state.room.id;
    const title = pastimes[id].title;
    const stars = state.roomBest[id] ?? 0;
    if (play.dataset.id !== id || play.dataset.stars !== String(stars)) {
      play.dataset.id = id;
      play.dataset.stars = stars;
      play.querySelector('span').textContent = title;
      play.querySelector('small').textContent = stars ? '★'.repeat(stars) : '';
      play.title = title + (stars ? ' · 最佳 ' + stars + ' 星' : ' · 首次通关得 1 罐蜂蜜');
    }
    play.querySelector('kbd').textContent = state.pad1 || state.p2 ? '←' : 'G';
  }
  const text = (id, value) => {
    if ($(id).textContent !== value) $(id).textContent = value;
  };
  if (action) {
    const label = action === 'enter' ? '进入' + doorAt(second ? partner : state).name : actionLabels[action];
    text('actionText', second ? 'P2 · ' + label : label);
    $('interact').querySelector('kbd').textContent = second || state.pad1 ? 'X' : 'F';
  }
  const actor = state.canClimb || state.climbing ? state : partner;
  const climb = !action && !state.sailing && !!(actor?.canClimb || actor?.climbing);
  $('climbHint').hidden = !climb;
  $('climbHint').classList.toggle('gripping', !!actor?.climbing);
  const jump = $('jump');
  jump.classList.toggle('climb', climb && actor === state);
  jump.setAttribute(
    'aria-label',
    state.climbKind === 'snow'
      ? '攀登雪坡'
      : state.climbing
        ? '跳离'
        : climb && actor === state
          ? '攀爬'
          : '跳跃',
  );
  if (climb) {
    const key =
      actor === partner
        ? 'P2 按 A '
        : state.pad1
          ? '按 A '
          : matchMedia('(pointer: coarse)').matches || innerWidth <= 760
            ? '点跳跃'
            : '按空格';
    const snow = actor.climbKind === 'snow';
    const ladder = actor.climbKind === 'ladder';
    text(
      'climbHint',
      snow
        ? actor.climbing
          ? '沿绳索前进或后退 · 海拔 ' + Math.round(actor.y) + ' / 22 米'
          : key + '攀登雪坡'
        : actor.climbing
          ? (ladder ? '前后上下，到顶登台' : '前后上下，左右绕树') + ' · ' + key + '跳离'
          : key + (actor.canDescend ? '沿梯子下去' : ladder ? '爬上瞭望台' : '爬树'),
    );
  }
  $('hud').classList.toggle('sailing', state.sailing);
  $('crossing').hidden = !state.sailing;
  if (state.sailing) text('routeName', state.onIsland ? '返航风铃岛…' : '驶向星贝岛…');
  text(
    'objective',
    state.realm === 'town'
      ? '风铃 ' + bellCount(state) + ' / 3'
      : state.realm === 'mountain'
        ? state.summited
          ? '已登顶'
          : '攀登白松峰'
        : state.rescued
          ? '主线完成'
          : state.onIsland
            ? '解开泡泡'
            : ready(state)
              ? '前往码头'
              : '拯救一二宝',
  );
  $('fill').style.transform = 'scaleX(' + state.energy + ')';
  if (partner) $('partnerFill').style.transform = 'scaleX(' + partner.energy + ')';
}

export function savePhoto(canvas, title) {
  const a = document.createElement('a');
  a.download = title + '-' + Date.now() + '.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}

export function photograph(canvas) {
  savePhoto(canvas, '布布的风铃岛');
  notify('已拍下这片风景', 'camera');
  canvas.focus();
}
