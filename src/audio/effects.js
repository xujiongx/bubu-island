import { TAU, seed, smooth } from '../shared/math.js';
import { causeway } from '../world/frontier.js';
import { bridges, road, shore } from '../world/land.js';
import { isletGround } from '../world/isletGround.js';
import { harbor, landing } from '../world/locations.js';
import { sampleRate } from './synthesis.js';
import { foley } from './foley.js';

// Layer a pitched transient with friction, a second impact, and/or a ringing
// overtone. Times in seconds, frequencies in Hz. No downloaded audio assets.
const gestures = {
  latch: (tone, air) => {
    air(0, 0.061, 0.45, 0.49);
    tone(0.004, 0.095, 378, 126, 0.226);
    air(0.064, 0.091, 0.47, 0.314);
    tone(0.064, 0.191, 176, 68, 0.353);
  },
  ignition: (tone, air) => {
    for (let i = 0; i < 4; i++) {
      const at = i * 0.088 - 0.008 * i * i;
      air(at, 0.114, 0.385, 0.17);
      tone(at, 0.098, 94 + 14 * i, 53 + 20 * i, 0.27);
    }
    tone(0.155, 0.289, 69, 201, 0.342);
    tone(0.159, 0.208, 155, 350, 0.116);
  },
  release: (tone, air) => {
    air(0, 0.126, 0.51, 0.47);
    tone(0.008, 0.147, 294, 148, 0.165);
    air(0.04, 0.25, 0.317, 0.26);
  },
  brake: (tone, air) => {
    air(0, 0.25, 0.432, 0.56);
    tone(0.008, 0.186, 891, 429, 0.116);
    tone(0.027, 0.197, 876, 415, 0.068);
    tone(0.149, 0.186, 202, 71, 0.293);
    air(0.149, 0.13, 0.343, 0.21);
  },
  slash: (tone, air) => {
    for (let i = 0; i < 5; i++) air(0.018 * i, 0.138, 0.18 + 0.15 * Math.sin(i * 0.79), 0.136 + 0.092 * i);
    tone(0.023, 0.172, 293, 71, 0.166);
    tone(0.059, 0.164, 142, 39, 0.175);
    air(0.094, 0.18, 0.291, 0.349);
  },
  arrow: (tone, air) => {
    air(0, 0.087, 0.352, 0.56);
    for (let h = 1; h <= 4; h++) tone(0.004, 0.217 / h, 432 * h, 184 * h, 0.258 / h);
    air(0.049, 0.313, 0.329, 0.304);
    tone(0.077, 0.256, 1351, 839, 0.039);
  },
  hit: (tone, air) => {
    air(0, 0.094, 0.453, 0.58);
    tone(0.001, 0.115, 345, 76, 0.269);
    tone(0.018, 0.156, 132, 49, 0.278);
    air(0.029, 0.159, 0.315, 0.21);
  },
  burn: (tone, air, random) => {
    air(0, 0.512, 0.543, 0.093);
    tone(0.027, 0.29, 128, 66, 0.18);
    for (let i = 0; i < 11; i++) {
      const at = i * 0.032 + random() * 0.029;
      air(at, 0.037, 0.241, 0.45);
      tone(at, 0.043, 216 + random() * 395, 110, 0.093);
    }
  },
  freeze: (tone, air, random) => {
    air(0, 0.223, 0.294, 0.71);
    for (let i = 0; i < 6; i++) {
      const at = i * 0.034 + random() * 0.022,
        hz = 1168 + random() * 1827;
      tone(at, 0.258, hz, hz + 21, 0.107);
      air(at, 0.042, 0.161, 0.58);
    }
  },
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
  thrush: (tone) => {
    tone(0, 0.21, 1810, 2380, 0.17);
    tone(0.24, 0.13, 2520, 1820, 0.16);
    for (let i = 0; i < 4; i++) tone(0.48 + i * 0.075, 0.08, 2100, 2550, 0.12);
    tone(0.96, 0.29, 1630, 1290, 0.09);
  },
  gull: (tone, air) => {
    for (const h of [1, 2, 3]) {
      tone(0, 0.22, 740 * h, 1210 * h, 0.12 / h);
      tone(0.12, 0.52, 1010 * h, 560 * h, 0.17 / h);
      tone(0.63, 0.37, 1140 * h, 660 * h, 0.11 / h);
    }
    air(0.08, 0.5, 0.085, 0.24);
  },
  frog: (tone, air) => {
    for (const at of [0, 0.47]) {
      air(at, 0.22, 0.11, 0.13);
      for (let i = 0; i < 8; i++) {
        const hz = 410 + 102 * Math.sin(i * 0.48);
        tone(at + i * 0.03, 0.043, hz, hz - 52, 0.17);
        tone(at + i * 0.03, 0.048, hz * 2, hz * 1.88, 0.083);
      }
    }
  },
  echo: (tone) => {
    for (const [delay, gain] of [
      [0, 1],
      [0.17, 0.42],
      [0.38, 0.19],
      [0.58, 0.095],
    ]) {
      tone(delay, 0.085, 410, 1240, 0.2 * gain);
      tone(delay + 0.03, 0.79, 890, 891, 0.07 * gain);
    }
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

const durations = { wind: 5.41, rain: 3.89, surf: 6.29, leaves: 4.17, drift: 5.83, hollow: 6.73 };
export const ambientLayers = Object.keys(durations);

// Independent coloured noise per ear. Crossfade at the loop seam, so the
// continuously running wind and surf do not click or periodically go silent.
export function ambience(name) {
  const rain = name === 'rain',
    surf = name === 'surf';
  const duration = durations[name];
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
      else if (name === 'leaves') {
        drip = random() < 0.00079 ? 0.19 + 0.24 * random() : drip * 0.9983;
        value = ((low - breeze) * 0.52 + (white - low) * drip) * swell;
      } else if (name === 'drift') {
        // A broad gust, an airy whistle and the high hiss of windblown grains.
        const whistle = Math.sin(TAU * t * 336 + 11 * Math.sin(2.3 * t + side * 0.3));
        value = (0.37 * (low - breeze) + 0.09 * white + 0.047 * whistle) * swell ** 2;
      } else if (name === 'hollow') value = (1.6 * distant + 0.25 * breeze) * (0.5 + swell);
      else value = (breeze - distant) * swell;
      if (i < n) data[i] = value;
      else data[i - n] += (value - data[i - n]) * smooth(overlap, 0, i - n);
    }
    return data;
  });
}

function accent({ biome, rain, dust, wind, snow, season, night }) {
  if (dust > 0.35 || snow > 0.55) return null;
  if (rain > 0.35) return 'drip';
  if (biome === 'sky' || biome === 'alpine') return 'chime';
  if (biome === 'ocean') return night ? null : 'gull';
  if (biome === 'desert') return night ? 'cricket' : null;
  if (season === 'winter') return wind > 0.5 ? 'chime' : null;
  if (biome === 'swamp') return 'frog';
  if (night) return 'cricket';
  if (biome === 'forest') return 'thrush';
  return wind > 0.51 ? 'chime' : 'bird';
}

export function environment({ x, z, sailing, swim, realm }, weather, { indoor, mine }) {
  const { night, rain = 0, wind = 0, snow = 0, dust = 0, autumn = 0, biome, surfaceHeight } = weather;
  if (realm === 'mountain') return { wind: 0.145, accent: null };
  if (realm === 'town') return { wind: 0.073, accent: night ? 'cricket' : 'chime' };
  if (mine) return { wind: 0.047, accent: 'drip' };
  // A cave can be hundreds of metres below sea level. Never mistake that
  // negative elevation for an ocean floor or the old island's shoreline.
  if (biome === 'cavern') return { wind: 0, surf: 0, rain: 0, hollow: 0.11, accent: 'echo' };
  const shelter = indoor ? 0.16 : 1;
  let water = 0;
  if (sailing || swim || biome === 'ocean') water = 1;
  else if (Math.abs(x) <= 106 && Math.abs(z) <= 106) water = smooth(11, 0, shore(x, z));
  else if (Math.hypot(x - 127, z + 48) < 20) water = smooth(11, 0, isletGround(x, z) * 8);
  else if (surfaceHeight != null) water = smooth(2, 0, surfaceHeight);
  const trees = biome === 'forest' ? 1 : biome === 'swamp' ? 0.44 : 0;
  const high = biome === 'sky' || biome === 'alpine';
  return {
    wind: (0.069 + 0.11 * wind) * shelter * (1 - 0.42 * snow),
    rain: (indoor ? 0.022 : 0.078) * rain,
    surf: water * (biome === 'swamp' ? 0.037 : 0.105) * shelter,
    leaves: trees * (0.036 + 0.072 * wind + 0.023 * autumn) * shelter,
    drift: (dust * 0.095 + snow * 0.053 + (high ? 0.042 * wind : 0)) * shelter,
    accent: indoor ? null : accent(weather),
  };
}

export function footstep({ x, z, swim, climbing, realm }, { indoor }, weather = {}) {
  if (climbing) return 'climb';
  if (realm) return realm === 'town' ? 'path' : 'snow';
  if (swim) return 'splash';
  if (
    indoor ||
    Number.isFinite(causeway(x, z)) ||
    bridges.some((b) => Math.abs(x - b.x) < b.w && Math.abs(z - b.z) < b.half) ||
    (Math.abs(z - harbor.z) < 1.65 &&
      ((x >= harbor.from && x <= harbor.to) || (x >= landing.to && x <= landing.from)))
  )
    return 'wood';
  const { biome, frost } = weather;
  if (biome === 'cavern' || biome === 'sky') return 'stone';
  if (biome === 'desert' || biome === 'ocean') return 'sand';
  if (frost > 0.45 || biome === 'alpine') return 'snow';
  if (biome === 'swamp') return 'mud';
  if (Math.hypot(x - 127, z + 48) < 20) return 'path';
  return Math.abs(x) <= 106 && Math.abs(z) <= 106 && road(x, z) < 0 ? 'path' : 'grass';
}
