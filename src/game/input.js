const $ = (id) => document.getElementById(id);

// A panel, a voyage or a tab switch interrupts movement and gestures together.
export function bindInput(canvas, controls, { blocked, shortcut, onRelease }) {
  const points = new Map();
  let stickId = null;
  function release() {
    points.clear();
    stickId = null;
    controls.stop();
    $('stick').style.transform = 'none';
    onRelease();
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  const keys = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyQ',
    'KeyE',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftLeft',
    'ShiftRight',
    'Space',
    'KeyR',
  ]);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || shortcut(e)) return;
    if (blocked() || !keys.has(e.code)) return;
    if (e.target.tagName === 'BUTTON' && e.code === 'Space') return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Space') controls.jump();
    if (e.code === 'KeyR') controls.resetCamera();
    controls.keyboard.add(e.code);
  });
  window.addEventListener('keyup', (e) => controls.keyboard.delete(e.code));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (!blocked()) controls.scale(e.deltaY * (e.deltaMode === 1 ? 0.039 : 0.0012));
    },
    { passive: false },
  );
  canvas.onpointerdown = (e) => {
    if (blocked()) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = (e) => {
    const prev = points.get(e.pointerId);
    if (!prev || blocked()) return;
    const [x, y] = prev,
      px = e.clientX,
      py = e.clientY;
    points.set(e.pointerId, [px, py]);
    if (points.size === 1) controls.drag(px - x, py - y);
    else if (points.size === 2) {
      const [a, b] = Array.from(points.entries()).find(([i]) => i !== e.pointerId)[1];
      controls.scale(Math.log((1 + Math.hypot(x - a, y - b)) / (1 + Math.hypot(px - a, py - b))));
    }
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => points.delete(e.pointerId);
  canvas.oncontextmenu = (e) => e.preventDefault();
  const joystick = $('joystick');
  function stick(e) {
    if (e.pointerId !== stickId) return;
    const rect = joystick.getBoundingClientRect(),
      r = rect.width * 0.34,
      x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const k = Math.max(Math.hypot(x, y), r);
    controls.axis.x = x / k;
    controls.axis.y = y / k;
    $('stick').style.transform = 'translate(' + (x * r) / k + 'px,' + (y * r) / k + 'px)';
  }
  joystick.onpointerdown = (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    joystick.setPointerCapture(stickId);
    stick(e);
  };
  joystick.onpointermove = stick;
  joystick.onlostpointercapture =
    joystick.onpointercancel =
    joystick.onpointerup =
      (e) => {
        if (e.pointerId === stickId) {
          stickId = null;
          controls.axis.x = controls.axis.y = 0;
          $('stick').style.transform = 'none';
        }
      };
  $('jump').onpointerdown = () => controls.jump();
  $('jump').onclick = (e) => {
    if (e.detail === 0) controls.jump();
    canvas.focus();
  };
  return release;
}
