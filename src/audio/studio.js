import lines from './studio/lines.json' with { type: 'json' };

// Vite embeds every generated WAV so file:// playback never needs a request.
// Plain Node consumers of the procedural synthesizer have no bundler.
const files = import.meta.env
  ? import.meta.glob('./studio/*.wav', { query: '?inline', import: 'default', eager: true })
  : {};

// Decode our fixed 24 kHz mono μ-law WAV layout synchronously on first use.
// The mixer caches the resulting AudioBuffer, including for replayed dialogue.
const values = Float32Array.from({ length: 256 }, (_, i) => {
  const code = ~i;
  const magnitude = (((code & 15) * 8 + 132) << ((code >> 4) & 7)) - 132;
  return (code & 128 ? -magnitude : magnitude) / 32768;
});
function decode(url) {
  const data = url.slice(url.indexOf(',') + 1);
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(data)
    : Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const count = new DataView(bytes.buffer).getUint32(54, true);
  const pcm = new Float32Array(count);
  for (let i = 0; i < count; i++) pcm[i] = values[bytes[58 + i]];
  return pcm;
}

// Never read out a stale mission objective or another player's line. Missing
// takes and changed text follow the normal narration or chatter path.
export function studioTake(actor, cue, text = '', sources = files) {
  const id = cue === 'talk'
    ? Object.keys(lines).find((key) => key.startsWith(actor + '-story') && lines[key] === text)
    : actor + '-' + cue;
  const url = id && sources['./studio/' + id + '.wav'];
  return url ? { key: 'studio/' + id, samples: () => decode(url) } : null;
}
