import assert from 'node:assert/strict';
import test from 'node:test';
import { createNarrator, localVoice } from '../../src/audio/dialogue.js';
import { sampleRate, synthesize } from '../../src/audio/synthesis.js';

const local = (name, lang = 'zh-CN') => ({ name, lang, localService: true });
const actors = ['miner', 'tailor', 'bubu', 'yier', 'town', 'guide'];

test('natural local Mandarin packs take priority over novelty voices and remote services', () => {
  const standard = local('婷婷');
  const enhanced = local('云希 (增强)', 'zh-Hans-CN');
  const choices = [
    local('Eddy'),
    local('Reed'),
    { ...enhanced, localService: false },
    local('Sinji', 'zh-HK'),
    standard,
  ];
  for (const actor of actors) assert.equal(localVoice(choices, actor), standard);
  assert.equal(localVoice([...choices, enhanced], 'miner'), enhanced);
  assert.equal(localVoice([local('Meijia', 'zh_TW'), standard], 'tailor').name, 'Meijia');
});

function setup(t) {
  const lines = [],
    fallback = [];
  globalThis.window = {
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      getVoices: () => [local('婷婷')],
      speak: (line) => lines.push(line),
      cancel() {
        lines.at(-1).onerror();
      },
    },
  };
  const narrator = createNarrator((...args) => fallback.push(args));
  t.after(() => {
    narrator.stop();
    delete globalThis.window;
  });
  return { narrator, lines, fallback };
}

test('a complete phrase keeps its commas, breathes between sentences and slows for directions', (t) => {
  const { narrator, lines, fallback } = setup(t);
  narrator.read('guide', '“布布，欢迎来雪山！” 请按手柄。准备好了吗？');
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, '布布，欢迎来雪山！');
  assert.equal(narrator.mouth(), 0);
  lines[0].onstart();
  assert.ok(narrator.mouth() > 0);
  lines[0].onboundary({ charIndex: 2 });
  assert.equal(narrator.mouth(), 0);
  lines[0].onend();
  assert.ok(lines[1].rate < lines[0].rate);
  lines[1].onend();
  assert.ok(lines[2].pitch > lines[1].pitch);
  lines[2].onend();
  assert.equal(narrator.active, false);
  assert.deepEqual(fallback, []);
});

test('replay cancels queued sentences and fallback skips completed speech', (t) => {
  const { narrator, lines, fallback } = setup(t);
  narrator.read('town', '布布！你好。');
  narrator.read('yier', '一起来！从这里出发。准备好了吗？');
  lines[0].onend();
  assert.equal(lines.length, 2);
  lines[1].onend();
  lines[2].onerror();
  lines[2].onend();
  assert.deepEqual(fallback, [['yier', '从这里出发。准备好了吗？']]);
  assert.equal(narrator.active, false);
});

test('connected offline dialogue keeps six distinct voices, emphasis and bounded levels', () => {
  const durations = new Set();
  for (const actor of actors) {
    const samples = synthesize(actor, 'talk', '布布，欢迎来雪山！');
    durations.add(samples.length);
    assert.notDeepEqual(samples, synthesize(actor, 'talk', '布布，欢迎来雪山？'));
    assert.equal(Math.abs(samples[0]) + Math.abs(samples.at(-1)), 0);
    assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.8));
  }
  assert.equal(durations.size, actors.length);
  assert.ok(synthesize('miner', 'talk', '雪！'.repeat(100)).length < sampleRate * 6);
});
