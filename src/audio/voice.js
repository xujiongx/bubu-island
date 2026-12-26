import { studioTake } from './studio.js';
import { synthesize } from './synthesis.js';
import { createNarrator } from './dialogue.js';
import { createMixer } from './mixer.js';
import { startMotor } from './motor.js';
import { createScore, instrument } from './score.js';
import { ambience, ambientLayers, effect, environment, footstep } from './effects.js';

// Same order as the gesture picker in characters/motion.js. Idle is silent.
// prettier-ignore
const gestures = [
  null, 'hello', 'bounce', 'giggle', 'kiss', 'spin', 'doze', 'cuddle', 'sit',
  'cheer', 'hello', 'bounce', 'sigh', 'giggle', 'kiss', 'giggle', 'highFive', 'holdHands',
];
const actionFallback = {
  depart: 'cheer',
  sail: 'cheer',
  gather: 'delight',
  catch: 'cheer',
  highFive: 'cheer',
  holdHands: 'cuddle',
};
const calls = { bubu: 'callYier', yier: 'callBubu' };
const other = { bubu: 'yier', yier: 'bubu' };

export function createVoice(enabled, music = true, effects = true, narration = true) {
  let context, mixer, reader, motor;
  let driving = false;
  let nextHop = 0,
    nextFind = 0,
    take = 0,
    dialogue = false;
  let nextScene = 0,
    nextAccent = 0;
  const walkers = { bubu: null, yier: null };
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
  function stop() {
    narrator.stop();
    mixer?.stop('voice');
    dialogue = false;
  }
  function stopEffects() {
    mixer?.stop('effects');
    motor = null;
    layers.clear();
    cooldown.clear();
    nextScene = nextAccent = 0;
    walkers.bubu = walkers.yier = null;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      stopEffects();
      mixer?.stop('music');
      nextHop = nextFind = 0;
    }
  });

  function say(actor, line, reply, text = '', narrationTake = null) {
    if (!enabled || !mixer || document.hidden) return 0;
    stop();
    dialogue = line === 'talk';
    const variant = take++ % 3;
    function speak(who, what, when) {
      const clip = dialogue ? narrationTake : studioTake(who, what);
      const fallback = actionFallback[what] ?? what;
      const key = clip?.key ?? (dialogue ? null : who + '/' + fallback + '/' + variant);
      const sound = mixer.buffer(key, () => [
        clip ? clip.samples() : synthesize(who, fallback, text, variant),
      ]);
      // Studio speech is already pitched and levelled. Leave the entire line
      // at its mastered tempo and bring it down to the procedural voices' level.
      const rate = clip ? 1 : 0.979 + 0.042 * Math.random();
      const volume = clip ? 0.47 : what === 'hop' ? 0.3 : dialogue ? 0.71 : 0.74;
      const event = mixer.play('voice', what, sound, volume, rate, when);
      event.speaker = who;
      return event.end;
    }
    const end = speak(actor, line);
    if (reply) speak(other[actor], reply, end + 0.117);
    return end - context.currentTime;
  }
  function talk(actor, text) {
    if (!enabled || !text || document.hidden) return 0;
    const clip = narration && mixer && studioTake(actor, 'talk', text);
    if (clip) return say(actor, 'talk', null, text, clip);
    stop();
    dialogue = true;
    reader = actor;
    return (narration && narrator.read(actor, text)) || say(actor, 'talk', null, text);
  }
  function speaking(actor) {
    if (narrator.active) return !actor || actor === reader ? narrator.mouth() : 0;
    return mixer?.mouth(actor) ?? 0;
  }
  function sfx(name, volume = 0.42, actor, surface) {
    if (!effects || !mixer || document.hidden) return;
    const now = context.currentTime;
    // Two feet can hit the same surface in the same frame. Give each bear its
    // own cooldown, sharing a bounded cache of four takes per movement cue.
    const id = actor ? actor + '/' + name : name;
    const previous = cooldown.get(id);
    if (previous && now < previous.until) return;
    const first = actor === 'yier' ? 2 : 0;
    const variant = actor && previous ? (previous.variant + 1) % 4 : first;
    cooldown.set(id, { until: now + 0.085, variant });
    const key = ['effect', name, surface, variant].join('/');
    const sound = mixer.buffer(key, () => effect(name, variant, surface));
    const pitch = actor === 'yier' ? 1.08 : 1;
    mixer.play('effects', name, sound, volume, pitch * (0.968 + 0.064 * Math.random()));
  }
  function landscape(now, state, weather, options) {
    const mix = environment(state, weather, options);
    for (const cue of ambientLayers) {
      const amount = mix[cue] ?? 0;
      if (!layers.has(cue)) {
        if (amount <= 0) continue;
        const sound = mixer.buffer('ambience/' + cue, () => ambience(cue));
        layers.set(cue, mixer.play('effects', cue, sound, 0, 1, context.currentTime, true));
      }
      const layer = layers.get(cue);
      layer.level.gain.setTargetAtTime(amount, context.currentTime, 0.56);
      // Retain the buffer, but retire loops once their fade has settled. A
      // quick return during the tail reuses the same source without a seam.
      if (amount > 0) layer.lastAudible = now;
      else if (now - layer.lastAudible > 4) {
        layer.source.stop();
        layers.delete(cue);
      }
    }
    if (mix.accent && !options.paused && now >= nextAccent) {
      if (nextAccent) sfx(mix.accent, 0.12);
      nextAccent = now + 2.4 + Math.random() * 5.5;
    }
  }
  function steps(actor, state, position, options, weather, volume) {
    const p = walkers[actor];
    const { x, z, y = 0 } = position;
    const { speed = 0, climbing, swim } = state;
    const airborne = actor === 'bubu' ? options.airborne ?? state.airborne : state.airborne;
    const moved = p ? Math.hypot(x - p.x, z - p.z, climbing ? y - p.y : 0) : Infinity;
    const surface = footstep(state, options, weather);
    const current = { x, y, z, swim, climbing, airborne, surface, distance: 0, apex: y };
    walkers[actor] = current;
    if (!p || moved > 2) return;
    if (airborne) {
      current.apex = Math.max(p.apex, y);
    } else if (climbing && !p.climbing) {
      sfx('climb', 0.21 * volume, actor);
    } else if (p.airborne || p.swim !== swim) {
      // A step off a curb should not sound like a drop from a tree.
      const impact = Math.min(1, Math.sqrt(Math.max(0, p.apex - y) / 3));
      if (swim || p.swim) sfx('splash', volume * (0.24 + 0.12 * impact), actor);
      else sfx('land', volume * (0.16 + 0.23 * impact), actor, surface);
    } else {
      const stride = climbing ? 0.59 : swim ? 1.85 : speed > 5 ? 1.68 : 1.31;
      current.distance = p.distance + moved;
      if (current.distance >= stride) {
        current.distance %= stride;
        sfx(surface, volume * (0.108 + 0.11 * Math.min(1, speed / 7.6)), actor);
      }
    }
  }
  function update(state, weather, options = {}) {
    const starting = state.driving && !driving;
    driving = !!state.driving;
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
      const { partner, paused, position } = options;
      if (driving && !paused) {
        const speed = Math.abs(state.speed || 0);
        if (starting) sfx('ignition', 0.31);
        motor ??= startMotor(mixer, now, speed);
        motor.update(now, speed, sfx);
      } else if (motor) {
        motor.stop(now);
        motor = null;
      }
      if (paused || state.sailing || driving) walkers.bubu = walkers.yier = null;
      else {
        const player = position ?? state;
        steps('bubu', state, player, options, weather, partner ? 0.85 : 1);
        if (partner) {
          const distance = Math.hypot(player.x - partner.x, player.z - partner.z);
          steps('yier', partner, partner, options, weather, 0.81 / (1 + 0.009 * distance ** 2));
        } else walkers.yier = null;
      }
    }
  }
  return {
    unlock,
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
        nextHop = nextFind = 0;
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
      say('bubu', together ? 'sail' : 'depart', together && 'delight');
    },
    mine(won) {
      sfx(won ? 'win' : 'drop');
      say('bubu', won ? 'cheer' : 'sigh');
    },
    gesture(id, actor = 'bubu', partnerId = 0) {
      if (!id) return stop();
      const cue = gestures[id];
      // In these exchanges Bubu asks first, whichever bear is selected in the mirror.
      const invitation = partnerId === id && (cue === 'highFive' || cue === 'holdHands');
      say(invitation ? 'bubu' : actor, cue, gestures[partnerId]);
    },
    jump(actor = 'bubu') {
      const surface = walkers[actor]?.surface;
      if (surface === 'splash') sfx('splash', 0.21, actor);
      else sfx('jump', 0.17, actor, surface === 'climb' ? 'wood' : surface);
      if (!enabled || !mixer || document.hidden) return;
      // One soft breath after a break, just the push-off for repeated jumps.
      const rested = context.currentTime >= nextHop;
      nextHop = context.currentTime + 3.4;
      if (rested && !busy()) say(actor, 'hop');
    },
    find(actor, animal) {
      // First finds are optional reactions. Never cut off a line or queue up a
      // string of announcements when both bears pick something at once.
      if (!enabled || !mixer || document.hidden || narrator.active || mixer.voicing) return 0;
      if (context.currentTime < nextFind) return 0;
      nextFind = context.currentTime + 4;
      return say(actor, animal ? 'catch' : 'gather');
    },
    honey(unlocked, actor = 'bubu') {
      sfx(unlocked ? 'win' : 'honey');
      if (unlocked) say(actor, 'cheer');
      else if (!busy()) say(actor, Math.random() < 0.5 ? 'yum' : 'delight');
    },
  };
}
