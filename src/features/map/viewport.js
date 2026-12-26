const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Normalized fractions of the map box make the same coordinates work on a
// phone, a high-density canvas and a resized desktop window.
export function createViewport(box, { change, point }) {
  let bounds, limit, x, z, range;
  const pointers = new Map();
  let origin,
    moved = false;
  function reset(view, max = 8) {
    cancel();
    bounds = view;
    limit = max;
    ({ x, z, range } = view);
  }
  function project(px, pz) {
    return [0.5 + (px - x) / (2 * range), 0.5 + (pz - z) / (2 * range)];
  }
  function unproject(u, v) {
    return { x: x + (2 * u - 1) * range, z: z + (2 * v - 1) * range };
  }
  // Keep the anchor under the cursor or pinch midpoint, except where that
  // would expose blank space at the edge of the chart.
  function place(px, pz, u, v, radius) {
    const next = clamp(radius, bounds.range / limit, bounds.range);
    const margin = bounds.range - next;
    const nx = clamp(px - (2 * u - 1) * next, bounds.x - margin, bounds.x + margin);
    const nz = clamp(pz - (2 * v - 1) * next, bounds.z - margin, bounds.z + margin);
    if (x === nx && z === nz && range === next) return;
    x = nx;
    z = nz;
    range = next;
    change();
  }
  function zoom(factor, u = 0.5, v = 0.5) {
    if (!bounds || !(factor > 0)) return;
    const anchor = unproject(u, v);
    place(anchor.x, anchor.z, u, v, range / factor);
  }
  function center(px, pz) {
    place(px, pz, 0.5, 0.5, range);
  }

  function cancel() {
    for (const id of pointers.keys()) if (box.hasPointerCapture(id)) box.releasePointerCapture(id);
    pointers.clear();
    moved = false;
  }
  function gesture() {
    const [a, b = a] = pointers.values();
    const rect = box.getBoundingClientRect();
    const u = ((a.x + b.x) / 2 - rect.left) / rect.width;
    const v = ((a.y + b.y) / 2 - rect.top) / rect.height;
    const distance = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    return { u, v, distance };
  }
  function anchor() {
    const { u, v, distance } = gesture();
    origin = { ...unproject(u, v), distance, range };
  }
  function capture() {
    // A tap on a label still belongs to its button. A drag or pinch which
    // started on a label finishes on the chart without selecting the label.
    for (const id of pointers.keys()) box.setPointerCapture(id);
  }
  function down(e) {
    if (!bounds || e.button !== 0 || pointers.size >= 2) return;
    const button = e.target.closest('button,select,input,a');
    if (button && !button.closest('#pins,#flags')) return;
    if (pointers.size && !(e.pointerType === 'touch' && pointers.values().next().value.touch)) return;
    const { clientX: px, clientY: py } = e;
    pointers.set(e.pointerId, {
      x: px,
      y: py,
      startX: px,
      startY: py,
      touch: e.pointerType === 'touch',
      button,
    });
    if (pointers.size === 2) moved = true;
    if (!button || moved) capture();
    else button.setPointerCapture(e.pointerId);
    anchor();
  }
  function far(p, e) {
    return Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > (p.touch ? 7 : 4);
  }
  function move(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!moved) {
      if (!far(p, e)) return;
      moved = true;
      capture();
    }
    const { u, v, distance } = gesture();
    place(origin.x, origin.z, u, v, (origin.range * origin.distance) / distance);
  }
  function up(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const tap = !moved && !p.button && !far(p, e);
    pointers.delete(e.pointerId);
    if (pointers.size) anchor();
    else cancel();
    if (tap) {
      const rect = box.getBoundingClientRect();
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) point(unproject(u, v), e);
    }
  }
  function wheel(e) {
    e.preventDefault();
    if (!e.deltaY || pointers.size || !bounds) return;
    const rect = box.getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : e.ctrlKey ? 8 : 1;
    const factor = Math.exp(clamp(-e.deltaY * unit * 0.0038, -0.69, 0.69));
    zoom(factor, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  }
  box.addEventListener('wheel', wheel, { passive: false });
  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', cancel);
  box.addEventListener('lostpointercapture', (e) => {
    if (e.target === box && pointers.has(e.pointerId)) cancel();
  });
  const dialog = box.closest('dialog');
  dialog?.addEventListener('close', cancel);
  const host = box.ownerDocument.defaultView;
  host.addEventListener('blur', cancel);
  host.addEventListener('resize', cancel);
  return {
    reset,
    zoom,
    center,
    project,
    unproject,
    redraw() {
      if (!dialog || dialog.open) change();
    },
    get x() {
      return x;
    },
    get z() {
      return z;
    },
    get range() {
      return range;
    },
    get scale() {
      return bounds.range / range;
    },
  };
}
