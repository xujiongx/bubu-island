import { createScene } from './scene.js';
import { maps } from './map.js';
import { play } from './play.js';
import { mining } from './mine.js';
import { places, honeySpots, harbor, landing } from './land.js';
import { ready, interaction, honeyTotal } from './quest.js';
const $ = (id) => document.getElementById(id),
  storageKey = 'bubu-windbell-v1';
const canvas = $('world'),
  atlas = $('atlas'),
  settings = $('settings'),
  mission = $('mission'),
  mineRoom = $('mineRoom');
const paused = () => atlas.open || settings.open || mission.open || mineRoom.open || document.hidden;
const state = {
  got: new Set(),
  mineHoney: 0,
  mineBest: 0,
  onIsland: false,
  rescued: false,
  sailing: false,
  tracking: false,
  seen: new Set([0]),
  target: null,
  night: false,
  quality: false,
  tipsOpt: true,
};
try {
  const save = JSON.parse(localStorage.getItem(storageKey));
  if (save) {
    for (const i of save.got ?? []) if (Number.isInteger(i) && honeySpots[i]) state.got.add(i);
    if (Number.isSafeInteger(save.mineHoney) && save.mineHoney > 0) state.mineHoney = save.mineHoney;
    if (Number.isInteger(save.mineBest) && save.mineBest >= 1 && save.mineBest <= 5)
      state.mineBest = save.mineBest;
    if (ready(state)) {
      state.onIsland = save.onIsland === true;
      state.rescued = save.rescued === true;
      state.tracking = !state.rescued;
    }
    for (const i of save.seen ?? []) if (Number.isInteger(i) && places[i]) state.seen.add(i);
    for (const k of ['night', 'quality', 'tipsOpt']) if (typeof save[k] === 'boolean') state[k] = save[k];
  }
} catch {}
let timer;
function notify(message, icon = 'jar', duration = 1750) {
  const el = $('toast');
  el.querySelector('use').setAttribute('href', '#' + icon);
  el.querySelector('span').textContent = message;
  el.classList.add('shown');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('shown'), duration);
}
function counter() {
  const total = honeyTotal(state);
  $('count').textContent = total;
  $('total').textContent = total > honeySpots.length ? '罐' : honeySpots.length;
  $('loot').classList.toggle('overflow', total > honeySpots.length);
  $('loot').title = '主线任务 (J) · 岛上拾取 ' + state.got.size + ' 罐 · 挖矿奖励 ' + state.mineHoney + ' 罐';
}
function save() {
  counter();
  const { got, seen, night, quality, tipsOpt, onIsland, rescued, mineHoney, mineBest } = state;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        got: [...got],
        seen: [...seen],
        night,
        quality,
        tipsOpt,
        onIsland,
        rescued,
        mineHoney,
        mineBest,
      }),
    );
  } catch {}
}
function boot() {
  const game = createScene(canvas);
  const controls = play(game, state, notify, save);
  const map = maps(game.blocks, state, travel, close);
  const mineGame = mining(state, save, notify, close);
  counter();
  for (const i of state.got) game.jars[i].m.visible = false;
  let last = 0,
    lastMap = -1000,
    night = +state.night,
    dirty = true;
  const points = new Map();
  let stickId = null;
  function release() {
    points.clear();
    stickId = null;
    controls.stop();
    $('stick').style.transform = 'none';
    last = 0;
  }
  function close() {
    if (settings.open) settings.close();
    if (atlas.open) atlas.close();
    if (mission.open) mission.close();
    release();
    canvas.focus({ preventScroll: true });
    lastMap = -1000;
  }
  function travel(i) {
    controls.travel(i);
    if (i !== 'mine') notify((i === 'harbor' ? harbor : i === 'landing' ? landing : places[i]).name, 'pin');
    lastMap = -1000;
    dirty = true;
  }
  function open(dialog) {
    if (state.sailing) return;
    if (dialog.open) {
      close();
      return;
    }
    close();
    if (dialog === atlas) map.show();
    if (dialog === mission) showMission();
    dialog.showModal();
    $('toast').classList.remove('shown');
  }
  const actionLabels = {
    mine: '与矿场主岩叔交谈',
    locked: '查看出航条件',
    depart: '登船去星贝岛',
    return: '乘船回风铃岛',
    rescue: '用蜂蜜救出一二宝',
  };
  function updateHud() {
    const action = interaction(state);
    $('interact').hidden = !action;
    const text = (id, value) => {
      if ($(id).textContent !== value) $(id).textContent = value;
    };
    if (action) text('actionText', actionLabels[action]);
    $('hud').classList.toggle('sailing', state.sailing);
    $('crossing').hidden = !state.sailing;
    if (state.sailing) text('routeName', state.onIsland ? '返航风铃岛…' : '驶向星贝岛…');
    text(
      'objective',
      state.rescued ? '主线完成' : state.onIsland ? '解开泡泡' : ready(state) ? '前往码头' : '拯救一二宝',
    );
  }
  function act() {
    if (paused() || state.sailing) return;
    release();
    const action = controls.interact();
    if (action === 'mine') {
      mineGame.talk();
      dirty = true;
    } else if (action === 'locked') open(mission);
    else {
      if (state.sailing) $('toast').classList.remove('shown');
      canvas.focus({ preventScroll: true });
      updateHud();
    }
  }
  function showMission() {
    const stage = state.rescued ? 3 : state.onIsland ? 2 : ready(state) ? 1 : 0;
    $('chapter').textContent = stage === 3 ? '已完成' : '主线';
    $('progress').textContent = Math.min(honeySpots.length, honeyTotal(state)) + ' / ' + honeySpots.length;
    $('mineLink').hidden = state.onIsland;
    $('honeySources').textContent =
      '岛上拾取 ' + state.got.size + ' 罐  ·  挖矿奖励 ' + state.mineHoney + ' 罐';
    $('honeySources').hidden = !state.mineHoney;
    $('story').textContent = [
      '漂流瓶里有一张字条：“布布，我被泡泡困在星贝岛了！请带上 24 罐蜂蜜来救我。——一二宝”',
      '蜂蜜号已经准备好啦！去风铃岛东北岸的蜂蜜码头，在木栈桥尽头登船，出发去救一二宝。',
      '一二宝在星星拱门旁边！走到泡泡前，让蜂蜜的甜香飘进去，魔法就会消失。',
      '“布布，谢谢你来救我！” 一二宝把海星别在耳边，准备和你一起去看风铃岛的每一处风景。',
    ][stage];
    document
      .querySelectorAll('#steps li')
      .forEach((li, i) => (li.className = i < stage ? 'done' : i === stage ? 'active' : ''));
    const action = interaction(state);
    let label, run;
    if (action && action !== 'locked' && action !== 'mine') {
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
      updateHud();
    };
  }
  $('mineLink').onclick = () => {
    close();
    travel('mine');
  };
  $('loot').onclick = () => open(mission);
  $('interact').onclick = act;
  function resize() {
    game.resize(state.quality ? 0.69 : 1);
    mineGame.resize();
    dirty = true;
  }
  function settingsUpdate() {
    for (const k of ['night', 'quality', 'tipsOpt']) $(k).setAttribute('aria-pressed', String(state[k]));
    $('tips').hidden = !state.tipsOpt;
  }
  settingsUpdate();
  if (state.quality) resize();
  for (const id of ['night', 'quality', 'tipsOpt'])
    $(id).onclick = () => {
      state[id] = !state[id];
      settingsUpdate();
      save();
      if (id === 'quality') resize();
      if (id === 'night') {
        night = +state.night;
        dirty = true;
      }
    };
  if (matchMedia('(pointer:coarse)').matches || innerWidth <= 760)
    $('help').textContent =
      '拖动左侧摇杆移动，推到底就能奔跑。按右侧按钮跳跃。单指拖动画面转动视角，双指捏合缩放。靠近蜂蜜就能收集，点小地图可以选择目的地，点左上角蜂蜜罐查看主线或去风车村挖矿。';
  $('config').onclick = () => open(settings);
  $('minimap').onclick = () => open(atlas);
  $('resume').onclick = close;
  $('home').onclick = () => {
    travel(0);
    close();
  };
  document.querySelectorAll('.close').forEach((button) => (button.onclick = close));
  for (const dialog of [atlas, settings, mission]) {
    dialog.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    dialog.onclick = (e) => {
      if (e.target === dialog) {
        const b = dialog.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close();
      }
    };
  }
  function photograph() {
    const a = document.createElement('a');
    a.download = '布布的风铃岛-' + Date.now() + '.png';
    a.href = canvas.toDataURL('image/png');
    a.click();
    notify('已拍下这片风景', 'camera');
    canvas.focus();
  }
  $('shot').onclick = photograph;
  window.addEventListener('resize', resize);
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  const keys = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyQ',
    'KeyE',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftLeft',
    'ShiftRight',
    'Space',
    'KeyP',
    'KeyM',
    'KeyR',
  ]);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || state.sailing) return;
    if (mineRoom.open) {
      mineGame.key(e);
      return;
    }
    if (e.code === 'KeyJ') {
      e.preventDefault();
      if (!e.repeat) open(mission);
      return;
    }
    if (e.code === 'KeyF' && !paused() && interaction(state)) {
      e.preventDefault();
      if (!e.repeat) act();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) {
        if (paused()) close();
        else open(settings);
      }
      return;
    }
    if (e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) open(atlas);
      return;
    }
    if (paused() || !keys.has(e.code)) return;
    if (e.target.tagName === 'BUTTON' && e.code === 'Space') return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Space') controls.jump();
    if (e.code === 'KeyP') photograph();
    if (e.code === 'KeyR') controls.resetCamera();
    controls.keyboard.add(e.code);
  });
  window.addEventListener('keyup', (e) => controls.keyboard.delete(e.code));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (!paused()) controls.scale(e.deltaY * (e.deltaMode === 1 ? 0.039 : 0.0012));
    },
    { passive: false },
  );
  canvas.onpointerdown = (e) => {
    if (paused() || state.sailing) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = (e) => {
    const prev = points.get(e.pointerId);
    if (!prev || paused()) return;
    const [x, y] = prev,
      px = e.clientX,
      py = e.clientY;
    points.set(e.pointerId, [px, py]);
    if (points.size === 1) controls.drag(px - x, py - y);
    else if (points.size === 2) {
      const [a, b] = Array.from(points.entries()).find(([i]) => i !== e.pointerId)[1];
      controls.scale(Math.log((1 + Math.hypot(x - a, y - b)) / (1 + Math.hypot(px - a, py - b))));
    }
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => points.delete(e.pointerId);
  canvas.oncontextmenu = (e) => e.preventDefault();
  const joystick = $('joystick');
  function stick(e) {
    if (e.pointerId !== stickId) return;
    const rect = joystick.getBoundingClientRect(),
      r = rect.width * 0.34,
      x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const k = Math.max(Math.hypot(x, y), r);
    controls.axis.x = x / k;
    controls.axis.y = y / k;
    $('stick').style.transform = 'translate(' + (x * r) / k + 'px,' + (y * r) / k + 'px)';
  }
  joystick.onpointerdown = (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    joystick.setPointerCapture(stickId);
    stick(e);
  };
  joystick.onpointermove = stick;
  joystick.onlostpointercapture =
    joystick.onpointercancel =
    joystick.onpointerup =
      (e) => {
        if (e.pointerId === stickId) {
          stickId = null;
          controls.axis.x = controls.axis.y = 0;
          $('stick').style.transform = 'none';
        }
      };
  $('jump').onpointerdown = () => controls.jump();
  $('jump').onclick = (e) => {
    if (e.detail === 0) controls.jump();
    canvas.focus();
  };
  function frame(now) {
    if (mineRoom.open && !document.hidden) mineGame.frame(now);
    if (!paused() || dirty) {
      if (!dirty && state.quality && last && now - last < 31) {
        requestAnimationFrame(frame);
        return;
      }
      const dt = paused() || !last ? 0 : Math.min(0.085, Math.max(0, now - last) / 1000);
      controls.frame(dt, night, mineRoom.open && !$('mineChat').hidden);
      if (now - lastMap >= 65 || dirty) {
        map.refresh();
        updateHud();
        lastMap = now;
        $('fill').style.transform = 'scaleX(' + state.energy + ')';
      }
      dirty = false;
      last = now;
    } else last = 0;
    requestAnimationFrame(frame);
  }
  if (typeof __TEST__ !== 'undefined' && __TEST__) window.__game = { state, controls, game, map, mineGame };
  frame(performance.now());
  requestAnimationFrame(() => {
    $('splash').style.opacity = '0';
    setTimeout(() => $('splash').remove(), 500);
  });
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    try {
      boot();
    } catch (error) {
      console.error(error);
      $('splash').querySelector('span').textContent =
        '小岛没能加载成功。\n请在启用 WebGL 2 和硬件加速的浏览器中打开。';
    }
  }),
);
