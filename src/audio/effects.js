import { TAU, seed, smooth } from '../shared/math.js';
import { bridges, road, shore } from '../world/land.js';
import { isletGround } from '../world/isletGround.js';
import { harbor, landing } from '../world/locations.js';
import { sampleRate } from './synthesis.js';
import { foley } from './foley.js';

// Layer a pitched transient with friction, a second impact, and/or a ringing
// overtone. Times in seconds, frequencies in Hz. No downloaded audio assets.
const gestures = {
  map: (tone, air) => {
    air(0, 0.15, 0.52, 0.46);
    air(0.064, 0.19, 0.35, 0.29);
  },
  honey: (tone) => {
    tone(0, 0.106, 590, 1080, 0.29);
    tone(0.063, 0.51, 1318, 1319, 0.22);
    tone(0.153, 0.61, 1760, 1761, 0.14);
  },
  travel: (tone, air) => {
    air(0, 0.51, 0.28, 0.13);
    [659, 987, 1175].forEach((hz, i) => tone(0.094 * i, 0.76, hz, hz + 1, 0.175));
  },
  win: (tone) => [494, 587, 880, 1175].forEach((hz, i) => tone(0.075 * i, 0.52, hz, hz, 0.184)),
  bird: (tone) => {
    tone(0, 0.15, 1930, 3150, 0.21);
    tone(0.19, 0.12, 2890, 1840, 0.13);
    tone(0.395, 0.19, 2560, 2960, 0.18);
  },
  cricket: (tone) => {
    for (let i = 0; i < 5; i++) tone(i * 0.064, 0.045, 3280, 3310, 0.15);
  },
  chime: (tone) => {
    tone(0, 1.65, 880, 880, 0.18);
    tone(0.19, 1.58, 1318, 1319, 0.13);
  },
  drip: (tone) => {
    tone(0, 0.083, 600, 1100, 0.23);
    tone(0.025, 0.312, 988, 988, 0.047);
  },
};

export function effect(name, take = 0, surface) {
  if (!gestures[name]) return foley(name, take, surface);
  const random = seed(925);
  const layers = [];
  const tone = (...args) => layers.push(args);
  const air = (delay, len, level, filter) => layers.push([delay, len, 0, 0, level, filter]);
  gestures[name](tone, air, random);
  const length = Math.ceil(Math.max(...layers.map(([delay, len]) => delay + len)) * sampleRate);
  return [-1, 1].map((side) => {
    const data = new Float32Array(length);
    for (const [delay, len, from, to, level, filter] of layers) {
      let low = 0,
        rumble = 0;
      const n = Math.round(len * sampleRate),
        start = Math.floor(delay * sampleRate);
      for (let i = 0; i < n; i++) {
        const t = i / sampleRate,
          u = i / (n - 1);
        const env = smooth(0, Math.min(len * 0.11, 0.009), t) * Math.exp(-3.85 * u) * smooth(1, 0.74, u);
        let value;
        if (filter) {
          low += filter * (random() * 2 - 1 - low);
          rumble += 0.04 * (low - rumble);
          value = low - rumble;
        } else value = Math.sin(TAU * t * (from + (to - from) * u * 0.5) * (1 + side * 0.00045));
        data[start + i] += level * env * value;
      }
    }
    return data;
  });
}

// Independent coloured noise per ear. Crossfade at the loop seam, so the
// continuously running wind and surf do not click or periodically go silent.
export function ambience(name) {
  const rain = name === 'rain',
    surf = name === 'surf';
  const duration = rain ? 3.89 : surf ? 6.29 : 5.41;
  const n = Math.round(duration * sampleRate),
    overlap = Math.round(0.23 * sampleRate);
  const random = seed(7500 + n);
  return [-1, 1].map((side) => {
    const data = new Float32Array(n);
    let breeze = 0,
      low = 0,
      distant = 0,
      drip = 0;
    for (let i = 0; i < n + overlap; i++) {
      const t = i / sampleRate;
      const white = random() * 2 - 1;
      breeze += 0.036 * (white - breeze);
      low += 0.17 * (white - low);
      distant += 0.009 * (breeze - distant);
      const swell = 0.57 + 0.28 * Math.sin(t * 1.94) + 0.14 * Math.sin(5.1 * t + side * 0.25);
      let value;
      if (rain) {
        drip = random() < 0.002 ? 0.33 + 0.36 * random() : drip * 0.994;
        value = 0.73 * ((0.15 + drip) * white + 0.68 * low + 0.52 * breeze);
      } else if (surf) value = (0.21 * low + 0.86 * breeze - 0.8 * distant) * (0.53 + swell);
      else value = (breeze - distant) * swell;
      if (i < n) data[i] = value;
      else data[i - n] += (value - data[i - n]) * smooth(overlap, 0, i - n);
    }
    return data;
  });
}

export function environment({ x, z, sailing, swim, realm }, { night, rain, wind }, { indoor, mine }) {
  if (realm === 'mountain') return { wind: 0.145, rain: 0, surf: 0, accent: null };
  if (realm === 'town') return { wind: 0.073, rain: 0, surf: 0, accent: night ? 'cricket' : 'chime' };
  const water = sailing || swim ? 1 : smooth(11, 0, x > 106 ? isletGround(x, z) * 8 : shore(x, z));
  const shelter = mine ? 0 : indoor ? 0.16 : 1;
  return {
    wind: mine ? 0.047 : (0.069 + 0.11 * wind) * shelter,
    rain: (indoor ? 0.022 : mine ? 0 : 0.078) * rain,
    surf: water * 0.105 * shelter,
    accent: mine
      ? 'drip'
      : indoor
        ? null
        : rain > 0.35
          ? 'drip'
          : night
            ? 'cricket'
            : wind > 0.51
              ? 'chime'
              : 'bird',
  };
}

export function footstep({ x, z, swim, climbing, realm }, { indoor }) {
  if (climbing) return 'climb';
  if (realm) return realm === 'town' ? 'path' : 'grass';
  if (swim) return 'splash';
  if (
    indoor ||
    bridges.some((b) => Math.abs(x - b.x) < b.w && Math.abs(z - b.z) < b.half) ||
    (Math.abs(z - harbor.z) < 1.65 &&
      ((x >= harbor.from && x <= harbor.to) || (x >= landing.to && x <= landing.from)))
  )
    return 'wood';
  return x > 106 || road(x, z) < 0 ? 'path' : 'grass';
}
