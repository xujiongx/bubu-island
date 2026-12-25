import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { sampleRate } from '../../src/audio/synthesis.js';
import { studioTake } from '../../src/audio/studio.js';
import { story } from '../../src/audio/story.js';
import { honeySpots } from '../../src/world/locations.js';
import { createMixer } from '../../src/audio/mixer.js';

const root = new URL('../../src/audio/studio/', import.meta.url);
const lines = JSON.parse(readFileSync(new URL('lines.json', root)));
const files = {};
for (const path of readdirSync(root).filter((file) => file.endsWith('.wav'))) {
  const bytes = readFileSync(new URL(path, root));
  files['./studio/' + path] = 'data:audio/wav;base64,' + bytes.toString('base64');
}

test('all studio actions and chapters decode to bounded 24 kHz mono speech without external assets', () => {
  assert.equal(Object.keys(files).length, Object.keys(lines).length);
  for (const [id, text] of Object.entries(lines)) {
    const [actor, cue] = id.split('-');
    const chapter = cue.startsWith('story');
    const take = studioTake(actor, chapter ? 'talk' : cue, text, files);
    assert.equal(take?.key, 'studio/' + id);
    const wav = readFileSync(new URL(id + '.wav', root));
    assert.equal(wav.readUInt16LE(20), 7);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), sampleRate);
    const pcm = take.samples();
    assert.equal(pcm.length, wav.readUInt32LE(46));
    assert.equal(Math.abs(pcm[0]) + Math.abs(pcm.at(-1)), 0);
    assert.ok(
      pcm.every((x) => Math.abs(x) < 0.91),
      id,
    );
    const rms = Math.sqrt(pcm.reduce((sum, x) => sum + x * x, 0) / pcm.length);
    assert.ok(rms > 0.08 && rms < 0.26, id);
    const seconds = pcm.length / sampleRate;
    assert.ok(chapter ? seconds > 4 && seconds < 16 : seconds > 0.3 && seconds < 2.4, id);
  }
});

test('only the current mission text and correct speaker may override device narration', () => {
  for (const [index, actor] of ['yier', 'bubu', 'bubu', 'yier'].entries()) {
    const text = story(index, honeySpots.length);
    const other = actor === 'bubu' ? 'yier' : 'bubu';
    assert.equal(studioTake(actor, 'talk', text, files)?.key, 'studio/' + actor + '-story' + index);
    assert.equal(studioTake(other, 'talk', text, files), null);
    assert.equal(studioTake(actor, 'talk', text, {}), null);
  }
  assert.equal(studioTake('yier', 'talk', story(0, honeySpots.length + 1), files), null);
  assert.equal(studioTake('bubu', 'hop', '', files), null);
});

test('scheduled reunion calls move only the speaking bear’s mouth and stop immediately on mute', () => {
  const node = () => ({
    connect() {},
    gain: { setTargetAtTime() {} },
    playbackRate: {},
    start() {},
    stop() {},
  });
  const bus = {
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
    createBufferSource: node,
  };
  const mixer = createMixer(bus);
  let previousEnd = 0;
  for (const [speaker, cue] of [
    ['bubu', 'callYier'],
    ['yier', 'callBubu'],
  ]) {
    const data = studioTake(speaker, cue, '', files).samples();
    const clip = { duration: data.length / sampleRate, getChannelData: () => data };
    const event = mixer.play('voice', cue, clip, 0.47, 1, previousEnd + 0.117);
    event.speaker = speaker;
    previousEnd = event.end;
  }
  const seen = new Set();
  let voicedAt;
  for (bus.currentTime = 0; bus.currentTime < previousEnd; bus.currentTime += 0.01) {
    const a = mixer.mouth('bubu'),
      b = mixer.mouth('yier');
    assert.equal(mixer.mouth(), a + b);
    assert.ok(!a || !b);
    if (a > 0.15) {
      voicedAt = bus.currentTime;
      seen.add('bubu');
    }
    if (b > 0.15) seen.add('yier');
  }
  assert.deepEqual([...seen], ['bubu', 'yier']);
  bus.currentTime = voicedAt;
  assert.ok(mixer.mouth() > 0);
  mixer.stop('voice');
  assert.equal(mixer.mouth(), 0);
  assert.equal(mixer.busy, false);
});
