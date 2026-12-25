import assert from 'node:assert/strict';
import test from 'node:test';
import { lines, sampleRate, synthesize } from '../../src/audio/synthesis.js';

test('every voice clip starts and ends at silence and has headroom for playback', () => {
  for (const actor of ['bubu', 'yier']) {
    for (const line of Object.keys(lines)) {
      const samples = synthesize(actor, line);
      const label = actor + '/' + line;
      assert.ok(samples.every(Number.isFinite), label);
      assert.equal(Math.abs(samples[0]), 0, label);
      assert.equal(Math.abs(samples.at(-1)), 0, label);
      const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      assert.ok(peak > 0.1 && peak < 0.8, label);
    }
  }
});

test('the same hum has a lower pitch for Bubu and a higher pitch for Yier', () => {
  function pitch(actor) {
    // Find the repeating period in a steady 30 ms section of the hum.
    const samples = synthesize(actor, 'cuddle');
    const start = Math.floor(samples.length * 0.4);
    let best = Infinity,
      period = 0;
    for (let lag = Math.floor(sampleRate / 500); lag <= sampleRate / 200; lag++) {
      let error = 0;
      for (let i = start; i < start + sampleRate * 0.03; i++) error += (samples[i] - samples[i + lag]) ** 2;
      if (error < best) {
        best = error;
        period = lag;
      }
    }
    return sampleRate / period;
  }
  assert.ok(Math.abs(pitch('bubu') - 285) < 20);
  assert.ok(Math.abs(pitch('yier') - 365) < 20);
});
