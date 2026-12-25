import { lerp, seed, smooth, TAU } from '../shared/math.js';

export const sampleRate = 24000;

// Pitch and resonance ranges follow the two 12bb introductions. All vowels,
// transitions and pitch gestures below are authored here, with no sampled audio.
const voices = {
  bubu: { pitch: 285, tract: 1.01, speed: 0.97, closure: 0.177, breath: 0.085 },
  yier: { pitch: 365, tract: 1.06, speed: 1.05, closure: 0.2, breath: 0.11 },
  miner: { pitch: 155, tract: 0.82, speed: 0.87, closure: 0.17, breath: 0.04 },
  tailor: { pitch: 238, tract: 0.96, speed: 1.01, closure: 0.21, breath: 0.07 },
  town: { pitch: 215, tract: 0.93, speed: 1.04, closure: 0.2, breath: 0.08 },
  guide: { pitch: 185, tract: 0.89, speed: 0.93, closure: 0.19, breath: 0.06 },
};

// Four resonances (Hz), then relative strength of the second and upper bands.
// Emphasise the front vowel in 一, damp the upper bands with closed/rounded lips.
const formants = {
  a: [1040, 1690, 2960, 4570, 0.58, 0.8],
  e: [770, 2020, 3100, 4660, 0.7, 0.74],
  i: [460, 2740, 3450, 4550, 1.17, 1.1],
  o: [765, 1290, 2870, 4460, 0.48, 0.42],
  u: [510, 1010, 2490, 4190, 0.57, 0.29],
  b: [300, 950, 2110, 3340, 0.42, 0.22],
  m: [370, 1140, 2350, 3760, 0.21, 0.12],
  n: [375, 1570, 2610, 4120, 0.36, 0.18],
  r: [750, 1540, 1910, 4460, 0.61, 0.72],
};

// Each syllable sweeps through three mouth shapes. h adds aspiration, b a lip
// release. Then duration (ms), three relative pitches, level and optional pause.
export const lines = {
  callYier: [
    ['iii', 183, 0.98, 1.12, 1.08, 0.85, 6],
    ['err', 314, 1.08, 1.14, 0.85, 1],
  ],
  callBubu: [
    ['buu', 185, 1.09, 1.14, 0.92, 1, 29],
    ['buu', 266, 0.94, 1.06, 0.95, 0.91],
  ],
  hello: [['hai', 354, 0.97, 1.17, 1.08, 0.91]],
  hop: [['huu', 138, 0.99, 1.05, 0.89, 0.38]],
  bounce: [['iaa', 222, 0.9, 1.22, 0.98, 0.76]],
  delight: [['uau', 340, 0.93, 1.2, 1.07, 0.85]],
  yum: [['mem', 278, 0.94, 1.09, 0.95, 0.76]],
  cheer: [
    ['iaa', 194, 0.93, 1.09, 1.15, 0.87, 24],
    ['huu', 329, 1.21, 1.26, 0.99, 0.93],
  ],
  giggle: [
    ['hei', 146, 1.13, 1.18, 1.03, 0.79, 54],
    ['hei', 199, 1.11, 1.09, 0.89, 0.68],
  ],
  kiss: [['mua', 375, 0.97, 1.07, 1.2, 0.76]],
  spin: [['iou', 428, 0.88, 1.21, 0.83, 0.83]],
  doze: [
    ['mmm', 330, 0.81, 0.88, 0.84, 0.5, 66],
    ['huu', 462, 0.87, 0.81, 0.76, 0.38],
  ],
  cuddle: [['umm', 389, 0.91, 1.04, 0.89, 0.59]],
  sit: [['hoo', 281, 0.98, 0.92, 0.8, 0.6]],
  sigh: [['aai', 390, 1.04, 0.94, 0.78, 0.67]],
};

// Differentiate the resonator output to model radiation from the lips. This
// keeps the low vowels from swamping the other formants with a single tone.
function resonator(bandwidth, weight) {
  const radius = Math.exp((-Math.PI * bandwidth) / sampleRate);
  let prev = 0,
    older = 0;
  return (input, hz) => {
    const feedback = 2 * radius * Math.cos((TAU * hz) / sampleRate);
    const y = (1 - radius) * input + feedback * prev - radius * radius * older;
    const out = (y - older) * weight;
    older = prev;
    prev = y;
    return out;
  };
}

function syllable(samples, [shapes, , from, crest, to, level], profile, noise, puff) {
  const [initial, vowel, ending] = shapes;
  const mid = formants[vowel],
    start = formants[initial] ?? mid,
    end = formants[ending];
  const mouth = new Float64Array(mid.length);
  const filters = [resonator(202, 1), resonator(282, -1.13), resonator(395, 0.54), resonator(513, -0.79)];
  const fricative = initial === 's',
    aspirated = initial === 'h' || fricative,
    burst = initial === 'b';
  const onset = aspirated ? 0.19 : burst ? 0.08 : 0;
  const tilt = 0.043 * noise() - 0.021;
  const turn = 0.29 + 0.17 * noise();
  const vibrato = noise() * TAU;
  let phase = 0,
    jitter = 1,
    shimmer = 1,
    closure = profile.closure,
    hiss = 0,
    last = 0,
    peak = 0,
    energy = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / (samples.length - 1),
      seconds = i / sampleRate;
    const contour = from + (crest - from) * smooth(0, turn, t) + (to - crest) * smooth(turn, 1, t);
    const drift = 0.015 * Math.sin(seconds * TAU * 5.4 + vibrato) + 0.008 * Math.sin(seconds * TAU * 9);
    const pitch = 0.98 + (contour - 1) * 0.9 + tilt + drift;
    const voicing = smooth(onset, onset + 0.12, t);
    const exhale = smooth(0.56, 0.97, t);
    phase += (profile.pitch * pitch * jitter) / sampleRate;
    if (phase >= 1) {
      phase -= 1;
      jitter = 1 + (noise() - 0.5) * (0.034 + 0.038 * exhale);
      shimmer = 0.91 + 0.18 * noise();
      closure = profile.closure * (0.9 + 0.19 * noise() + 0.24 * exhale);
    }
    // A rounded opening and shorter, variable closure produce the harmonics.
    // Let the air escape through the same tract as voicing on the release.
    const opening = phase / 0.53;
    const closing = (phase - 0.53) / closure;
    const pulse =
      closing < 0
        ? Math.sin(Math.PI * opening)
        : closing < 1
          ? (-0.53 * Math.sin(Math.PI * closing)) / closure
          : 0;
    const pressure = voicing * (1 - exhale * 0.68) * shimmer;
    const air = puff
      ? 1.8
      : profile.breath * (1 + 3.8 * exhale) +
        (aspirated ? 0.9 * (1 - voicing) : burst ? 2.2 * Math.exp(-Math.abs(seconds - 0.016) * 175) : 0);
    const previous = hiss;
    hiss += 0.79 * (noise() * 2 - 1 - hiss);
    const sibilant = fricative ? 0.17 * (hiss - previous) * (1 - voicing) : 0;
    const source = pulse * pressure * (puff ? 0.06 : 1);
    const excitation = source + air * hiss;
    // A little aspiration over the upper formants, strongest at lip release.
    const high = (source - last) * 1.72 + air * hiss * (puff ? 0.4 : 1.45);
    last = source;
    const openingTime = smooth(0.03, initial === 'm' ? 0.41 : 0.27, t);
    const rounding = smooth(0.37, 0.85, t);
    for (let k = 0; k < mouth.length; k++) {
      mouth[k] = lerp(start[k], mid[k], openingTime) + (end[k] - mid[k]) * rounding;
    }
    let sample = 0;
    for (let k = 0; k < filters.length; k++) {
      const weight = k === 0 ? 1 : k === 1 ? mouth[4] : mouth[5];
      const hz = mouth[k] * profile.tract * (0.961 + 0.066 * voicing - 0.071 * exhale + drift);
      sample += filters[k](k < 2 ? excitation : high, hz) * weight;
    }
    const amplitude = smooth(0, burst ? 0.025 : 0.11, t) * (1 - smooth(puff ? 0.22 : 0.57, 1, t));
    samples[i] = amplitude * (sample + 0.042 * source + 0.041 * mouth[5] * air * hiss + sibilant);
    peak = Math.max(peak, Math.abs(samples[i]));
    energy += samples[i] ** 2;
  }
  // Match the perceived level of vowels, while retaining headroom for plosives.
  const gain = level * Math.min(0.57 / peak, 0.144 / Math.sqrt(energy / samples.length));
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
}

// Character chatter for devices without local speech. Give familiar names and
// greetings stable vowels and tones. Other syllables are short vocal gestures.
const syllables = {
  布: 'buu4',
  一: 'iii1',
  二: 'err4',
  宝: 'bao3',
  岩: 'ian2',
  叔: 'suu1',
  绒: 'ron2',
  欢: 'han1',
  迎: 'iin2',
  你: 'nii3',
  好: 'hao3',
  我: 'uoo3',
  是: 'srr4',
  来: 'rai2',
  谢: 'sie4',
  雪: 'sie3',
  山: 'san1',
  镇: 'sen4',
  岛: 'bao3',
  啦: 'raa0',
  哦: 'ooo0',
  吗: 'maa0',
  吧: 'baa0',
  呢: 'nee0',
  的: 'bee0',
  了: 'ree0',
  蜜: 'mii4',
};
// Neutral, level, rising, dipping and falling pitch paths, before emphasis.
const tones = [
  [0.99, 0.97, 0.91],
  [1.07, 1.12, 1.11],
  [0.96, 0.93, 1.16],
  [0.93, 0.8, 1],
  [1.13, 1.06, 0.83],
];
const overlap = 26;
function chatter(text, take) {
  const shapes = ['mao', 'hou', 'iai', 'ein', 'hei', 'uan', 'men', 'ouu', 'aai', 'umm', 'nio', 'sun'];
  const pieces = [];
  let duration = 0;
  for (const phrase of text.match(/[^，。！？、：；…,.!?]+[，。！？、：；…,.!?]?/gu) ?? []) {
    const words = phrase.match(/[\p{L}\p{N}]/gu);
    if (!words) continue;
    const id = words.reduce((n, c) => Math.imul(n, 31) + c.codePointAt(0), 0);
    const random = seed(id + 739 * take);
    const count = Math.min(7, 16 - pieces.length, words.length);
    const excited = /[！!]/.test(phrase),
      question = /[？?]/.test(phrase);
    const pause = /[，、,]/.test(phrase) ? 94 : question ? 200 : 167;
    let previous = null;
    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      const word = last ? words.at(-1) : words[i];
      const sound = syllables[word];
      const code = word.codePointAt(0);
      const shape = sound?.slice(0, 3) ?? shapes[code % shapes.length];
      const tone = word === words[i - 1] ? 0 : sound ? Number(sound[3]) : 1 + (code % 4);
      const [from, middle, end] = tones[tone];
      const stress = tone === 0 ? 0.74 : i === 0 || (excited && last) ? 1.08 : 0.96;
      const lift = (excited ? 0.09 : 0.045) - i * 0.017 + (random() - 0.5) * 0.06;
      const release = last && question ? 1.2 : end + lift - (last ? 0.07 : 0);
      pieces.push([
        shape,
        (135 + random() * 46) * stress + (last ? 84 : 0),
        previous === null ? from + lift : lerp(previous, from + lift, 0.56),
        middle + lift,
        release,
        (0.7 + random() * 0.14) * stress,
        last ? pause + random() * 27 : -overlap,
      ]);
      duration += pieces.at(-1)[1] + pieces.at(-1)[6];
      previous = release;
    }
    if (pieces.length >= 16 || duration > 3350) break;
  }
  if (pieces.length) pieces.at(-1)[6] = 0;
  return pieces.length ? pieces : lines.hello;
}

export function synthesize(actor, line, text = '', take = 0) {
  const profile = voices[actor] ?? voices.bubu;
  const noise = seed(27 + profile.pitch + 113 * take);
  const count = (ms) => Math.round((ms * sampleRate) / (1000 * profile.speed));
  const parts = line === 'talk' ? chatter(text, take) : lines[line];
  const length = parts.reduce((n, part) => n + count(part[1]) + count(part[6] ?? 0), 0);
  const samples = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    const size = count(part[1]);
    // Crossfade adjacent syllables through the previous vowel's fading tail.
    const clip = samples.subarray(offset, offset + size);
    const tail = line === 'talk' && offset ? clip.slice(0, count(overlap)) : null;
    syllable(clip, part, profile, noise, line === 'hop');
    if (tail) for (let i = 0; i < tail.length; i++) clip[i] += tail[i];
    offset += size + count(part[6] ?? 0);
  }
  return samples;
}
