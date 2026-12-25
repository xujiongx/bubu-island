import { createScene } from './scene.js';
import { maps } from './map.js';
import { play } from './play.js';
import { places, honeySpots } from './land.js';
const $ = (id) => document.getElementById(id),
  storageKey = 'bubu-windbell-v1';
const canvas = $('world'),
  atlas = $('atlas'),
  settings = $('settings');
const paused = () => atlas.open || settings.open || document.hidden;
const state = {
  got: new Set(),
  seen: new Set([0]),
  target: null,
  night: false,
  quality: false,
  tipsOpt: true,
};
try {
  const save = JSON.parse(localStorage.getItem(storageKey));
  if (save) {
    for (const i of save.got) if (Number.isInteger(i) && honeySpots[i]) state.got.add(i);
    for (const i of save.seen) if (Number.isInteger(i) && places[i]) state.seen.add(i);
    for (const k of ['night', 'quality', 'tipsOpt']) if (typeof save[k] === 'boolean') state[k] = save[k];
  }
} catch {}
let timer;
function notify(message, icon = 'jar') {
  const el = $('toast');
  el.querySelector('use').setAttribute('href', '#' + icon);
  el.querySelector('span').textContent = message;
  el.classList.add('shown');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('shown'), 1750);
}
function save() {
  $('count').textContent = state.got.size;
  const { got, seen, night, quality, tipsOpt } = state;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ got: [...got], seen: [...seen], night, quality, tipsOpt }),
    );
  } catch {}
}
function boot() {
  const game = createScene(canvas);
  const controls = play(game, state, notify, save);
  const map = maps(game.blocks, state, travel, close);
  $('count').textContent = state.got.size;
  $('total').textContent = honeySpots.length;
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
    release();
    canvas.focus({ preventScroll: true });
    lastMap = -1000;
  }
  function travel(i) {
    controls.travel(i);
    notify(places[i].name, 'pin');
    lastMap = -1000;
    dirty = true;
  }
  function open(dialog) {
    if (dialog.open) {
      close();
      return;
    }
    close();
    if (dialog === atlas) map.show();
    dialog.showModal();
    $('toast').classList.remove('shown');
  }
  function resize() {
    game.resize(state.quality ? 0.69 : 1);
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
      '拖动左侧摇杆移动，推到底就能奔跑。按右侧按钮跳跃。单指拖动画面转动视角，双指捏合缩放。靠近蜂蜜就能收集，点小地图可以选择目的地。';
  $('config').onclick = () => open(settings);
  $('minimap').onclick = () => open(atlas);
  $('resume').onclick = close;
  $('home').onclick = () => {
    travel(0);
    close();
  };
  document.querySelectorAll('.close').forEach((button) => (button.onclick = close));
  for (const dialog of [atlas, settings]) {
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
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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
    if (paused()) return;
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
    if (!paused() || dirty) {
      if (!dirty && state.quality && last && now - last < 31) {
        requestAnimationFrame(frame);
        return;
      }
      const dt = paused() || !last ? 0 : Math.min(0.085, Math.max(0, now - last) / 1000);
      controls.frame(dt, night);
      if (now - lastMap >= 65 || dirty) {
        map.refresh();
        lastMap = now;
        $('fill').style.transform = 'scaleX(' + state.energy + ')';
      }
      dirty = false;
      last = now;
    } else last = 0;
    requestAnimationFrame(frame);
  }
  if (typeof __TEST__ !== 'undefined' && __TEST__) window.__game = { state, controls, game, map };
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
