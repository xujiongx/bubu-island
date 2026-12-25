import { lerp, seed, smooth, TAU } from '../shared/math.js';

export const sampleRate = 24000;

// The two pitch centres follow the public BoxAudio-0 introductions. All vowels,
// transitions and pitch gestures below are authored here, with no sampled audio.
const voices = {
  bubu: { pitch: 285, tract: 1, speed: 1, closure: 0.16, breath: 0.036 },
  yier: { pitch: 365, tract: 1.09, speed: 1.09, closure: 0.13, breath: 0.055 },
};

// Four resonances (Hz), then relative strength of the second and upper bands.
// Emphasise the front vowel in 一, damp the upper bands with closed/rounded lips.
const formants = {
  a: [990, 1620, 3100, 4560, 1, 1],
  e: [690, 2180, 3100, 4490, 1.3, 1],
  i: [399, 2860, 3630, 4550, 2.9, 1.3],
  o: [740, 1180, 2870, 4280, 0.8, 0.55],
  u: [455, 858, 2490, 4060, 0.88, 0.32],
  b: [305, 760, 2110, 3340, 0.58, 0.55],
  m: [335, 1200, 2350, 3760, 0.25, 0.13],
  r: [690, 1560, 1970, 4190, 1, 1.1],
};

// Each syllable sweeps through three mouth shapes. h adds aspiration, b a lip
// release. Then duration (ms), three relative pitches, level and optional pause.
export const lines = {
  callYier: [['iii', 215, 1.02, 1.13, 1.08, 0.84, 26], ['err', 335, 1.16, 1.21, 0.82, 1]],
  callBubu: [['buu', 216, 1.16, 1.09, 0.84, 1, 63], ['buu', 292, 0.96, 1.13, 1.02, 0.93]],
  hello: [['hai', 354, 0.97, 1.17, 1.08, 0.91]],
  hop: [['hei', 216, 0.91, 1.19, 1.07, 0.72]],
  bounce: [['iaa', 222, 0.9, 1.22, 0.98, 0.76]],
  delight: [['uau', 340, 0.93, 1.2, 1.07, 0.85]],
  yum: [['mem', 278, 0.94, 1.09, 0.95, 0.76]],
  cheer: [['iaa', 194, 0.93, 1.09, 1.15, 0.87, 24], ['huu', 329, 1.21, 1.26, 0.99, 0.93]],
  giggle: [['hei', 146, 1.13, 1.18, 1.03, 0.79, 54], ['hei', 199, 1.11, 1.09, 0.89, 0.68]],
  kiss: [['mua', 375, 0.97, 1.07, 1.2, 0.76]],
  spin: [['iou', 428, 0.88, 1.21, 0.83, 0.83]],
  doze: [['mmm', 330, 0.81, 0.88, 0.84, 0.5, 66], ['huu', 462, 0.87, 0.81, 0.76, 0.38]],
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
    previous = 0,
    older = 0,
    peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / (samples.length - 1),
      seconds = i / sampleRate;
    const attack = smooth(0, 0.39, t),
      release = smooth(0.39, 1, t);
    const contour = from + (crest - from) * attack + (to - crest) * release;
    const pitch = 0.97 + (contour - 1) * 0.92;
    const drift = 0.009 * Math.sin(seconds * TAU * 5.7) + 0.004 * Math.sin(seconds * TAU * 13);
    phase += (profile.pitch * (pitch + drift) * jitter) / sampleRate;
    if (phase >= 1) {
      phase -= 1;
      jitter = 1 + 0.012 * (noise() - 0.5);
    }
    // A slow opening and faster closure give a soft, voiced source. Filter the
    // exhaled air through the same mouth shape, including the unvoiced onset.
    const closing = (phase - 0.51) / profile.closure;
    const pulse = closing < 0
      ? Math.sin((Math.PI * phase) / 0.51)
      : -4 * (closing < 1 ? closing * closing : Math.exp((1 - closing) * 5));
    const voicing = smooth(onset, onset + 0.09, t);
    const air = profile.breath + (aspirated ? 0.82 * (1 - voicing) : burst ? 1.2 * Math.exp(-t * 38) : 0);
    const excitation = pulse * voicing + air * (noise() * 2 - 1);
    const opening = smooth(0.03, initial === 'm' ? 0.46 : 0.3, t),
      rounding = smooth(0.39, 0.87, t);
    for (let k = 0; k < mouth.length; k++) {
      mouth[k] = lerp(start[k], mid[k], opening) + (end[k] - mid[k]) * rounding;
    }
    let sample = 0;
    for (let k = 0; k < filters.length; k++) {
      const weight = k === 0 ? 1 : k === 1 ? mouth[4] : mouth[5];
      sample += filters[k](excitation - older, mouth[k] * profile.tract) * weight;
    }
    older = previous;
    previous = excitation;
    const amplitude = smooth(0, burst ? 0.013 : 0.1, t) * (1 - smooth(0.65, 1, t));
    samples[i] = amplitude * sample;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const gain = (level * 0.55) / Math.max(peak, 0.01);
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
}

export function synthesize(actor, line) {
  const profile = voices[actor];
  const noise = seed(27 + profile.pitch);
  const count = (ms) => Math.round((ms * sampleRate) / (1000 * profile.speed));
  const length = lines[line].reduce((n, part) => n + count(part[1]) + count(part[6] ?? 0), 0);
  const samples = new Float32Array(length);
  let offset = 0;
  for (const part of lines[line]) {
    const size = count(part[1]);
    syllable(samples.subarray(offset, offset + size), part, profile, noise);
    offset += size + count(part[6] ?? 0);
  }
  return samples;
}
