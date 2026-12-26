import assert from 'node:assert/strict';
import test from 'node:test';
import { createScore, instrument } from '../../src/audio/score.js';
import { ambience, effect, environment, footstep } from '../../src/audio/effects.js';
import { createWeather } from '../../src/world/weather.js';
import { createVoice } from '../../src/audio/voice.js';

function schedule(weather, options = {}, seconds = 2.5) {
  const notes = [];
  const advance = createScore((...args) => notes.push(args));
  for (let i = 0; i <= seconds * 8; i++) advance(i / 8, weather, options);
  return notes;
}

test('nine different arrangements span full variations, with finite timing and bounded note density', () => {
  const starts = new Set();
  for (const biome of ['meadow', 'hills', 'forest', 'swamp', 'desert', 'ocean', 'alpine', 'sky', 'cavern']) {
    const notes = schedule({ biome, season: 'summer' }, {}, 135);
    starts.add(JSON.stringify(notes.slice(0, 16)));
    assert.ok(notes.length > 100 && notes.length < 1100);
    let last = 0;
    const active = [];
    for (const [name, time, level, rate] of notes) {
      assert.ok(name && time >= last && time < 135.5 && level <= 0.1 && level > 0);
      assert.ok(rate >= 0.35 && rate <= 5, biome + ' ' + name + ' ' + rate);
      while (active.length && time - active[0] >= 1) active.shift();
      active.push(time);
      assert.ok(active.length <= 12);
      last = time;
    }
  }
  assert.equal(starts.size, 9);
});

test('crossings wait for a barline, fade in and resume each region at its next chord', () => {
  const notes = [];
  const advance = createScore((...args) => notes.push(args));
  for (let i = 0; i <= 38; i++) advance(i / 10, { biome: i < 6 || i >= 28 ? 'desert' : 'sky' }, {});
  const bass = notes.filter(([name]) => name === 'bass');
  assert.equal(bass.length, 3);
  assert.ok(Math.abs(bass[1][1] - (0.045 + 12 * 0.169)) < 1e-6);
  assert.ok(bass[1][2] < bass[0][2]);
  assert.notEqual(bass[0][3], bass[2][3]);
  assert.ok(notes.every(([name, time]) => name !== 'glass' || time >= bass[1][1]));
});

test('adjacent seasons share the refrain and the local forecast changes its pulse', () => {
  const seasonInstruments = { spring: 'flute', summer: 'marimba', autumn: 'viola', winter: 'glass' };
  for (const [season, name] of Object.entries(seasonInstruments)) {
    const notes = schedule({ season });
    assert.ok(notes.find(([cue]) => cue === name));
    const soft = schedule({ season, [season]: 0.5 });
    const gain = (line) => line.find(([cue]) => cue === name)[2];
    assert.equal(gain(soft), gain(notes) / 2);
  }
  const firstBar = (weather) => schedule(weather).filter(([cue]) => cue === 'bass')[1][1];
  for (const field of ['night', 'snow', 'rain', 'dust']) {
    assert.ok(firstBar({ [field]: 1 }) > firstBar({}));
  }
  const desert = { biome: 'desert', season: 'summer' };
  for (const options of [{ indoor: true }, { mine: true }]) {
    assert.deepEqual(schedule(desert, options), schedule({}, options));
  }
});

test('new timbres, ambient loops and movement variants are stereo and leave headroom', () => {
  for (const [render, names] of [
    [instrument, ['flute', 'viola', 'marimba', 'lute', 'glass']],
    [ambience, ['leaves', 'drift', 'hollow']],
    [effect, ['echo', 'thrush', 'gull', 'frog']],
  ]) {
    for (const cue of names) {
      const [left, right] = render(cue);
      assert.notDeepEqual(left, right);
      for (const wave of [left, right]) {
        assert.ok(
          wave.every((v) => Math.abs(v) < 1),
          cue,
        );
        assert.ok(
          wave.some((v) => Math.abs(v) > 0.05),
          cue,
        );
        if (render !== ambience) assert.equal(Math.abs(wave.at(-1)), 0, cue);
      }
    }
  }
  for (const material of ['snow', 'sand', 'mud', 'stone']) {
    for (const cue of [material, 'jump', 'land']) {
      const wave = effect(cue, 0, material)[0];
      assert.notDeepEqual(wave, effect(cue, 1, material)[0]);
      assert.ok(wave.every((x) => Math.abs(x) < 0.55));
    }
  }
});

test('surface elevation, climate, caves and outdoor terrain drive the soundscape and both feet', () => {
  const player = { x: 500, z: 350 };
  const mix = (biome, surfaceHeight = 3, weather = 'sunny') => {
    const { state } = createWeather(weather, 'summer', biome);
    return environment(player, { ...state, surfaceHeight }, {});
  };
  assert.equal(mix('desert').surf, 0);
  assert.ok(mix('hills', 0.5).surf > 0);
  assert.equal(mix('ocean').accent, 'gull');
  assert.equal(mix('forest').accent, 'thrush');
  assert.equal(mix('swamp').accent, 'frog');
  assert.equal(mix('cavern', -105).surf, 0);
  assert.equal(mix('cavern', -105, 'rain').accent, 'echo');
  assert.ok(mix('desert', 3, 'dust').drift > 0);
  assert.ok(mix('alpine', 135, 'snow').drift > 0);
  for (const [biome, sound] of Object.entries({
    sky: 'stone',
    cavern: 'stone',
    swamp: 'mud',
    desert: 'sand',
    alpine: 'snow',
    forest: 'grass',
  })) {
    assert.equal(footstep(player, {}, { biome }), sound);
    assert.equal(footstep(player, { indoor: true }, { biome }), 'wood');
    assert.equal(footstep({ ...player, swim: true }, {}, { biome }), 'splash');
  }
  assert.equal(footstep(player, {}, { biome: 'forest', frost: 0.8 }), 'snow');
});

test('ambient tails are reused on quick returns, retired after fading and stopped by mute', (t) => {
  const sources = [];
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
      start() {
        sources.push(this);
      },
      stop() {
        this.stopped = true;
      },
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
  const voice = createVoice(false, true, true);
  voice.unlock();
  const play = (time, biome) => {
    context.currentTime = time;
    voice.update({ x: 570, z: 230 }, { biome, wind: 0.3 }, { paused: true });
  };
  const leaves = () => sources.filter((s) => s.bubuCue === 'leaves');
  play(0, 'forest');
  play(1, 'desert');
  play(2, 'forest');
  assert.equal(leaves().length, 1);
  play(3, 'desert');
  play(7, 'desert');
  assert.ok(leaves()[0].stopped);
  play(8, 'forest');
  assert.equal(leaves().length, 2);
  assert.equal(leaves()[0].buffer, leaves()[1].buffer);
  voice.setMusic(false);
  assert.ok(sources.some((s) => s.bubuRole === 'music' && s.stopped));
  assert.ok(!leaves()[1].stopped);
  voice.setEffects(false);
  assert.ok(sources.every((s) => s.stopped));
  const count = sources.length;
  play(9, 'cavern');
  assert.equal(sources.length, count);
});
