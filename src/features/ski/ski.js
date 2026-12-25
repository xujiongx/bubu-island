import { createRace, advanceRace, result, length, gates, course } from './race.js';
import { createView } from './view.js';

const names = { bubu: '布布', yier: '一二' };
const cues = { gate: '过门加速！', hit: '碰撞减速', clear: '越过横木！', miss: '错过旗门' };
const sounds = { gate: 'honey', hit: 'drop', jump: 'jump', clear: 'chime' };
const clock = (ms) => (ms / 1000).toFixed(3) + ' 秒';
const inputCodes = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'],
];
const mapped = new Set([...inputCodes.flat(), 'Escape', 'KeyP', 'KeyR']);
const $ = (id) => document.getElementById('ski' + id);
const mark = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};
function lane(i) {
  return `<section class="skiLane" id="skiLane${i}">
    <div class="skiStats"><strong>${i ? 'P2 一二' : 'P1 布布'}</strong><b></b><span></span><i></i></div>
    <div class="skiGauge"><div></div></div><div class="skiNote"></div>
    <div class="skiTouch"><button data-key="0" aria-label="向左">◀</button><button data-key="1" aria-label="向右">▶</button>
    <button data-key="3">减速</button><button data-key="2">加速</button><button data-key="4">跳</button></div>
  </section>`;
}

export function createSki({ state, voice, close, save }) {
  const panel = $('Room');
  panel.setAttribute('aria-label', '白松雪山滑雪场');
  panel.innerHTML = `<canvas id="skiCanvas" tabindex="-1" aria-label="白松雪山回转赛"></canvas>
    <div id="skiHud">${lane(0)}${lane(1)}<div id="skiCount"></div></div>
    <div id="skiCard">
      <small>白松雪山　/　${length} 米 · ${gates.length} 道旗门</small>
      <h1 id="skiTitle"></h1>
      <div id="skiModes"><button id="skiSolo">单人计时</button><button id="skiDuo">双人竞速</button></div>
      <div id="skiResults" role="status"></div>
      <p id="skiGuide">穿过旗门加速，绕开岩石，跳过横木。<br>左右转弯，上加速，下减速，最快冲线获胜。</p>
      <div id="skiKeys"></div>
      <div id="skiBest"></div>
      <div id="skiActions"><button id="skiMenu">换模式</button><button id="skiRetry">重开</button><button id="skiStart"></button></div>
    </div>
    <button id="skiPause" aria-label="暂停" title="暂停 (P / Start)"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/></svg></button>
    <button id="skiBack" aria-label="返回雪山" title="返回雪山 (Esc / B)"><svg><use href="#cross"/></svg></button>`;
  const lanes = [0, 1].map((i) => {
    const root = $('Lane' + i),
      find = (s) => root.querySelector(s);
    return {
      root,
      time: find('b'),
      speed: find('span'),
      flags: find('i'),
      progress: find('.skiGauge div'),
      note: find('.skiNote'),
    };
  });
  const canvas = $('Canvas'),
    card = $('Card'),
    start = $('Start'),
    solo = $('Solo'),
    duo = $('Duo');
  const keys = new Set(),
    touches = new Map();
  const commands = [{}, {}];
  let gamepads = [],
    previous,
    hasTwoPads = false,
    view,
    race,
    phase = 'idle',
    last = 0,
    t = 0,
    cardBox,
    paired = false,
    record = '';
  function resetInput() {
    keys.clear();
    touches.clear();
    for (const command of commands) command.jump = false;
    for (const el of panel.querySelectorAll('[data-down]')) el.removeAttribute('data-down');
  }
  function usingPads() {
    return gamepads.some(Boolean);
  }
  function hints() {
    const touch = matchMedia('(pointer:coarse)').matches;
    const keyboard = paired ? 'P1　WASD + 空格　 ／　 P2　方向键 + 回车' : 'WASD 或方向键移动，空格跳跃';
    const tip = usingPads()
      ? '左摇杆转向和控速，A 跳跃，Start 暂停'
      : touch
        ? '按住方向和加速，点「跳」越过横木'
        : keyboard;
    mark($('Keys'), tip);
    mark(
      $('Best'),
      record || (state.skiBest ? '赛道纪录　' + clock(state.skiBest) : '首次完赛将留下赛道纪录'),
    );
    if (!card.hidden) cardBox = card.getBoundingClientRect();
  }
  function preview() {
    return phase === 'ready' || phase === 'done';
  }
  function playing() {
    return phase === 'play' || phase === 'countdown';
  }
  function render() {
    if (phase === 'idle') return;
    if (!preview()) {
      mark($('Count'), race.countdown ? String(Math.ceil(race.countdown)) : race.time < 0.55 ? '出发！' : '');
      for (const [i, r] of race.riders.entries()) {
        const lane = lanes[i];
        mark(lane.time, clock(r.finish || Math.floor(race.time * 1000)));
        mark(lane.speed, r.finish ? '已冲线' : Math.round(r.speed * 3.6) + ' km/h');
        mark(lane.flags, '旗门 ' + r.gates + '/' + gates.length);
        lane.progress.style.transform = 'scaleX(' + r.distance / length + ')';
        const next = course[r.next];
        const near =
          next &&
          next.distance - r.distance < Math.max(14, 0.87 * r.speed) &&
          Math.abs(r.x - next.x) <= next.radius;
        const alert = near && next.type !== 'gate' ? (next.type === 'rock' ? '绕开岩石' : '跳过横木') : '';
        const cue = race.time - r.noted < 0.8 ? cues[r.cue] : '';
        mark(lane.note, r.finish ? '等待伙伴冲线' : alert || cue || '');
      }
    }
    view.render(race, t, preview(), cardBox);
  }
  function resize() {
    if (!panel.open || !view) return;
    view.resize(state.quality);
    hints();
    render();
  }
  function show(next) {
    phase = panel.dataset.phase = next;
    panel.dataset.paired = String(paired);
    last = 0;
    resetInput();
    const ready = phase === 'ready',
      done = phase === 'done',
      paused = phase === 'paused';
    card.hidden = playing();
    $('Pause').hidden = !playing();
    $('Hud').hidden = preview();
    lanes[1].root.hidden = !paired;
    mark($('Title'), ready ? '雪岭回转赛' : paused ? '比赛已暂停' : done ? winnerText() : '');
    mark(start, ready ? '开始滑雪' : paused ? '继续' : '再滑一次');
    $('Menu').hidden = ready;
    $('Retry').hidden = !paused;
    $('Modes').hidden = !ready;
    $('Guide').hidden = done;
    $('Keys').hidden = done;
    $('Results').hidden = !done;
    solo.setAttribute('aria-pressed', String(!paired));
    duo.setAttribute('aria-pressed', String(paired));
    (playing() ? canvas : start).focus({ preventScroll: true });
    resize();
  }
  function winnerText() {
    if (!paired) return '顺利完赛！';
    const winner = result(race).winner;
    return winner ? names[winner] + '赢啦！' : '同时冲线！';
  }
  function finish() {
    const { best } = result(race);
    if (!state.skiBest || best < state.skiBest) {
      state.skiBest = best;
      record = (save() ? '新纪录　' : '本次纪录未能保存　') + clock(best);
    }
    $('Results').replaceChildren(
      ...race.riders.map((r) => {
        const row = document.createElement('p');
        row.textContent =
          names[r.actor] +
          '　' +
          clock(r.finish) +
          '　旗门 ' +
          r.gates +
          '/' +
          gates.length +
          '　碰撞 ' +
          r.hits +
          ' 次';
        return row;
      }),
    );
    voice.sfx('win');
    show('done');
  }
  function setup(pair) {
    paired = pair;
    race = createRace(pair);
    record = '';
    voice.sfx('switch');
    show('ready');
  }
  function open() {
    view ??= createView(canvas);
    view.dress(state.looks);
    t = 0;
    previous = undefined;
    hasTwoPads = false;
    setup(!!state.p2);
  }
  function leave() {
    if (phase === 'idle') return;
    phase = panel.dataset.phase = 'idle';
    resetInput();
    gamepads = [];
    race = null;
    paired = false;
    close();
  }
  function restart() {
    race = createRace(paired);
    record = '';
    voice.sfx('switch');
    show('countdown');
  }
  function pause() {
    if (!playing()) return;
    voice.sfx('switch');
    show('paused');
  }
  function begin() {
    if (phase !== 'paused') return restart();
    voice.sfx('switch');
    show(race.countdown ? 'countdown' : 'play');
  }
  function jump(i) {
    if (phase === 'play') commands[paired ? i : 0].jump = true;
  }
  function choose(direction) {
    if (phase === 'ready') setup(direction > 0);
    else {
      const items = [$('Menu'), $('Retry'), start].filter((el) => !el.hidden);
      const index = items.indexOf(document.activeElement);
      items[(index + direction + items.length) % items.length].focus();
    }
  }
  function confirm() {
    const el = document.activeElement;
    if (panel.contains(el) && el.tagName === 'BUTTON') el.click();
    else begin();
  }
  function key(e, down = true) {
    if (phase === 'idle') return false;
    const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
    if (!mapped.has(code)) return true;
    e.preventDefault();
    if (!down) {
      keys.delete(code);
      return true;
    }
    if (e.repeat) return true;
    if (code === 'Escape') leave();
    else if (code === 'KeyP') {
      if (playing()) pause();
      else if (phase === 'paused') begin();
    } else if (code === 'KeyR') restart();
    else if (playing()) {
      if (code === 'Space' || code === 'Enter') jump(code === 'Space' ? 0 : 1);
      else keys.add(code);
    } else if (code === 'Space' || code === 'Enter') confirm();
    else choose(['KeyA', 'KeyW', 'ArrowLeft', 'ArrowUp'].includes(code) ? -1 : 1);
    return true;
  }
  function pads(p1, p2) {
    if (phase === 'idle') return;
    const pressed = p1?.pressed | p2?.pressed;
    const direction = p1?.direction || p2?.direction || 0;
    const moved = previous !== direction && previous !== undefined;
    previous = direction;
    const had = usingPads();
    // With one pad, a keyboard player can take P1. Once two pads have
    // been seen, unplugging P2 must never transfer P1's held stick to P2.
    if (p1 && p2) hasTwoPads = true;
    gamepads = paired ? (p2 || hasTwoPads ? [p1, p2] : [null, p1]) : [p1 ?? p2];
    if (had !== usingPads()) hints();
    if (pressed & 2) return leave();
    if (pressed & 512) return playing() ? pause() : begin();
    if (playing()) {
      for (const [i, pad] of gamepads.entries()) if (pad?.pressed & 5) jump(i);
    } else if (pressed & 5) confirm();
    else if (moved && direction) choose(direction & 0x5000 ? -1 : 1);
  }
  function sample(i) {
    const input = commands[i],
      pad = gamepads[i];
    const held = (n) =>
      keys.has(inputCodes[i][n]) ||
      (!paired && keys.has(inputCodes[1][n])) ||
      lanes[i].buttons[n].hasAttribute('data-down');
    const x = +held(1) - held(0),
      y = +held(2) - held(3);
    const arrows = pad?.held >> 12;
    const dpad = (pos, neg) => Boolean(arrows & pos) - Boolean(arrows & neg);
    input.turn = x || dpad(8, 4) || pad?.move.x || 0;
    input.thrust = y || dpad(1, 2) || -pad?.move.y || 0;
  }
  function frame(now) {
    if (!race || phase === 'paused' || document.hidden) return;
    if (last && (state.quality || preview()) && now - last < 31) return;
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) * 0.001)) : 0;
    t += dt;
    last = now;
    if (playing()) {
      const count = Math.ceil(race.countdown);
      const notes = race.riders.map((r) => r.noted);
      for (let i = 0; i < race.riders.length; i++) sample(i);
      advanceRace(race, dt, commands);
      if (race.done) return finish();
      if (!race.countdown && phase === 'countdown') {
        phase = panel.dataset.phase = 'play';
        voice.sfx('travel');
      } else if (Math.ceil(race.countdown) !== count) voice.sfx('switch', 0.32);
      for (const [i, r] of race.riders.entries()) {
        if (r.noted !== notes[i] && sounds[r.cue]) voice.sfx(sounds[r.cue], 0.21, r.actor);
      }
    }
    render();
  }
  for (const [i, lane] of lanes.entries()) {
    lane.buttons = lane.root.querySelectorAll('[data-key]');
    for (const button of lane.buttons) {
      button.onpointerdown = (e) => {
        if (!playing() || e.button !== 0) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        touches.set(e.pointerId, button);
        button.dataset.down = '';
        if (button.dataset.key === '4') jump(i);
      };
      button.onlostpointercapture =
        button.onpointerup =
        button.onpointercancel =
          (e) => {
            touches.delete(e.pointerId);
            if (![...touches.values()].includes(button)) button.removeAttribute('data-down');
          };
    }
  }
  solo.onclick = () => setup(false);
  duo.onclick = () => setup(true);
  start.onclick = begin;
  $('Pause').onclick = pause;
  $('Back').onclick = leave;
  $('Menu').onclick = () => setup(paired);
  $('Retry').onclick = restart;
  panel.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    last = 0;
  });
  return {
    open,
    key,
    pads,
    frame,
    resize,
    get phase() {
      return phase;
    },
    get race() {
      return race;
    },
    get paired() {
      return paired;
    },
  };
}
