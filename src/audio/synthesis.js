import { lerp, seed, smooth, TAU } from '../shared/math.js';

export const sampleRate = 24000;

// The two pitch centres follow the public BoxAudio-0 introductions. All vowels,
// transitions and pitch gestures below are authored here, with no sampled audio.
const voices = {
  bubu: { pitch: 285, tract: 0.98, speed: 0.94, closure: 0.24, breath: 0.061 },
  yier: { pitch: 365, tract: 1.09, speed: 1.04, closure: 0.19, breath: 0.085 },
  miner: { pitch: 155, tract: 0.82, speed: 0.87, closure: 0.17, breath: 0.04 },
  tailor: { pitch: 238, tract: 0.96, speed: 1.01, closure: 0.21, breath: 0.07 },
};

// Four resonances (Hz), then relative strength of the second and upper bands.
// Emphasise the front vowel in 一, damp the upper bands with closed/rounded lips.
const formants = {
  a: [990, 1620, 3100, 4560, 1, 1],
  e: [690, 2180, 3100, 4490, 1.3, 1],
  i: [400, 2740, 3500, 4550, 2.7, 1],
  o: [740, 1180, 2870, 4280, 0.8, 0.55],
  u: [430, 905, 2490, 4060, 0.85, 0.32],
  b: [300, 950, 2110, 3340, 0.42, 0.22],
  m: [335, 1200, 2350, 3760, 0.25, 0.13],
  r: [690, 1560, 1970, 4190, 1, 1.1],
};

// Each syllable sweeps through three mouth shapes. h adds aspiration, b a lip
// release. Then duration (ms), three relative pitches, level and optional pause.
export const lines = {
  callYier: [
    ['iii', 201, 0.92, 1.14, 1.07, 0.85, 15],
    ['err', 354, 1.15, 1.23, 0.76, 1],
  ],
  callBubu: [
    ['buu', 197, 1.1, 1.14, 0.84, 1, 51],
    ['buu', 328, 0.89, 1.09, 1.16, 0.91],
  ],
  hello: [['hai', 354, 0.97, 1.17, 1.08, 0.91]],
  hop: [['hei', 216, 0.91, 1.19, 1.07, 0.72]],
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

// A bank of damped bandpass resonators driven by the same glottal pulse.
function resonator(bandwidth, weight) {
  const radius = Math.exp((-Math.PI * bandwidth) / sampleRate);
  let prev = 0,
    older = 0;
  return (input, hz) => {
    const feedback = 2 * radius * Math.cos((TAU * hz) / sampleRate);
    const y = (1 - radius) * input + feedback * prev - radius * radius * older;
    older = prev;
    prev = y;
    return y * weight;
  };
}

function syllable(samples, [shapes, , from, crest, to, level], profile, noise) {
  const [initial, vowel, ending] = shapes;
  const mid = formants[vowel],
    start = formants[initial] ?? mid,
    end = formants[ending];
  const mouth = new Float64Array(mid.length);
  // Alternating polarity avoids cancellation between neighbouring formants.
  const filters = [resonator(175, 1), resonator(215, -0.8), resonator(280, 0.45), resonator(350, -0.55)];
  const aspirated = initial === 'h',
    burst = initial === 'b';
  const onset = aspirated ? 0.21 : burst ? 0.09 : 0;
  let phase = 0,
    jitter = 1,
    shimmer = 1,
    hiss = 0,
    body = 0,
    previous = 0,
    peak = 0,
    energy = 0;
  const tilt = 0.04 * noise() - 0.02;
  const vibrato = noise() * TAU;
  for (let i = 0; i < samples.length; i++) {
    const t = i / (samples.length - 1),
      seconds = i / sampleRate;
    const contour = from + (crest - from) * smooth(0, 0.38, t) + (to - crest) * smooth(0.38, 1, t);
    const drift = 0.016 * Math.sin(seconds * TAU * 5.4 + vibrato) + 0.004 * Math.sin(seconds * TAU * 12);
    const pitch = 0.97 + (contour - 1) * 0.94 + tilt + drift;
    phase += (profile.pitch * pitch * jitter) / sampleRate;
    if (phase >= 1) {
      phase -= 1;
      jitter = 0.985 + 0.03 * noise();
      shimmer = 0.95 + 0.1 * noise();
    }
    // Derivative of a smooth glottal opening and closing cycle. Equal positive
    // and negative areas avoid the DC step and harsh buzz of a sawtooth pulse.
    const open = 0.53;
    const closing = (phase - open) / profile.closure;
    const pulse =
      closing < 0
        ? Math.sin((Math.PI * phase) / open)
        : closing < 1
        ? (-Math.sin(Math.PI * closing) * open) / profile.closure
        : 0;
    const voicing = smooth(onset, onset + 0.11, t);
    const exhale = smooth(0.62, 1, t);
    const air =
      profile.breath * (1 + 2.3 * exhale) +
      (aspirated ? 0.7 * (1 - voicing) : burst ? 1.55 * Math.exp(-Math.abs(seconds - 0.018) * 178) : 0);
    hiss += 0.65 * (noise() * 2 - 1 - hiss);
    // A small lip-release transient carries the upper formants of /i/ and /r/.
    const snap = closing < 0 || closing > 1 ? 0 : Math.exp(-(((closing - 0.72) * 7) ** 2));
    const excitation = (pulse - 0.76 * (snap - 0.253 * profile.closure)) * voicing * shimmer + air * hiss;
    const opening = smooth(0.03, initial === 'm' ? 0.46 : 0.27, t);
    const rounding = smooth(0.31, 0.88, t);
    for (let k = 0; k < mouth.length; k++) {
      mouth[k] = lerp(start[k], mid[k], opening) + (end[k] - mid[k]) * rounding;
    }
    // Relax the jaw at the tail, even on a held vowel. A quieter fundamental
    // under the resonances keeps high notes warm as the mouth changes shape.
    let sample = 0;
    for (let k = 0; k < filters.length; k++) {
      const weight = k === 0 ? 1 : k === 1 ? mouth[4] : mouth[5];
      const hz = mouth[k] * profile.tract * (0.976 + 0.042 * voicing - 0.052 * exhale);
      sample += filters[k](k === 0 ? excitation : 6 * (excitation - previous), hz) * weight;
    }
    previous = excitation;
    body += 0.18 * (excitation - body);
    const amplitude = smooth(0, burst ? 0.024 : 0.105, t) * (1 - smooth(0.59, 1, t));
    samples[i] = amplitude * (sample + 1.45 * body);
    peak = Math.max(peak, Math.abs(samples[i]));
    energy += samples[i] ** 2;
  }
  // Match the perceived level of vowels, while retaining headroom for plosives.
  const gain = level * Math.min(0.57 / peak, 0.158 / Math.sqrt(energy / samples.length));
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
}

// Compact, text-driven vocal gestures for devices without local Mandarin TTS.
// This is expressive character chatter, not a pronunciation dictionary.
function chatter(text) {
  const shapes = ['mao', 'hou', 'iai', 'eim', 'hei', 'uau', 'mem', 'buu', 'aai', 'umm'];
  const pieces = [];
  for (const phrase of text.match(/[^，。！？、,.!?]+[，。！？、,.!?]?/gu) ?? []) {
    const words = phrase.replace(/[^\p{L}\p{N}]/gu, '');
    if (!words) continue;
    const id = Array.from(words).reduce((n, c) => Math.imul(n, 31) + c.codePointAt(0), 0);
    const random = seed(id);
    const count = Math.min(6, Math.ceil(words.length / 2) + 1);
    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      const rise = last && /[？?]/.test(phrase);
      const head =
        i < 2 && words.startsWith('布布')
          ? 'buu'
          : i < 2 && words.startsWith('一二')
          ? ['iii', 'err'][i]
          : null;
      const crest = 0.97 + random() * 0.23 - i * 0.025;
      pieces.push([
        head ?? shapes[Math.floor(random() * shapes.length)],
        113 + random() * 42 + (last ? 79 : 0),
        crest - 0.1,
        crest,
        rise ? 1.24 : last ? 0.79 : crest - 0.08,
        0.68 + random() * 0.2,
        last ? 126 : 8,
      ]);
    }
    if (pieces.length >= 13) break;
  }
  return pieces.length ? pieces : lines.hello;
}

export function synthesize(actor, line, text = '', take = 0) {
  const profile = voices[actor] ?? voices.bubu;
  const noise = seed(27 + profile.pitch + 113 * take);
  const count = (ms) => Math.round((ms * sampleRate) / (1000 * profile.speed));
  const parts = line === 'talk' ? chatter(text) : lines[line];
  const length = parts.reduce((n, part) => n + count(part[1]) + count(part[6] ?? 0), 0);
  const samples = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    const size = count(part[1]);
    syllable(samples.subarray(offset, offset + size), part, profile, noise);
    offset += size + count(part[6] ?? 0);
  }
  return samples;
}
