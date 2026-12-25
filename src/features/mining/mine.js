import { speakLine } from '../dialogue/line.js';
import { drawBoss } from './miner.js';
import { minerals, floors } from './levels.js';
import { createDig, cast, tickDig, field, resizeDig } from './dig.js';
import { scenePainter, ore } from './digArt.js';
import { rewardMining, honeyTotal } from '../../game/progress.js';

const $ = (id) => document.getElementById(id);
const label = (el, value) => {
  if (el.textContent !== value) el.textContent = value;
};
const cumulative = (n) => floors.slice(0, n).reduce((sum, floor) => sum + floor.reward, 0);
export function mining(state, save, notify, close, voice) {
  const room = $('mineRoom'),
    canvas = $('dig'),
    board = $('mineBoard'),
    chat = $('mineChat'),
    overlay = $('mineOverlay');
  const painter = scenePainter(canvas, () => state.looks.bubu),
    face = $('bossFace').getContext('2d');
  let dig,
    mode = 'idle',
    last = 0,
    elapsed = 0,
    won = 0,
    newlyReady = false;
  function talk() {
    mode = 'talk';
    last = 0;
    won = 0;
    newlyReady = false;
    $('toast').classList.remove('shown');
    chat.hidden = false;
    board.hidden = true;
    overlay.hidden = true;
    $('mineGuide').hidden = true;
    $('bossWords').textContent = state.mineBest
      ? `布布，又来啦！上次的矿灯给你留着呢。你的最高纪录是第 ${state.mineBest} 层，一起再下去看看？`
      : `布布，来得正好！我是岩叔。这口矿井有 ${floors.length} 层，帮我把矿石吊上来，每过一层我就送你蜂蜜！`;
    room.setAttribute('aria-labelledby', 'minerTitle');
    room.showModal();
    voice.sfx('open');
    speakLine($('bossWords'), 'miner', state, voice);
    $('enterMine').focus({ preventScroll: true });
  }
  function guide(pay) {
    const items = $('mineGuide');
    items.hidden = false;
    items.replaceChildren();
    $('bossWords').textContent = pay
      ? `每层的奖励都在下面，全部通关一共 ${cumulative(floors.length)} 罐。中途回村也能带走赚到的蜂蜜，欢迎常来！`
      : '瞄准矿石，按空格或点画面放钩。第一钩落下才计时，限时内攒够分就能过关。抓到岩石再按一次就能丢掉。';
    voice.sfx('switch');
    speakLine($('bossWords'), 'miner', state, voice);
    if (pay) {
      floors.forEach((floor) => {
        const item = document.createElement('span');
        item.innerHTML = `<svg><use href="#jar"/></svg>+${floor.reward} 罐`;
        items.append(item);
      });
    } else {
      for (const [type, m] of Object.entries(minerals)) {
        const item = document.createElement('span'),
          icon = document.createElement('canvas');
        icon.width = icon.height = 80;
        ore(icon.getContext('2d'), { type, r: 29, tilt: 0.07, u: 0, v: 0 }, 40, 40, 0.34);
        item.append(icon, m.name + ' ' + m.points);
        items.append(item);
      }
    }
  }
  function resize() {
    if (!dig || !innerWidth || !innerHeight) return;
    resizeDig(dig, field(innerWidth, innerHeight));
    painter.resize(dig, state.quality);
    painter.paint(dig);
  }
  function panel(visible) {
    overlay.hidden = !visible;
    for (const control of [canvas, $('mineStats'), $('digActions')]) control.inert = visible;
  }
  function begin(index) {
    voice.stopTalk();
    voice.sfx('door');
    mode = 'playing';
    last = 0;
    room.setAttribute('aria-labelledby', 'floorName');
    chat.hidden = true;
    board.hidden = false;
    panel(false);
    dig = createDig(index, field(innerWidth, innerHeight));
    $('floorName').textContent = `第 ${index + 1} 层 · ${dig.level.name}`;
    $('oreGoal').textContent = '/ ' + dig.level.target + ' 分';
    canvas.focus({ preventScroll: true });
    painter.resize(dig, state.quality);
    painter.paint(dig);
    hud();
  }
  function hud() {
    label($('oreScore'), String(dig.score));
    $('oreMeter').firstElementChild.style.transform =
      'scaleX(' + Math.min(1, dig.score / dig.level.target) + ')';
    label($('remaining'), Math.ceil(dig.seconds) + ' 秒');
    $('timerBadge').classList.toggle('urgent', dig.seconds <= 8);
    const stone = dig.load?.type === 'stone';
    const busy = dig.phase !== 'swing' && !stone;
    $('dropClaw').classList.toggle('busy', busy);
    label(
      $('dropClaw').lastElementChild,
      stone ? '丢掉石头' : busy ? (dig.phase === 'down' ? '放钩中' : '收钩中') : '放钩',
    );
    const hint = dig.load
      ? dig.load.name + ' · ' + dig.load.points + ' 分'
      : dig.started
        ? `本层奖励 ${dig.level.reward} 罐蜂蜜`
        : '瞄准后放钩开始计时';
    label($('digInfo'), hint);
  }
  function finish() {
    const pass = dig.result === 'won';
    mode = pass ? 'celebrate' : 'result';
    if (pass) {
      // The reward is booked here exactly once. Neither leaving nor retrying pays for a cleared floor again.
      won = dig.index + 1;
      if (rewardMining(state, won)) newlyReady = true;
      save();
    } else showPanel();
    voice.mine(pass);
  }
  function showPanel() {
    const pause = mode === 'pause',
      complete = won === floors.length,
      pass = dig.result === 'won';
    const total = cumulative(won);
    panel(true);
    $('digTitle').textContent = pause
      ? '歇一会儿'
      : complete
        ? `${floors.length} 层全部通关！`
        : pass
          ? `第 ${won} 层通过！`
          : '时间到啦';
    $('digSummary').textContent = pause
      ? '继续后会从当前抓钩位置接着玩。回村将结束这趟挑战。'
      : `${dig.level.name} · ${dig.score} / ${dig.level.target} 分 · 已过 ${won} 层`;
    $('digWinnings').querySelector('strong').textContent = pass
      ? `本层 +${dig.level.reward} 罐蜂蜜`
      : `本趟已赚 ${total} 罐蜂蜜`;
    $('digBalance').textContent =
      (pass ? `本趟共赚 ${total} 罐，` : '') +
      `背包里有 ${honeyTotal(state)} 罐蜂蜜。` +
      (newlyReady ? '可以乘船去救一二宝啦！' : '');
    $('digNext').textContent = pause
      ? '继续挖矿'
      : complete
        ? '再来一趟'
        : pass
          ? `进入第 ${won + 1} 层`
          : '重试本层';
    $('digNext').focus({ preventScroll: true });
  }
  function pause() {
    if (mode === 'playing') {
      mode = 'pause';
      showPanel();
    }
  }
  function next() {
    if (mode === 'pause') {
      mode = 'playing';
      last = 0;
      panel(false);
      canvas.focus({ preventScroll: true });
    } else if (mode === 'result') {
      if (won === floors.length) won = 0;
      begin(won);
    }
  }
  function leave() {
    voice.stopTalk();
    voice.sfx('close');
    mode = 'idle';
    dig = null;
    room.close();
    close();
    if (newlyReady) notify('蜂蜜集齐！快去蜂蜜码头乘船', 'jar', 3900);
    else if (won) notify(`这趟挖矿赚了 ${cumulative(won)} 罐蜂蜜`);
  }
  function escape() {
    if (mode === 'playing') pause();
    else if (mode === 'pause') next();
    else if (mode === 'celebrate') {
      mode = 'result';
      showPanel();
    } else leave();
  }
  function key(e) {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) escape();
    } else if (mode === 'playing' && ['KeyF', 'Space', 'ArrowDown', 'KeyS'].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) drop();
    } else if (mode === 'talk' && e.code === 'KeyF') {
      e.preventDefault();
      if (!e.repeat) begin(0);
    } else if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault();
  }
  function frame(now) {
    const dt = last ? Math.min(0.15, Math.max(0, now - last) / 1000) : 0;
    last = now;
    elapsed += dt;
    if (mode === 'talk') {
      face.setTransform(2.1, 0, 0, 2.1, 105, 105);
      face.clearRect(-50, -50, 100, 100);
      drawBoss(face, elapsed, voice.speaking());
      return;
    }
    if (mode === 'celebrate') {
      dig.t += dt;
      painter.paint(dig);
      if (dig.t - dig.burst.t >= 0.62) {
        mode = 'result';
        showPanel();
      }
      return;
    }
    if (mode !== 'playing') return;
    const previous = dig.load;
    tickDig(dig, dt);
    if (!previous && dig.load) voice.sfx('ore');
    painter.paint(dig);
    hud();
    if (dig.result) finish();
  }
  function drop() {
    if (mode !== 'playing') return;
    const phase = dig.phase;
    cast(dig);
    if (dig.phase !== phase) voice.sfx(dig.phase === 'down' ? 'hook' : 'drop');
  }
  $('askPay').onclick = () => guide(true);
  $('askRules').onclick = () => guide(false);
  $('byeBoss').onclick = leave;
  $('enterMine').onclick = () => begin(0);
  $('leaveMine').onclick = leave;
  $('digNext').onclick = next;
  $('pauseDig').onclick = pause;
  canvas.onpointerdown = (e) => {
    if (e.button === 0 && e.isPrimary) drop();
  };
  $('dropClaw').onclick = drop;
  room.oncancel = (e) => {
    e.preventDefault();
    escape();
  };
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  return {
    talk,
    frame,
    key,
    resize,
    get dig() {
      return dig;
    },
  };
}
