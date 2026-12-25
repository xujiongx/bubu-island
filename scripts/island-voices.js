// Regenerate with pnpm exec node scripts/island-voices.js [path/to/12bb].
// Only the rendered lines enter the game. 12bb's references, ZipVoice-Distill
// (Han Zhu et al., k2-fsa, Emilia CC BY-NC) and Vocos stay in the studio.
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { chromium } from 'playwright-core';
import { honeySpots } from '../src/world/locations.js';
import { story } from '../src/audio/story.js';

const studio = resolve(process.argv[2] ?? fileURLToPath(new URL('../../12bb/', import.meta.url)));
const runtime = join(studio, 'public');
const output = fileURLToPath(new URL('../src/audio/studio/', import.meta.url));
const takes = [
  ['bubu', 'callYier', '一二宝，我来啦！'],
  ['yier', 'callBubu', '布布，我在这里！'],
  ...['yier', 'bubu', 'bubu', 'yier'].map((who, i) => [who, 'story' + i, story(i, honeySpots.length)]),
  ['bubu', 'hello', '嗨，你好呀！'],
  ['yier', 'hello', '你好呀，布布！'],
  ['bubu', 'cheer', '太好了！'],
  ['yier', 'cheer', '我们成功啦！'],
  ['bubu', 'yum', '好甜呀！'],
  ['yier', 'yum', '真好吃！'],
  ['bubu', 'delight', '哇，蜂蜜！'],
  ['yier', 'delight', '哇，好开心！'],
  ['bubu', 'cuddle', '一二宝，抱抱！'],
  ['yier', 'cuddle', '抱抱布布！'],
  ['bubu', 'doze', '让我眯一会儿。'],
  ['yier', 'doze', '好困呀，布布。'],
  ['bubu', 'sail', '一二宝，出发啦！'],
  ['bubu', 'depart', '星贝岛，我来啦！'],
  ['bubu', 'gather', '有收获啦！'],
  ['yier', 'gather', '找到啦！'],
  ['bubu', 'catch', '抓到了！'],
  ['yier', 'catch', '我抓住啦！'],
  ['bubu', 'holdHands', '一二宝，牵手吧！'],
  ['yier', 'holdHands', '拉好我的手哦！'],
  ['bubu', 'highFive', '我们来击掌吧！'],
  ['yier', 'highFive', '耶，我们真棒！'],
];

// Use the studio's actual six-step inference, pitch correction, speech
// mastering and between-clause gap, without writing to its working tree.
async function studioBundle() {
  const entry = join(studio, 'src', 'island-studio.js');
  const [bundle] = await build({
    root: studio,
    configFile: false,
    publicDir: false,
    plugins: [
      {
        name: 'island-studio',
        resolveId(id) {
          if (id === entry) return id;
        },
        load(id) {
          if (id !== entry) return;
          return [
            "export { dispose, speak, wav } from './audio/engine.js';",
            "export { speechText } from './audio/text.js';",
            "export { finishVoice } from './audio/voice.js';",
            "export { compose } from './features/studio/synthesis.js';",
          ].join('\n');
        },
      },
    ],
    build: { write: false, lib: { entry, formats: ['iife'], name: 'studio', fileName: 'render' } },
  });
  return bundle.output[0].code;
}

async function render([who, , text]) {
  const audio = [];
  for (const part of studio.speechText(text)) {
    const samples = await studio.speak(part, who, 1, () => {});
    audio.push({ who, audio: studio.finishVoice(samples) });
  }
  const { samples } = studio.compose(audio, 0.12);
  const bytes = new Uint8Array(await studio.wav(samples).arrayBuffer());
  return bytes.toBase64();
}

// 24 kHz mono G.711 μ-law WAV. The logarithmic code keeps quiet breaths
// audible at half the size of PCM16, without a platform codec at playback.
function compress(pcm) {
  if (pcm.readUInt32LE(24) !== 24000 || pcm.readUInt16LE(22) !== 1 || pcm.readUInt16LE(34) !== 16)
    throw Error('请使用 24 kHz、16 位单声道录音棚输出');
  const count = (pcm.length - 44) / 2;
  const wav = Buffer.alloc(58 + count + (count % 2));
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(18, 16);
  wav.writeUInt16LE(7, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(24000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('fact', 38);
  wav.writeUInt32LE(4, 42);
  wav.writeUInt32LE(count, 46);
  wav.write('data', 50);
  wav.writeUInt32LE(count, 54);
  for (let i = 0; i < count; i++) {
    const sample = pcm.readInt16LE(44 + 2 * i);
    const magnitude = Math.min(32635, Math.abs(sample)) + 132;
    const exponent = 24 - Math.clz32(magnitude);
    const mantissa = (magnitude >> (exponent + 3)) & 15;
    wav[58 + i] = ~((sample < 0 ? 128 : 0) | (exponent << 4) | mantissa);
  }
  return wav;
}

async function save(clips) {
  await mkdir(output, { recursive: true });
  const index = {};
  for (const [i, [who, cue, text]] of takes.entries()) {
    const key = who + '-' + cue;
    index[key] = text;
    await writeFile(join(output, key + '.wav'), compress(clips[i]));
  }
  await writeFile(join(output, 'lines.json'), JSON.stringify(index, null, 2) + '\n');
}

await access(join(runtime, 'zipvoice/runtime/loader.js'));
const code = await studioBundle();
const temp = await mkdtemp(join(tmpdir(), 'island-voice-'));
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ offline: true });
  const html = join(temp, 'index.html');
  await writeFile(html, '<!doctype html><base href="' + pathToFileURL(runtime).href + '/">');
  await page.goto(pathToFileURL(html).href);
  await page.addScriptTag({ content: code });
  const clips = [];
  for (const take of takes) {
    console.log('合成', ...take);
    clips.push(Buffer.from(await page.evaluate(render, take), 'base64'));
  }
  await page.evaluate(() => studio.dispose());
  await page.close();
  await save(clips);
} finally {
  await browser?.close();
  await rm(temp, { recursive: true, force: true });
}
