import assert from 'node:assert/strict';
import test from 'node:test';
import { synthesize, sampleRate } from '../../src/audio/synthesis.js';
import { effect, ambience, environment, footstep } from '../../src/audio/effects.js';
import { createVoice } from '../../src/audio/voice.js';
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

test('ground contact has four deterministic takes with different timbres for each surface', () => {
  for (const surface of ['grass', 'path', 'wood']) {
    for (const cue of [surface, 'jump', 'land']) {
      const baseline = effect(cue, 0, surface)[0];
      assert.deepEqual(baseline, effect(cue, 0, surface)[0]);
      for (let i = 1; i < 4; i++) {
        const wave = effect(cue, i, surface)[0];
        assert.notDeepEqual(wave, baseline);
        assert.ok(wave.every((value) => Math.abs(value) < 0.55));
        assert.equal(Math.abs(wave[0]), 0);
        assert.equal(Math.abs(wave.at(-1)), 0);
      }
    }
  }
  for (const cue of ['land', 'jump']) {
    const soft = effect(cue, 1, 'grass');
    const hard = effect(cue, 1, 'wood');
    assert.notDeepEqual(soft, hard);
    assert.ok(soft[0].length > hard[0].length);
  }
});

test('both players can land and walk in sync, repeated jumps play only one breath', (t) => {
  const events = [];
  const node = () => ({ connect() {}, disconnect() {}, gain: { setTargetAtTime() {} } });
  const context = {
    state: 'running',
    currentTime: 0,
    createGain: node,
    createDynamicsCompressor: () => ({
      ...node(),
      threshold: {},
      knee: {},
      ratio: {},
      attack: {},
      release: {},
    }),
    createBuffer: (_, length, rate) => ({ duration: length / rate, copyToChannel() {} }),
    createBufferSource: () => ({
      ...node(),
      playbackRate: {},
      connect(level) {
        this.level = level;
      },
      start() {
        events.push([this.bubuCue, this.level.gain.value, this.buffer, this]);
      },
      stop() {},
    }),
  };
  globalThis.document = { hidden: false, addEventListener() {} };
  globalThis.window = {
    addEventListener() {},
    AudioContext: function () {
      return context;
    },
  };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  const voice = createVoice(true, false);
  voice.unlock();
  const a = { x: 0, y: 0, z: 32, speed: 4, airborne: false };
  const b = { ...a, x: 2 };
  function tick() {
    voice.update(a, { rain: 0, wind: 0 }, { indoor: true, partner: b });
    context.currentTime += 0.3;
  }
  tick();
  a.z = b.z = 30.6;
  tick();
  const steps = events.filter(([cue]) => cue === 'wood');
  assert.equal(steps.length, 2);
  assert.notEqual(steps[0][2], steps[1][2]);
  voice.jump('yier');
  voice.jump();
  assert.equal(events.filter(([cue]) => cue === 'jump').length, 2);
  assert.equal(events.filter(([cue]) => cue === 'hop').length, 1);
  a.airborne = b.airborne = true;
  a.y = 0.2;
  b.y = 2;
  tick();
  a.y = b.y = 0;
  a.airborne = b.airborne = false;
  tick();
  const lands = events.filter(([cue]) => cue === 'land');
  assert.equal(lands.length, 2);
  assert.ok(lands[0][1] < lands[1][1]);
  voice.jump();
  assert.equal(events.filter(([cue]) => cue === 'hop').length, 1);
  // Finding something cannot interrupt an exertion or another bear's line.
  assert.equal(voice.find('yier', true), 0);
  events.find(([cue]) => cue === 'hop')[3].onended();
  assert.ok(voice.find('bubu', false) > 0);
  assert.equal(events.at(-1)[0], 'gather');
  assert.equal(voice.find('yier', true), 0);
  events.at(-1)[3].onended();
  context.currentTime += 2;
  assert.equal(voice.find('yier', true), 0);
  context.currentTime += 2.1;
  assert.ok(voice.find('yier', true) > 0);
  assert.equal(events.at(-1)[0], 'catch');
  voice.setEffects(false);
  const count = events.length;
  voice.jump();
  assert.equal(events.length, count);
});
