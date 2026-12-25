import { pastimes } from './catalog.js';
import { challenge } from './endless.js';
import { act, advance, createRound, move, swatches } from './rules.js';
import { hit, pen, width, height } from './illustration.js';
import { workshop } from './workshop.js';
import { landscape } from './landscape.js';
import { houses } from '../houses/doors.js';
export { pastimes };
const paint = { ...workshop, ...landscape };
const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const keys = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' };
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
function description(r) {
  if (r.id === 'light')
    return r.playback === null ? '轮到你了 · 第 ' + (r.heard + 1) + ' 盏' : '先记住灯光顺序';
  if (r.id === 'fishing')
    return { wait: '等浮漂沉下再提竿', bite: '现在提竿！', reel: '轻点收线，让指示留在绿色区' }[r.stage];
  if (r.id === 'art' && !r.finished) return '用两种颜料调出' + swatches[r.order[r.score]][0];
  return pastimes[r.id].action;
}
function count(r) {
  if (r.seconds) {
    const seconds = Math.max(0, Math.ceil(r.seconds - r.time));
    if (r.maxMoves) return seconds + '秒 · 余' + (r.maxMoves - r.moves) + '次';
    if (r.maxErrors)
      return seconds + '秒 · ' + (r.id === 'tent' ? '退' : '错') + r.errors + '/' + r.maxErrors;
    return '剩余 ' + seconds + ' 秒';
  }
  if (r.id === 'clock') return '失误 ' + r.errors + ' / 5';
  if (r.id === 'books' || r.id === 'flowers') return '操作 ' + r.moves + ' 次';
  if (r.id === 'tent') return '回退 ' + r.errors + ' 步';
  if (r.id === 'cabin') return '保留 ' + Math.round(r.stack.at(-1).w / 2.72) + '%';
  return '失误 ' + r.errors + ' 次';
}
function hint(id) {
  if (id === 'mill') return '拖动麦篮，或按左右键移动';
  if (id === 'tent') return '点按或方向键移动 · 空格/A 回退';
  if (['clock', 'cabin', 'fishing'].includes(id)) return '点按画面或按空格/A';
  return '点按或方向键选择 · 空格/A 确认';
}
const grades = {
  mill: '22 秒内收齐可得三星',
  bakery: '失误不超过一次可得三星',
  clock: '不失误且正中 4 次星星可得三星',
  flowers: '尽量减少转动次数',
  art: '不调错颜色可得三星',
  light: '不点错浮标可得三星',
  fishing: '不惊跑鱼儿可得三星',
  cabin: '保留至少 74% 宽度可得三星',
  books: '10 次配对内完成可得三星',
  tent: '一次走完不回退可得三星',
};
function write(el, value) {
  if (el.textContent !== value) el.textContent = value;
}

// Only the island's animation loop advances a round. Inactive dialogs own no
// timers, rendering loops or in-progress inputs. The room remains in place.
export function createPastimes({ voice, close, best, won, record, cleared, caught }) {
  const $ = (id) => document.getElementById('pastime' + id);
  const panel = $('');
  panel.innerHTML = `
    <div class="pastimeHead">
      <div><small id="pastimeHouse"></small><h1 id="pastimeName"></h1></div>
      <button id="pastimePause" aria-label="暂停" title="暂停 (P / Start)">
        <svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/></svg>
      </button>
      <button id="pastimeBack" aria-label="返回房间" title="返回房间"><svg><use href="#cross"/></svg></button>
    </div>
    <div class="pastimeStatus"><span id="pastimeCount"></span><span id="pastimeProgress"></span></div>
    <div class="pastimeView">
      <canvas id="pastimeBoard" tabindex="-1" aria-describedby="pastimeTip"></canvas>
      <div id="pastimeModes" role="group" aria-label="选择模式，按左右方向键切换">
        <button id="pastimeClassic">经典</button>
        <button id="pastimeEndless"><span aria-hidden="true">∞</span> 无尽挑战</button>
      </div>
    </div>
    <div class="pastimeBottom">
      <div class="pastimeCopy">
        <strong id="pastimeTip"></strong>
        <small id="pastimeNote" role="status"></small>
        <small id="pastimeKeys"></small>
      </div>
      <div class="pastimeActions">
        <button id="pastimeRetry" class="soft">重开</button>
        <button class="primary" id="pastimeStart">开始</button>
      </div>
    </div>`;
  const canvas = $('Board');
  const start = $('Start'),
    retry = $('Retry'),
    pause = $('Pause'),
    note = $('Note');
  let r,
    game,
    phase = 'idle',
    last = 0,
    time = 0,
    serial = 0,
    landed = 0,
    feedback = '',
    cursor = false,
    drawing,
    drag = null;
  function show(action) {
    phase = panel.dataset.phase = action;
    panel.dataset.mode = r.round ? 'endless' : 'classic';
    $('Modes').hidden = phase !== 'ready';
    $('Classic').setAttribute('aria-pressed', String(!r.round));
    $('Endless').setAttribute('aria-pressed', String(!!r.round));
    write($('House'), r.round ? '无尽 · 第 ' + r.round + ' 轮' : houses.find((h) => h.id === r.id).name);
    last = 0;
    drag = null;
    pause.hidden = phase !== 'play';
    start.hidden = phase === 'play';
    retry.hidden = phase === 'play' || phase === 'ready';
    retry.textContent =
      phase === 'cleared' ? '回到房间' : r.round ? '从头挑战' : phase === 'paused' ? '重开' : '再玩一次';
    start.textContent =
      phase === 'cleared'
        ? '下一轮'
        : phase === 'ready'
          ? '开始挑战'
          : phase === 'paused'
            ? '继续'
            : '回到房间';
    note.hidden = true;
    if (phase === 'play') canvas.focus({ preventScroll: true });
    else start.focus({ preventScroll: true });
    resize();
  }
  function sync() {
    const initial = phase === 'ready';
    write($('Progress'), r.score + ' / ' + r.goal + ' ' + game.unit);
    const summary = r.round ? '纪录 ' + record(r.id) + ' 轮' : '最佳 ' + stars(best(r.id));
    write($('Count'), initial || (r.round && r.finished) ? summary : count(r));
    const recent = phase === 'play' && !!r.note && r.time - r.noted < 0.78;
    if (note.hidden === recent) note.hidden = !recent;
    write(note, recent ? r.note : '');
    if (recent) note.classList.toggle('miss', !r.ok);
    const tip = {
      ready: game.help,
      play: description(r),
      paused: r.round ? '已暂停 · 从头挑战会回到第 1 轮' : '已暂停 · 继续或重新挑战',
      cleared: '第 ' + r.round + ' 轮通过' + feedback,
      won: '挑战成功　' + stars(r.stars),
      lost: r.round ? '本次通过 ' + (r.round - 1) + ' 轮' : '再试一次吧',
    };
    write($('Tip'), tip[phase]);
    write(
      $('Keys'),
      phase === 'play'
        ? hint(r.id) + ' · P/Start 暂停'
        : initial
          ? r.round
            ? '首轮 ' + r.seconds + ' 秒 · ' + r.hint
            : '← → 切模式 · ' + (best(r.id) ? grades[r.id] : '首次通关奖励 1 罐蜂蜜')
          : phase === 'cleared'
            ? '下一轮 ' + challenge(r.id, r.round + 1).seconds + ' 秒 · ' + game.action
            : phase === 'paused'
              ? 'P / Start 继续 · Esc 或 B 退出'
              : feedback,
    );
  }
  function render() {
    if (!drawing || !r) return;
    sync();
    paint[r.id](drawing, r, time, cursor && phase === 'play');
    if (phase === 'paused' || phase === 'lost') {
      drawing.rect(0, 0, width, height, 0, '#19202c80');
      drawing.text(phase === 'paused' ? '休息一下' : r.reason, 360, 228, 55, '#fff7de', '#5f3e2b');
    }
  }
  function resize() {
    if (!panel.open || !r) return;
    sync();
    const size = canvas.getBoundingClientRect();
    const scale = Math.min(2, Math.max(1, (size.width * (window.devicePixelRatio || 1)) / width));
    const w = Math.round(width * scale),
      h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    drawing = pen(canvas);
    render();
  }
  function open(id) {
    if (panel.open || !pastimes[id]) return;
    r = createRound(id);
    game = pastimes[id];
    time = serial = landed = 0;
    feedback = '';
    cursor = false;
    const room = houses.find((h) => h.id === id);
    write($('Name'), game.title);
    panel.style.setProperty('--room-accent', '#' + room.accent.toString(16).padStart(6, '0'));
    canvas.setAttribute('aria-label', game.title + '，' + game.help);
    panel.showModal();
    show('ready');
    voice.sfx('open');
  }
  function leave() {
    if (!panel.open) return;
    panel.close();
    phase = panel.dataset.phase = 'idle';
    drawing = r = game = drag = null;
    voice.sfx('close');
    close();
  }
  function begin() {
    if (phase === 'cleared') return newRound(r.round + 1);
    if (phase === 'lost' || phase === 'won') return leave();
    if (phase === 'ready' || phase === 'paused') {
      voice.sfx('switch');
      show('play');
    }
  }
  function newRound(number, next = 'play') {
    r = createRound(r.id, undefined, number);
    time = serial = landed = 0;
    feedback = '';
    voice.sfx(next === 'play' ? 'open' : 'switch');
    show(next);
  }
  function choose(endless) {
    if (phase !== 'ready') return;
    if (!!r.round !== endless) newRound(endless ? 1 : 0, 'ready');
    else start.focus({ preventScroll: true });
  }
  function restart() {
    if (!r) return;
    if (phase === 'cleared') return leave();
    newRound(r.round ? 1 : 0);
  }
  function suspend() {
    if (phase !== 'play') return;
    show('paused');
    voice.sfx('switch');
  }
  function updated() {
    if (phase !== 'play') return;
    if (r.id === 'fishing' && r.score > landed) {
      landed = r.score;
      if (caught?.()) r.note = '海湾鱼 +1 · 已放入背包';
    }
    if (r.finished) {
      if (r.stars) {
        voice.sfx('win');
        if (r.round) {
          feedback = cleared(r.id, r.round);
          return show('cleared');
        }
        feedback = [won(r.id, r.stars), r.stars < 3 ? grades[r.id] : ''].filter(Boolean).join(' · ');
      } else {
        voice.sfx('drop');
        feedback = r.round ? r.hint : game.help;
      }
      show(r.stars ? 'won' : 'lost');
    } else {
      if (serial !== r.serial) {
        serial = r.serial;
        voice.sfx(r.cue, 0.27);
      }
      render();
    }
  }
  function frame(now) {
    if (!r || document.hidden || !['play', 'ready'].includes(phase)) return;
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) * 0.001)) : 0;
    last = now;
    time += dt;
    if (phase === 'ready') render();
    else {
      advance(r, dt);
      updated();
    }
  }
  function key(e) {
    const code = keys[e.code] ?? e.code;
    if (!r || code === 'Tab') return;
    e.preventDefault();
    cursor = true;
    if (e.repeat && !directions[code]) return;
    if (code === 'Escape') return phase === 'play' ? suspend() : leave();
    if (code === 'KeyP') return phase === 'play' ? suspend() : phase === 'paused' ? begin() : undefined;
    const confirm = code === 'Space' || code === 'Enter' || code === 'NumpadEnter';
    if (phase !== 'play') {
      if (phase === 'ready') {
        if (code === 'KeyE') return choose(!r.round);
        if (code === 'ArrowLeft' || code === 'ArrowRight') return choose(code === 'ArrowRight');
        if (confirm && document.activeElement === $('Classic')) return choose(false);
        if (confirm && document.activeElement === $('Endless')) return choose(true);
      }
      if (directions[code]) {
        const [x, y] = directions[code];
        if (!retry.hidden && (x < 0 || y < 0)) retry.focus();
        else start.focus();
      } else if (confirm) {
        if (document.activeElement === $('Back')) leave();
        else if (document.activeElement === retry) restart();
        else begin();
      }
      return;
    }
    if (confirm && document.activeElement === pause) return suspend();
    if (confirm && document.activeElement === $('Back')) return leave();
    if (directions[code]) move(r, ...directions[code]);
    else if (confirm) act(r);
    else return;
    updated();
  }
  function point(e) {
    if (phase !== 'play') return;
    const size = canvas.getBoundingClientRect();
    const i = hit(
      r.id,
      ((e.clientX - size.left) * width) / size.width,
      ((e.clientY - size.top) * height) / size.height,
    );
    cursor = false;
    act(r, i);
    updated();
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || phase !== 'play') return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (r.id === 'mill') {
      drag = e.pointerId;
      canvas.setPointerCapture(drag);
    }
    point(e);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId === drag) point(e);
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  start.onclick = begin;
  $('Classic').onclick = () => choose(false);
  $('Endless').onclick = () => choose(true);
  retry.onclick = restart;
  pause.onclick = suspend;
  $('Back').onclick = leave;
  panel.oncancel = (e) => {
    e.preventDefault();
    if (phase === 'play') suspend();
    else leave();
  };
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) suspend();
  });
  return {
    open,
    key,
    frame,
    resize,
    get phase() {
      return phase;
    },
    get round() {
      return r;
    },
  };
}
