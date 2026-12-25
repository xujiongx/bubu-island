// Run with node mining-test.cjs. Only the player's cast button and elapsed frames control the hook.
const assert = require('node:assert/strict');

async function testMining() {
  const { field, createDig, floors, cast, tickDig, resizeDig } = await import('./src/dig.js');
  const wide = field(1280, 720);
  const tall = field(390, 844);
  assert.equal(floors.length, 5);

  // Aim at a visible mineral as the hook swings past, allowing a short pause between attempts.
  function play(index, screen, frame) {
    const d = createDig(index, screen);
    let nextPress = 0.3;
    let total = 0;
    const aligned = (item) => item.type !== 'stone' && Math.abs(Math.atan2(item.x, item.y) - d.angle) < 0.034;
    while (!d.result && d.t < d.level.seconds + 8) {
      if (d.phase === 'swing' && d.t >= nextPress && d.items.some(aligned)) {
        cast(d);
        assert.equal(d.phase, 'down');
      }
      if (d.load?.type === 'stone') cast(d);
      const { phase, load } = d;
      tickDig(d, frame);
      if (phase !== 'swing' && d.phase === 'swing') {
        nextPress = d.t + 0.25;
        total += load?.points ?? 0;
      }
      assert.equal(d.score, total);
      assert.ok(Number.isFinite(d.length) && d.length >= d.rest);
    }
    assert.equal(d.result, 'won', d.level.name + ' on width ' + screen.w);
    assert.ok(d.score >= d.level.target);
    // Neither another press nor a long delay should process a finished level twice.
    cast(d);
    tickDig(d, 60);
    assert.equal(d.result, 'won');
    assert.equal(d.score, total);
  }
  for (const index of floors.keys()) {
    play(index, wide, 1 / 60);
    play(index, tall, 1 / 30);
  }

  function waitFor(d, phase) {
    for (let i = 0; i < 180 && d.phase !== phase; ++i) tickDig(d, 1 / 60);
    assert.equal(d.phase, phase);
  }
  // The first shaft has honey above a stone. Resize during descent and while reeling in the catch.
  const d = createDig(0, tall);
  cast(d);
  tickDig(d, 1 / 60);
  assert.equal(d.phase, 'down');
  resizeDig(d, wide);
  waitFor(d, 'haul');
  assert.equal(d.load.type, 'honey');
  assert.equal(d.score, 0);
  const points = d.load.points;
  resizeDig(d, tall);
  cast(d); // Valuable items cannot be dropped.
  assert.equal(d.load.type, 'honey');
  waitFor(d, 'swing');
  assert.equal(d.score, points);
  cast(d);
  waitFor(d, 'haul');
  assert.equal(d.load.type, 'stone');
  cast(d);
  assert.equal(d.load, null);
  assert.equal(d.phase, 'up');
  waitFor(d, 'swing');
  assert.equal(d.score, points);
  assert.ok(d.seconds < d.level.seconds);
  tickDig(d, d.level.seconds);
  assert.equal(d.seconds, 0);
  assert.equal(d.result, 'lost');
  cast(d);
  assert.equal(d.phase, 'swing');

  const idle = createDig(0, wide);
  tickDig(idle, 0.5);
  assert.notEqual(idle.angle, 0);
  assert.equal(idle.seconds, idle.level.seconds);
  console.log('All five mine levels, aiming, reeling, discard, resize and timeout passed');
}

testMining().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
