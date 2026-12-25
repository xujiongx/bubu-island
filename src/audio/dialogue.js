// Only pass text to an explicitly local Mandarin voice. If the device has no
// suitable voice, keep the same on-screen text and use the character synthesizer.
const roles = {
  bubu: [1.19, 1.01, /Eddy|Rocko|浩然|云扬|Kangkang/i],
  yier: [1.33, 1.08, /婷婷|Ting.?Ting|Xiaoxiao|晓晓/i],
  miner: [0.86, 0.98, /Reed|云希|康康|Kangkang|Yunxi/i],
  tailor: [1.06, 1.04, /婷婷|Ting.?Ting|Xiaoyi|晓伊/i],
};

export function localVoice(voices, actor) {
  const available = voices.filter(
    (v) => v.localService === true && /^zh(?:[-_](?:CN|Hans|TW|SG|Hant))?$/i.test(v.lang),
  );
  const mainland = available.filter((v) => /CN|Hans/i.test(v.lang));
  const candidates = mainland.length ? mainland : available;
  return candidates.find((v) => (roles[actor] ?? roles.bubu)[2].test(v.name)) ?? candidates[0];
}

export function createNarrator(fallback) {
  let active, watchdog;
  function finish() {
    clearTimeout(watchdog);
    active = null;
  }
  function stop() {
    if (!active) return;
    finish();
    window.speechSynthesis.cancel();
  }
  function read(actor, text) {
    const engine = window.speechSynthesis;
    if (!engine || !window.SpeechSynthesisUtterance) return 0;
    try {
      const voice = localVoice(engine.getVoices(), actor);
      if (!voice) return 0;
      const line = new window.SpeechSynthesisUtterance(text);
      const [pitch, rate] = roles[actor] ?? roles.bubu;
      const estimate = Math.max(0.4, text.length / (4.75 * rate));
      line.voice = voice;
      line.lang = voice.lang;
      line.pitch = pitch;
      line.rate = rate;
      line.volume = 0.73;
      active = line;
      const recover = () => {
        if (active !== line) return;
        stop();
        fallback(actor, text);
      };
      line.onstart = () => {
        if (active !== line) return;
        clearTimeout(watchdog);
        watchdog = setTimeout(stop, 1000 * (2 * estimate + 2));
      };
      line.onend = () => {
        if (active === line) finish();
      };
      line.onerror = recover;
      // Some embedded engines accept an utterance and never start playback.
      watchdog = setTimeout(recover, 1450);
      engine.speak(line);
      return estimate;
    } catch {
      finish();
      return 0;
    }
  }
  return {
    read,
    stop,
    get active() {
      return !!active;
    },
  };
}
