import { notify } from './hud.js';

const $ = (id) => document.getElementById(id);

export function gamepadHints(state) {
  const keyboard = $('tips').innerHTML,
    help = $('help').textContent;
  return ({ count, p1, p2 }) => {
    state.pad1 = p1;
    $('coop').hidden = !count;
    $('coop').setAttribute('aria-pressed', String(p2));
    $('partnerProfile').hidden = !p2;
    $('playerName').textContent = count ? 'P1 布布' : '布布';
    $('hud').classList.toggle('paired', p2);
    $('hud').classList.toggle('pad', p1);
    const assignment = p2
      ? p1
        ? '双手柄 · P1 布布 / P2 一二'
        : '键鼠或触屏控制布布 · 手柄控制一二'
      : count
        ? '手柄控制布布 · 按 Start 加入 P2'
        : '手柄已断开 · 已恢复原操作';
    const needsTap =
      count &&
      navigator.userActivation?.hasBeenActive === false &&
      (state.voices || state.music || state.effects);
    notify(needsTap ? assignment + '\n点击画面开启声音' : assignment, 'sprig', 3200);
    $('help').textContent = count
      ? '左杆移动，右杆转向，RT 跑，A 跳或爬，X 互动、采集或自动用工具捕捉，Y 动作，LT 图鉴，LB 主线与委托，B 返回。方向键↑↓缩放、→全屏、←开背包或玩房间游戏。Start 切换双人，双人挖矿各按 A 出钩。L3 上下车，驾驶时 A 刹车、Y 换驾。RT + LB 看营地任务，战斗时 RB 攻击、Y 换武器。' +
        (!state.rescued ? '救援前一二以分身同行。' : '')
      : help;
    $('tips').innerHTML = count
      ? [
          ['左杆', '移动'],
          ['右杆', '视角'],
          ['RT', '奔跑'],
          ['A', '跳跃'],
          ['X', '互动'],
          ['Y', '动作'],
          ['B', '设置'],
          ['Start', p2 ? '退出双人' : '加入 P2'],
        ]
          .map(([key, action]) => '<span><kbd>' + key + '</kbd>' + action + '</span>')
          .join('')
      : keyboard;
  };
}
