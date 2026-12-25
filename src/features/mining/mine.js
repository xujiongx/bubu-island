import { speakLine } from '../dialogue/line.js';
import { drawBoss } from './miner.js';
import { minerals, floors } from './levels.js';
import { createDig, cast, tickDig, field, resizeDig } from './dig.js';
import { scenePainter, ore } from './digArt.js';
import { toolKit } from './endless.js';
import { createTools, equip, digHint } from './tools.js';
import { honeyLeft } from '../trade/ledger.js';
import { rewardEndless, rewardMining } from '../../game/progress.js';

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
  const painter = scenePainter(canvas, (second) => (second ? state.looks.yier : state.looks.bubu)),
    face = $('bossFace').getContext('2d');
  const tools = createTools($('mineTools'), activate);
  let dig,
    trip = null,
    earnings = 0,
    mode = 'idle',
    last = 0,
    elapsed = 0,
    won = 0,
    newlyReady = false,
    hadPartner = false;
  function talk() {
    mode = 'talk';
    last = 0;
    trip = null;
    earnings = won = 0;
    newlyReady = false;
    $('toast').classList.remove('shown');
    chat.hidden = false;
    board.hidden = true;
    overlay.hidden = true;
    $('mineGuide').hidden = true;
    const records =
      state.mineBest || state.endlessBest
        ? `上次挖得不错！最高纪录是经典 ${state.mineBest} 层，无尽 ${state.endlessBest} 层。`
        : `布布，来得正好！我是岩叔。经典矿井有 ${floors.length} 层，每过一层都能赚蜂蜜。`;
    $('bossWords').textContent =
      records +
      (state.p2
        ? '两人一起挖矿，分数合计。手柄按 A 放钩，键盘用空格和回车。'
        : '也可以挑战无尽矿井，抓住运金车和会飞的星萤晶！');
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
      ? `经典五层共赚 ${cumulative(floors.length)} 罐。无尽矿井从每层 1 罐起，每过三层再加 1 罐，最多每层 5 罐。中途回村也能带走。`
      : (state.p2 ? '布布按空格，一二按回车，或分别点左右半屏。' : '按空格或点画面放钩才计时。') +
        '抓到岩石再按一次可丢掉。无尽矿井里，磁石穿岩，冰晶停表，绞盘加速，抓宝箱补充道具。';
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
  function mineField() {
    return field(innerWidth, innerHeight, trip !== null);
  }
  function resize() {
    if (!dig || !innerWidth || !innerHeight) return;
    resizeDig(dig, mineField());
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
    hadPartner = !!state.p2;
    dig = createDig(index, mineField(), trip, hadPartner || !!dig?.p2);
    $('mineTools').hidden = !dig.endless;
    $('dropClaw2').hidden = !dig.p2;
    board.classList.toggle('paired', !!dig.p2);
    board.classList.toggle('endless', dig.endless);
    $('floorName').textContent = dig.endless
      ? `无尽 · 第 ${index + 1} 层`
      : `第 ${index + 1} 层 · ${dig.level.name}`;
    $('oreGoal').textContent = '/ ' + dig.level.target + ' 分';
    canvas.focus({ preventScroll: true });
    painter.resize(dig, state.quality);
    painter.paint(dig);
    hud();
  }
  function beginEndless() {
    trip = Math.floor(Math.random() * 4294967296);
    begin(0);
  }
  function activate(id) {
    if (mode !== 'playing' || !dig.endless) return;
    if (equip(dig, id)) voice.sfx(id === 'winch' ? 'hook' : 'chime');
    hud();
    canvas.focus({ preventScroll: true });
  }
  function hookButton(button, hook, name, hotkey) {
    const stone = hook.load?.type === 'stone';
    const busy = hook.phase !== 'swing' && !stone;
    const action = hook.phase === 'up' || hook.phase === 'haul' ? '收钩' : '放钩';
    button.classList.toggle('busy', busy);
    label(button.firstElementChild, hotkey);
    const text = dig.p2 ? name + (stone ? '丢石' : action) : stone ? '丢掉石头' : action + (busy ? '中' : '');
    label(button.lastElementChild, text);
  }
  function hud() {
    label($('oreScore'), String(dig.score));
    $('oreMeter').firstElementChild.style.transform =
      'scaleX(' + Math.min(1, dig.score / dig.level.target) + ')';
    label($('remaining'), Math.ceil(dig.seconds) + ' 秒');
    $('timerBadge').classList.toggle('urgent', dig.seconds <= 8);
    hookButton($('dropClaw'), dig, '布布', state.pad1 ? 'A' : '空格');
    if (dig.p2) hookButton($('dropClaw2'), dig.p2, '一二', state.p2 ? 'A' : 'Enter');
    $('timerBadge').classList.toggle('frozen', !!dig.active?.frost);
    if (dig.endless) tools(dig, state.pad1 || state.p2);
    label($('digInfo'), digHint(dig));
  }
  function finish() {
    const pass = dig.result === 'won';
    mode = pass ? 'celebrate' : 'result';
    if (pass) {
      // The reward is booked here exactly once. Neither leaving nor retrying pays for a cleared floor again.
      won = dig.index + 1;
      earnings += dig.level.reward;
      const reward = dig.endless ? rewardEndless : rewardMining;
      if (reward(state, won)) newlyReady = true;
      save();
    } else showPanel();
    voice.mine(pass);
  }
  function showPanel() {
    const pause = mode === 'pause',
      complete = !dig.endless && won === floors.length,
      pass = dig.result === 'won';

    panel(true);
    $('digWinnings').querySelector('strong').textContent = pass
      ? `本层 +${dig.level.reward} 罐蜂蜜`
      : `本趟已赚 ${earnings} 罐蜂蜜`;
    if (pause) {
      $('digTitle').textContent = dig.endless ? '无尽矿井 · 已暂停' : '歇一会儿';
      $('digSummary').textContent = dig.endless
        ? '磁石扩大一钩的吸附范围并穿过岩石。冰晶停表并定住目标 5 秒。绞盘让收钩速度翻倍 8 秒。吊起宝箱，各补充一份。'
        : '继续后会从当前抓钩位置接着玩。回村将结束这趟挑战。';
      $('digBalance').textContent = dig.p2
        ? (state.p2 ? '手柄按 A。' : '可重新连接一二的手柄。') +
          '布布按空格，一二按回车，或分别点左右半屏放钩。'
        : dig.endless
          ? '继续可接着玩。回村后下次从第 1 层出发。'
          : `背包里有 ${honeyLeft(state)} 罐蜂蜜。`;
    } else {
      $('digTitle').textContent = complete
        ? `${floors.length} 层全部通关！`
        : pass
          ? `${dig.endless ? '无尽' : ''}第 ${won} 层通过！`
          : '时间到啦';
      const progress = dig.endless ? `最高纪录 ${state.endlessBest} 层` : `已过 ${won} 层`;
      $('digSummary').textContent = `${dig.level.name} · ${dig.score} / ${dig.level.target} 分 · ${progress}`;
      const [first, second] = dig.contribution;
      $('digBalance').textContent =
        (dig.p2 ? `布布 ${first} 分，一二 ${second} 分。` : '') +
        (pass ? `本趟共赚 ${earnings} 罐，` : '') +
        `背包里有 ${honeyLeft(state)} 罐蜂蜜。` +
        (newlyReady ? '可以乘船去救一二宝啦！' : '');
    }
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
      if (!dig.endless && won === floors.length) earnings = won = 0;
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
    else if (won) notify(`这趟挖矿赚了 ${earnings} 罐蜂蜜`);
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
    } else if (mode === 'playing' && dig.p2 && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
      e.preventDefault();
      if (!e.repeat) drop(true);
    } else if (mode === 'playing' && dig.endless && /^Digit[123]$/.test(e.code)) {
      e.preventDefault();
      if (!e.repeat) activate(Object.keys(toolKit).find((id) => toolKit[id].key === e.code));
    } else if (mode === 'talk' && e.code === 'KeyE') {
      e.preventDefault();
      if (!e.repeat) beginEndless();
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
      if (dig.t - dig.resultAt >= 0.62) {
        mode = 'result';
        showPanel();
      }
      return;
    }
    if (dig?.p2 && hadPartner !== !!state.p2) {
      hadPartner = !!state.p2;
      if (mode === 'pause') showPanel();
      else if (!hadPartner) pause();
    }
    if (mode !== 'playing') return;
    const previous = dig.load,
      previous2 = dig.p2?.load,
      supplies = dig.suppliedUntil;
    tickDig(dig, dt);
    if ((!previous && dig.load) || (!previous2 && dig.p2?.load)) voice.sfx('ore');
    if (dig.suppliedUntil !== supplies) voice.sfx('honey');
    painter.paint(dig);
    hud();
    if (dig.result) finish();
  }
  function drop(second = false) {
    if (mode !== 'playing') return;
    const hook = second ? dig.p2 : dig;
    if (!hook) return;
    const phase = hook.phase;
    cast(dig, second);
    if (hook.phase !== phase) voice.sfx(hook.phase === 'down' ? 'hook' : 'drop');
  }
  $('askPay').onclick = () => guide(true);
  $('askRules').onclick = () => guide(false);
  $('byeBoss').onclick = leave;
  $('enterMine').onclick = () => begin(0);
  $('enterEndless').onclick = beginEndless;
  $('enterEndless').title = '无尽矿井 (E)';
  $('leaveMine').onclick = leave;
  $('digNext').onclick = next;
  $('pauseDig').onclick = pause;
  canvas.onpointerdown = (e) => {
    if (e.button === 0 && (e.isPrimary || dig.p2)) drop(!!dig.p2 && e.clientX >= innerWidth / 2);
  };
  for (const button of [$('dropClaw'), $('dropClaw2')]) {
    const second = button.id === 'dropClaw2';
    // Browsers can suppress click for the second finger in a two-player cast.
    button.onpointerdown = (e) => {
      if (e.button === 0) drop(second);
    };
    button.onclick = (e) => {
      if (e.detail === 0) drop(second);
    };
  }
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
