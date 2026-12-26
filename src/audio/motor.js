import { TAU, sin, seed, sat, smooth } from '../shared/math.js';
import { sampleRate } from './synthesis.js';

// A muffled two-cylinder putter, the belt whine and a little intake noise.
// All oscillators and their modulations complete whole cycles in two seconds.
// Crossfade the noise at the wrap so the engine can idle indefinitely.
export function engineLoop() {
  const length = sampleRate * 2,
    tail = Math.round(0.12 * sampleRate);
  const random = seed(8701);
  return [-1, 1].map((side) => {
    const data = new Float32Array(length);
    let rumble = 0,
      air = 0;
    for (let i = 0; i < length + tail; i++) {
      const angle = (TAU * i) / length;
      const shaft = 41 * angle + 0.25 * sin(angle * 3) + 0.12 * sin(angle * 7);
      const pulse = shaft * 2 + 0.089 * sin(shaft);
      const exhaust =
        0.15 * sin(pulse) +
        0.112 * sin(2 * pulse + 0.19) +
        0.073 * sin(3 * pulse + 0.29) +
        0.061 * sin(5 * pulse + 0.39);
      air += 0.22 * (random() * 2 - 1 - air);
      rumble += 0.042 * (air - rumble);
      const intake = (0.237 * air + 0.36 * rumble) * (0.593 + 0.225 * sin(pulse) + 0.097 * sin(shaft));
      const value = exhaust * (1 + 0.251 * sin(shaft)) + 0.029 * sin(shaft * 13 + 0.057 * side) + intake;
      if (i < length) data[i] = value;
      else data[i - length] += (value - data[i - length]) * smooth(tail, 0, i - length);
    }
    return data;
  });
}

// One reusable buffer per audio context. Only automate pitch and gain while
// moving. The two thresholds keep the brake from chattering on gentle slopes.
export function startMotor(mixer, now, speed) {
  const buffer = mixer.buffer('engine', engineLoop);
  const { source, level } = mixer.play('effects', 'engine', buffer, 0, 0.8, now, true);
  let rolling = speed > 1,
    peak = speed,
    last = -1;
  function update(now, speed, sfx) {
    const pace = sat(speed / 35);
    if (Math.abs(pace - last) > 0.003 || (pace === 0 && last !== 0)) {
      source.playbackRate.setTargetAtTime(0.8 + 1.63 * Math.sqrt(pace), now, 0.115);
      level.gain.setTargetAtTime(0.091 + 0.079 * pace, now, 0.072);
      last = pace;
    }
    peak = Math.max(peak, speed);
    if (!rolling && speed > 1.4) {
      rolling = true;
      sfx('release', 0.205);
    } else if (rolling && speed < 0.37) {
      rolling = false;
      if (peak > 3.6) sfx('brake', 0.245);
      peak = 0;
    }
  }
  function stop(now) {
    level.gain.setTargetAtTime(0, now, 0.008);
    source.stop(now + 0.052);
  }
  return { update, stop };
}
