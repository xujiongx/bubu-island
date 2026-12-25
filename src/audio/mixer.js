import { sampleRate } from './synthesis.js';

// Cache only fixed takes and reusable procedural cues. Dynamic dialogue and
// finished sources are never retained.
export function createMixer(context) {
  const cache = new Map();
  const channels = {};
  const out = context.createDynamicsCompressor();
  out.threshold.value = -6;
  out.knee.value = 5;
  out.ratio.value = 8;
  out.attack.value = 0.004;
  out.release.value = 0.14;
  out.connect(context.destination);
  for (const role of ['voice', 'music', 'effects']) {
    const gain = context.createGain();
    gain.connect(out);
    channels[role] = { gain, playing: new Set(), target: 1 };
  }
  function buffer(key, generate) {
    if (cache.has(key)) return cache.get(key);
    const data = generate();
    const sound = context.createBuffer(data.length, data[0].length, sampleRate);
    data.forEach((samples, channel) => sound.copyToChannel(samples, channel));
    if (key) cache.set(key, sound);
    return sound;
  }
  function play(role, cue, sound, volume, rate = 1, when = context.currentTime, loop = false) {
    const { playing, gain } = channels[role];
    const source = context.createBufferSource();
    source.bubuRole = role;
    source.bubuCue = cue;
    source.buffer = sound;
    source.playbackRate.value = rate;
    source.loop = loop;
    const level = context.createGain();
    level.gain.value = volume;
    source.connect(level);
    level.connect(gain);
    const soundEvent = { source, level, start: when, end: when + sound.duration / rate };
    playing.add(soundEvent);
    source.onended = () => {
      playing.delete(soundEvent);
      source.disconnect();
      level.disconnect();
    };
    source.start(when);
    return soundEvent;
  }
  function fade(role, volume) {
    const bus = channels[role];
    if (bus.target === volume) return;
    bus.target = volume;
    bus.gain.gain.setTargetAtTime(volume, context.currentTime, volume < 0.8 ? 0.037 : 0.24);
  }
  function stop(role) {
    const { playing } = channels[role];
    const now = context.currentTime;
    for (const { source, level } of playing) {
      level.gain.setTargetAtTime(0, now, 0.003);
      source.stop(now + 0.023);
    }
    playing.clear();
  }
  function mouth(actor) {
    const now = context.currentTime;
    for (const { source, start, end, speaker } of channels.voice.playing) {
      if (actor && speaker !== actor) continue;
      if (now < start || now >= end) continue;
      const data = source.buffer.getChannelData(0);
      const cursor = Math.floor((now - start) * source.playbackRate.value * sampleRate);
      let energy = 0;
      for (let i = cursor; i < Math.min(data.length, cursor + 480); i += 3) energy += data[i] * data[i];
      return Math.min(1, Math.sqrt(energy / 160) * 4.4);
    }
    return 0;
  }
  return {
    buffer,
    play,
    fade,
    stop,
    mouth,
    get voicing() {
      return channels.voice.playing.size > 0;
    },
    get busy() {
      // A short exertion should never duck the music or mask the push-off.
      for (const { source } of channels.voice.playing) if (source.bubuCue !== 'hop') return true;
      return false;
    },
  };
}
