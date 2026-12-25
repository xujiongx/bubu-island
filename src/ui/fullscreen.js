import { notify } from './hud.js';

// Keep the canvas, HUD and native dialogs in the same fullscreen document.
export function bindFullscreen(resize) {
  const root = document.documentElement;
  const button = document.getElementById('fullscreen');
  const enter = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const leave = document.exitFullscreen ?? document.webkitExitFullscreen;
  const available = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
  const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  button.hidden = !enter || !leave || available === false;
  function reflect() {
    const full = active();
    const label = full ? '退出全屏' : '进入全屏';
    button.title = label + ' (F11)';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(full));
    button.querySelector('use').setAttribute('href', full ? '#shrinkView' : '#expandView');
    requestAnimationFrame(resize);
  }
  async function toggle() {
    if (button.hidden || button.disabled) return;
    button.disabled = true;
    try {
      if (active()) await leave.call(document);
      else if (navigator.userActivation?.isActive === false) {
        notify('请点击右上角全屏按钮，或按 F11', 'focus', 3200);
      } else await enter.call(root);
    } catch {
      notify('浏览器未允许切换全屏', 'focus');
    } finally {
      button.disabled = false;
      reflect();
    }
  }
  button.onclick = () => {
    // Give Space back to the game immediately after a click. F11 preserves modal focus.
    document.getElementById('world').focus({ preventScroll: true });
    toggle();
  };
  document.addEventListener('fullscreenchange', reflect);
  document.addEventListener('webkitfullscreenchange', reflect);
  return (event) => {
    if (button.hidden || event.code !== 'F11') return false;
    event.preventDefault();
    if (!event.repeat) toggle();
    return true;
  };
}
