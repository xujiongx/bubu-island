import { TAU, seed, smooth } from '../shared/math.js';
import { sampleRate } from './synthesis.js';
import { themes } from './themes.js';

// Base pitch, attack, decay, and inharmonic partials. Higher harmonics decay
// first. Slight differences in the two soundboards widen the stereo image.
const instruments = {
  felt: [
    71,
    0.014,
    0.59,
    [
      [2.002, 0.37],
      [3.009, 0.21],
      [5.03, 0.075],
    ],
  ],
  harp: [
    62,
    0.009,
    0.42,
    [
      [2, 0.31],
      [3.01, 0.28],
      [4.012, 0.12],
      [6.016, 0.051],
    ],
  ],
  celesta: [
    74,
    0.018,
    0.72,
    [
      [2.013, 0.23],
      [3.98, 0.135],
      [5.36, 0.042],
    ],
  ],
  lute: [
    69,
    0.004,
    0.38,
    [
      [1.994, 0.47],
      [3.008, 0.25],
      [4.024, 0.26],
      [5.05, 0.13],
      [7.09, 0.12],
    ],
  ],
  marimba: [
    62,
    0.005,
    0.29,
    [
      [3.98, 0.42],
      [9.91, 0.09],
      [13.45, 0.034],
    ],
  ],
  glass: [
    74,
    0.025,
    0.92,
    [
      [1.006, 0.22],
      [2.69, 0.105],
      [5.09, 0.04],
    ],
  ],
  flute: [71, 0.071, 0.38],
  viola: [60, 0.163, 0.74],
  bass: [
    45,
    0.047,
    0.66,
    [
      [2, 0.52],
      [3, 0.21],
      [4.04, 0.12],
    ],
  ],
};

// A curved pitch attack and delayed vibrato distinguish sustained voices
// from the struck strings. Each ear gets its own breath / bow noise.
function sustained(name, hz, attack, decay, length) {
  const bow = name === 'viola';
  const noise = seed(5722);
  return [-1, 1].map((side) => {
    const data = new Float32Array(length);
    let phase = 0,
      air = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const bend = -0.017 * Math.exp(-38 * t) + 0.0046 * smooth(0.08, 0.29, t) * Math.sin(32 * t);
      phase += (TAU * hz * (1 + bend + side * 0.00076)) / sampleRate;
      air += (0.5 * (noise() - 0.5) - air) * 0.59;
      const body = Math.sin(phase) + 0.17 * Math.sin(3 * phase);
      const colour = bow
        ? 0.43 * Math.sin(2 * phase) + 0.12 * Math.sin(4 * phase) + 0.081 * Math.sin(5 * phase)
        : 0.081 * Math.sin(2 * phase);
      const env = smooth(0, attack, t) * Math.exp(-t / decay) * smooth(length - 1, length * 0.67, i);
      data[i] = 0.51 * env * (body + colour + air * (0.11 + 0.32 * Math.exp(-16 * t)));
    }
    return data;
  });
}

export function instrument(name) {
  const [key, attack, decay, partials] = instruments[name];
  const length = Math.round(sampleRate * decay * 4.9);
  const hz = 440 * 2 ** ((key - 69) / 12);
  if (!partials) return sustained(name, hz, attack, decay, length);
  return [-1, 1].map((side) => {
    const data = new Float32Array(length);
    // One second-order resonator per partial keeps initialization off the
    // trigonometric hot path when the player first unlocks audio.
    const modes = [
      [1, 0.78, 1],
      [1 + side * 0.0017, 0.22, 1],
      ...partials.map(([ratio, level]) => [ratio + side * 0.0027, level, 1 + ratio * 0.8]),
    ];
    for (const [ratio, level, damping] of modes) {
      const angle = (TAU * hz * ratio) / sampleRate;
      const radius = Math.exp(-damping / (sampleRate * decay));
      const a = 2 * radius * Math.cos(angle),
        b = radius * radius;
      let prev = 0,
        next = level * radius * Math.sin(angle);
      for (let i = 1; i < length; i++) {
        data[i] += next;
        const last = next;
        next = a * next - b * prev;
        prev = last;
      }
    }
    for (let i = 0; i < length; i++) {
      data[i] *= 0.56 * smooth(0, attack * sampleRate, i) * smooth(length - 1, length - 1000, i);
    }
    return data;
  });
}

// Schedule on the audio clock. A missed beat skips to the next bar, and a
// region change waits for a downbeat. Remember each tune's place so walking
// back and forth along a border never replays the same opening over and over.
export function createScore(play) {
  const progress = new Map();
  let next = -1,
    phase = 0,
    theme,
    bar,
    entering,
    tick;
  return function advance(now, weather, { indoor, mine }) {
    if (next < now - 0.05) {
      next = now + 0.045;
      phase = 0;
    }
    const { night = 0, rain = 0, snow = 0, dust = 0, biome, season } = weather;
    const target = indoor || mine || !Object.hasOwn(themes, biome) ? themes.meadow : themes[biome];
    const calm = Math.max(+night * 0.87, rain, snow * 0.8, dust);
    while (next < now + 0.46) {
      if (!phase) {
        entering = !!theme && theme !== target;
        theme = target;
        bar = progress.get(theme) ?? 0;
        progress.set(theme, bar + 1);
      }
      const [chord, melody] = theme.bars[bar % theme.bars.length];
      const pass = Math.floor(bar / theme.bars.length) % 4;
      const pulse = mine ? 0.148 : theme.tick + calm * 0.027;
      tick = tick ? tick + (pulse - tick) * 0.26 : pulse;
      function note(name, key, level) {
        if (level < 0.002) return;
        const fade = entering ? 0.58 + 0.42 * smooth(0, 7, phase) : 1;
        const rate = 2 ** ((key - instruments[name][0]) / 12);
        play(name, next + (phase % 2 ? 0.012 : 0), level * fade, rate);
      }
      if (!phase) note('bass', chord[0], 0.066);
      const pick = theme.patterns[pass % 2][phase];
      if (pick !== '.' && !(calm > 0.46 && phase % 3 === 1)) {
        note(indoor ? 'felt' : theme.backing, chord[pick], (phase % 3 ? 0.036 : 0.051) * (1 - 0.21 * calm));
      }
      // Leave spaces for the landscape. On the third statement the two
      // instruments trade places before the final lower-register response.
      if (!(pass % 2 && bar % 4 === 1)) {
        for (let i = 0; i < melody.length; i += 2) {
          if (phase !== melody[i]) continue;
          const lower = mine || (pass === 3 && melody[i + 1] >= 71);
          const lead = pass === 2 ? theme.backing : theme.lead;
          const voice = indoor || (calm > 0.46 && lead === 'felt') ? 'celesta' : lead;
          note(voice, melody[i + 1] - (lower ? 12 : 0), (i ? 0.084 : 0.096) * (1 - 0.24 * calm));
        }
      }
      if (!indoor && !mine) {
        // Weather supplies adjacent season weights during a change of season.
        const weight = (id) => weather[id] ?? +(season === id);
        const room = 1 - 0.67 * calm;
        if (phase === 3 || phase === 9) {
          note('marimba', chord[phase === 3 ? 1 : 2], 0.038 * weight('summer') * room);
        }
        if (phase === 1) note('viola', chord[bar % 2 ? 2 : 1], 0.044 * weight('autumn'));
        if (phase === 7) note('flute', chord[2] + 12, 0.034 * weight('spring') * room);
        if (phase === 9) note('glass', chord[3] + 12, 0.026 * weight('winter'));
      }
      phase = (phase + 1) % 12;
      next += tick;
    }
  };
}
