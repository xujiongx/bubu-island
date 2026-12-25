// The line is available in full to readers immediately. Reuse the same control
// for subsequent replies, replacing its replay handler with the latest line.
export function speakLine(words, actor, state, voice) {
  const panel = words.closest('.mineCard, dialog');
  let button = panel.querySelector('.replayLine');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'replayLine';
    button.title = '再听一遍';
    button.setAttribute('aria-label', button.title);
    button.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M3 9h4l5-4v14l-5-4H3Z" fill="currentColor"/>' +
      '<path d="M16 8.5q3.4 3.5 0 7M19 5.5q6.2 6.5 0 13"/></svg>';
    panel.append(button);
  }
  button.hidden = !state.voices;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const waves = button.querySelector('path:last-child');
  function play() {
    for (const animation of waves.getAnimations()) animation.cancel();
    const seconds = voice.talk(actor, words.textContent);
    if (seconds > 0 && !reduced)
      waves.animate([{ opacity: 0.22 }, { opacity: 1 }], {
        duration: 340,
        iterations: seconds / 0.34,
        direction: 'alternate',
      });
  }
  if (!reduced) {
    for (const animation of words.getAnimations()) animation.cancel();
    words.animate(
      [
        { opacity: 0.38, translate: '0 4px' },
        { opacity: 1, translate: '0' },
      ],
      {
        duration: 200,
        easing: 'ease-out',
      },
    );
  }
  button.onclick = play;
  if (!button.hidden) play();
}
