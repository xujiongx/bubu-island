import assert from 'node:assert/strict';
import test from 'node:test';
import { bindGamepads } from '../../src/game/gamepads.js';

const idle = { x: 0, y: 0, sprint: false };
function setup({ command, act, fighting } = {}) {
  const devices = [],
    changes = [],
    events = [];
  const browser = new EventTarget();
  const state = { rescued: true, p2: false };
  browser.navigator = { getGamepads: () => devices };
  browser.document = Object.assign(new EventTarget(), { querySelector: () => null });
  const controls = {
    pad1: { ...idle },
    pad2: { ...idle },
    jump: () => events.push('jump'),
    jumpP2: () => events.push('jump2'),
    poseP2: () => events.push('pose2'),
    resetCamera: () => events.push('reset'),
    scale: (d) => events.push(['scale', d]),
    drag: (x, y) => events.push(['drag', x, y]),
  };
  const pads = bindGamepads(
    {
      controls,
      state,
      fighting,
      shortcut({ code, second }) {
        events.push(code);
        command?.(code, second);
      },
      onAction(second) {
        events.push(second ? 'act2' : 'act1');
        act?.(state, second);
      },
      setP2(enabled) {
        if (enabled && !state.rescued) return false;
        state.p2 = enabled;
        return true;
      },
      onChange: (status) => changes.push(status),
    },
    browser,
  );
  function plug(i) {
    const device = {
      id: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    devices[i] = device;
    return device;
  }
  let time = 0;
  return {
    ...pads,
    events,
    state,
    browser,
    changes,
    controls,
    devices,
    plug,
    frame: () => pads.poll((time += 16)),
  };
}

test('sparse slots, dead zone, normalized movement and gamepad loss do not affect keyboard input', () => {
  const { plug, controls, frame, events, changes, browser } = setup();
  controls.keyboard = new Set(['KeyD']);
  controls.axis = { x: 0.4, y: 0.3 };
  const pad = plug(3);
  pad.axes = [0.09, -0.11, 0.02, 0.16];
  pad.buttons[0].pressed = true;
  frame();
  assert.deepEqual(controls.pad1, idle);
  assert.deepEqual(events, []);
  pad.axes = [1, -1, 0, 0];
  pad.buttons[7].value = 0.8;
  frame();
  assert.ok(Math.abs(controls.pad1.x - Math.SQRT1_2) < 1e-8);
  assert.equal(controls.pad1.y, -controls.pad1.x);
  assert.equal(controls.pad1.sprint, true);
  browser.navigator.getGamepads = () => {
    throw new Error('Access blocked');
  };
  frame();
  delete browser.navigator.getGamepads;
  frame();
  assert.deepEqual(changes, [
    { count: 1, p1: true, p2: false },
    { count: 0, p1: false, p2: false },
  ]);
  assert.deepEqual(controls.pad1, idle);
  assert.deepEqual(controls.keyboard, new Set(['KeyD']));
  assert.deepEqual(controls.axis, { x: 0.4, y: 0.3 });
});

test('Start toggles a single gamepad between players and suppresses held actions', () => {
  const { frame, events, plug, controls, changes, state, toggleP2 } = setup();
  assert.equal(toggleP2(), false);
  const pad = plug(1);
  pad.axes[1] = -1;
  frame();
  state.rescued = false;
  assert.equal(toggleP2(), false);
  assert.equal(state.p2, false);
  state.rescued = true;
  pad.buttons[9].pressed = true;
  frame();
  frame();
  assert.deepEqual(changes.at(-1), { count: 1, p1: false, p2: true });
  assert.deepEqual(controls.pad1, idle);
  assert.equal(controls.pad2.y, -1);
  for (const i of [0, 2, 3, 8, 4, 5, 11]) {
    pad.buttons[i].pressed = true;
    frame();
    frame();
    pad.buttons[i].pressed = false;
  }
  assert.deepEqual(events, ['jump2', 'act2', 'pose2', 'KeyM', 'KeyJ', 'KeyP', 'reset']);
  pad.buttons[9].pressed = false;
  frame();
  pad.buttons[9].pressed = true;
  frame();
  assert.equal(state.p2, false);
  assert.deepEqual(changes.at(-1), { count: 1, p1: true, p2: false });
});

test('two players can jump together, refill a lower index and disconnect independently', () => {
  const { devices, changes, frame, plug, controls, events, state } = setup();
  const a = plug(1);
  frame();
  const b = plug(0);
  frame();
  b.buttons[9].pressed = true;
  frame();
  a.axes[0] = 1;
  b.axes[0] = -1;
  a.buttons[0].pressed = b.buttons[0].pressed = true;
  frame();
  assert.deepEqual(events, ['jump', 'jump2']);
  assert.equal(controls.pad1.x, 1);
  assert.equal(controls.pad2.x, -1);
  devices[1] = null;
  frame();
  assert.deepEqual(changes.at(-1), { count: 1, p1: false, p2: true });
  assert.deepEqual(controls.pad1, idle);
  assert.equal(controls.pad2.x, -1);
  plug(1);
  frame();
  assert.deepEqual(changes.at(-1), { count: 2, p1: true, p2: true });
  devices[0] = null;
  frame();
  assert.deepEqual(changes.at(-1), { count: 1, p1: true, p2: false });
  assert.equal(state.p2, false);
  assert.deepEqual(controls.pad2, idle);
});

test('blur, sailing and dialogue suppress movement and held buttons, B remains available in a menu', () => {
  const { browser, state, frame, plug, controls, events } = setup();
  const pad = plug(0);
  pad.axes = [1, 0, 1, 0];
  frame();
  events.length = 0;
  browser.dispatchEvent(new Event('blur'));
  pad.buttons[0].pressed = true;
  frame();
  assert.deepEqual(controls.pad1, idle);
  browser.dispatchEvent(new Event('focus'));
  frame();
  assert.ok(!events.includes('jump'));
  state.sailing = true;
  events.length = 0;
  frame();
  assert.deepEqual(controls.pad1, idle);
  state.sailing = false;
  browser.document.querySelector = () => ({ id: 'mission' });
  pad.buttons[1].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['Escape']);
  assert.deepEqual(controls.pad1, idle);
});

test('D-pad right requests fullscreen once per press, never for an analog movement', () => {
  const { plug, frame, events } = setup();
  const pad = plug(0);
  frame();
  pad.axes[0] = 1;
  frame();
  assert.deepEqual(events, []);
  for (let i = 0; i < 2; i++) {
    pad.buttons[15].pressed = true;
    frame();
    frame();
    pad.buttons[15].pressed = false;
    frame();
  }
  assert.deepEqual(events, ['F11', 'F11']);
});

test('camera speed stays stable across refresh rates', () => {
  for (const fps of [30, 60, 120]) {
    const { plug, poll, events } = setup();
    const pad = plug(0);
    pad.axes[2] = 1;
    pad.buttons[12].pressed = true;
    for (let i = 0; i <= fps; i++) poll((i * 1000) / fps);
    const total = (key) => events.filter(([action]) => action === key).reduce((sum, [, v]) => sum + v, 0);
    assert.ok(Math.abs(total('drag') - 520) < 1e-6);
    assert.ok(Math.abs(total('scale') + 1) < 1e-6);
  }
});

test('a lone P2 pad can navigate, confirm once and return from dialogue', () => {
  const { browser, plug, frame, toggleP2, events, controls } = setup();
  const { document } = browser;
  const pad = plug(0);
  frame();
  toggleP2();
  const items = [0, 1].map((i) => ({
    tagName: 'BUTTON',
    matches: () => false,
    closest: () => null,
    getClientRects: () => [1],
    getBoundingClientRect: () => ({ left: 0, right: 120, top: i * 50, bottom: i * 50 + 40 }),
    focus() {
      document.activeElement = this;
    },
    click() {
      events.push(i);
    },
    setAttribute() {},
  }));
  const dialog = {
    id: 'mission',
    ownerDocument: document,
    querySelectorAll: () => items,
    querySelector: () => null,
  };
  document.querySelector = () => dialog;
  items[0].focus();
  pad.axes[1] = 1;
  frame();
  assert.equal(document.activeElement, items[1]);
  assert.deepEqual(controls.pad2, idle);
  pad.axes[1] = 0;
  pad.buttons[0].pressed = true;
  frame();
  frame();
  pad.buttons[1].pressed = true;
  frame();
  assert.deepEqual(events, [1, 'Escape']);
});

test('outdoor gathering and catching belong to the active player on each pad', () => {
  const { frame, events, plug, toggleP2 } = setup();
  const one = plug(0),
    two = plug(1);
  frame();
  two.buttons[2].pressed = true;
  frame();
  assert.deepEqual(events, []);
  two.buttons[2].pressed = false;
  toggleP2();
  frame();
  one.buttons[14].pressed = true;
  frame();
  one.buttons[14].pressed = false;
  frame();
  one.buttons[2].pressed = true;
  two.buttons[2].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['KeyK', 'act1', 'act2']);
});

test('simultaneous X cannot reverse a door transition or use a newly unlocked portal', () => {
  for (const change of [{ room: { id: 'mill' } }, { room: null }, { rescued: true }]) {
    const { state, frame, events, plug, toggleP2 } = setup({ act: (s) => Object.assign(s, change) });
    const first = plug(0),
      second = plug(1);
    frame();
    toggleP2();
    if (change.room === null) state.room = { id: 'mill' };
    if (change.rescued) state.rescued = false;
    first.buttons[2].pressed = second.buttons[2].pressed = true;
    frame();
    assert.deepEqual(events, ['act1']);
  }
});

test('satchel focus indicator follows the selected button through a trade and cancellation', () => {
  const { browser, plug, frame } = setup({
    command(code) {
      if (code === 'KeyK') dialog.open = true;
      else if (code === 'Escape') buy.focus();
    },
  });
  const { document } = browser;
  const button = (click) => ({
    tagName: 'BUTTON',
    matches: () => false,
    closest: () => null,
    getClientRects: () => [1],
    focus() {
      document.activeElement = this;
    },
    setAttribute() {
      this.marked = true;
    },
    removeAttribute() {
      this.marked = false;
    },
    click,
  });
  const item = button(() => buy.focus()),
    buy = button(() => cancel.focus()),
    cancel = button(() => buy.focus());
  const items = [item, buy, cancel];
  const dialog = {
    id: 'satchel',
    ownerDocument: document,
    querySelectorAll: () => items,
    querySelector: () => items.find((el) => el.marked),
  };
  document.querySelector = () => (dialog.open ? dialog : null);
  item.focus();
  const pad = plug(0);
  frame();
  for (const [i, expected] of [
    [14, item],
    [0, buy],
    [2, cancel],
    [1, buy],
  ]) {
    pad.buttons[i].pressed = true;
    frame();
    pad.buttons[i].pressed = false;
    frame();
    assert.equal(document.activeElement, expected);
    assert.deepEqual(
      items.filter((el) => el.marked),
      [expected],
    );
  }
});

test('room activities and mine equipment take focus without world shortcuts', () => {
  const { browser, plug, frame, events, state } = setup();
  const pad = plug(0);
  frame();
  function tap(i) {
    pad.buttons[i].pressed = true;
    frame();
    frame();
    pad.buttons[i].pressed = false;
    frame();
  }
  state.room = { id: 'mill' };
  tap(14);
  const panel = { id: 'pastime', querySelector: () => true };
  browser.document.querySelector = () => panel;
  for (const i of [14, 15, 12, 13, 0, 2, 9, 1]) tap(i);
  assert.deepEqual(events, [
    'KeyG',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Space',
    'Space',
    'KeyP',
    'Escape',
  ]);
  events.length = 0;
  panel.id = 'mineRoom';
  for (const i of [4, 3, 5, 0, 1]) tap(i);
  assert.deepEqual(events, ['Digit1', 'Digit2', 'Digit3', 'Space', 'Escape']);
});

test('co-op miners can cast simultaneously and keep their roles after the keyboard player adds a pad', () => {
  const { browser, plug, frame, events, toggleP2 } = setup();
  const a = plug(1);
  frame();
  toggleP2();
  browser.document.querySelector = () => ({ id: 'mineRoom', querySelector: () => true });
  a.buttons[0].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['Enter']);
  a.buttons[0].pressed = false;
  const b = plug(0);
  frame();
  a.buttons[2].pressed = b.buttons[0].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['Enter', 'Space', 'Enter']);
});

test('RT sprints and a single L3 press calls the car for the pad owner without reusing sprint', () => {
  const commands = [];
  const { state, controls, plug, frame, toggleP2 } = setup({ command: (...args) => commands.push(args) });
  controls.ride = {};
  const pad = plug(1);
  frame();
  pad.axes[1] = -1;
  pad.buttons[7].pressed = true;
  frame();
  assert.equal(controls.pad1.sprint, true);
  assert.deepEqual(commands, []);
  pad.buttons[7].pressed = false;
  pad.buttons[10].pressed = true;
  frame();
  frame();
  assert.equal(controls.pad1.sprint, false);
  assert.deepEqual(commands, [['KeyV', false]]);
  pad.buttons[10].pressed = false;
  frame();
  toggleP2();
  pad.buttons[10].pressed = true;
  frame();
  frame();
  assert.equal(controls.pad2.sprint, false);
  assert.deepEqual(commands, [
    ['KeyV', false],
    ['KeyV', true],
  ]);
  for (const key of ['room', 'realm', 'sailing']) {
    state[key] = true;
    pad.buttons[10].pressed = false;
    frame();
    pad.buttons[10].pressed = true;
    frame();
    state[key] = false;
  }
  assert.equal(commands.length, 2);
});

test('driving A brakes until release or disconnect, Y swaps once, and passengers cannot trigger X', () => {
  const { controls, plug, frame, state, events, toggleP2, devices, browser } = setup({
    fighting: () => true,
  });
  controls.keyboard = new Set(['KeyW']);
  controls.ride = { brake: () => events.push('brake') };
  const a = plug(0),
    b = plug(1);
  frame();
  toggleP2();
  state.driving = true;
  a.buttons[3].pressed = b.buttons[3].pressed = b.buttons[0].pressed = a.buttons[2].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['KeyH', 'brake']);
  assert.ok(controls.keyboard.has('PadBrake'));
  b.buttons[0].pressed = false;
  frame();
  assert.deepEqual(controls.keyboard, new Set(['KeyW']));
  a.buttons[0].pressed = true;
  frame();
  browser.dispatchEvent(new Event('blur'));
  assert.deepEqual(controls.keyboard, new Set(['KeyW']));
  browser.dispatchEvent(new Event('focus'));
  frame();
  assert.ok(controls.keyboard.has('PadBrake'));
  devices[0] = null;
  frame();
  assert.deepEqual(controls.keyboard, new Set(['KeyW']));
  state.driving = false;
  b.buttons[0].pressed = true;
  frame();
  assert.equal(events.at(-1), 'jump2');
});

test('battle shortcuts follow player assignment and leave concurrent movement and jumping live', () => {
  let fighting = true;
  const commands = [];
  const { controls, plug, frame, toggleP2, events } = setup({
    command: (...args) => commands.push(args),
    fighting: () => fighting,
  });
  controls.ride = {};
  const a = plug(2),
    b = plug(0);
  frame();
  a.buttons[5].pressed = a.buttons[3].pressed = a.buttons[10].pressed = true;
  frame();
  assert.deepEqual(commands, []);
  a.buttons[5].pressed = a.buttons[3].pressed = a.buttons[10].pressed = false;
  frame();
  toggleP2();
  a.buttons[5].pressed = b.buttons[3].pressed = b.buttons[0].pressed = true;
  a.axes[0] = 1;
  b.axes[1] = -1;
  frame();
  assert.equal(controls.pad2.x, 1);
  assert.equal(controls.pad1.y, -1);
  frame();
  assert.deepEqual(commands, [
    ['KeyL', false],
    ['KeyZ', true],
  ]);
  assert.deepEqual(events, ['KeyL', 'KeyZ', 'jump']);
  a.buttons[5].pressed = b.buttons[3].pressed = b.buttons[0].pressed = false;
  frame();
  a.buttons[5].pressed = b.buttons[5].pressed = true;
  frame();
  frame();
  assert.deepEqual(commands.slice(2), [
    ['KeyZ', false],
    ['KeyZ', true],
  ]);
  a.buttons[5].pressed = b.buttons[5].pressed = false;
  frame();
  fighting = false;
  b.buttons[5].pressed = true;
  frame();
  assert.equal(events.at(-1), 'KeyP');
  a.buttons[3].pressed = true;
  frame();
  assert.equal(events.at(-1), 'pose2');
});

test('two players cannot accidentally chord sprint and mission into a camp journal shortcut', () => {
  const { plug, frame, toggleP2, events } = setup();
  const a = plug(0),
    b = plug(1);
  frame();
  toggleP2();
  a.buttons[7].pressed = b.buttons[4].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['KeyJ']);
  b.buttons[4].pressed = false;
  frame();
  b.buttons[7].pressed = b.buttons[4].pressed = true;
  frame();
  frame();
  assert.deepEqual(events, ['KeyJ', 'KeyN']);
});
