import { synthesize } from './synthesis.js';
import { createNarrator } from './dialogue.js';
import { createMixer } from './mixer.js';
import { createScore, instrument } from './score.js';
import { ambience, effect, environment, footstep } from './effects.js';

// Same order as the gesture picker in characters/motion.js. Idle is silent.
const gestures = [null, 'hello', 'bounce', 'giggle', 'kiss', 'spin', 'doze', 'cuddle', 'sit'];
const calls = { bubu: 'callYier', yier: 'callBubu' };
const other = { bubu: 'yier', yier: 'bubu' };

export function createVoice(enabled, music = true, effects = true, narration = true) {
  let context, mixer;
  let nextHop = 0,
    take = 0,
    dialogue = false;
  let nextScene = 0,
    nextAccent = 0,
    previous,
    distance = 0;
  const layers = new Map(),
    cooldown = new Map();
  const score = createScore((cue, when, volume, rate) => {
    const sound = mixer.buffer('instrument/' + cue, () => instrument(cue));
    mixer.play('music', cue, sound, volume, rate, when);
  });
  const narrator = createNarrator((actor, text) => say(actor, 'talk', null, text));
  const busy = () => narrator.active || mixer?.busy;

  // A first tap can enqueue a jump on pointerdown before touchend grants
  // playback. Schedule the clip against the same clock while suspended.
  function unlock() {
    if ((!enabled && !music && !effects) || document.hidden) return;
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    try {
      context ??= new Audio();
      mixer ??= createMixer(context);
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      // Audio may be unavailable in an embedded or restricted browser.
    }
  }
  for (const event of ['pointerdown', 'touchend', 'keydown']) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }
  // Populate the local list before the first tap on browsers which load it lazily.
  window.speechSynthesis?.getVoices();
  function stop() {
    narrator.stop();
    mixer?.stop('voice');
    dialogue = false;
  }
  function stopEffects() {
    mixer?.stop('effects');
    layers.clear();
    cooldown.clear();
    nextScene = nextAccent = distance = 0;
    previous = null;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      stopEffects();
      mixer?.stop('music');
      nextHop = 0;
    }
  });

  function say(actor, line, reply, text = '') {
    if (!enabled || !mixer || document.hidden) return 0;
    stop();
    dialogue = line === 'talk';
    const variant = take++ % 3;
    function speak(who, what, when) {
      const key = dialogue ? null : who + '/' + what + '/' + variant;
      const sound = mixer.buffer(key, () => [synthesize(who, what, text, variant)]);
      const rate = 0.979 + 0.042 * Math.random();
      return mixer.play('voice', what, sound, dialogue ? 0.78 : 0.85, rate, when).end;
    }
    const end = speak(actor, line);
    if (reply) speak(other[actor], reply, end + 0.117);
    return end - context.currentTime;
  }
  function talk(actor, text) {
    if (!enabled || !text || document.hidden) return 0;
    stop();
    dialogue = true;
    return (narration && narrator.read(actor, text)) || say(actor, 'talk', null, text);
  }
  function speaking() {
    // Browser speech has no PCM tap. Animate its syllabic rhythm separately.
    if (narrator.active) {
      const t = performance.now() / 1000;
      return (0.55 + 0.37 * Math.sin(29 * t)) * (0.69 + 0.3 * Math.sin(9 * t));
    }
    return mixer?.mouth() ?? 0;
  }
  function sfx(name, volume = 0.42) {
    if (!effects || !mixer || document.hidden) return;
    const now = context.currentTime;
    if (now < (cooldown.get(name) ?? 0)) return;
    cooldown.set(name, now + 0.085);
    const sound = mixer.buffer('effect/' + name, () => effect(name));
    mixer.play('effects', name, sound, volume, 0.942 + 0.116 * Math.random());
  }
  function landscape(now, state, weather, options) {
    const mix = environment(state, weather, options);
    for (const cue of ['wind', 'rain', 'surf']) {
      const amount = mix[cue];
      if (!layers.has(cue)) {
        if (amount <= 0) continue;
        const sound = mixer.buffer('ambience/' + cue, () => ambience(cue));
        layers.set(cue, mixer.play('effects', cue, sound, 0, 1, context.currentTime, true));
      }
      layers.get(cue).level.gain.setTargetAtTime(amount, context.currentTime, 0.56);
    }
    if (mix.accent && !options.paused && now >= nextAccent) {
      if (nextAccent) sfx(mix.accent, 0.12);
      nextAccent = now + 2.4 + Math.random() * 5.5;
    }
  }
  function steps(state, options) {
    const { x, y, z } = options.position ?? state;
    const { sailing, swim, climbing, speed } = state;
    const { airborne, paused } = options;
    const p = previous;
    previous = { x, y, z, swim, airborne, climbing };
    if (!p || paused || sailing || airborne) {
      distance = 0;
      return;
    }
    const moved = Math.hypot(x - p.x, z - p.z, climbing ? y - p.y : 0);
    if (moved > 2) {
      distance = 0;
      return;
    }
    if (climbing && !p.climbing) {
      sfx('climb');
      distance = 0;
    } else if (p.airborne || p.swim !== swim) {
      sfx(swim || p.swim ? 'splash' : 'land', 0.36);
      distance = 0;
    } else {
      distance += moved;
      const stride = climbing ? 0.59 : swim ? 1.85 : speed > 5 ? 1.68 : 1.31;
      if (distance >= stride) {
        distance %= stride;
        sfx(footstep(state, options), speed > 5 ? 0.25 : 0.2);
      }
    }
  }
  function update(state, weather, options = {}) {
    if (!mixer || document.hidden || context.state !== 'running') return;
    const now = context.currentTime;
    const active = busy();
    if (music) {
      mixer.fade('music', active ? 0.34 : options.paused && !options.mine ? 0.63 : 1);
      score(now, weather, options);
    }
    if (effects) {
      mixer.fade('effects', active ? 0.53 : 1);
      if (now >= nextScene) {
        landscape(now, state, weather, options);
        nextScene = now + 0.15;
      }
      steps(state, options);
    }
  }
  return {
    update,
    talk,
    speaking,
    sfx,
    stopTalk() {
      if (dialogue) stop();
    },
    setEnabled(value) {
      enabled = value;
      if (enabled) unlock();
      else {
        stop();
        nextHop = 0;
      }
    },
    setMusic(value) {
      music = value;
      if (music) unlock();
      else mixer?.stop('music');
    },
    setEffects(value) {
      effects = value;
      if (effects) unlock();
      else stopEffects();
    },
    setNarration(value) {
      if (dialogue) stop();
      narration = value;
    },
    preview: (actor) => say(actor, calls[actor]),
    reunion() {
      sfx('win');
      say('bubu', calls.bubu, calls.yier);
    },
    sail(together) {
      sfx('splash');
      say('bubu', 'cheer', together && 'delight');
    },
    mine(won) {
      sfx(won ? 'win' : 'drop');
      say('bubu', won ? 'cheer' : 'sigh');
    },
    gesture(id, actor = 'bubu', partnerId = 0) {
      if (!id) return stop();
      say(actor, gestures[id], gestures[partnerId]);
    },
    jump() {
      sfx('jump');
      if (!enabled || !mixer || busy() || context.currentTime < nextHop) return;
      nextHop = context.currentTime + 1.1;
      say('bubu', Math.random() < 0.5 ? 'hop' : 'bounce');
    },
    honey(unlocked) {
      sfx(unlocked ? 'win' : 'honey');
      if (unlocked) say('bubu', 'cheer');
      else if (!busy()) say('bubu', Math.random() < 0.5 ? 'yum' : 'delight');
    },
  };
}
