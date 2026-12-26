import { createCombat } from '../features/combat/combat.js';
import { createErrands } from '../features/errands/errands.js';
import { bindAdventure } from '../ui/adventure.js';
import { createField, updatePockets } from '../features/trade/field.js';
import { createSatchel } from '../features/trade/panel.js';
import { createVoice } from '../audio/voice.js';
import { createScene } from './scene.js';
import { play } from './play.js';
import { bindInput } from './input.js';
import { bindGamepads } from './gamepads.js';
import { gamepadHints } from '../ui/gamepadHints.js';
import { bindFullscreen } from '../ui/fullscreen.js';
import { loadState, saveState, checkpoint } from './save.js';
import { interaction, rewardRoom } from './progress.js';
import { createPastimes } from '../features/pastimes/pastimes.js';
import { places, harbor, landing, mine, boutique } from '../world/locations.js';
import { seasonNames } from '../world/seasons.js';
import { weatherNames } from '../world/weather.js';
import { sitesById } from '../world/frontier.js';
import { maps } from '../features/map/map.js';
import { mining } from '../features/mining/mine.js';
import { names } from '../characters/motion.js';
import { actionArt } from '../features/wardrobe/art.js';
import { createShop } from '../features/wardrobe/shop.js';
import { showMission } from '../features/rescue/mission.js';
import { notify, updateHoney, updateHud, photograph } from '../ui/hud.js';
import { bindSettings } from '../ui/settings.js';
import { createBook } from '../features/guide/book.js';
import { createSki } from '../features/ski/ski.js';
import { destinations } from '../features/realms/routes.js';
import { visits } from '../features/realms/visits.js';

const $ = (id) => document.getElementById(id);

export function startGame() {
  const canvas = $('world'),
    atlas = $('atlas'),
    errands = $('errands'),
    settings = $('settings'),
    mission = $('mission'),
    gestures = $('gestures'),
    pastime = $('pastime'),
    guidebook = $('guidebook'),
    satchel = $('satchel'),
    portal = $('portal'),
    localChat = $('localChat'),
    skiRoom = $('skiRoom'),
    mineRoom = $('mineRoom'),
    shopRoom = $('shopRoom');
  const panelOpen = () =>
    errands.open ||
    atlas.open ||
    settings.open ||
    mission.open ||
    gestures.open ||
    mineRoom.open ||
    shopRoom.open ||
    guidebook.open ||
    satchel.open ||
    portal.open ||
    localChat.open ||
    skiRoom.open ||
    pastime.open;
  const state = loadState();
  function save(autosave = false) {
    updateHoney(state);
    updatePockets(state);
    return autosave === true ? checkpoint(state) : saveState(state);
  }
  const game = createScene(canvas, state);
  window.addEventListener('pagehide', () => {
    checkpoint(state);
  });
  const voice = createVoice(state.voices, state.music, state.effects, state.narration);
  const controls = play(game, state, notify, save, voice);
  const book = createBook(state, game, save, voice);
  const inventory = createSatchel({ state, voice, save });
  const field = createField({
    state,
    game,
    book,
    save,
    notify,
    voice,
    show: (page, id) => open(satchel, page, id),
    blocked: () => panelOpen() || document.hidden || state.driving || state.sailing || !!state.room,
  });
  const map = maps(game.blocks, state, travel, close, () => controls.scenery, save, notify);
  const residents = createErrands({
    game,
    state,
    save,
    voice,
    close,
    guide(id) {
      if (state.realm || state.room || (state.onIsland && !state.rescued)) {
        close();
        notify('请先返回风铃岛，再导航到营地', 'pin');
        return;
      }
      map.guide(id);
      open(atlas);
    },
  });
  game.errands = residents;
  const combat = createCombat({
    game,
    state,
    notify,
    save,
    voice,
    partner: () => controls.partner,
    award: field.award,
    respawn: (id) => controls.travel(id),
  });
  game.combat = combat;
  const adventure = bindAdventure({ state, controls, combat, shortcut });
  const mineGame = mining(state, save, notify, close, voice);
  function won(id, stars) {
    const result = rewardRoom(state, id, stars);
    if (!result) return '已保留最佳成绩';
    const saved = save();
    const label = result.unlocked
      ? '蜂蜜 +1 · 可以出航啦'
      : result.first
      ? '首次通关 · 蜂蜜 +1'
      : '刷新星级纪录';
    return saved ? label : label + '（本次未能存档）';
  }
  const ski = createSki({ state, voice, close, save });
  const journey = visits(state, { voice, close, travel, notify, save });
  const activity = createPastimes({
    caught: () => field.award('fish'),
    voice,
    close,
    record: (id) => state.roomEndless[id] ?? 0,
    cleared(id, rounds) {
      if (rounds <= (state.roomEndless[id] ?? 0)) return '';
      state.roomEndless[id] = rounds;
      return save() ? ' · 新纪录！' : ' · 新纪录未能存档';
    },
    best: (id) => state.roomBest[id] ?? 0,
    won,
  });
  const shop = createShop(state, controls, save, notify, close, voice, won);
  const minerLips = game.scene.getObjectByName('岩叔口型');
  const tailorLips = game.scene.getObjectByName('绒绒口型');
  updateHoney(state);
  for (const i of state.got) game.jars[i].m.visible = false;
  let last = 0,
    lastMap = -1000,
    dirty = true;
  const release = bindInput(canvas, controls, {
    blocked: () => panelOpen() || document.hidden || state.sailing,
    shortcut,
    onRelease: () => {
      last = 0;
    },
  });
  function close() {
    if (panelOpen()) voice.sfx('close');
    if (mission.open || localChat.open) voice.stopTalk();
    if (localChat.open) localChat.close();
    if (portal.open) portal.close();
    if (guidebook.open) guidebook.close();
    if (satchel.open) satchel.close();
    if (skiRoom.open) skiRoom.close();
    if (settings.open) settings.close();
    if (atlas.open) atlas.close();
    if (errands.open) errands.close();
    if (mission.open) mission.close();
    if (gestures.open) gestures.close();
    release();
    dirty = true;
    canvas.focus({ preventScroll: true });
    lastMap = -1000;
  }
  function travel(i) {
    controls.travel(i);
    voice.sfx('travel');
    if (i !== 'mine')
      notify(
        ({ harbor, landing, boutique }[i] ?? destinations[i] ?? sitesById.get(i) ?? places[i]).name,
        'pin',
      );
    lastMap = -1000;
    dirty = true;
  }
  function open(dialog, page, id) {
    if (dialog === satchel && satchel.open && inventory.page !== page) return inventory.show(page, id);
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
      $('gestureTitle').textContent = state.rescued && !state.p2 ? '和一二一起做动作' : '布布的动作';
    }
    if (dialog === atlas) map.show();
    if (dialog === errands) residents.show(page);
    if (dialog === settings) showWeather(game.weather);
    if (dialog === mission) showMission(state, { act, close, travel, voice });
    voice.sfx(dialog === atlas ? 'map' : 'open');
    dialog.showModal();
    if (dialog === guidebook) book.show();
    if (dialog === satchel) inventory.show(page, id);
    $('toast').classList.remove('shown');
  }
  function act(second = false) {
    if (panelOpen() || document.hidden || state.sailing) return;
    release();
    const npc = residents.near(second ? controls.partner : state);
    if (npc) return open(errands, npc);
    const action = controls.interact(second === true);
    if (action) book.scan(performance.now(), null, true);
    if (action === 'gate' || (state.realm && action)) {
      $('toast').classList.remove('shown');
      if (action === 'fruit-stall') open(satchel, 'store');
      else if (action === 'gate') journey.portal();
      else if (action === 'ski' || action === 'summit') {
        skiRoom.showModal();
        ski.open();
      } else journey.visit(action, second);
      dirty = true;
    } else if (action === 'mine') {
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
      updateHud(state, controls.partner, residents.near);
      adventure();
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
  $('journal').onclick = () => open(guidebook);
  $('loot').onclick = () => open(mission);
  $('interact').onclick = () => act(!interaction(state) && !residents.near(state) && state.p2);
  function playRoom() {
    if (!state.room || panelOpen() || document.hidden || state.sailing) return;
    close();
    $('toast').classList.remove('shown');
    activity.open(state.room.id);
    book.scan(performance.now(), state.room.id);
  }
  $('roomPlay').onclick = playRoom;
  function resize() {
    game.resize(state.quality ? 0.69 : 1);
    mineGame.resize();
    shop.resize();
    if (pastime.open) activity.resize();
    if (skiRoom.open) ski.resize();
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
  for (const dialog of [atlas, settings, mission, gestures, portal, localChat, guidebook, satchel, errands]) {
    dialog.querySelectorAll('.close').forEach((button) => (button.onclick = close));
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
  $('shot').onclick = () => {
    voice.sfx('photo');
    photograph(canvas);
  };
  // A second thumb can recenter while the first is still holding the joystick.
  $('recenter').onpointerdown = (e) => {
    if (e.button === 0) controls.resetCamera();
  };
  $('recenter').onclick = (e) => {
    if (e.detail === 0) controls.resetCamera();
    canvas.focus({ preventScroll: true });
  };
  window.addEventListener('resize', resize);
  const fullscreen = bindFullscreen(resize);

  window.addEventListener('keyup', (e) => {
    if (skiRoom.open) ski.key(e, false);
  });
  function shortcut(e) {
    if (atlas.open && e.target?.tagName === 'INPUT' && e.code !== 'Escape') {
      if (e.code === 'Enter' && !e.isComposing) e.target.blur();
      return true;
    }
    if (atlas.open) {
      const zoom = {
        Minus: 'zoomOut',
        Equal: 'zoomIn',
        Digit0: 'zoomHome',
        NumpadAdd: 'zoomIn',
        NumpadSubtract: 'zoomOut',
      }[e.code];
      if (zoom) {
        e.preventDefault();
        $(zoom).click();
        return true;
      }
    }
    if (fullscreen(e)) return true;
    if (skiRoom.open) {
      ski.key(e, true);
      return true;
    }
    if (pastime.open) {
      activity.key(e);
      return true;
    }
    if (state.sailing) return true;
    if (shopRoom.open) {
      shop.key(e);
      return true;
    }
    if (mineRoom.open) {
      mineGame.key(e);
      return true;
    }
    if (inventory.key(e)) {
      e.preventDefault();
      return true;
    }
    const page = { KeyK: 'bag', KeyT: 'tasks', KeyU: 'store' }[e.code];
    if (page) {
      e.preventDefault();
      if (!e.repeat) open(satchel, page);
      return true;
    }
    const toggle = {
      KeyN: errands,
      KeyI: guidebook,
      KeyM: atlas,
      KeyJ: mission,
      KeyB: gestures,
      Escape: settings,
    }[e.code];
    if (toggle) {
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Escape' && panelOpen()) close();
        else open(toggle);
      }
      return true;
    }
    if (panelOpen() || document.hidden) return false;
    if (['KeyV', 'KeyH', 'KeyZ', 'KeyL'].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'KeyV') {
          release();
          controls.ride.toggle(e.second);
        }
        if (e.code === 'KeyH') controls.ride.swap();
        if (e.code === 'KeyL') combat.switchWeapon(e.second);
        if (e.code === 'KeyZ' && !combat.attack(e.second) && !combat.active)
          notify('在世界地图的「标记与地点」中选择怪物区域', 'pin');
        canvas.focus({ preventScroll: true });
      }
      return true;
    }
    if (e.code === 'KeyG' && state.room) {
      e.preventDefault();
      if (!e.repeat) playRoom();
      return true;
    }
    if (!state.room && e.code === 'KeyX') {
      e.preventDefault();
      if (!e.repeat) field.act(state);
      return true;
    }
    if (e.code === 'KeyF' && (interaction(state) || residents.near(state))) {
      e.preventDefault();
      if (!e.repeat) act();
      return true;
    }
    if (e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) $('shot').click();
      return true;
    }
    return false;
  }

  const hints = gamepadHints(state);
  const pads = bindGamepads({
    controls,
    state,
    shortcut,
    fighting: () => combat.active,
    setP2: controls.setP2,
    onAction(second) {
      const actor = second ? state.other : state;
      if (interaction(state, actor) || residents.near(actor)) act(second);
      else field.act(actor);
    },
    pairedMine: () => !!mineGame.dig?.p2 || (skiRoom.open && ski.paired),
    skiPads: (p1, p2) => ski.pads(p1, p2),
    onChange(info) {
      hints(info);
      dirty = true;
    },
    unlock: voice.unlock,
  });
  $('coop').onclick = () => pads.toggleP2();

  function tick(now) {
    pads.poll(now);
    if (document.hidden) {
      last = 0;
      return;
    }
    if (shopRoom.open) shop.frame(now);
    if (mineRoom.open) mineGame.frame(now);
    if (pastime.open) activity.frame(now);
    if (skiRoom.open) ski.frame(now);
    // Modal input and simulation have different lifetimes. Conversation locks controls,
    // while the speaking character and the world remain in motion behind the panel.
    const fitting = shopRoom.open && !$('fitting').hidden;
    const digging = mineRoom.open && !$('mineBoard').hidden;
    const speaker = localChat.open
      ? journey.speaker
      : shopRoom.open && !fitting
      ? boutique.owner
      : mineRoom.open && !digging
      ? mine.owner
      : null;
    const dialogue = mission.open || !!speaker;
    const paused = panelOpen() && !dialogue;
    const climate = state.realm
      ? {
          night: state.night,
          rain: 0,
          biome: state.realm === 'mountain' ? 'alpine' : 'meadow',
          season: game.weather.season,
        }
      : game.weather;
    voice.update(state, climate, {
      position: game.bear.root.position,
      partner: controls.partner,
      indoor: !!state.room || fitting,
      mine: digging,
      paused: panelOpen(),
      airborne: !!state.airborne,
    });
    if (!paused || dirty) {
      if (!dirty && state.quality && last && now - last < 31) {
        return;
      }
      const dt = paused || !last ? 0 : Math.min(0.085, Math.max(0, now - last) / 1000);
      minerLips.scale.y = speaker === mine.owner ? 0.7 + voice.speaking() * 1.8 : 1;
      tailorLips.scale.y = speaker === boutique.owner ? 0.7 + voice.speaking() * 1.6 : 1;
      field.capture.frame(dt);
      controls.frame(dt, +state.night, speaker, dialogue);
      if (settings.open) showWeather(game.weather);
      field.harvest.frame(panelOpen() ? 0 : dt);
      if (!paused) book.scan(now);
      if (now - lastMap >= 65 || dirty) {
        const badge = $('climateBadge');
        badge.hidden = !!(state.room || state.realm);
        const w = game.weather;
        const info =
          seasonNames[w.season].slice(0, 1) +
          ' · ' +
          (w.biome === 'cavern' || w.biome === 'sky' ? Math.round(state.y) + ' m' : weatherNames[w.current]);
        if (badge.textContent !== info) badge.textContent = info;
        map.refresh();
        field.refresh();
        updateHud(state, controls.partner, residents.near);
        adventure();
        lastMap = now;
      }
      dirty = false;
      last = now;
    } else last = 0;
  }
  function frame(now) {
    tick(now);
    requestAnimationFrame(frame);
  }
  if (import.meta.env.MODE === 'test')
    window.__game = { state, controls, game, map, mineGame, activity, ski, field, combat, residents };
  frame(performance.now());
}
