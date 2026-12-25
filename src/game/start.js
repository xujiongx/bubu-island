import { createScene } from './scene.js';
import { play } from './play.js';
import { bindInput } from './input.js';
import { loadState, saveState } from './save.js';
import { interaction } from './progress.js';
import { places, harbor, landing } from '../world/locations.js';
import { maps } from '../features/map/map.js';
import { mining } from '../features/mining/mine.js';
import { showMission } from '../features/rescue/mission.js';
import { notify, updateHoney, updateHud, photograph } from '../ui/hud.js';
import { bindSettings } from '../ui/settings.js';

const $ = (id) => document.getElementById(id);

export function startGame() {
  const canvas = $('world'),
    atlas = $('atlas'),
    settings = $('settings'),
    mission = $('mission'),
    mineRoom = $('mineRoom');
  const paused = () => atlas.open || settings.open || mission.open || mineRoom.open || document.hidden;
  const state = loadState();
  function save() {
    updateHoney(state);
    saveState(state);
  }
  const game = createScene(canvas);
  const controls = play(game, state, notify, save);
  const map = maps(game.blocks, state, travel, close);
  const mineGame = mining(state, save, notify, close);
  updateHoney(state);
  for (const i of state.got) game.jars[i].m.visible = false;
  let last = 0,
    lastMap = -1000,
    dirty = true;
  const release = bindInput(canvas, controls, {
    blocked: () => paused() || state.sailing,
    shortcut,
    onRelease: () => {
      last = 0;
    },
  });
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
    if (dialog === mission) showMission(state, { act, close, travel });
    dialog.showModal();
    $('toast').classList.remove('shown');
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
      updateHud(state);
    }
  }
  $('loot').onclick = () => open(mission);
  $('interact').onclick = act;
  function resize() {
    game.resize(state.quality ? 0.69 : 1);
    mineGame.resize();
    dirty = true;
  }
  bindSettings(state, {
    save,
    resize,
    redraw: () => {
      dirty = true;
    },
  });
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
  $('shot').onclick = () => photograph(canvas);
  window.addEventListener('resize', resize);

  function shortcut(e) {
    if (state.sailing) return true;
    if (mineRoom.open) {
      mineGame.key(e);
      return true;
    }
    const toggle = { KeyM: atlas, KeyJ: mission, Escape: settings }[e.code];
    if (toggle) {
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Escape' && paused()) close();
        else open(toggle);
      }
      return true;
    }
    if (paused()) return false;
    if (e.code === 'KeyF' && interaction(state)) {
      e.preventDefault();
      if (!e.repeat) act();
      return true;
    }
    if (e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) photograph(canvas);
      return true;
    }
    return false;
  }

  function frame(now) {
    if (mineRoom.open && !document.hidden) mineGame.frame(now);
    if (!paused() || dirty) {
      if (!dirty && state.quality && last && now - last < 31) {
        requestAnimationFrame(frame);
        return;
      }
      const dt = paused() || !last ? 0 : Math.min(0.085, Math.max(0, now - last) / 1000);
      controls.frame(dt, +state.night, mineRoom.open && !$('mineChat').hidden);
      if (now - lastMap >= 65 || dirty) {
        map.refresh();
        updateHud(state);
        lastMap = now;
      }
      dirty = false;
      last = now;
    } else last = 0;
    requestAnimationFrame(frame);
  }
  if (import.meta.env.MODE === 'test') window.__game = { state, controls, game, map, mineGame };
  frame(performance.now());
}
