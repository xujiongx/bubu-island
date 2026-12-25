// Keep close to the device's natural speaking range: large pitch shifts on
// compact voices can distort the vowels as well as the pitch.
const roles = {
  bubu: [0.99, 1.01, /浩然|云扬|云希|Haoran|Yunyang|Yunxi/i],
  yier: [1.09, 1.04, /婷婷|Ting.?Ting|Xiaoxiao|晓晓/i],
  miner: [0.91, 0.94, /云健|云希|康康|Yunjian|Kangkang|Yunxi/i],
  tailor: [1.03, 0.99, /美嘉|Mei.?Jia|Xiaoyi|晓伊/i],
  town: [1.02, 1.03, /丽丽|Li.?Li|晓梦|Xiaomeng/i],
  guide: [0.96, 0.97, /浩然|云扬|Haoran|Yunyang/i],
};

export function localVoice(voices, actor) {
  const preferred = (roles[actor] ?? roles.bubu)[2];
  let best,
    top = -Infinity;
  for (const voice of voices) {
    const { lang, name, localService } = voice;
    if (localService !== true || !/^(zh|cmn)([-_](Hans|Hant))?([-_](CN|TW|SG))?$/i.test(lang)) continue;
    // Prefer a stock Mandarin voice even if the browser lists character
    // effects first. Keep those as a last resort.
    let score = /CN|Hans/i.test(lang) ? 4 : 0;
    if (preferred.test(name)) score += 6;
    if (/premium|enhanced|natural|neural|优质|增强|自然|神经/i.test(name)) score += 10;
    if (/^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i.test(name)) score -= 30;
    if (score > top) {
      top = score;
      best = voice;
    }
  }
  return best;
}

function phrases(actor, text) {
  const [pitch, rate] = roles[actor] ?? roles.bubu;
  // Leave commas to the engine. Break at complete thoughts and quoted speech
  // so that a whole sentence can carry an inflection.
  const spoken = text
    .replace(/[:：]\s*[“「]/gu, '。')
    .replace(/[“”「」]|—+/gu, '')
    .replace(/\s*([0-9]+)\s*/gu, '$1')
    .replace(/\s+/gu, ' ');
  const sentences = spoken.match(/[^。！？；!?;…]+[。！？；!?;…]*/gu) ?? [];
  return sentences
    .filter((s) => /[\p{L}\p{N}]/u.test(s))
    .map((sentence, i) => {
      const words = sentence.trim();
      const question = /[？?]/.test(words),
        excited = /[！!]/.test(words);
      const explaining = /\d|按|点击|键盘|手柄/.test(words);
      const pace = rate * (explaining ? 0.95 : excited ? 1.035 : question ? 0.97 : i === 0 ? 1 : 0.985);
      const lift = question ? 0.035 : excited ? 0.045 : i === 0 ? 0 : -0.018;
      return {
        words,
        pitch: pitch + lift,
        rate: pace,
        volume: excited ? 0.77 : 0.72,
        seconds: Math.max(0.4, words.length / (4.65 * pace)),
      };
    });
}

export function createNarrator(fallback) {
  let active, watchdog, boundary, index, tempo;
  // Prompt browsers that load the voice list lazily. Retry on every read in
  // case a voice pack was installed or the API was blocked during startup.
  try {
    window.speechSynthesis?.getVoices();
  } catch {
    /* Web Audio still works. */
  }
  function finish() {
    clearTimeout(watchdog);
    active = null;
    boundary = null;
  }
  function stop() {
    if (!active) return;
    finish(); // cancel() may synchronously fire onerror or onend.
    window.speechSynthesis.cancel();
  }
  function read(actor, text) {
    stop();
    let engine, voice;
    try {
      engine = window.speechSynthesis;
      if (!engine || !window.SpeechSynthesisUtterance) return 0;
      voice = localVoice(engine.getVoices(), actor);
    } catch {
      return 0;
    }
    if (!voice) return 0;
    const parts = phrases(actor, text);
    if (!parts.length) return 0;
    function play(i) {
      const part = parts[i];
      const line = new window.SpeechSynthesisUtterance(part.words);
      line.voice = voice;
      line.lang = voice.lang;
      line.pitch = part.pitch;
      line.rate = part.rate;
      line.volume = part.volume;
      active = line;
      const recover = () => {
        if (active !== line) return;
        stop();
        fallback(
          actor,
          parts
            .slice(i)
            .map((p) => p.words)
            .join(''),
        );
      };
      line.onstart = () => {
        if (active !== line) return;
        boundary = performance.now();
        index = 0;
        tempo = 4.65 * part.rate;
        clearTimeout(watchdog);
        watchdog = setTimeout(stop, 1000 * (2 * part.seconds + 2));
      };
      line.onboundary = (event) => {
        if (active !== line || !Number.isInteger(event.charIndex)) return;
        index = event.charIndex;
        boundary = performance.now();
      };
      line.onend = () => {
        if (active !== line) return;
        finish();
        if (i + 1 < parts.length) play(i + 1);
      };
      line.onerror = recover;
      watchdog = setTimeout(recover, 1450);
      try {
        engine.speak(line);
      } catch {
        recover();
      }
    }
    play(0);
    return parts.reduce((total, part) => total + part.seconds, 0);
  }
  // Word events anchor the lips to the actual speaking time. Engines that
  // omit them keep a syllable clock starting at onstart, silent at punctuation.
  function mouth() {
    if (!active || boundary == null) return 0;
    const elapsed = ((performance.now() - boundary) / 1000) * tempo;
    const letter = active.text[index + Math.floor(elapsed)];
    if (!letter || !/[\p{L}\p{N}]/u.test(letter)) return 0;
    return 0.14 + 0.72 * Math.sin(Math.PI * (elapsed % 1));
  }
  return {
    read,
    stop,
    mouth,
    get active() {
      return !!active;
    },
  };
}
