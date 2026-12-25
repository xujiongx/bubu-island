import { createVoice } from '../audio/voice.js';
import { createScene } from './scene.js';
import { play } from './play.js';
import { bindInput } from './input.js';
import { loadState, saveState } from './save.js';
import { interaction } from './progress.js';
import { places, harbor, landing, mine, boutique } from '../world/locations.js';
import { maps } from '../features/map/map.js';
import { mining } from '../features/mining/mine.js';
import { names } from '../characters/motion.js';
import { actionArt } from '../features/wardrobe/art.js';
import { createShop } from '../features/wardrobe/shop.js';
import { showMission } from '../features/rescue/mission.js';
import { notify, updateHoney, updateHud, photograph } from '../ui/hud.js';
import { bindSettings } from '../ui/settings.js';

const $ = (id) => document.getElementById(id);

export function startGame() {
  const canvas = $('world'),
    atlas = $('atlas'),
    settings = $('settings'),
    mission = $('mission'),
    gestures = $('gestures'),
    mineRoom = $('mineRoom'),
    shopRoom = $('shopRoom');
  const paused = () =>
    atlas.open ||
    settings.open ||
    mission.open ||
    gestures.open ||
    mineRoom.open ||
    shopRoom.open ||
    document.hidden;
  const state = loadState();
  function save() {
    updateHoney(state);
    return saveState(state);
  }
  const game = createScene(canvas, state);
  const voice = createVoice(state.voices);
  const controls = play(game, state, notify, save, voice);
  const map = maps(game.blocks, state, travel, close);
  const mineGame = mining(state, save, notify, close, voice);
  const shop = createShop(state, controls, save, notify, close, voice);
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
    if (gestures.open) gestures.close();
    release();
    dirty = true;
    canvas.focus({ preventScroll: true });
    lastMap = -1000;
  }
  function travel(i) {
    controls.travel(i);
    if (i !== 'mine') notify(({ harbor, landing, boutique }[i] ?? places[i]).name, 'pin');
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
    if (dialog === gestures) {
      if (!controls.canPose()) {
        notify('先在陆地上站稳，再做动作吧', 'sprig');
        return;
      }
      $('gestureTitle').textContent = state.rescued ? '和一二一起做动作' : '布布的动作';
    }
    if (dialog === atlas) map.show();
    if (dialog === settings) showWeather(game.weather.current);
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
    } else if (action === 'boutique') {
      $('toast').classList.remove('shown');
      shop.talk();
      dirty = true;
    } else if (action === 'locked') open(mission);
    else {
      if (state.sailing) $('toast').classList.remove('shown');
      canvas.focus({ preventScroll: true });
      updateHud(state);
    }
  }
  $('face').onclick = () => open(gestures);
  // Paired nuzzling needs the fitting room's fixed side-by-side marks.
  for (const id of [1, 2, 3, 4, 5, 6, 8]) {
    const button = document.createElement('button');
    button.innerHTML = actionArt(id) + names[id];
    button.onclick = () => {
      close();
      controls.perform(id);
    };
    $('gestureList').append(button);
  }
  $('loot').onclick = () => open(mission);
  $('interact').onclick = act;
  function resize() {
    game.resize(state.quality ? 0.69 : 1);
    mineGame.resize();
    shop.resize();
    dirty = true;
  }
  const showWeather = bindSettings(state, {
    voice,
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
  for (const dialog of [atlas, settings, mission, gestures]) {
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
  // A second thumb can recenter while the first is still holding the joystick.
  $('recenter').onpointerdown = (e) => {
    if (e.button === 0) controls.resetCamera();
  };
  $('recenter').onclick = (e) => {
    if (e.detail === 0) controls.resetCamera();
    canvas.focus({ preventScroll: true });
  };
  window.addEventListener('resize', resize);

  function shortcut(e) {
    if (state.sailing) return true;
    if (shopRoom.open) {
      shop.key(e);
      return true;
    }
    if (mineRoom.open) {
      mineGame.key(e);
      return true;
    }
    const toggle = { KeyM: atlas, KeyJ: mission, KeyB: gestures, Escape: settings }[e.code];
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
    if (shopRoom.open && !document.hidden) shop.frame(now);
    if (mineRoom.open && !document.hidden) mineGame.frame(now);
    if (!paused() || dirty) {
      if (!dirty && state.quality && last && now - last < 31) {
        requestAnimationFrame(frame);
        return;
      }
      const dt = paused() || !last ? 0 : Math.min(0.085, Math.max(0, now - last) / 1000);
      const speaker = shopRoom.open
        ? boutique.owner
        : mineRoom.open && !$('mineChat').hidden
          ? mine.owner
          : null;
      controls.frame(dt, +state.night, speaker);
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
