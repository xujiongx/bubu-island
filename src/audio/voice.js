import { sampleRate, synthesize } from './synthesis.js';

// Same order as the gesture picker in characters/motion.js. Idle is silent.
const gestures = [null, 'hello', 'bounce', 'giggle', 'kiss', 'spin', 'doze', 'cuddle', 'sit'];
const calls = { bubu: 'callYier', yier: 'callBubu' };
const other = { bubu: 'yier', yier: 'bubu' };

export function createVoice(enabled) {
  const buffers = new Map();
  let context, current;
  let nextHop = 0;

  // A first tap can enqueue a jump on pointerdown before the browser grants
  // audio playback on touchend. Schedule against the same clock while suspended.
  function unlock() {
    if (!enabled || document.hidden || context?.state === 'running') return;
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    try {
      context ??= new Audio();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      // Audio may be unavailable in an embedded or restricted browser.
    }
  }
  for (const event of ['pointerdown', 'touchend', 'keydown']) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }

  function stop() {
    if (!current) return;
    const now = context.currentTime;
    current.gain.setTargetAtTime(0, now, 0.003);
    for (const source of current.sources) source.stop(now + 0.02);
    current = null;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  function clip(actor, line) {
    const key = actor + '/' + line;
    if (!buffers.has(key)) {
      const data = synthesize(actor, line);
      const buffer = context.createBuffer(1, data.length, sampleRate);
      buffer.copyToChannel(data, 0);
      buffers.set(key, buffer);
    }
    return buffers.get(key);
  }

  // One exchange at a time. A new explicit action can replace a queued reply,
  // while automatic reactions such as jumps never talk over an exchange.
  function say(actor, line, reply) {
    if (!enabled || !context || document.hidden) return;
    stop();
    const output = context.createGain();
    output.connect(context.destination);
    const sources = new Set();
    current = { sources, gain: output.gain };
    function speak(who, what, when) {
      const source = context.createBufferSource();
      source.buffer = clip(who, what);
      const rate = 0.974 + 0.052 * Math.random();
      source.playbackRate.value = rate;
      source.connect(output);
      sources.add(source);
      source.onended = () => {
        sources.delete(source);
        source.disconnect();
        if (!sources.size) {
          output.disconnect();
          if (current?.sources === sources) current = null;
        }
      };
      source.start(when);
      return when + source.buffer.duration / rate;
    }
    const end = speak(actor, line, context.currentTime);
    if (reply) speak(other[actor], reply, end + 0.085);
  }

  return {
    setEnabled(value) {
      enabled = value;
      if (enabled) unlock();
      else {
        stop();
        nextHop = 0;
      }
    },
    preview: (actor) => say(actor, calls[actor]),
    reunion: () => say('bubu', calls.bubu, calls.yier),
    sail: (together) => say('bubu', 'cheer', together && 'delight'),
    mine: (won) => say('bubu', won ? 'cheer' : 'sigh'),
    gesture(id, actor = 'bubu', partnerId = 0) {
      if (!id) return stop();
      say(actor, gestures[id], gestures[partnerId]);
    },
    jump() {
      if (!enabled || !context || current || context.currentTime < nextHop) return;
      nextHop = context.currentTime + 1.1;
      say('bubu', Math.random() < 0.5 ? 'hop' : 'bounce');
    },
    honey(unlocked) {
      if (unlocked) say('bubu', 'cheer');
      else if (!current) say('bubu', Math.random() < 0.5 ? 'yum' : 'delight');
    },
  };
}
