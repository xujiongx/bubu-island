import assert from 'node:assert/strict';
import { entries } from '../../src/features/guide/entries.js';
import { houses } from '../../src/features/houses/doors.js';

export async function guide(p, { position, reloadGame, connectPads }) {
  const current = () => p.evaluate(() => [...window.__game.state.guide]);
  const category = (id) => p.tap('#guideTabs [data-kind=' + id + ']');
  const item = (id) => p.tap('#guideList [data-entry=' + id + ']');
  await p.tap('#journal');
  await p.waitForSelector('#guidebook[open]');
  assert.equal(await p.locator('#guideTabs button').count(), 4);
  for (const kind of ['animal', 'plant', 'building', 'npc']) {
    await category(kind);
    assert.equal(
      await p.locator('#guideList button svg').count(),
      entries.filter((e) => e.category === kind).length,
    );
  }
  await item('bubu');
  assert.equal(await p.textContent('#guideName'), '布布');
  await item('guide');
  assert.equal(await p.textContent('#guideName'), '尚未发现');
  assert.ok((await p.textContent('#guideDescription')).length > 4);
  await p.tap('#guidebook .close');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('j');
  await p.tap('#missionGo');
  await p.waitForSelector('#pointer', { state: 'visible' });
  const badge = await p.locator('#journal').boundingBox();
  assert.ok(badge.y + badge.height < (await p.locator('#pointer').boundingBox()).y);
  const room = houses.find((e) => e.id === 'fishing');
  await position(p, room.x, room.z);
  await p.keyboard.press('f');
  await p.tap('#roomPlay');
  await p.tap('#pastimeBack');
  await p.keyboard.press('i');
  await category('animal');
  await item('fish');
  assert.equal(await p.textContent('#guideName'), '海湾鱼');
  await p.setViewportSize({ width: 568, height: 320 });
  await category('building');
  await item('fishing');
  assert.equal(await p.textContent('#guideName'), room.name);
  await p.keyboard.press('i');
  const seen = await current();
  assert.ok(seen.includes('fish') && seen.includes('fishing'));
  await reloadGame(p);
  const reloaded = await current();
  assert.ok(seen.every((id) => reloaded.includes(id)));
  const press = await connectPads(p);
  await press(6);
  await p.waitForSelector('#guidebook[open]');
  await press(1);
  assert.equal(await p.isVisible('#guidebook'), false);
}
