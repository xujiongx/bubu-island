import { TAU, seed, smooth } from '../shared/math.js';
import { sampleRate } from './synthesis.js';

// Reference envelopes from Luanti's minetest_game/mods/default/sounds:
// Mito551's grass, dirt, gravel and wood steps, AGFX's water, sofar's chests,
// mypantsfelldown's metal steps and Iwan Gabovitch's metal impacts.
// Only noise and resonators are used here. Times below are in milliseconds.
const ms = sampleRate / 1000;

export function foley(name, take = 0, surface = 'path') {
  const random = seed(733 + take * 2779 + name.charCodeAt(0) * 103);
  const layers = [];
  function layer(start, attack, decay, hz, bandwidth, level) {
    const pan = (random() - 0.5) * (hz > 900 ? 0.31 : 0.09);
    const length = Math.ceil(ms * (attack + 5 * decay));
    const offset = Math.round(start * ms);
    layers.push({ start: offset, length, attack: attack * ms, decay, hz, bandwidth, level, pan });
  }
  function scatter(start, spread, count, hz, level) {
    for (let i = 0; i < count; i++) {
      const pitch = hz * (0.66 + 0.69 * random());
      const delay = start + random() * spread;
      layer(delay, 0.6 + 2 * random(), 2 + 8 * random(), pitch, pitch * 0.56, level * random());
    }
  }
  function contact(material, at, level) {
    const roll = 33 + 38 * random();
    // Low pad compression, then a lighter toe release. The board has a short
    // hollow knock around 450 Hz, the path's grit peaks later, grass trails off.
    layer(at, 5, 17, 176, 161, 0.55 * level);
    layer(at + roll, 5, 13, 301, 282, 0.26 * level);
    if (material === 'wood') {
      layer(at, 2, 7, 418 + 53 * random(), 161, 1.04 * level);
      layer(at, 1, 6, 723, 280, 0.52 * level);
      layer(at + roll, 2, 9, 510, 262, 0.39 * level);
    } else if (material === 'grass') {
      layer(at, 31, 50, 1990, 1670, 0.31 * level);
      layer(at + roll, 32, 43, 4270, 2740, 0.23 * level);
      scatter(at + 4, 147, 23, 4620, 0.24 * level);
    } else if (material === 'sand') {
      // Grains slide back over the heel after the weight rolls onto the toes.
      layer(at, 18, 39, 850, 770, 0.44 * level);
      layer(at + roll, 34, 49, 2860, 1830, 0.26 * level);
      scatter(at + roll, 147, 31, 3700, 0.15 * level);
    } else if (material === 'snow') {
      layer(at, 16, 26, 920, 730, 0.46 * level);
      layer(at + roll, 14, 29, 1620, 730, 0.39 * level);
      scatter(at + 7, 84, 33, 4300, 0.46 * level);
    } else if (material === 'mud') {
      layer(at, 11, 18, 388, 233, 0.71 * level);
      layer(at + roll, 28, 38, 620, 376, 0.48 * level);
      layer(at + roll + 39, 4, 17, 916, 119, 0.38 * level);
      scatter(at + 17, 107, 17, 1490, 0.34 * level);
    } else if (material === 'stone') {
      layer(at, 1, 9, 718, 352, 0.8 * level);
      layer(at + 4, 2, 14, 2090, 617, 0.47 * level);
      layer(at + roll, 1, 11, 870, 380, 0.47 * level);
      layer(at + 92, 12, 39, 505, 370, 0.16 * level);
    } else {
      layer(at, 7, 21, 673, 542, 0.39 * level);
      layer(at + roll, 11, 22, 1340, 830, 0.56 * level);
      scatter(at + 6, 103, 15, 2200, 0.29 * level);
    }
  }
  switch (name) {
    case 'grass':
    case 'path':
    case 'wood':
    case 'sand':
    case 'snow':
    case 'stone':
    case 'mud':
      contact(name, 0, 1);
      break;
    case 'land':
      contact(surface, 0, 0.83);
      contact(surface, 25 + 24 * random(), 0.53);
      layer(6, 12, 31, 131, 113, 0.85);
      layer(78, 27, 32, 823, 872, 0.21);
      break;
    case 'jump':
      contact(surface, 0, 0.46);
      layer(21, 44, 34, 704, 658, 0.35);
      layer(57, 39, 22, 1622, 1610, 0.18);
      break;
    case 'climb':
      layer(0, 17, 24, 923, 901, 0.42);
      layer(38, 7, 13, 338, 229, 0.63);
      scatter(16, 81, 14, 1950, 0.25);
      break;
    case 'splash':
      layer(0, 25, 58, 597, 642, 0.61);
      layer(44, 21, 60, 1850, 2180, 0.42);
      scatter(14, 197, 42, 1260, 0.78);
      scatter(42, 233, 30, 2900, 0.45);
      break;
    case 'door':
      layer(0, 5, 24, 970, 710, 0.58);
      layer(29, 73, 38, 417, 128, 0.21);
      layer(146, 5, 31, 179, 92, 0.65);
      layer(158, 4, 21, 490, 276, 0.53);
      scatter(0, 38, 6, 2520, 0.37);
      break;
    case 'crate':
      contact('wood', 0, 0.88);
      layer(4, 3, 24, 144, 91, 0.78);
      scatter(36, 46, 9, 720, 0.35);
      break;
    case 'ball':
      layer(0, 4, 18, 162, 51, 0.94);
      layer(4, 3, 12, 367, 142, 0.49);
      layer(0, 1, 5, 998, 795, 0.45);
      break;
    case 'hook':
      // Rope unspooling under four successively lighter ratchet clicks.
      layer(0, 32, 53, 987, 940, 0.19);
      for (let i = 0; i < 4; i++) {
        layer(48 * i, 1, 8, 586, 176, 0.6 - i * 0.09);
        layer(48 * i + 5, 1, 5, 1960, 328, 0.29 - i * 0.05);
      }
      break;
    case 'ore':
      layer(0, 1, 13, 202, 137, 0.76);
      layer(1, 1, 15, 570, 205, 0.79);
      layer(4, 1, 51, 1511, 15, 0.24);
      layer(4, 1, 27, 2486, 32, 0.13);
      scatter(6, 34, 7, 3740, 0.32);
      break;
    case 'drop':
      layer(0, 2, 15, 228, 140, 0.73);
      layer(3, 3, 13, 560, 310, 0.85);
      layer(79, 2, 12, 422, 153, 0.51);
      scatter(71, 45, 8, 1517, 0.44);
      break;
    case 'open':
    case 'close':
      layer(0, 14, 22, 1400, 1342, 0.3);
      layer(name === 'open' ? 0 : 55, 3, 12, 555, 277, 0.74);
      break;
    case 'switch':
    case 'photo':
      layer(0, 1, 5, 1380, 711, 0.38);
      layer(name === 'photo' ? 65 : 24, 2, 8, 731, 466, 0.75);
      scatter(0, name === 'photo' ? 100 : 24, 8, 2530, 0.29);
      break;
    default:
      throw new RangeError('Unknown foley cue ' + name);
  }
  const n = Math.max(...layers.map(({ start, length }) => start + length));
  const left = new Float32Array(n),
    right = new Float32Array(n);
  for (const { start, length, attack, decay, hz, bandwidth, level, pan } of layers) {
    // Drive each band with independent noise. Equalise power across bandwidths
    // so the low impacts stay present under the much broader friction layers.
    const radius = Math.exp((-Math.PI * bandwidth) / sampleRate);
    const feedback = 2 * radius * Math.cos((TAU * hz) / sampleRate);
    const input = level * Math.sqrt(1 - radius);
    const release = Math.exp(-1 / (ms * decay));
    let prev = 0,
      older = 0,
      env = 1;
    for (let i = 0; i < length; i++) {
      const value = input * (random() * 2 - 1) + feedback * prev - radius * radius * older;
      if (i > attack) env *= release;
      const sample = (value - older) * env * smooth(0, attack, i) * smooth(length - 1, length * 0.82, i);
      left[start + i] += sample * (1 - pan);
      right[start + i] += sample * (1 + pan);
      older = prev;
      prev = value;
    }
  }
  let peak = 0,
    energy = 0;
  for (let i = 0; i < n; i++) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    energy += (left[i] ** 2 + right[i] ** 2) / 2;
  }
  const gain = Math.min(0.53 / peak, 0.051 / Math.sqrt(energy / (0.2 * sampleRate)));
  for (let i = 0; i < n; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
  return [left, right];
}
