import test from 'node:test';
import assert from 'node:assert/strict';
import { engineLoop } from '../../src/audio/motor.js';
import { effect } from '../../src/audio/effects.js';
import { createVoice } from '../../src/audio/voice.js';

test('procedural combat and driving cues leave headroom and end cleanly', () => {
  const cues = ['slash', 'arrow', 'hit', 'burn', 'freeze', 'latch', 'ignition', 'release', 'brake', 'engine'];
  for (const name of cues) {
    const [left, right] = name === 'engine' ? engineLoop() : effect(name);
    assert.notDeepEqual(left, right);
    for (const data of [left, right]) {
      assert.ok(
        data.every((v) => Math.abs(v) < 0.6),
        name,
      );
      assert.ok(
        data.some((v) => Math.abs(v) > 0.1),
        name,
      );
      if (name === 'engine') assert.ok(Math.abs(data[0] - data.at(-1)) < 0.05);
      else assert.equal(Math.abs(data.at(-1)), 0, name);
    }
  }
});

test('driving replaces both walkers with one engine and respects panels, mute, tab visibility and exit', (t) => {
  const events = [];
  const param = () => ({
    setTargetAtTime(v) {
      this.value = v;
    },
  });
  const node = () => ({ connect() {}, disconnect() {}, gain: param() });
  const context = {
    currentTime: 0,
    state: 'running',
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
      playbackRate: param(),
      start() {
        events.push(this);
      },
      stop() {
        this.stopped = true;
      },
    }),
  };
  let visibility;
  globalThis.document = {
    hidden: false,
    addEventListener(_, callback) {
      visibility = callback;
    },
  };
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
  const voice = createVoice(false, false, true);
  voice.unlock();
  const player = { x: 4, y: 3, z: 32, speed: 0, driving: true };
  const tick = (speed = 0, paused = false) => {
    player.x += 1.8;
    player.speed = speed;
    context.currentTime += 0.167;
    voice.update(player, { wind: 0.05 }, { partner: { ...player }, paused, indoor: true });
  };
  const sounds = (cue) => events.filter((s) => s.bubuCue === cue);
  const engine = () => sounds('engine').at(-1);
  tick();
  const first = engine(),
    idle = first.playbackRate.value;
  assert.ok(first.loop);
  tick(3);
  const cruise = first.playbackRate.value;
  tick(26);
  const fast = first.playbackRate.value;
  tick(35);
  assert.ok(idle < cruise && cruise < fast && fast < first.playbackRate.value);
  tick(0.2);
  tick(0.5);
  tick(0.2);
  assert.equal(sounds('brake').length, 1);
  assert.equal(sounds('release').length, 1);
  assert.equal(sounds('engine').length, 1);
  tick(0, true);
  assert.ok(first.stopped);
  tick(3);
  assert.equal(engine().buffer, first.buffer);
  assert.notEqual(first, engine());
  voice.setEffects(false);
  assert.ok(engine().stopped);
  tick(3);
  assert.equal(sounds('engine').length, 2);
  voice.setEffects(true);
  tick(8);
  assert.equal(sounds('engine').length, 3);
  document.hidden = true;
  visibility();
  tick(8);
  assert.ok(engine().stopped);
  document.hidden = false;
  tick(8);
  assert.equal(sounds('engine').length, 4);
  player.driving = false;
  tick(4);
  assert.ok(engine().stopped);
  assert.equal(sounds('ignition').length, 1);
  assert.equal(sounds('wood').length, 0);
  tick(4);
  assert.equal(sounds('wood').length, 2);
});
