import { TAU, smooth } from '../shared/math.js';
import { sampleRate } from './synthesis.js';

// Original 6/8 miniature. Each bar has a bass, three harp tones, and a melody
// written as [sixteenth, note, ...]. Empty bars let the scenery come forward.
const bars = [
  [
    [43, 55, 62, 71],
    [1, 74, 4, 71, 6, 69, 9, 67],
  ],
  [
    [47, 54, 62, 69],
    [2, 66, 6, 69],
  ],
  [
    [48, 55, 64, 71],
    [0, 67, 3, 76, 5, 74, 8, 71],
  ],
  [
    [50, 57, 64, 66],
    [1, 69, 6, 66],
  ],
  [
    [40, 55, 62, 71],
    [0, 67, 4, 71, 6, 74, 8, 79],
  ],
  [
    [47, 54, 62, 69],
    [3, 78, 7, 74, 9, 71],
  ],
  [
    [48, 55, 62, 64],
    [0, 76, 5, 74, 7, 72],
  ],
  [[50, 57, 62, 66], []],
  [
    [45, 55, 60, 64],
    [0, 72, 2, 71, 6, 67, 9, 64],
  ],
  [
    [50, 57, 62, 66],
    [1, 66, 6, 69, 10, 74],
  ],
  [
    [47, 55, 62, 67],
    [3, 71, 5, 74, 9, 79],
  ],
  [
    [40, 55, 62, 71],
    [0, 78, 4, 76],
  ],
  [
    [48, 55, 64, 71],
    [2, 76, 6, 71, 10, 67],
  ],
  [
    [45, 52, 60, 67],
    [0, 69, 4, 72, 6, 76, 9, 74],
  ],
  [
    [50, 57, 62, 66],
    [0, 69, 6, 66, 8, 69],
  ],
  [
    [43, 55, 62, 71],
    [0, 67],
  ],
];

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

export function instrument(name) {
  const [key, attack, decay, partials] = instruments[name];
  const length = Math.round(sampleRate * decay * 4.9);
  const hz = 440 * 2 ** ((key - 69) / 12);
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

// Schedule on the audio clock, never from the accumulated game delta. A slow
// frame skips stale notes rather than queuing a burst of missed downbeats.
export function createScore(play) {
  let next = -1,
    step = 0;
  return function advance(now, { night, rain }, { indoor, mine }) {
    if (next < now - 0.05) {
      next = now + 0.045;
      step = Math.ceil(step / 12) * 12;
    }
    const calm = night || rain > 0.46;
    const tick = mine ? 0.148 : calm ? 0.194 : 0.164;
    while (next < now + 0.46) {
      const bar = Math.floor(step / 12);
      const [chord, melody] = bars[bar % bars.length];
      const phase = step % 12;
      const second = Math.floor(bar / bars.length) % 2;
      function note(name, key, level) {
        play(name, next + (phase % 2 ? 0.012 : 0), level, 2 ** ((key - instruments[name][0]) / 12));
      }
      if (!phase) note('bass', chord[0], 0.066);
      const pattern = second ? [2, 0, 1, 0, 0, 3, 1, 0, 2, 0, 3, 0] : [0, 0, 1, 2, 0, 0, 3, 0, 2, 0, 1, 0];
      if (pattern[phase] && (!calm || phase % 3 !== 1)) {
        note(indoor ? 'felt' : 'harp', chord[pattern[phase]], phase % 3 ? 0.036 : 0.051);
      }
      // On alternate passes, answer the melody with the harp alone every
      // fourth bar, then change register for the second half of the phrase.
      if (!(second && bar % 4 === 1)) {
        for (let i = 0; i < melody.length; i += 2) {
          if (phase === melody[i]) {
            const lower = mine || (second && bar % 16 >= 8) ? 12 : 0;
            note(calm || indoor ? 'celesta' : 'felt', melody[i + 1] - lower, i ? 0.084 : 0.096);
          }
        }
      }
      step++;
      next += tick;
    }
  };
}
