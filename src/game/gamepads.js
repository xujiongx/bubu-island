// Standard Gamepad layout. Keep a snapshot of the buttons because browsers may
// update the same Gamepad object between animation frames.
const A = 1,
  B = 2,
  X = 4,
  Y = 8,
  LB = 16,
  RB = 32,
  LT = 1 << 6,
  RT = 1 << 7,
  VIEW = 1 << 8,
  START = 1 << 9,
  L3 = 1 << 10,
  R3 = 1 << 11,
  UP = 1 << 12,
  DOWN = 1 << 13,
  LEFT = 1 << 14,
  RIGHT = 1 << 15;

function stick(axes, i) {
  const x = axes[i] || 0,
    y = axes[i + 1] || 0,
    r = Math.hypot(x, y);
  // A circular dead zone keeps the direction intact at diagonal angles.
  if (r <= 0.17) return { x: 0, y: 0 };
  const scale = Math.min(1, (r - 0.17) / 0.83) / r;
  return { x: x * scale, y: y * scale };
}

function sample(pad, prev) {
  let held = 0;
  for (let i = 0; i < 16; i++) {
    const button = pad.buttons[i];
    if (button?.pressed || button?.value >= 0.5) held |= 1 << i;
  }
  const move = stick(pad.axes, 0),
    look = stick(pad.axes, 2);
  let direction = held & (UP | DOWN | LEFT | RIGHT);
  if (!direction && Math.max(Math.abs(move.x), Math.abs(move.y)) > 0.5) {
    direction = Math.abs(move.x) > Math.abs(move.y) ? (move.x < 0 ? LEFT : RIGHT) : move.y < 0 ? UP : DOWN;
  }
  return { held, move, look, direction, pressed: held & ~(prev ?? held) };
}

function inputs(axis, pad) {
  axis.x = pad?.move.x ?? 0;
  axis.y = pad?.move.y ?? 0;
  axis.sprint = !!(pad?.held & RT);
}

// Rank buttons in the requested direction, favouring the same row or column.
// DOM order at an edge also lets a controller reach isolated buttons and pins.
function neighbor(items, current, direction) {
  const horizontal = direction & (LEFT | RIGHT),
    sign = direction & (LEFT | UP) ? -1 : 1;
  const rect = current.getBoundingClientRect();
  let best,
    score = Infinity;
  for (const el of items) {
    const box = el.getBoundingClientRect();
    const dx = (box.left + box.right - rect.left - rect.right) / 2;
    const dy = (box.top + box.bottom - rect.top - rect.bottom) / 2;
    const dist = (horizontal ? dx : dy) * sign;
    if (dist < 4) continue;
    const cost = dist + Math.abs(horizontal ? dy : dx) * 2.5;
    if (cost < score) {
      score = cost;
      best = el;
    }
  }
  return best ?? items[(items.indexOf(current) + sign + items.length) % items.length];
}

function markFocus(dialog, current) {
  dialog.querySelector('[data-pad-focus]')?.removeAttribute('data-pad-focus');
  current.setAttribute('data-pad-focus', '');
}

function navigate(dialog, pressed, direction, key, p1 = 0, p2 = 0) {
  if (
    pressed & B ||
    (dialog.id === 'atlas' && pressed & VIEW) ||
    (dialog.id === 'mission' && pressed & LB) ||
    (dialog.id === 'guidebook' && pressed & LT) ||
    (dialog.id === 'gestures' && pressed & Y)
  )
    return key('Escape');
  if (dialog.id === 'mineRoom' && dialog.querySelector('#mineBoard:not([hidden]) #mineOverlay[hidden]')) {
    if (pressed & LB) key('Digit1');
    if (pressed & Y) key('Digit2');
    if (pressed & RB) key('Digit3');
    // Pad order can differ from player order when a lone pad joined as P2.
    if (p1 & (A | X)) key('Space');
    if (p2 & (A | X)) key('Enter');
    return;
  }
  if (dialog.id === 'pastime') {
    if (pressed & START) return key('KeyP');
    if (direction & LEFT) key('ArrowLeft');
    else if (direction & RIGHT) key('ArrowRight');
    else if (direction & UP) key('ArrowUp');
    else if (direction & DOWN) key('ArrowDown');
    if (pressed & (A | X)) key('Space');
    return;
  }
  if (dialog.id === 'shopRoom' && pressed & RB) return key('KeyP');
  const items = [...dialog.querySelectorAll('button, select')].filter(
    (el) =>
      !el.disabled &&
      !el.matches('.close, .mineDismiss') &&
      !el.closest('[hidden], [inert]') &&
      el.getClientRects().length,
  );
  if (!items.length) return;
  let current = dialog.ownerDocument.activeElement;
  if (!items.includes(current)) {
    current =
      items.find((el) => el.matches('#missionGo, #night, .chosen, #gestureList button, .primary')) ??
      items[0];
  }
  if (current.tagName === 'SELECT' && direction & (LEFT | RIGHT)) {
    const count = current.options.length;
    current.selectedIndex = (current.selectedIndex + (direction & LEFT ? -1 : 1) + count) % count;
    current.dispatchEvent(new Event('change'));
  } else if (direction) current = neighbor(items, current, direction);
  else if (pressed & (A | X)) {
    if (current.tagName !== 'SELECT') current.click();
    if (!current.matches('.pin, select')) return;
    current = dialog.querySelector('#walk');
  }
  markFocus(dialog, current);
  current.focus();
}

export function bindGamepads(
  { controls, state, shortcut, fighting, setP2, onAction, onChange, unlock, pairedMine, skiPads },
  browser = window,
) {
  const { document, navigator } = browser;
  const pads = new Map();
  let partner,
    missingPartner,
    last,
    previous,
    repeatAt,
    blurred = false;
  const key = (code, second = false) => shortcut({ code, second, repeat: false, preventDefault() {} });
  const panel = () => document.querySelector('dialog[open]');
  function clear() {
    inputs(controls.pad1);
    inputs(controls.pad2);
    controls.keyboard?.delete('PadBrake');
  }
  function release() {
    clear();
    last = previous = repeatAt = undefined;
    for (const pad of pads.values()) pad.held = undefined;
  }
  browser.addEventListener('blur', () => {
    blurred = true;
    release();
  });
  browser.addEventListener('focus', () => {
    blurred = false;
  });
  document.addEventListener('visibilitychange', release);

  function changed() {
    clear();
    onChange({ count: pads.size, p1: pads.size > (partner ? 1 : 0), p2: !!partner });
  }
  function toggleP2() {
    if (!pads.size || state.sailing || !setP2(!partner)) return false;
    const [first, second] = pads.values();
    partner = partner ? undefined : second ?? first;
    changed();
    return true;
  }
  function read() {
    if (missingPartner && !pairedMine?.()) missingPartner = undefined;
    let connected;
    try {
      connected = navigator.getGamepads?.() ?? [];
    } catch {
      // Permissions Policy may block the API in embedded or offline pages.
      connected = [];
    }
    let dirty = false;
    for (const [i, pad] of pads) {
      const device = connected[i];
      if (device && device.connected !== false && device.id === pad.id) continue;
      if (pad === partner) {
        // In a two-hook run the second winch stays in play even when the pad
        // drops. Reclaim only a newly connected matching pad, never P1's.
        if (pairedMine?.()) missingPartner = pad;
        setP2(false);
        partner = undefined;
      }
      pads.delete(i);
      dirty = true;
    }
    // Keep assignment stable when a browser fills a previously empty slot.
    for (let i = 0; i < connected.length; i++) {
      const device = connected[i];
      if (!device || device.connected === false) continue;
      if (!pads.has(i)) {
        pads.set(i, { id: device.id });
        if (missingPartner && missingPartner.id === device.id && pads.size <= 2 && setP2(true)) {
          partner = pads.get(i);
          missingPartner = undefined;
        }
        dirty = true;
      }
      const pad = pads.get(i);
      Object.assign(pad, sample(device, pad.held));
    }
    if (dirty) changed();
  }

  function poll(now) {
    if (document.hidden || blurred) return;
    const dt = Math.min(0.085, (now - (last ?? now)) / 1000);
    last = now;
    read();
    const dialog = panel();
    if (!pads.size) {
      if (dialog?.id === 'skiRoom') skiPads(null, null);
      return;
    }
    const [first, second] = pads.values();
    const p1 = first === partner ? second : first;
    let pressed = first.pressed | second?.pressed;
    if (pressed) unlock?.();
    if (dialog?.id === 'skiRoom') {
      clear();
      skiPads(p1 ?? null, partner ?? second ?? null);
      return;
    }
    const direction = first.direction || second?.direction || 0;
    // A stick held while walking must not start scrolling the newly opened menu.
    const navigateNow =
      dialog && direction && ((previous !== undefined && direction !== previous) || now >= repeatAt);
    if (!dialog || !direction) repeatAt = undefined;
    else if (navigateNow) repeatAt = now + (previous === direction ? 130 : 370);
    previous = direction;
    if (dialog || state.sailing) {
      clear();
      if (dialog && (pressed || navigateNow)) {
        navigate(
          dialog,
          pressed,
          navigateNow ? direction : 0,
          key,
          partner ? p1?.pressed : pressed,
          partner?.pressed,
        );
        // Selection, confirmation and cancellation rebuild the trade controls.
        // A prior pointer tap can suppress :focus-visible on their replacements.
        if (dialog.id === 'satchel' && dialog.open && pressed & (A | B | X)) {
          const current = dialog.ownerDocument.activeElement;
          if (current?.tagName === 'BUTTON') markFocus(dialog, current);
        }
      }
      return;
    }
    if (pressed & START) return toggleP2();
    // Menus are shared. World shortcuts only belong to assigned players, even
    // when a lone P2 pad is in the first slot or P1 reconnects in a later slot.
    pressed = p1?.pressed | partner?.pressed;
    if (pressed & L3 && controls.ride && !state.room && !state.realm) {
      clear();
      return key('KeyV', !(p1?.pressed & L3));
    }
    if (state.driving && pressed & Y) {
      key('KeyH');
      pressed &= ~Y;
    }
    if (state.driving && (p1?.held | partner?.held) & A) {
      controls.keyboard.add('PadBrake');
      if (pressed & A) controls.ride.brake();
    } else controls.keyboard?.delete('PadBrake');
    if (!state.driving && pressed & (RB | Y) && fighting?.()) {
      for (const pad of [p1, partner]) {
        if (pad?.pressed & (RB | Y)) key(pad.pressed & Y ? 'KeyL' : 'KeyZ', pad === partner);
      }
      // Keep sampling motion, camera and the other player's input on attack frames.
      pressed &= ~(RB | Y);
    }
    if (state.room && pressed & LEFT) return key('KeyG');
    if (pressed & RIGHT) return key('F11');
    if ((p1?.held & RT && p1.pressed & LB) || (partner?.held & RT && partner.pressed & LB)) key('KeyN');
    else if (pressed & LEFT) key('KeyK');
    else if (pressed & B) key('Escape');
    else if (pressed & VIEW) key('KeyM');
    else if (pressed & LB) key('KeyJ');
    else if (pressed & LT) key('KeyI');
    else if (pressed & RB) key('KeyP');
    else if (!state.driving && pressed & X) {
      const { room, rescued } = state;
      if (p1?.pressed & X) onAction(false);
      // Both can gather in one frame. Never reinterpret P2's press as an exit
      // from a room P1 just entered or a portal unlocked by P1's rescue.
      if (
        partner?.pressed & X &&
        state.room === room &&
        state.rescued === rescued &&
        !panel() &&
        !state.sailing
      )
        onAction(true);
    } else if (pressed & Y) {
      if (p1?.pressed & Y) key('KeyB');
      else controls.poseP2();
    }
    const opened = pressed && panel();
    if (opened || state.sailing) {
      clear();
      if (opened) navigate(opened, 0, 0, key);
      return;
    }
    inputs(controls.pad1, p1);
    inputs(controls.pad2, partner);
    if (!state.driving && p1?.pressed & A) controls.jump();
    if (!state.driving && partner?.pressed & A) controls.jumpP2();
    if (pressed & R3) controls.resetCamera();
    else {
      const look = p1?.look.x || p1?.look.y ? p1.look : partner?.look;
      if (look?.x || look?.y) controls.drag(look.x * 520 * dt, look.y * 355 * dt, false);
      const arrows = (p1?.held | partner?.held) & (UP | DOWN);
      if (arrows === UP || arrows === DOWN) controls.scale((arrows === UP ? -1 : 1) * dt);
    }
  }
  return { poll, toggleP2 };
}
