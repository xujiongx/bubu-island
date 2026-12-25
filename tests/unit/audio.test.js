import assert from 'node:assert/strict';
import test from 'node:test';
import { synthesize, sampleRate } from '../../src/audio/synthesis.js';
import { effect, ambience, environment, footstep } from '../../src/audio/effects.js';
import { createScore, instrument } from '../../src/audio/score.js';
import { localVoice, createNarrator } from '../../src/audio/dialogue.js';

test('offline dialogue varies with the speaker and text, with bounded duration', () => {
  const text = '布布，来得正好！我是岩叔。';
  const v = synthesize('miner', 'talk', text);
  assert.notDeepEqual(v, synthesize('tailor', 'talk', text));
  assert.notDeepEqual(v, synthesize('miner', 'talk', '欢迎再来。'));
  assert.ok(v.every((x) => Number.isFinite(x) && Math.abs(x) < 0.8));
  assert.ok(synthesize('miner', 'talk', text.repeat(100)).length < sampleRate * 6);
  assert.notDeepEqual(synthesize('bubu', 'hop'), synthesize('bubu', 'hop', '', 1));
});

test('narration only uses local Mandarin voices, ignores cancelled errors, and falls back on failure', (t) => {
  const cloud = { name: '婷婷', lang: 'zh-CN', localService: false };
  const english = { name: 'English', lang: 'en', localService: true };
  const device = { name: 'Reed', lang: 'zh-CN', localService: true };
  assert.equal(localVoice([cloud, english], 'yier'), undefined);
  const lines = [],
    fallback = [];
  globalThis.window = {
    SpeechSynthesisUtterance: class {},
    speechSynthesis: { getVoices: () => [cloud, device], speak: (l) => lines.push(l), cancel() {} },
  };
  t.after(() => delete globalThis.window);
  const narrator = createNarrator((...args) => fallback.push(args));
  narrator.read('miner', '来得正好');
  assert.equal(lines[0].voice, device);
  narrator.stop();
  narrator.read('tailor', '进来挑一件');
  lines[0].onerror();
  assert.equal(narrator.active, true);
  lines[1].onerror();
  assert.deepEqual(fallback, [['tailor', '进来挑一件']]);
  assert.equal(narrator.active, false);
});

test('the score follows the audio clock and skips missed beats after a pause', () => {
  const notes = [];
  const advance = createScore((...note) => notes.push(note));
  for (let i = 0; i <= 25; i++) advance(i / 10, { night: false, rain: 0 }, {});
  assert.ok(notes.some(([name]) => name === 'felt'));
  const count = notes.length;
  advance(2.5, { night: false, rain: 0 }, {});
  assert.equal(notes.length, count);
  advance(100, { night: true, rain: 0 }, {});
  assert.ok(notes.length > count && notes.slice(count).every(([, time]) => time >= 100));
});

test('stereo instruments, environmental loops and cue samples are finite and leave headroom', () => {
  for (const [generate, names] of [
    [ambience, 'rain wind surf'],
    [instrument, 'felt bass harp celesta'],
    [
      effect,
      'open close door map photo jump ball crate grass path wood climb land splash hook ore drop honey travel win bird cricket chime drip switch',
    ],
  ]) {
    for (const name of names.split(' ')) {
      const channels = generate(name);
      assert.equal(channels.length, 2);
      for (const wave of channels) {
        assert.ok(
          wave.some((x) => Math.abs(x) > 0.01),
          name,
        );
        assert.ok(
          wave.every((x) => Math.abs(x) < 1),
          name,
        );
        if (generate !== ambience) assert.equal(Math.abs(wave.at(-1)), 0, name);
      }
    }
  }
});

test('weather, shore distance and foot contact change the environmental mix', () => {
  const player = { x: 0, z: 32 },
    weather = { night: 0, wind: 0.4, rain: 1 };
  const outdoor = environment(player, weather, {});
  assert.ok(environment(player, weather, { indoor: true }).rain < outdoor.rain);
  assert.ok(environment({ ...player, z: 9 }, weather, {}).surf > outdoor.surf);
  assert.equal(footstep(player, {}), 'path');
  assert.equal(footstep({ ...player, z: 9 }, {}), 'wood');
  assert.equal(footstep({ ...player, climbing: true }, {}), 'climb');
  assert.equal(footstep({ ...player, swim: true }, {}), 'splash');
});
