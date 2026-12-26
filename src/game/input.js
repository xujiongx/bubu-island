const $ = (id) => document.getElementById(id);

// A panel, a voyage or a tab switch interrupts movement and gestures together.
export function bindInput(canvas, controls, { blocked, shortcut, onRelease }) {
  const points = new Map();
  let stickId = null,
    dragThreshold = 0,
    pinchDistance = 0;
  function release() {
    points.clear();
    stickId = null;
    controls.stop();
    $('stick').style.transform = 'none';
    onRelease();
  }
  window.addEventListener('blur', release);
  window.addEventListener('resize', () => points.clear());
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
      if (blocked() || !e.deltaY) return;
      // Wheel units can be pixels, lines or pages. Trackpad pinches send small Ctrl-wheel deltas.
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : e.ctrlKey ? 8 : 1;
      controls.scale(Math.max(-0.34, Math.min(0.34, e.deltaY * unit * 0.0011)));
    },
    { passive: false },
  );
  function separation() {
    const [a, b] = points.values();
    // Ignore tiny distances when fingers meet or cross.
    return Math.max(40, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.onpointerdown = (e) => {
    if (blocked() || points.size >= 2 || (e.button !== 0 && e.button !== 2)) return;
    const touch = e.pointerType === 'touch';
    if (points.size && !(touch && points.values().next().value.touch)) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY, touch });
    if (points.size === 2) pinchDistance = separation();
    else dragThreshold = touch ? 4 : 2;
  };
  canvas.onpointermove = (e) => {
    const point = points.get(e.pointerId);
    if (!point || blocked()) return;
    if (points.size === 2) {
      point.x = e.clientX;
      point.y = e.clientY;
      const next = separation();
      if (next !== pinchDistance) controls.scale(Math.log(pinchDistance / next));
      pinchDistance = next;
      return;
    }
    const dx = e.clientX - point.x,
      dy = e.clientY - point.y,
      length = Math.hypot(dx, dy);
    if (length <= dragThreshold) return;
    // Discard only the initial tap jitter, keeping even subpixel moves once dragging.
    const fraction = 1 - dragThreshold / length;
    dragThreshold = 0;
    point.x = e.clientX;
    point.y = e.clientY;
    controls.drag(dx * fraction, dy * fraction, point.touch);
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => {
        // Re-arm single-finger orbit at the remaining finger's latest position.
        if (points.delete(e.pointerId) && points.size === 1) dragThreshold = 8;
      };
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
  $('jump').onpointerdown = (e) => {
    if (controls.ride?.car.active) {
      $('jump').setPointerCapture(e.pointerId);
      controls.keyboard.add('Brake');
    }
    controls.jump();
  };
  $('jump').onlostpointercapture = () => controls.keyboard.delete('Brake');
  $('jump').onclick = (e) => {
    if (e.detail === 0) controls.jump();
    canvas.focus();
  };
  return release;
}
